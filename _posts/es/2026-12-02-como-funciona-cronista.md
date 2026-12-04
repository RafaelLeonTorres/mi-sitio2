---
title: "Cómo funciona Cronista: tareas programadas con reintentos en .NET y PostgreSQL"
seo_title: "Cómo funciona Cronista: tareas con reintentos"
description: "Una cola sobre PostgreSQL con FOR UPDATE SKIP LOCKED, arrendamientos con cercado, reintentos que sobreviven a un reinicio y un panel en vivo."
lang: es
locale: es_MX
ref: como-funciona-cronista
date: 2026-12-02 09:00:00 -0600
permalink: /blog/como-funciona-cronista/
image: /assets/img/blog/cronista/og-es.png
tags: [.NET, PostgreSQL, Angular, Docker, Concurrencia]
repo: https://github.com/RafaelLeonTorres/cronista
---

[Cronista](https://github.com/RafaelLeonTorres/cronista) ejecuta tareas a su hora (con cron, cada cierto tiempo, una sola vez o a pedido), las **reintenta con espera creciente** cuando fallan y muestra en un panel qué corrió, qué falló y qué está esperando. Es un proyecto de portafolio, así que en este post, más que listar funciones, cuento cómo está armado y por qué tomé cada decisión. Lo más interesante pasa en la base de datos: varios trabajadores corren a la vez sobre las mismas filas, ninguna ejecución se toma dos veces y, si un trabajador muere a media tarea, otro la recoge.

> Las tareas de ejemplo no hacen nada útil: llaman a un servicio de práctica incluido que falla a propósito, para que el panel tenga reintentos, tiempos límite y fallos que mostrar. La primera semana de historial es inventada y se marca como «De ejemplo».

<figure class="demo">
  <video controls muted playsinline preload="none" width="1200" height="750" aria-label="Video de demostración de Cronista" poster="{{ '/assets/video/cronista.webp' | relative_url }}">
    <source src="{{ '/assets/video/cronista.webm' | relative_url }}" type="video/webm">
    <source src="{{ '/assets/video/cronista.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption>Recorrido sin audio: el resumen, la lista de tareas, una ejecución de «Servicio inestable» que falló dos veces y salió bien a la tercera, y el formulario de una tarea nueva, con la vista previa de sus próximas ejecuciones y la espera de cada reintento.</figcaption>
</figure>

## Qué hace

- **Cuatro formas de programar:** cron de 5 campos (o 6, con segundos) con zona horaria y horario de verano; intervalo fijo sin deriva; una sola vez; y a pedido.
- **Reintentos** con espera fija, lineal o exponencial, tope y *jitter*; separa los errores que vale la pena reintentar de los que no.
- **Varios trabajadores sin duplicar nada**, con recuperación de lo que dejó un trabajador caído.
- **Un panel en vivo** que se actualiza solo, con la línea de tiempo de cada intento.

<figure>
  <img src="{{ '/assets/img/blog/cronista/resumen.webp' | relative_url }}" alt="Resumen de Cronista: seis indicadores (corriendo ahora, en cola, reintentando, fallidas, éxito y duración mediana) y una gráfica de barras apiladas con las ejecuciones por franja de tiempo, casi todas exitosas y algunas fallidas." width="780" height="560" loading="lazy">
  <figcaption>El resumen: indicadores y ejecuciones por franja de tiempo, en verde las que salieron bien y en rojo las que fallaron.</figcaption>
</figure>

## La base de datos es la cola

Cinco contenedores con Docker Compose, igual que en [Reporteador]({{ '/blog/como-funciona-reporteador/' | relative_url }}): `web` (nginx con Angular, y el único origen que ve el navegador), `api`, **dos** `trabajador` y `db` (PostgreSQL 18). Los trabajadores no se hablan entre sí ni con la API: se coordinan con filas y bloqueos de la base, y por eso se pueden multiplicar o matar sin ceremonia. No hay un agente de mensajes: los reintentos, el historial y el panel salen de las mismas tablas. A cambio, el techo es el de PostgreSQL (miles de ejecuciones por minuto, no cientos de miles), que para este caso sobra.

Una ejecución nace `pendiente`; un trabajador la reclama (`en_curso`); sale `exitosa`, o `fallida`, o queda `esperando_reintento` con la hora del siguiente intento anotada **en la fila**, no en la memoria de un proceso. Por eso un reinicio no pierde ningún reintento.

## Reclamar sin pisarse

Reclamar es una sola sentencia. `FOR UPDATE SKIP LOCKED` hace que cada trabajador salte las filas que otro ya tiene bloqueadas: nadie espera a nadie y nadie recibe la misma ejecución.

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

El `MATERIALIZED` no es adorno. Sin él, PostgreSQL puede volver a evaluar la subconsulta con `FOR UPDATE … LIMIT` al hacer el `UPDATE` y terminar tomando más filas de las que se pidieron: una carrera que solo aparece con trabajadores de verdad. La prueba que la atrapa lanza varios reclamos en paralelo contra un PostgreSQL real y exige que cada ejecución salga exactamente una vez.

Planificar usa la misma idea: cada trabajador, cada segundo, toma con `SKIP LOCKED` las tareas cuya próxima hora ya llegó y crea la ejecución de cada ocurrencia. Y por si dos lo intentaran a la vez, una restricción única `(tarea, hora)` hace imposible planear dos veces lo mismo.

## Si un trabajador muere

Reclamar pone un **arrendamiento**: `arrendada_hasta = ahora + 30 s`. Mientras el manejador corre, un latido lo renueva cada 10 s. Si el trabajador muere o se aísla, el arrendamiento vence y cualquier otro lo recupera: cierra el intento como `interrumpido`, lo cuenta como un fallo y sigue la política de reintentos (así, una tarea que tumba el proceso en cada intento se agota en lugar de repetirse para siempre).

Queda un caso feo: el trabajador que no murió, solo se pausó (una pausa larga de la máquina virtual, una red que se cae) y despierta cuando otro ya recuperó su ejecución. El número de intento hace de **token de cercado**: el resultado solo se escribe si sigue siendo el suyo.

```sql
UPDATE ejecuciones SET estado = @estado, ...
WHERE id = @id AND intentos_hechos = @n AND trabajador_id = @yo AND estado = 'en_curso'
```

Si ninguna fila cambia, el trabajador perdió la ejecución: cancela el manejador y descarta su resultado. Un «zombi» no pisa nada. La garantía, eso sí, es **al menos una vez**, no exactamente una: un manejador puede correr dos veces si se pierde un arrendamiento a media tarea. Por eso `http` manda un `Idempotency-Key` con el id de la ejecución en cada intento.

Al apagarse con calma (un `docker compose stop`), el trabajador deja de reclamar, cancela lo que corre y devuelve a `pendiente` lo que no terminó **sin gastar un intento**, para que otro lo tome de inmediato.

## Reintentos que sobreviven a un reinicio

Cada tarea trae su política:

```jsonc
"reintentos": {
  "maximoDeIntentos": 5,
  "estrategia": "exponencial",   // fija | lineal | exponencial
  "esperaInicialSegundos": 5,
  "factor": 2,
  "esperaMaximaSegundos": 60,
  "jitter": "completo"           // ninguno | parcial | completo
}
```

Con ella, la espera después de cada fallo es 5, 10, 20, 40 y 60 s (el tope), movida al azar entre 0 y esa espera por el *jitter* completo: así cien reintentos no llegan todos al mismo segundo. Un 429 o un 503 con `Retry-After` alarga la espera a lo que pidió el servidor. Y no todo se reintenta: un 408, 425, 429 o 5xx, una red caída o un tiempo agotado son **transitorios**; un 4xx distinto de esos (el banco rechazó el cobro) es **permanente**, y repetirlo daría lo mismo: la ejecución queda `fallida` en el primer intento sin gastar los demás.

<figure>
  <img src="{{ '/assets/img/blog/cronista/ejecucion.webp' | relative_url }}" alt="Página de una ejecución de «Servicio inestable»: dos intentos fallidos con un 503 y su salida, la espera entre ellos («Esperó 2 s para reintentar», «Esperó 5.2 s para reintentar») y un tercer intento exitoso." width="780" height="975" loading="lazy">
  <figcaption>Una ejecución que falló dos veces con un 503 y salió bien al tercer intento: cada intento con su salida, y lo que esperó entre uno y otro.</figcaption>
</figure>

## El tiempo es un parámetro

Todo el tiempo sale de `TimeProvider` y viaja como parámetro SQL (`@ahora`), no como `now()`. En las pruebas es un `FakeTimeProvider`: para ver un reintento que espera 40 segundos, se adelanta el reloj en lugar de esperar. Lo mismo vale para el horario de verano: el cron se resuelve con Cronos y hay pruebas de la hora que no existe y de la hora repetida en Nueva York y Madrid.

## Lo que una tarea puede hacer

Cronista no tiene cuentas (está pensado para una red interna), así que quien llega a la API puede crear tareas y hay que acotar lo que una tarea puede hacer: solo HTTP(S), sin redirecciones, sin comandos, sin SQL y sin scripts. Contra el SSRF hay una guardia que revisa **al conectar**, sobre la IP que resolvió el DNS, y no antes sobre el nombre: así un DNS que cambia de respuesta entre la revisión y la conexión (*DNS rebinding*) no la esquiva. Rechaza loopback, redes privadas, la dirección de metadatos de la nube (`169.254.169.254`) y las IPv4 mapeadas a IPv6. Los secretos (el `Authorization` de una llamada) van por referencia, `{% raw %}{{secreto:NOMBRE}}{% endraw %}`, y salen de la configuración del trabajador: la definición de una tarea nunca contiene uno.

## Un panel que se entera solo

Cada cambio hace `pg_notify` dentro de su transacción; la API escucha con `LISTEN`, y los reparte a los navegadores por **eventos del servidor (SSE)**. Los avisos no llevan datos, solo dicen «algo cambió»: el panel vuelve a pedir lo que muestra. Si se pierde uno, el siguiente (o la reconexión, que siempre recarga todo) lo arregla.

Dos detalles que se aprenden con el uso. nginx tiene que servir esa respuesta sin búfer (`proxy_buffering off`), o los avisos llegan en racimos. Y con HTTP/1.1 el navegador permite **seis conexiones por servidor**: la séptima pestaña del panel se quedaba en «Cargando…», esperando un lugar. Me di cuenta al tomar las capturas del README con un navegador que recorría pantallas seguidas. Ahora una pestaña oculta más de un minuto suelta su conexión y la reabre al volver a verse.

<figure>
  <img src="{{ '/assets/img/blog/cronista/formulario.webp' | relative_url }}" alt="Formulario de una tarea: la programación con una expresión cron, atajos y las próximas cinco ocurrencias, y los reintentos con la espera de cada uno, entre 0 ms y 5 s después del primer fallo." width="780" height="788" loading="lazy">
  <figcaption>El formulario enseña lo que va a pasar: las próximas ocurrencias del cron (en su zona horaria) y la espera de cada reintento, con el rango del jitter.</figcaption>
</figure>

## Pruebas

El backend tiene 388 pruebas unitarias y 191 de integración, y el panel, 281. Las que más valen son las de integración, contra un PostgreSQL 18 real y desechable (Testcontainers): planificadores que compiten por la misma ocurrencia, trabajadores que reclaman en paralelo, un arrendamiento vencido que se recupera, un «zombi» al que se le impide escribir, un trabajador que muere a media ejecución, el apagado ordenado y el flujo completo de reintentos adelantando el reloj. Además, una **prueba de humo** corre en la CI con los cinco contenedores y a través de nginx: crea una tarea que falla dos veces, comprueba que se reintentó, que la guardia corta la dirección de metadatos, que el aviso del trabajador llega por la base, la API y nginx hasta el cliente, y que nginx pone las cabeceras y los límites.

## Lo que dejé fuera

No tiene cuentas ni roles, ni dependencias entre tareas, ni avisos cuando algo falla; un traslape se omite o se permite, pero no se encola. El código, el plan por fases y cómo correrlo con `docker compose up -d --build --wait` están en [el repositorio](https://github.com/RafaelLeonTorres/cronista).
