---
title: "Cómo funciona Reporteador: reportes en PDF y Excel con .NET 11, Angular 22 y PostgreSQL"
seo_title: "Cómo funciona Reporteador: PDF y Excel en .NET"
description: "Reportes en PDF y Excel desde un mismo motor: SQL que no se puede inyectar, porcentajes que no se promedian, fórmulas SUBTOTAL y gráficas nativas."
lang: es
locale: es_MX
ref: como-funciona-reporteador
date: 2026-11-30 08:00:00 -0600
permalink: /blog/como-funciona-reporteador/
image: /assets/img/blog/reporteador/og-es.png
tags: [.NET, Angular, PostgreSQL, Docker, Excel, PDF]
repo: https://github.com/RafaelLeonTorres/reporteador
---

[Reporteador](https://github.com/RafaelLeonTorres/reporteador) deja diseñar un reporte sobre las ventas de una distribuidora (qué columnas, qué filtros, cómo agrupar, qué gráfica), verlo en pantalla y descargarlo en **PDF** o en **Excel**. Los datos son inventados, pero el problema es el de cualquier sistema de oficina: que el archivo diga exactamente lo mismo que la pantalla, que los subtotales cuadren y que el Excel sirva para seguir trabajando. Es un proyecto de portafolio, así que en este post, más que listar funciones, cuento cómo está armado y por qué tomé cada decisión.

<figure class="demo">
  <video controls muted playsinline preload="none" width="1200" height="750" aria-label="Video de demostración de Reporteador" poster="{{ '/assets/video/reporteador.webp' | relative_url }}">
    <source src="{{ '/assets/video/reporteador.webm' | relative_url }}" type="video/webm">
    <source src="{{ '/assets/video/reporteador.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption>Recorrido sin audio: el ejemplo de ventas por región y categoría, con su gráfica y sus subtotales; la gráfica cambia a dona y a categorías sin recargar, y el PDF se descarga con lo mismo que se ve en pantalla.</figcaption>
</figure>

## Qué hace

- **Cuatro orígenes:** ventas (un renglón por partida), pedidos, productos y clientes, de enero de 2025 a noviembre de 2026.
- **Diseñar:** hasta 12 columnas, 8 filtros y 3 niveles de grupo; suma, promedio, mínimo, máximo, conteo y porcentajes ponderados; modo detalle o resumen; gráfica de barras, líneas o dona; carta, A4 u oficio.
- **Vista previa** que se actualiza sola, con los errores junto al filtro que los causa.
- **PDF y Excel** con la misma información, y siete reportes de ejemplo para no empezar en blanco.

<figure>
  <img src="{{ '/assets/img/blog/reporteador/disenador.webp' | relative_url }}" alt="Diseñador de Reporteador: a la izquierda los datos y las columnas del reporte; a la derecha la vista previa con una gráfica de barras de ventas por región y una tabla con subtotales." width="780" height="637" loading="lazy">
  <figcaption>El diseñador: la configuración a la izquierda y la vista previa a la derecha.</figcaption>
</figure>

## Tres contenedores y un solo origen

Todo corre con Docker Compose, igual que en [Comprobante]({{ '/blog/como-funciona-comprobante/' | relative_url }}) y [Mediateca]({{ '/blog/como-funciona-mediateca/' | relative_url }}):

```text
Navegador (Angular 22)
    |   páginas y /api
    v
web: nginx con el build de Angular
    |   /api
    v
api: ASP.NET Core 11  ---->  db: PostgreSQL 18 (ventas ficticias)
```

La base se siembra al arrancar con datos **deterministas**: un generador con semilla fija inventa 11,729 pedidos y 46,230 partidas, con temporadas, pedidos cancelados y clientes que dejan de comprar, y los carga con `COPY` binario en unos 2 segundos. Que siempre salgan las mismas filas deja que las pruebas comparen contra totales conocidos.

## Una definición, una consulta, una pasada

Lo que viaja del navegador a la API es una **definición**, no datos:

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

La API la revisa contra un catálogo de campos, arma el SQL, lo ejecuta y pasa los renglones por un **motor** que los recorre una sola vez: abre y cierra grupos, acumula subtotales, junta los datos de la gráfica y avisa a una salida. La vista previa, el PDF y el Excel son tres implementaciones de la misma interfaz:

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

Ninguna salida suma nada por su cuenta, así que no pueden discrepar. Y como el motor es una clase sin dependencias, se prueba con renglones en memoria, sin base de datos.

## SQL que no se puede inyectar

Un diseñador de reportes es, en el fondo, un generador de SQL, y ahí está el riesgo. La regla es simple: los nombres de columnas y vistas salen **solo** del catálogo de la app, y lo que escribe una persona viaja como parámetro.

```csharp
var condicion = filtro.Operador switch
{
    Operador.Igual => $"{columna} = {Parametro(filtro.Valores[0])}",
    Operador.Contiene => $"{columna} ILIKE {Parametro("%" + Escapar(filtro.Valores[0]) + "%")} ESCAPE '\\'",
    // ... y así con cada operador
    Operador.Entre => $"{columna} >= {Parametro(filtro.Valores[0])} AND {columna} <= {Parametro(filtro.Valores[1])}",
    _ => throw new InvalidOperationException($"Operador desconocido: {filtro.Operador}"),
};
```

`Escapar` hace que `%` y `_` se busquen como texto: filtrar por "50%" no encuentra cualquier cosa. Además, cada consulta corre en una transacción `READ ONLY` con `statement_timeout`: si algo se escapara, no podría cambiar datos ni dejar la base ocupada. Hay pruebas que mandan `'; DELETE FROM partidas; --` y comprueban que no pasa nada.

## Los porcentajes no se promedian

Este es el error clásico de un reporte. Si una categoría vendió 10 pesos con 50 % de margen y 90 pesos con 10 %, su margen no es 30 %: es (5 + 9) / 100 = **14 %**. Por eso cada medida guarda sus parciales, no su resultado, y los grupos se juntan sin perder precisión:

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

Lo mismo con los promedios (salen de los renglones, no de los promedios de los subgrupos) y con la categoría "Otros" de una gráfica, que junta los acumuladores y no los valores. En modo resumen, PostgreSQL hace el trabajo pesado con `GROUP BY` y devuelve suma, cuenta, mínimo y máximo; el motor solo los combina.

## Un Excel para seguir trabajando

El libro se escribe con el **Open XML SDK**, en flujo, y no con una librería de más alto nivel, para tener control de dos cosas: las fórmulas y las gráficas **nativas**.

Los subtotales son fórmulas `SUBTOTAL`, que tienen una propiedad muy útil: ignoran los subtotales anidados. El total general se puede calcular sobre todo el bloque y sigue cuadrando si alguien edita o filtra los datos. No toda agregación se puede escribir como fórmula: en un resumen los renglones ya vienen agregados, así que un conteo se **suma** y un promedio va como valor.

```csharp
int? funcion = (Resumen, agregacion) switch
{
    (true, Agregacion.Suma or Agregacion.Conteo) => 9,
    (true, Agregacion.Promedio) => null,
    (false, Agregacion.Suma) => 9,
    (false, Agregacion.Promedio) => 1,
    (_, Agregacion.Minimo) => 5,
    (_, Agregacion.Maximo) => 4,
    // COUNTA contaría también los encabezados de grupo, que están en la primera columna.
    (false, Agregacion.Conteo) when columna.Campo.Tipo == TipoDato.Texto => indice == 0 ? null : 3,
    (false, Agregacion.Conteo) => 2,
    _ => null,
};
```

Cada fórmula lleva además su valor calculado, para los visores que no recalculan. El libro trae esquema para contraer los grupos, encabezado fijo, filtro automático, la hoja lista para imprimir y una hoja con la gráfica apuntando a sus celdas.

<figure>
  <img src="{{ '/assets/img/blog/reporteador/excel.webp' | relative_url }}" alt="El libro en Excel: título y filtros, encabezado morado con botones de filtro, grupos por región, categorías con importes y márgenes, y renglones de subtotal en negritas." width="560" height="584" loading="lazy">
  <figcaption>El libro abierto en Excel, con su filtro automático y sus subtotales.</figcaption>
</figure>

<figure>
  <img src="{{ '/assets/img/blog/reporteador/excel-grafica.webp' | relative_url }}" alt="Gráfica de barras de Excel con el total de ventas por región, de Centro a Sureste, con sus valores." width="780" height="351" loading="lazy">
  <figcaption>La gráfica es de Excel (DrawingML): se puede cambiar de tipo y estilo.</figcaption>
</figure>

Tres cosas que aprendí al revisarlo en Excel de verdad:

- Un texto que empieza con `=` escrito como cadena en la celda **no** se ejecuta. Un cliente llamado `=HYPERLINK(...)` se ve tal cual.
- Los botones del filtro automático tapaban los títulos alineados a la derecha ("To▼" en lugar de "Total"): se arregló con una sangría.
- El validador del SDK dijo "0 errores" desde el principio, pero lo que convence es abrir los siete ejemplos en Excel, sin reparaciones, y comparar que recalcule lo mismo que el motor.

## El PDF, y cuánto pesa la accesibilidad

El PDF se dibuja con **QuestPDF**: encabezado de tabla que se repite, grupos, subtotales, "Página X de Y", la gráfica en vector (SVG propio) y las fuentes incrustadas, para que salga igual en Windows y en el contenedor.

<figure>
  <img src="{{ '/assets/img/blog/reporteador/pdf.webp' | relative_url }}" alt="Primera hoja del PDF: título Ventas por región y categoría, filtros aplicados, gráfica de barras y tabla con subtotales por región y total general." width="560" height="725" loading="lazy">
  <figcaption>El PDF del mismo reporte: lo que dice es lo que decía la pantalla.</figcaption>
</figure>

QuestPDF puede etiquetarlo para lectores de pantalla (PDF/UA). Al medir, un listado de 4,000 renglones pesaba **9.3 MB con etiquetas y 0.8 MB sin ellas**, porque cada celda lleva su propia anotación. La decisión: etiquetar los reportes de hasta 1,000 renglones (los que se leen) y dejar sin etiquetas los listados largos (los que se archivan). Es un intercambio, y está documentado.

## Angular 22: la definición es el estado

El frontend es Angular 22 sin Zone.js, con signals y Angular Material. La pantalla del diseñador gira alrededor de una sola señal: la definición. Cada panel la recibe como `model()` y devuelve una nueva, calculada por funciones puras que mantienen el reporte coherente (si quitas el grupo que usaba la gráfica, la gráfica pasa a otro grupo).

La vista previa es un `httpResource` que sigue a la definición con una pausa de 400 ms, y descarta las respuestas viejas.

Un error que vale la pena contar: al principio cada panel recibía la definición como `input()` y emitía los cambios. Si dos campos cambiaban antes de que Angular volviera a pintar, el segundo partía de la definición vieja y borraba al primero. Con el teclado no pasa; con el autocompletado del navegador, sí podía. `model()` actualiza el valor en el panel al instante, y ahora hay una prueba que escribe las dos fechas de un filtro de golpe.

## Seguridad y límites

La API acota todo lo que puede crecer: la definición (32 KB), los renglones de cada archivo (5,000 en PDF y 100,000 en Excel, y se cuentan antes de generar), las exportaciones simultáneas (4, sin fila de espera) y las solicitudes por IP. nginx agrega sus límites y las cabeceras de seguridad con una `Content-Security-Policy` que solo admite recursos de la propia app. Los registros no guardan filtros ni cuerpos.

## Pruebas y CI

- **Unitarias (xUnit):** 106 pruebas del motor, el SQL, la validación, el formato en es-MX, los datos ficticios, el Excel (con `OpenXmlValidator` y ClosedXML como lector independiente) y el PDF (leído con PdfPig).
- **Integración (Testcontainers):** 44 pruebas contra un PostgreSQL real; los totales de la vista previa se comparan con SQL directo.
- **Frontend (Vitest):** 65 pruebas de las reglas de la definición y de los componentes.

GitHub Actions corre todo en cada pull request y, además, levanta los tres contenedores y comprueba que salgan el PDF y el Excel, y las cabeceras y límites de nginx.

## Cómo probarlo

Solo hace falta Docker. Desde la carpeta del repositorio, `docker compose up -d --build --wait` levanta los tres contenedores y la app queda en `http://localhost:8082`. No hay nada que configurar. La API se explora con Scalar en `/api/scalar`.

## Lo que sigue

Quedaron fuera a propósito: subir un CSV o Excel propio como origen, reportes guardados en el servidor con usuarios y envío programado, y tablas cruzadas.

El código está en [github.com/RafaelLeonTorres/reporteador](https://github.com/RafaelLeonTorres/reporteador).

*Los datos de las capturas son ficticios: la distribuidora, sus clientes y sus ventas no existen.*
