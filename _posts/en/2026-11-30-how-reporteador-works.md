---
title: "How Reporteador works: PDF and Excel reports with .NET 11, Angular 22, and PostgreSQL"
seo_title: "How Reporteador works: PDF and Excel in .NET"
description: "PDF and Excel reports from a single engine: SQL that can't be injected, percentages never averaged, SUBTOTAL formulas, and native charts."
lang: en
locale: en_US
ref: como-funciona-reporteador
date: 2026-11-30 08:00:00 -0600
permalink: /en/blog/how-reporteador-works/
image: /assets/img/blog/reporteador/og-en.png
tags: [.NET, Angular, PostgreSQL, Docker, Excel, PDF]
repo: https://github.com/RafaelLeonTorres/reporteador
---

[Reporteador](https://github.com/RafaelLeonTorres/reporteador) lets you design a report over a distributor's sales (which columns, which filters, how to group, which chart), see it on screen and download it as **PDF** or **Excel**. The data is made up, but the problem is the one every business system has: the file must say exactly what the screen says, subtotals must add up, and the Excel file must be something you can keep working with. It's a portfolio project, so instead of listing features, this post explains how it's built and why I made each decision. The app's interface and the code are in Spanish.

<figure class="demo">
  <video controls muted playsinline preload="none" width="1200" height="750" aria-label="Reporteador demo video" poster="{{ '/assets/video/reporteador.webp' | relative_url }}">
    <source src="{{ '/assets/video/reporteador.webm' | relative_url }}" type="video/webm">
    <source src="{{ '/assets/video/reporteador.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption>A silent walkthrough (the interface is in Spanish): the sample report of sales by region and category, with its chart and subtotals; the chart switches to a donut by category without reloading, and the PDF downloads with the same content you see on screen.</figcaption>
</figure>

## What it does

- **Four data sources:** sales (one row per order line), orders, products and customers, from January 2025 to November 2026.
- **Design:** up to 12 columns, 8 filters and 3 grouping levels; sum, average, minimum, maximum, count and weighted percentages; detail or summary mode; bar, line or donut chart; Letter, A4 or Legal paper.
- A **preview** that refreshes on its own, with errors shown next to the filter that caused them.
- **PDF and Excel** with the same information, plus seven sample reports so you don't start from a blank page.

<figure>
  <img src="{{ '/assets/img/blog/reporteador/disenador.webp' | relative_url }}" alt="Reporteador's designer: the report's data and columns on the left; on the right, the preview with a bar chart of sales by region and a table with subtotals." width="780" height="637" loading="lazy">
  <figcaption>The designer: settings on the left, preview on the right.</figcaption>
</figure>

## Three containers and a single origin

Everything runs with Docker Compose, as in [Comprobante]({{ '/en/blog/how-comprobante-works/' | relative_url }}) and [Mediateca]({{ '/en/blog/how-mediateca-works/' | relative_url }}):

```text
Browser (Angular 22)
    |   pages and /api
    v
web: nginx with the Angular build
    |   /api
    v
api: ASP.NET Core 11  ---->  db: PostgreSQL 18 (fictitious sales)
```

The database is seeded at startup with **deterministic** data: a generator with a fixed seed makes up 11,729 orders and 46,230 order lines, with seasons, cancelled orders and customers who stop buying, and loads them with binary `COPY` in about 2 seconds. Because the rows are always the same, tests can compare against known totals.

## One definition, one query, one pass

What travels from the browser to the API is a **definition**, not data:

```json
{
  "titulo": "Ventas por región y categoría",
  "origen": "ventas",
  "modo": "resumen",
  "grupos": [{ "campo": "region" }, { "campo": "categoria" }],
  "columnas": [
    { "campo": "total", "agregacion": "suma" },
    { "campo": "margen", "agregacion": "ponderado" }
  ],
  "filtros": [{ "campo": "estatus", "operador": "noEnLista", "valores": ["Cancelado"] }]
}
```

The API checks it against a field catalog, builds the SQL, runs it and feeds the rows to an **engine** that walks them exactly once: it opens and closes groups, accumulates subtotals, collects the chart data and notifies an output. The preview, the PDF and the Excel file are three implementations of the same interface:

```csharp
public interface IEscritorDeReporte
{
    void Comenzar(EstructuraDeReporte estructura);

    void AbrirGrupo(Grupo grupo);

    void Renglon(IReadOnlyList<object?> valores);

    void CerrarGrupo(Grupo grupo, Totales totales);

    void Terminar(Totales total, DatosDeGrafica? grafica);
}
```

(`Comenzar` is *start*, `AbrirGrupo` *open group*, `Renglon` *row*, `CerrarGrupo` *close group* and `Terminar` *finish*.) No output adds anything up on its own, so they can't disagree. And since the engine is a class with no dependencies, it's tested with in-memory rows, no database needed.

## SQL that can't be injected

A report designer is, at heart, a SQL generator, and that's where the risk lives. The rule is simple: column and view names come **only** from the app's catalog, and whatever a person types travels as a parameter.

```csharp
var condicion = filtro.Operador switch
{
    Operador.Igual => $"{columna} = {Parametro(filtro.Valores[0])}",
    Operador.Contiene => $"{columna} ILIKE {Parametro("%" + Escapar(filtro.Valores[0]) + "%")} ESCAPE '\\'",
    // ... and so on for each operator
    Operador.Entre => $"{columna} >= {Parametro(filtro.Valores[0])} AND {columna} <= {Parametro(filtro.Valores[1])}",
    _ => throw new InvalidOperationException($"Operador desconocido: {filtro.Operador}"),
};
```

`Escapar` makes `%` and `_` match as plain text: filtering by "50%" doesn't match just anything. On top of that, every query runs in a `READ ONLY` transaction with `statement_timeout`: if something slipped through, it couldn't change data or keep the database busy. Some tests send `'; DELETE FROM partidas; --` and check that nothing happens.

## Percentages are never averaged

This is the classic reporting bug. If a category sold 10 pesos at a 50% margin and 90 pesos at 10%, its margin isn't 30%: it's (5 + 9) / 100 = **14%**. So each measure keeps its partial values, not its result, and groups merge without losing precision:

```csharp
public object? Resultado(Agregacion agregacion) => agregacion switch
{
    Agregacion.Suma => _cuenta == 0 ? null : _suma,
    Agregacion.Promedio => _cuenta == 0 ? null : _suma / _cuenta,
    Agregacion.Minimo => _minimo,
    Agregacion.Maximo => _maximo,
    Agregacion.Conteo => (decimal)_cuenta,
    Agregacion.Ponderado => !_conCociente || _denominador == 0 ? null : _numerador / _denominador,
    _ => null,
};
```

The same goes for averages (they come from the rows, not from the subgroups' averages) and for a chart's "Others" slice, which merges the accumulators rather than the values. In summary mode, PostgreSQL does the heavy lifting with `GROUP BY` and returns sum, count, minimum and maximum; the engine only combines them.

## An Excel file you can keep working with

The workbook is written with the **Open XML SDK**, streaming, rather than with a higher-level library, to stay in control of two things: formulas and **native** charts.

Subtotals are `SUBTOTAL` formulas, which have a very handy property: they ignore nested subtotals. The grand total can be computed over the whole block and still adds up if someone edits or filters the data. Not every aggregation can be written as a formula: in a summary the rows are already aggregated, so a count must be **summed** and an average goes in as a value.

```csharp
int? funcion = (Resumen, agregacion) switch
{
    (true, Agregacion.Suma or Agregacion.Conteo) => 9,
    (true, Agregacion.Promedio) => null,
    (false, Agregacion.Suma) => 9,
    (false, Agregacion.Promedio) => 1,
    (_, Agregacion.Minimo) => 5,
    (_, Agregacion.Maximo) => 4,
    // COUNTA would also count the group headers, which sit in the first column.
    (false, Agregacion.Conteo) when columna.Campo.Tipo == TipoDato.Texto => indice == 0 ? null : 3,
    (false, Agregacion.Conteo) => 2,
    _ => null,
};
```

Each formula also stores its computed value, for viewers that don't recalculate. The workbook comes with an outline to collapse groups, a frozen header, autofilter, print setup and a sheet whose chart points at its cells.

<figure>
  <img src="{{ '/assets/img/blog/reporteador/excel.webp' | relative_url }}" alt="The workbook in Excel: title and filters, a purple header with filter buttons, groups by region, categories with amounts and margins, and bold subtotal rows." width="560" height="584" loading="lazy">
  <figcaption>The workbook open in Excel, with its autofilter and subtotals.</figcaption>
</figure>

<figure>
  <img src="{{ '/assets/img/blog/reporteador/excel-grafica.webp' | relative_url }}" alt="Excel bar chart of total sales by region, from Centro to Sureste, with their values." width="780" height="351" loading="lazy">
  <figcaption>The chart is an Excel chart (DrawingML): you can change its type and style.</figcaption>
</figure>

Three things I learned by checking it in real Excel:

- Text starting with `=` stored as a string in the cell does **not** run. A customer named `=HYPERLINK(...)` shows up as is.
- The autofilter buttons covered the right-aligned titles ("To▼" instead of "Total"): an indent fixed it.
- The SDK's validator said "0 errors" from the start, but what really convinces is opening all seven samples in Excel, with no repairs, and checking that it recalculates the same numbers the engine did.

## The PDF, and how much accessibility weighs

The PDF is drawn with **QuestPDF**: a table header that repeats, groups, subtotals, "Page X of Y", a vector chart (hand-made SVG) and embedded fonts, so it looks the same on Windows and inside the container.

<figure>
  <img src="{{ '/assets/img/blog/reporteador/pdf.webp' | relative_url }}" alt="First page of the PDF: the title Ventas por región y categoría, the applied filters, a bar chart and a table with regional subtotals and a grand total." width="560" height="725" loading="lazy">
  <figcaption>The PDF of the same report: it says what the screen said.</figcaption>
</figure>

QuestPDF can tag it for screen readers (PDF/UA). When I measured, a 4,000-row listing weighed **9.3 MB tagged and 0.8 MB untagged**, because every cell gets its own annotation. The decision: tag reports of up to 1,000 rows (the ones people read) and leave long listings untagged (the ones people archive). It's a trade-off, and it's documented.

## Angular 22: the definition is the state

The frontend is zoneless Angular 22 with signals and Angular Material. The designer revolves around a single signal: the definition. Each panel receives it as a `model()` and hands back a new one, computed by pure functions that keep the report consistent (remove the group the chart was using, and the chart moves to another group).

The preview is an `httpResource` that follows the definition after a 400 ms pause, and drops stale responses.

One bug worth telling: at first each panel received the definition as an `input()` and emitted changes. If two fields changed before Angular re-rendered, the second one started from the old definition and wiped the first. Typing doesn't trigger it; browser autofill could. `model()` updates the value in the panel immediately, and a test now fills both dates of a filter at once.

## Security and limits

The API bounds everything that could grow: the definition (32 KB), the rows of each file (5,000 for PDF and 100,000 for Excel, counted before generating), concurrent exports (4, with no queue) and requests per IP. nginx adds its own limits and security headers with a `Content-Security-Policy` that only allows the app's own resources. Logs never keep filters or bodies.

## Tests and CI

- **Unit (xUnit):** 106 tests of the engine, the SQL, validation, es-MX formatting, the fictitious data, the Excel file (with `OpenXmlValidator` and ClosedXML as an independent reader) and the PDF (read with PdfPig).
- **Integration (Testcontainers):** 44 tests against a real PostgreSQL; preview totals are compared with direct SQL.
- **Frontend (Vitest):** 65 tests of the definition rules and the components.

GitHub Actions runs everything on every pull request and also starts the three containers to check that the PDF and Excel come out, and nginx's headers and limits.

## Try it

All you need is Docker. From the repository folder, `docker compose up -d --build --wait` starts the three containers and the app is at `http://localhost:8082`. Nothing to configure. The API can be explored with Scalar at `/api/scalar`.

## What's next

Left out on purpose: uploading your own CSV or Excel as a source, server-side saved reports with users and scheduled delivery, and pivot tables.

The code is at [github.com/RafaelLeonTorres/reporteador](https://github.com/RafaelLeonTorres/reporteador).

*The data in the screenshots is fictitious: the distributor, its customers and its sales don't exist.*
