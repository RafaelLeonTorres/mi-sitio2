---
title: "How Cronista works: scheduled jobs with retries in .NET and PostgreSQL"
seo_title: "How Cronista works: jobs with retries in .NET"
description: "A queue on PostgreSQL with FOR UPDATE SKIP LOCKED, fenced leases, retries that survive a restart, and a live dashboard."
lang: en
locale: en_US
ref: como-funciona-cronista
date: 2026-12-02 09:00:00 -0600
permalink: /en/blog/how-cronista-works/
image: /assets/img/blog/cronista/og-en.png
tags: [.NET, PostgreSQL, Angular, Docker, Concurrency]
repo: https://github.com/RafaelLeonTorres/cronista
---

[Cronista](https://github.com/RafaelLeonTorres/cronista) runs jobs on schedule (cron, every so often, once, or on demand), **retries them with growing waits** when they fail, and shows on a dashboard what ran, what failed and what is waiting. It's a portfolio project, so rather than list features, this post covers how it's put together and why I made each decision. The interesting part happens in the database: several workers run at once over the same rows, no run is picked up twice, and if a worker dies halfway through a job another one takes it over.

> The sample jobs don't do anything useful: they call a bundled practice service that fails on purpose, so the dashboard has retries, timeouts and failures to show. The first week of history is made up and labeled "Example".

<figure class="demo">
  <video controls muted playsinline preload="none" width="1200" height="750" aria-label="Cronista demo video" poster="{{ '/assets/video/cronista.webp' | relative_url }}">
    <source src="{{ '/assets/video/cronista.webm' | relative_url }}" type="video/webm">
    <source src="{{ '/assets/video/cronista.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption>A silent walkthrough (the interface is in Spanish): the overview, the job list, a run of the “Servicio inestable” job that failed twice and succeeded on the third attempt, and the form for a new job, with a preview of its next runs and the wait before each retry.</figcaption>
</figure>

## What it does

- **Four ways to schedule:** 5-field cron (or 6, with seconds) with a time zone and daylight saving time; a fixed interval with no drift; once; and on demand.
- **Retries** with fixed, linear or exponential waits, a cap and *jitter*; it tells errors worth retrying from errors that aren't.
- **Several workers, nothing duplicated**, with recovery of whatever a dead worker left behind.
- **A live dashboard** that updates by itself, with a timeline of every attempt.

<figure>
  <img src="{{ '/assets/img/blog/cronista/resumen.webp' | relative_url }}" alt="Cronista overview: six indicators (running now, queued, retrying, failed, success and median duration) and a stacked bar chart of runs per time slot, mostly successful with some failures." width="780" height="560" loading="lazy">
  <figcaption>The overview: indicators and runs per time slot, in green the ones that succeeded and in red the ones that failed.</figcaption>
</figure>

## The database is the queue

Five containers with Docker Compose, like in [Reporteador]({{ '/en/blog/how-reporteador-works/' | relative_url }}): `web` (nginx with Angular, and the only origin the browser sees), `api`, **two** `trabajador` (workers) and `db` (PostgreSQL 19). The workers don't talk to each other or to the API: they coordinate through database rows and locks, so you can multiply them or kill them without ceremony. There is no message broker: retries, history and the dashboard all come from the same tables. In exchange, the ceiling is PostgreSQL's (thousands of runs per minute, not hundreds of thousands), which is plenty here.

A run is born `pendiente` (pending); a worker claims it (`en_curso`); it ends `exitosa` (succeeded) or `fallida` (failed), or it sits in `esperando_reintento` (waiting for a retry) with the time of the next attempt written **in the row**, not in some process's memory. That's why a restart loses no retries.

## Claiming without trampling

Claiming is a single statement. `FOR UPDATE SKIP LOCKED` makes each worker skip rows another one has locked: nobody waits for anybody and nobody gets the same run.

```sql
WITH candidatas AS MATERIALIZED (
    SELECT id FROM ejecuciones
    WHERE estado IN ('pendiente', 'esperando_reintento') AND disponible_desde <= @ahora
    ORDER BY disponible_desde, creada_en
    LIMIT @cantidad
    FOR UPDATE SKIP LOCKED
), reclamadas AS (
    UPDATE ejecuciones e
    SET estado = 'en_curso', trabajador_id = @trabajador, arrendada_hasta = @vence,
        intentos_hechos = e.intentos_hechos + 1
    FROM candidatas c WHERE e.id = c.id
    RETURNING e.id, e.intentos_hechos, ...
)
INSERT INTO intentos (ejecucion_id, numero, iniciado_en, estado, trabajador_id)
SELECT id, intentos_hechos, @ahora, 'en_curso', @trabajador FROM reclamadas;
```

`MATERIALIZED` isn't decoration. Without it, PostgreSQL may re-evaluate the `FOR UPDATE … LIMIT` subquery when running the `UPDATE` and end up taking more rows than asked for: a race that only shows up with real workers. The test that catches it fires several claims in parallel against a real PostgreSQL and demands that each run comes out exactly once.

Scheduling uses the same idea: every second, each worker takes with `SKIP LOCKED` the jobs whose next time has arrived and creates the run for each occurrence. And in case two try at once, a unique constraint `(job, time)` makes planning the same thing twice impossible.

## When a worker dies

Claiming sets a **lease**: `arrendada_hasta = now + 30 s`. While the handler runs, a heartbeat renews it every 10 s. If the worker dies or gets cut off, the lease expires and any other worker recovers the run: it closes the attempt as `interrumpido` (interrupted), counts it as a failure and follows the retry policy (so a job that crashes the process on every attempt runs out instead of repeating forever).

One ugly case remains: the worker that didn't die, it just paused (a long VM pause, a dropped network) and wakes up after another worker already recovered its run. The attempt number acts as a **fencing token**: the result is only written if it's still theirs.

```sql
UPDATE ejecuciones SET estado = @estado, ...
WHERE id = @id AND intentos_hechos = @n AND trabajador_id = @yo AND estado = 'en_curso'
```

If no row changes, the worker lost the run: it cancels the handler and discards its result. A "zombie" overwrites nothing. The guarantee is **at least once**, not exactly once: a handler can run twice if a lease is lost midway. That's why `http` sends an `Idempotency-Key` with the run's id on every attempt.

On a graceful shutdown (`docker compose stop`) the worker stops claiming, cancels what's running and returns unfinished runs to `pendiente` **without spending an attempt**, so another worker picks them up right away.

## Retries that survive a restart

Every job carries its policy:

```jsonc
"reintentos": {
  "maximoDeIntentos": 5,
  "estrategia": "exponencial",   // fija | lineal | exponencial (fixed | linear | exponential)
  "esperaInicialSegundos": 5,
  "factor": 2,
  "esperaMaximaSegundos": 60,
  "jitter": "completo"           // ninguno | parcial | completo (none | partial | full)
}
```

With it, the wait after each failure is 5, 10, 20, 40 and 60 s (the cap), moved at random between 0 and that wait by full *jitter*: a hundred retries don't all land in the same second. A 429 or 503 with `Retry-After` stretches the wait to what the server asked for. And not everything is retried: a 408, 425, 429 or 5xx, a dead network or a timeout are **transient**; any other 4xx (the bank rejected the charge) is **permanent**, and repeating it would give the same result: the run ends `fallida` on the first attempt without spending the rest.

<figure>
  <img src="{{ '/assets/img/blog/cronista/ejecucion.webp' | relative_url }}" alt="Page for a run of «Servicio inestable»: two failed attempts with a 503 and their output, the wait between them («Esperó 2 s para reintentar», «Esperó 5.2 s para reintentar») and a successful third attempt." width="780" height="975" loading="lazy">
  <figcaption>A run that failed twice with a 503 and succeeded on the third attempt: every attempt with its output, and how long it waited between them.</figcaption>
</figure>

## Time is a parameter

All time comes from `TimeProvider` and travels as a SQL parameter (`@ahora`), not as `now()`. In tests it's a `FakeTimeProvider`: to see a retry that waits 40 seconds, the clock is moved forward instead of waiting. The same goes for daylight saving: cron is resolved with Cronos, and there are tests for the hour that doesn't exist and the repeated hour in New York and Madrid.

## What a job can do

Cronista has no accounts (it's meant for an internal network), so whoever reaches the API can create jobs and what a job can do has to be bounded: only HTTP(S), no redirects, no commands, no SQL and no scripts. Against SSRF there is a guard that checks **at connect time**, on the IP the DNS resolved, and not earlier on the name: that way a DNS that changes its answer between the check and the connection (*DNS rebinding*) can't slip past it. It rejects loopback, private networks, the cloud metadata address (`169.254.169.254`) and IPv4 addresses mapped into IPv6. Secrets (a call's `Authorization`) go by reference, `{% raw %}{{secreto:NOMBRE}}{% endraw %}`, and come from the worker's configuration: a job definition never contains one.

## A dashboard that finds out by itself

Every change does `pg_notify` inside its transaction; the API listens with `LISTEN` and relays the notices to browsers as **server-sent events (SSE)**. The notices carry no data, they only say "something changed": the dashboard asks again for what it shows. If one is lost, the next one (or the reconnection, which always reloads everything) fixes it.

Two details you learn by using it. nginx has to serve that response unbuffered (`proxy_buffering off`), or notices arrive in clumps. And with HTTP/1.1 the browser allows **six connections per server**: the seventh dashboard tab stayed on "Cargando…" (loading), waiting for a slot. I noticed while taking the README screenshots with a browser that walked through screens one after another. Now a tab that has been hidden for over a minute drops its connection and reopens it when it's visible again.

<figure>
  <img src="{{ '/assets/img/blog/cronista/formulario.webp' | relative_url }}" alt="Job form: the schedule with a cron expression, shortcuts and the next five occurrences, and the retries with the wait for each one, between 0 ms and 5 s after the first failure." width="780" height="788" loading="lazy">
  <figcaption>The form shows what is going to happen: the cron's next occurrences (in its time zone) and the wait for each retry, with the jitter range.</figcaption>
</figure>

## Tests

The backend has 388 unit tests and 191 integration tests, and the dashboard has 281. The ones that matter most are the integration tests, against a real, disposable PostgreSQL 19 (Testcontainers): schedulers competing for the same occurrence, workers claiming in parallel, an expired lease that gets recovered, a "zombie" that is prevented from writing, a worker that dies mid-run, graceful shutdown and the whole retry flow by moving the clock forward. On top of that, a **smoke test** runs in CI with the five containers and through nginx: it creates a job that fails twice, checks that it was retried, that the guard blocks the metadata address, that the worker's notice travels through the database, the API and nginx all the way to the client, and that nginx sets the headers and the limits.

## What I left out

It has no accounts or roles, no dependencies between jobs, and no alerts when something fails; an overlap is skipped or allowed, but not queued. The code, the phased plan, and how to run it with `docker compose up -d --build --wait` are in [the repository](https://github.com/RafaelLeonTorres/cronista).
