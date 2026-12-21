# Sitio personal de Rafael León

Sitio en español e inglés hecho con [Jekyll](https://jekyllrb.com/) y publicado en GitHub Pages:
<https://rafaelleontorres.github.io/mi-sitio2/>

Qué hay: el portafolio, el blog, el laboratorio (simuladores y retos de C#, SQL Server y PostgreSQL que corren en el navegador), los cursos interactivos de C#, SQL Server, PostgreSQL y Angular, el simulador de preguntas de entrevista y el CV en PDF.

## Dónde se edita cada cosa

| Quiero cambiar… | Archivo |
|---|---|
| Textos de la interfaz, "Sobre mí", botones y títulos de sección (ES y EN) | `_data/ui.yml` |
| Experiencia laboral | `_data/experience.yml` |
| Habilidades | `_data/skills.yml` |
| Formación y cursos | `_data/education.yml` |
| Proyectos del portafolio | `_data/projects.yml` |
| Videos de demostración de los proyectos: los guiones y el grabador | `scripts/videos/` (los videos quedan en `assets/video/`) |
| Entrevista: preguntas, temas con sus enlaces para repasar y textos (ES y EN) | `_data/interview/` (`questions/<tema>.yml`, `topics.yml` y `ui.yml`) |
| Entrevista: la página, sus estilos y el simulador | `_layouts/interview.html`, `_includes/interview/`, `assets/css/interview.css`, `labs/quiz/`, `entrevista/` y `en/interview/` |
| Correo, redes y rutas de los CV | `_data/profile.yml` |
| El bloque de código del inicio | `_includes/record-es.html` y `_includes/record-en.html` |
| Estilos (colores, tipografía, tema oscuro) | `assets/css/main.css` |
| Fuentes del sitio (Atkinson Hyperlegible Next y Mono) y su licencia | `assets/fonts/` (sus `@font-face`, al principio de `assets/css/main.css`) |
| Feeds Atom de las publicaciones, uno por idioma | `feed.xml`, `en/feed.xml` y `_includes/atom.xml` |
| Menú móvil, tema, botón "Copiar" | `assets/js/main.js` |
| CV en español e inglés | `latex/es/` y `latex/en/` (mismos nombres de archivo en los dos idiomas) |
| Cartas de presentación | `latex/carta-es.tex` y `latex/carta-en.tex` |
| Diseño del CV y de las cartas | `latex/yaac-rl.cls` |
| Demos del laboratorio (TypeScript) | `labs/` (cada demo en `labs/<demo>/main.ts`) |
| Compilación del laboratorio y su presupuesto de tamaño | `scripts/build-labs.mjs` y `scripts/budget.mjs` |
| Plan del laboratorio | `PLAN.md` |
| Plan de los ajustes de la auditoría de diciembre de 2026 | `PLAN-AJUSTES.md` |
| Plan del curso interactivo de C# | `PLAN-CURSO.md` |
| Planes de los cursos de PostgreSQL (publicado completo), SQL Server (publicado, con módulos por venir) y Angular (completo) | `PLAN-CURSO-POSTGRESQL.md`, `PLAN-CURSO-SQLSERVER.md` y `PLAN-CURSO-ANGULAR.md` |
| Textos del laboratorio: índice y piezas compartidas (ES y EN) | `_data/labs/ui.yml` |
| Arquitecturas del simulador: piezas, conexiones, recorrido y textos (ES y EN) | `_data/labs/architecture/` (un archivo por arquitectura) |
| Código de ejemplo de cada pieza de una arquitectura | `_includes/labs/code/architecture/` |
| Comparativa de las arquitecturas | `_data/labs/architecture_comparison.yml` |
| API REST del simulador: catálogo, operaciones, mensajes y textos de la consola (ES y EN) | `_data/labs/rest-api.yml` |
| Código C# de la API: cada endpoint, el pipeline y el modelo | `_includes/labs/code/rest-api/` |
| Laboratorio SQL: escenarios, controles, notas de "Por qué cambia" y textos de la interfaz (ES y EN) | `_data/labs/sql.yml` |
| SQL inicial de cada escenario y el código de EF Core | `_includes/labs/code/sql/` |
| Retos de C# y de SQL: enunciado, casos, pistas, solución y explicación (ES y EN) | `_data/labs/challenges/` (un archivo por reto) |
| Motor de los retos de C# (Roslyn en .NET para WebAssembly), su arnés y sus pruebas | `dotnet/challenges/`: `Core`, `Engine` y `Tests` |
| Tablas que comparten los retos y los generadores de filas | `_data/labs/challenge-datasets.yml` |
| Textos de los retos (catálogo, editor, resultados, playgrounds, modo entrevista y mensajes del motor de C#, ES y EN) y el orden del catálogo | `_data/labs/challenge-ui.yml` |
| Páginas de cada reto (las genera `npm run pages`) | `scripts/challenge-pages.mjs`, que escribe en `laboratorio/retos/` y `en/lab/challenges/` |
| Estilos del laboratorio | `assets/css/labs.css` |
| Curso: temario de cada curso (módulos, lecciones y las que vienen en `planned`, ES y EN) | `_data/course/catalog.yml` (una clave por curso: `csharp`, `sqlserver`, `postgresql`, `angular`) |
| Curso: el cierre de cada módulo (retos del laboratorio y publicaciones del blog sobre el tema) | `practice` de cada módulo en `_data/course/catalog.yml` y `_includes/course/practice.html` |
| Curso: una lección con sus pasos, código, revisiones y textos (ES y EN) | `_data/course/<curso>/<módulo>/<lección>.yml` (`csharp/`, `sqlserver/`, `postgresql/`, `angular/`) |
| Curso: textos de la interfaz (los comunes y los de cada motor, ES y EN) y explicaciones de errores | `_data/course/ui.yml`, `_data/course/ui-<motor>.yml` (`ui-csharp.yml`: la terminal, la entrada y las etiquetas de sintaxis; `ui-sql.yml`: el nivel de cada paso y las salidas capturadas; `ui-angular.yml`: la vista previa, las revisiones, las reglas y sus etiquetas) y `_data/course/<curso>/errors.yml` (`csharp/errors.yml`, por código del compilador; `sqlserver/errors.yml`, por número de error; `postgresql/errors.yml`, por código SQLSTATE; `angular/errors.yml`, por código `NG` o `TS`) |
| Curso: páginas de cada lección (las genera `npm run pages:course`) | `scripts/course-pages.mjs`, que escribe en `curso/<curso>/` y `en/course/<curso>/` por cada curso publicado o en vista previa de `courses.yml` |
| La lista de cursos: los publicados, los que están en vista previa y los que salen como "Próximamente" (el menú, la portada y el índice la recorren) | `_data/course/courses.yml` |
| Curso: el índice de cursos, el temario y la página de una lección | `_includes/course/` y `_layouts/course.html` |
| Curso: estilos y TypeScript de la lección, del temario y del avance (exportar, importar y borrar) | `assets/css/course.css` (y `results.css` en los cursos de SQL) y `labs/course/` (el núcleo de la lección; en `labs/course/engines/`, un adaptador por motor: `csharp.ts`, `sql.ts` y la carpeta `angular/`) |
| Curso de Angular: la compilación con el compilador real (AOT) y la comparación del transformador | `tools/angular-aot/` (paquete aparte, con su `package.json`) |
| Curso de SQL Server: las capturas de los pasos capturados y la verificación de soluciones y ejemplos contra un SQL Server de verdad | `scripts/sqlserver-capture.mjs`, `scripts/sqlserver-client.mjs`, `scripts/sqlserver-lessons.test.ts` y el ejecutor `dotnet/sqlserver/Runner` (necesitan `MSSQL_CONNECTION`) |

Cada entrada de los archivos de `_data` tiene una parte `es` y otra `en`. Si cambias tu experiencia, actualiza también el CV en `latex/` para que digan lo mismo.

## Cómo agregar una publicación

1. Crea `_posts/es/AAAA-MM-DD-slug.md` y `_posts/en/AAAA-MM-DD-slug.md`.
2. Usa el mismo `ref` en ambos para que el botón de idioma enlace una versión con la otra.
3. Front matter de ejemplo:

```yaml
---
title: "Título del post"
seo_title: "Título corto"   # opcional: el del buscador, si title no cabe (ver abajo)
description: "Resumen de una o dos líneas."   # 155 caracteres o menos
lang: es            # en para la versión en inglés
locale: es_MX       # en_US para la versión en inglés
ref: mi-post        # igual en ambas versiones
date: 2026-11-16 10:00:00 -0600
permalink: /blog/mi-post/      # /en/blog/my-post/ en inglés
tags: [C#, .NET]
repo: https://github.com/RafaelLeonTorres/mi-repo   # opcional: agrega el botón "Código en GitHub"
image: /assets/img/blog/mi-post/og-es.png   # opcional: la imagen al compartir (1200 × 630)
related: [otro-post, uno-mas]                # opcional: refs que van primero en "Sigue leyendo"
last_modified_at: 2026-12-03 10:00:00 -0600  # opcional: si lo cambiaste a fondo; sale "Actualizado el ..."
---
```

- **Título en el buscador.** Google corta el título cerca de los 60 caracteres, y el sitio le agrega " | Rafael León" (14). Si `title` es más largo, pon en `seo_title` una versión corta: la página sigue mostrando `title` en su encabezado.
- **Descripción.** Es el resumen del buscador y de las redes, y el texto bajo el título; más de 155 caracteres se corta.
- **Imagen al compartir.** Sin `image`, usa la tarjeta general del sitio (`og-es.png` u `og-en.png`). Los artículos de proyecto tienen la suya, que se dibuja con `npm run og` desde `_data/projects.yml` (ver [Proyectos](#proyectos)).
- **Títulos en inglés:** en minúscula de oración ("How Cronista works: …") y con coma de Oxford.
- **Lo que arma la plantilla sola:** el índice plegable, si el artículo tiene cinco secciones (`##`) o más; "Sigue leyendo", con los de `related` primero y después los que comparten más etiquetas; y la caja final con el CV, el correo y LinkedIn.

Escribe el contenido en Markdown. Los bloques de código con ```` ```csharp ```` se resaltan solos y los genéricos (`List<T>`) se muestran correctamente. Evita escribir `{{` o `{%` fuera de un bloque `{% raw %}`, porque Jekyll los interpreta como Liquid.

Las imágenes van en `assets/img/blog/<slug>/`, en WebP. En el post se ponen dentro de un `<figure>` con su `<figcaption>`, con `width` y `height` para que la página no salte al cargar, y con la ruta en `relative_url` para que incluya el `baseurl`:

```html
<figure>
  <img src="{{ '/assets/img/blog/mi-post/captura.webp' | relative_url }}" alt="Qué muestra la imagen" width="780" height="440" loading="lazy">
  <figcaption>Pie de la imagen.</figcaption>
</figure>
```

## Proyectos

Los proyectos están en `_data/projects.yml`, en el orden de la portada; el comentario al principio del archivo explica cada campo. Los que no tienen `status` salen en la lista "En camino", solo con su descripción. Cuando uno esté listo:

1. Agrega `status: done`, `url` (el repositorio), `post` (el `ref` de su artículo), `stack`, `image` (WebP de 960 × 600 en `assets/img/proyectos/`) y, en `es` y `en`, `summary`, `tagline` e `image_alt`. Sale como tarjeta, con "Leer el artículo" y "Código"; el primero de la lista sale más grande.
2. Dibuja la imagen para compartir su artículo con `npm run og -- NombreDelProyecto` (necesita Edge o Chrome; si no está en su lugar de siempre, su ruta va en `BROWSER`). Queda en `assets/img/blog/<proyecto>/og-es.png` y `og-en.png`; ponla en `image:` de cada versión del artículo.

En el artículo, `repo` en el front matter agrega el botón "Código en GitHub".

### Video de demostración

El artículo de cada proyecto trae un recorrido en video, sin audio, y el README del proyecto lo tiene en GIF. Los graba `scripts/videos/grabar-demos.mjs` con la app corriendo en Docker: `scripts/videos/grabador.mjs` maneja Edge o Chrome sin ventana por el protocolo DevTools, con un puntero que se ve, y arma con ffmpeg el WebM, el MP4 y el póster en `assets/video/` y, si se le da una carpeta, el GIF. No instala nada: necesita Node 22 o más reciente, el navegador y ffmpeg (si no los encuentra, sus rutas van en `NAVEGADOR` y `FFMPEG`).

```bash
node scripts/videos/grabar-demos.mjs comprobante    # o reporteador, cronista, mediateca o todos
node scripts/videos/grabar-demos.mjs todos /tmp/gif  # además, un GIF por proyecto en /tmp/gif
```

- Cada guion está en `grabar-demos.mjs` y busca los botones y los campos por su texto: si la interfaz cambia, dice qué no encontró. Las direcciones son las de cada `docker-compose.yml` (de 8080 a 8083) y se cambian con `COMPROBANTE_URL`, `REPORTEADOR_URL`, `CRONISTA_URL` o `MEDIATECA_URL`.
- Mediateca pide sesión y contenido libre, así que se graba en una copia aparte: `scripts/videos/mediateca-demo.yml` dice cómo levantarla junto a la tuya y `scripts/videos/preparar-mediateca.mjs` crea sus bibliotecas y baja los metadatos. La cuenta de prueba sale de `MEDIATECA_USUARIO` y `MEDIATECA_CLAVE` y no se guarda.
- El GIF va en `docs/capturas/demo.gif` del repositorio del proyecto, con una nota en su `docs/capturas/LEEME.md`.
- En el artículo, el video va en una figura `demo`, más ancha que el texto (hasta 64rem), con `preload="none"` y su póster. El pie describe lo que pasa en el video: es lo que lee quien no lo puede ver.

```html
<figure class="demo">
  <video controls muted playsinline preload="none" width="1200" height="750" aria-label="Video de demostración de Mi proyecto" poster="{{ '/assets/video/mi-proyecto.webp' | relative_url }}">
    <source src="{{ '/assets/video/mi-proyecto.webm' | relative_url }}" type="video/webm">
    <source src="{{ '/assets/video/mi-proyecto.mp4' | relative_url }}" type="video/mp4">
  </video>
  <figcaption>Recorrido sin audio: lo que se ve, en orden.</figcaption>
</figure>
```

## Ver el sitio en tu computadora

### Dependencias (una sola vez)

1. **Ruby 3.3 con DevKit.** En Windows, en PowerShell:

   ```powershell
   winget install RubyInstallerTeam.RubyWithDevKit.3.3
   ```

   Cierra y vuelve a abrir la terminal (o VS Code) para que reconozca `ruby`.
2. **Bundler y las gemas del sitio**, desde la carpeta del repositorio:

   ```powershell
   gem install bundler
   bundle install
   ```

   `bundle install` instala Jekyll y los mismos plugins que usa GitHub Pages (están en el `Gemfile`). En Linux o macOS instala Ruby 3.x con tu gestor de paquetes y ejecuta los mismos dos comandos.

### Levantar el sitio

Desde la carpeta del repositorio:

```powershell
bundle exec jekyll serve --livereload
```

- Ábrelo en <http://localhost:4000/mi-sitio2/>. Jekyll usa el **puerto 4000** y la ruta `/mi-sitio2/` sale de `baseurl` en `_config.yml`.
- Con `--livereload` el navegador se recarga solo cada vez que guardas un archivo; para eso usa también el puerto 35729.
- Si el puerto 4000 está ocupado: `bundle exec jekyll serve --livereload --port 4001`.
- Los cambios en `_config.yml` necesitan reiniciar el servidor. Para detenerlo, `Ctrl+C`.
- En VS Code también puedes usar *Terminal → Ejecutar tarea… → Sitio: levantar en http://localhost:4000/mi-sitio2/*.

## Laboratorio (demos interactivas)

Las demos del laboratorio están en TypeScript, en `labs/`. esbuild las compila a `assets/js/labs/` y el build copia a `assets/labs/pglite/` el motor de los retos de SQL (PGlite, comprimido con gzip). El motor de los retos de C# es un proyecto de .NET 11 para WebAssembly, con Roslyn, en `dotnet/challenges/`; `npm run csharp` lo publica en `assets/labs/csharp/`. Ninguna de esas carpetas se sube a git: en GitHub las genera el workflow antes de construir el sitio. El plan completo está en `PLAN.md`.

### Cómo está hecho

Cada demo vive en una página con el layout `lab` (`_layouts/lab.html`). El front matter dice qué
demo es con `lab: <demo>` y el layout carga `/assets/js/labs/<demo>.js` como módulo:
`laboratorio/sql/index.html` trae `lab: sql` y carga `assets/js/labs/sql.js`. El layout deja además
en la página los textos de las piezas compartidas (`_data/labs/ui.yml`, en el idioma de la página)
como `<script type="application/json" id="lab-ui">`.

Sin JavaScript la demo se lee entera: las plantillas de `_includes/labs/*.html` arman la página
completa con Liquid a partir de `_data/labs/`. `_includes/labs/sql.html`, por ejemplo, escribe los
datos en `<script type="application/json" id="sql-data">` y dibuja cada escenario con sus dos
consultas, el código de EF Core y las notas; encima trabaja el TypeScript de `labs/sql/` (pestañas,
controles y planes de ejecución). Lee los datos con `readJson` (`labs/shared/i18n.ts`) y los textos
del kit con `kitStrings`, así el TypeScript no tiene textos fijos.

**Textos y datos.** `_data/labs/` tiene lo que muestran las demos. Cada archivo separa lo que no se
traduce (`shared`) de lo que se lee (`es` y `en`):

- `ui.yml`: el índice del laboratorio y el kit de piezas compartidas.
- `sql.yml` y `rest-api.yml`: las demos de rendimiento SQL y de la API REST.
- `architecture_comparison.yml` y `architecture/` (clean, cqrs, layered, microservices, monolith).
- `challenge-datasets.yml`: las tablas que comparten los retos.
- `challenge-ui.yml`: los textos de los retos (catálogo, editor, resultados, playgrounds y entrevista) y el orden del catálogo.
- `challenges/`: un archivo por reto.

`scripts/content-parity.test.ts` revisa que `es` y `en` digan lo mismo en estructura: mismas claves,
listas del mismo largo y ningún texto vacío.

**El código.** Una carpeta por demo en `labs/`, cada una con su `main.ts`: `architecture`,
`rest-api`, `sql`, `challenges`, `course` y `quiz`. Las piezas comunes están en `labs/shared/`:

- `bars.ts`: barras horizontales para comparar valores.
- `copy.ts`: el botón "Copiar" de los bloques de código.
- `csharp-mode.ts`: el resaltado y el autocompletado de C# para CodeMirror.
- `dom.ts`: crea elementos sin plantillas de texto (`h` y `svg`).
- `editor-api.ts`: lo que la página necesita de un editor, cargue o no CodeMirror.
- `editor.ts`: el editor CodeMirror 6 de los retos; se descarga aparte (`import()`).
- `engine.ts`: lo común de los motores vistos desde la página: workers con tiempo límite.
- `format.ts`: números y duraciones en el idioma de la página.
- `gzip.ts`: descomprime los motores `.gz` que GitHub Pages no comprime.
- `highlight.ts`: resaltado de JSON y SQL de lo que generan las demos.
- `i18n.ts`: lee el JSON que Jekyll deja en la página (`readJson`, `kitStrings`).
- `live.ts`: la región aria-live para los lectores de pantalla.
- `range.ts`: un deslizador con su valor anunciado.
- `tabs.ts`: pestañas con el patrón de ARIA.
- `template.ts`: completa las marcas `{n}` y `código` entre comillas invertidas de los textos.

**La compilación.** `scripts/build-labs.mjs` (con `npm run build` y `npm run dev`) compila con
esbuild:

- Cada `labs/<demo>/main.ts` a `assets/js/labs/<demo>.js`, como módulo con chunks compartidos.
- Los workers, que la página carga con `new Worker()`: `labs/challenges/sql/worker.ts` →
  `challenges-worker.js`, `labs/challenges/csharp/worker.ts` → `challenges-csharp-worker.js` y
  `labs/course/engines/angular/worker.ts` → `course-angular-worker.js`.
- Copia PGlite (`pglite.wasm`, `pglite.data`, `initdb.wasm`) comprimido con gzip a
  `assets/labs/pglite/`: GitHub Pages no los comprime y el worker los descomprime.

Nada de eso se sube a git: `.gitignore` excluye `assets/js/labs/` y `assets/labs/`, y en GitHub el
workflow lo genera antes de construir el sitio.

Los tamaños los revisa `scripts/budget.mjs`, comprimidos con gzip; si algo pasa, el build falla:

- 30 kB por demo (lo que se importa con `import()` no cuenta), 200 kB el editor de los retos,
  250 kB su worker de SQL, 20 kB su worker de C# y 6 MB los archivos de PGlite.
- En el curso de Angular: 600 kB la vista previa, 2 MB el worker de TypeScript, 400 kB las bibliotecas de tipos (`ts-lib.json`), 240 kB su editor y 30 kB su adaptador.
- 10 MB el motor de C# publicado (lo revisa `npm run csharp`).

**Los motores.** El SQL corre en PGlite (PostgreSQL a WebAssembly) en un worker de
`labs/challenges/sql/`; el C# es `dotnet/challenges/` (.NET 11 para WebAssembly con Roslyn), que
`npm run csharp` publica en `assets/labs/csharp/`. El curso usa adaptadores en `labs/course/engines/`:

- `sql.ts`: el motor de SQL de los retos, con las tablas del ejercicio y el panel de resultados.
- `csharp.ts`: el motor de C# de los retos, con la entrada simulada (stdin) y la terminal.
- `sql-challenge.ts`: arma el reto de un paso del curso solo con sus datos.
- `angular/`: TypeScript 6 compila los archivos del paso en un worker y la aplicación corre en la
  vista previa.

**Las pruebas.** Los `*.test.ts` viven junto al código en `labs/` y en `scripts/`, y corren con
Vitest (`npm test`). `npm run check` revisa los tipos (TypeScript) y el formato (Prettier).

### Dependencias (una sola vez)

1. **Node.js 24 o más nuevo** (el workflow usa el 24). En Windows, en PowerShell:

   ```powershell
   winget install OpenJS.NodeJS.LTS
   ```

2. **Las dependencias del laboratorio**, desde la carpeta del repositorio:

   ```powershell
   npm install
   ```

   La primera vez crea `package-lock.json`, que sí se sube a git: fija las versiones exactas que instala el workflow con `npm ci`.

3. **El SDK de .NET 11**, para el motor y las pruebas de los retos de C#:

   ```powershell
   winget install Microsoft.DotNet.SDK.11
   ```

### Trabajar en local

Levanta Jekyll como en la sección anterior y, en otra terminal:

```powershell
npm run dev
```

Recompila las demos cada vez que guardas; Jekyll ve el cambio y recarga la página. En VS Code, la tarea *Sitio y laboratorio* abre las dos terminales.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Compila las demos al guardar |
| `npm run build` | Compila como para publicar, copia PGlite, publica el motor de Angular y revisa los presupuestos comprimidos: 30 kB por demo, 200 kB el editor de los retos, 250 kB su worker, 6 MB PGlite y, en el curso de Angular, 600 kB la vista previa, 2 MB el worker de TypeScript, 240 kB su editor y 30 kB su adaptador |
| `npm run angular` | Solo publica el motor de Angular en `assets/labs/angular/`: la vista previa (Angular, RxJS y el arnés), las bibliotecas de TypeScript y el aviso de licencias |
| `npm run angular:check` | Compila con AOT y `strictTemplates` las soluciones y los ejemplos de Angular (antes, una vez, `npm ci --prefix tools/angular-aot`); `npm run angular:check -- módulo/lección` revisa solo esa |
| `npm run pages` | Genera las páginas de los retos a partir de `_data/labs/challenges/`; hace falta al agregar, renombrar o quitar un reto |
| `npm run pages:course` | Genera las páginas de las lecciones del curso a partir de `_data/course/`; hace falta al agregar, renombrar o quitar una lección |
| `npm run csharp` | Publica el motor de C# en `assets/labs/csharp/` (unos 9 MB en gzip) y revisa su presupuesto de 10 MB; `npm run csharp -- --copy` solo vuelve a copiar la última publicación |
| `dotnet test dotnet/challenges/Tests` | Prueba el arnés de C#, cada reto y cada ejercicio del curso: la solución pasa sus casos y sus reglas, y el código inicial no las pasa |
| `npm test` | Corre las pruebas (Vitest); `npm run test:watch` las repite al guardar |
| `npm run check` | Revisa los tipos (TypeScript) y el formato (Prettier) |
| `npm run format` | Corrige el formato con Prettier (solo en `labs/`, `scripts/` y la configuración) |

`npm test` también revisa que cada texto de `_data/labs/` exista en español y en inglés (`scripts/content-parity.test.ts`), que cada arquitectura cuadre: piezas, conexiones, recorrido y código de ejemplo (`scripts/architecture-data.test.ts`), que la API REST cuadre con su simulación: operaciones, ejemplos de cuerpo, catálogo y código (`scripts/rest-api-data.test.ts`), que el laboratorio SQL cuadre con su modelo: escenarios, notas, controles, el SQL inicial y el código de EF Core (`labs/sql/data.test.ts`), que cada reto cuadre: categoría, tablas o método que se llama, casos, reglas, textos y que Jekyll lea su YAML igual que las pruebas (`scripts/challenges-data.test.ts`), que las páginas de los retos estén al día con sus datos (`scripts/challenge-pages.test.ts`), que cada solución de SQL pase sus casos en PGlite (`scripts/challenge-solutions.test.ts`, que tarda cerca de un minuto), que Liquid pueda leer las plantillas del laboratorio, como lo hace Jekyll (`scripts/liquid-templates.test.ts`), que cada lección del curso cuadre: textos en los dos idiomas, pasos, ejecuciones, reglas y pistas (`scripts/course-data.test.ts`), que las páginas de las lecciones estén al día con sus datos (`scripts/course-pages.test.ts`), que la interfaz del curso funcione, con jsdom: la lección, el temario, el avance, los pasos y la terminal (`labs/course/`), y que el menú y la sección Entrevista cuadren (`scripts/site-pages.test.ts`).

### Agregar un reto de SQL

1. Copia un reto de la misma categoría en `_data/labs/challenges/` y ponle de nombre el id del nuevo, en inglés (`<id>.yml`).
2. En `shared` van las tablas que usa, la forma de revisarlo (`check`), el código inicial, la solución y los casos; en `es` y `en`, el `slug` de su página, el enunciado, tres pistas y la explicación. Las tablas compartidas están en `_data/labs/challenge-datasets.yml`.
   - **Un reto de PostgreSQL** lleva además `dialect: postgresql`: su código corre tal cual, sin traducir de T-SQL, y usa la base del curso de PostgreSQL (`_data/course/postgresql/dataset.yml`, con las tablas en minúsculas, como `order_items`, y sus generadores `many_customers`, `many_orders` y `many_events`). En el catálogo va en los grupos de `language: postgresql`, y puede ir en la práctica de un módulo del curso de PostgreSQL.
3. Agrega el id a su categoría en `shared.catalog` de `_data/labs/challenge-ui.yml`.
4. `npm run pages` crea sus dos páginas.
5. `npm test` revisa los datos, que las páginas estén al día y que la solución pase sus casos.

### Agregar un reto de C#

1. Copia un reto de C# de la misma categoría en `_data/labs/challenges/` y ponle de nombre el id del nuevo, en inglés (`<id>.yml`).
2. En `shared` van `language: csharp`, la categoría, la dificultad, el método que se llama (`entry`: el tipo y el método), el código inicial, la solución y los casos, cada uno con sus argumentos (`args`) y el resultado (`expected`) o la excepción que debe lanzar (`throws`). Si hace falta, `prelude` trae tipos que el visitante usa sin escribirlos, `harness` trae el código que llama al suyo (por ejemplo, para revisar cómo quedó un arreglo o correr una lista de órdenes), `compare: unordered` acepta los elementos en cualquier orden y `rules` revisa el código (`uses-type`, `avoids-type` o `private-constructor`, con su `name` para la página). En `es` y `en` van el `slug` de su página, el enunciado, tres pistas y la explicación. El código (`starter`, `solution`, `prelude` y `harness`) puede ir por idioma en `es` y `en`: lo del idioma manda y, si el idioma no lo trae, vale el de `shared`.
3. Los textos y los ejemplos son propios: nada copiado de sitios de problemas. Los números enteros de más de 2^53 no llegan exactos al navegador: devuélvelos como texto desde el arnés.
4. Agrega el id a su categoría en `shared.catalog` de `_data/labs/challenge-ui.yml` y corre `npm run pages`.
5. `npm test` revisa los datos y las páginas, y `dotnet test dotnet/challenges/Tests` revisa que la solución pase sus casos y sus reglas y que el código inicial compile sin pasarlos.

### Agregar un escenario al laboratorio SQL

1. Copia un escenario en `labs/sql/scenarios/` (por ejemplo, `sargability.ts`) y agrega su id a `ScenarioId` en `labs/sql/scenario.ts`.
2. El escenario es un objeto `Scenario` (`export const <id>: Scenario`) con `id`, `controls`, `defaults` y `run(values)`; `run` devuelve los dos lados (`a` y `b`, cada uno con su `label`, sus `statements` con el SQL y su plan, y sus filas) y las `notes` que aplican con esos valores.
3. Regístralo en `SCENARIOS` de `labs/sql/scenarios/index.ts`, en el orden de las pestañas, y suma su id a la lista de `labs/sql/scenarios.test.ts`.
4. En `_data/labs/sql.yml` van sus textos: en `shared.scenarios` el id y los nombres de los lados A y B (más `linq` si usa código de EF Core); en `es.scenarios` y `en.scenarios`, el `name`, el `question`, el `text`, un texto por `label`, por control y por nota.
5. Crea el SQL inicial de cada lado en `_includes/labs/code/sql/` (`<id>-a.sql` y `<id>-b.sql`) y, si hace falta, el código de EF Core de cada variante (`<id>-<variante>.cs`).
6. `npm run build` recompila el laboratorio y `npm test` revisa que los datos cuadren con el modelo: los mismos escenarios en el mismo orden, un texto para cada lado, nota y control que el modelo pueda usar (y ninguno que nunca use), el SQL inicial igual al que genera el TypeScript y el código de EF Core de cada variante.

### Agregar una arquitectura al simulador

1. Copia `_data/labs/architecture/monolith.yml` como `_data/labs/architecture/<id>.yml`, con el id de la nueva en inglés.
2. En `shared` van la cuadrícula del diagrama (`columns`, y cada `node` con su `col`, `row`, `span` y el archivo de `code`), los `groups` que enmarcan varias celdas, las `edges` como `[desde, hacia, tipo]` (`uses`, `implements` o `event`) y el `flow` de la petición; el código de cada pieza va en `_includes/labs/code/architecture/<id>/`.
3. En `es` y `en` van el `name`, el `summary`, el `use_when` y el `avoid_when`, la etiqueta de cada grupo y, por pieza, su `name`, `kind` y `role`, y solo en las piezas que son componentes su `tech`, sus `pros` y sus `cons` (el cliente, por ejemplo, solo lleva `name`, `kind` y `role`); el `flow` lleva su `title` y un texto por cada paso del recorrido.
4. Agrega el id a la lista de pestañas de `_includes/labs/architecture.html` (la línea `assign order = ...`) y, en `_data/labs/architecture_comparison.yml`, cada criterio lleva, por arquitectura, su `level` y su `why`, en `es` y en `en`.
5. `npm test` revisa que la arquitectura cuadre: piezas, conexiones, recorrido y código de ejemplo en los dos idiomas, que esté en la lista de la página y que la comparativa la califique en todos sus criterios.

## Curso de C# (lecciones interactivas)

El curso "Fundamentos de C#" tiene 12 módulos y unas 70 lecciones, en español e inglés. Cada ejercicio se compila y corre en el navegador del visitante con el mismo motor de C# que los retos (Roslyn en WebAssembly), así que el sitio sigue siendo estático: sin servidor ni cuentas. El plan y el estado están en `PLAN-CURSO.md`.

- **Datos:** el temario es `_data/course/catalog.yml` y cada lección, un archivo en `_data/course/csharp/<módulo>/`. Los textos de la interfaz y las explicaciones de los errores del compilador están en `_data/course/ui.yml` (lo común), `_data/course/ui-csharp.yml` (lo del motor) y `_data/course/<curso>/errors.yml` (el de C#, `csharp/errors.yml`).
- **Páginas:** `npm run pages:course` genera una página por lección y por idioma en `curso/csharp/` y `en/course/csharp/`; no se editan a mano. Sin JavaScript, cada lección se lee completa, con la solución dentro de `<details>`.
- **Interfaz:** con JavaScript (`labs/course/`), un paso a la vez, con el editor, las pistas y la terminal.
- **Motor:** el de los retos. Para correr ejercicios en local, publícalo una vez con `npm run csharp` y compila el TypeScript con `npm run build` (o `npm run dev`, como en la sección anterior).
- **Avance:** se guarda en el navegador (`localStorage`, clave `mi-sitio2.curso.v1`): los pasos resueltos, el código de cada paso y la última lección. En el temario se puede exportar a un archivo JSON, importar (se mezcla con lo que ya hay y gana el paso más avanzado) y borrar.

### Agregar una lección del curso de C#

1. Crea `_data/course/csharp/<módulo>/<lección>.yml` (el id de la lección en inglés) copiando una existente, y agrégala a `lessons` de su módulo en `_data/course/catalog.yml`; si estaba en `planned`, quita su título de ahí.
2. En `shared` van `minutes` y `steps`. Cada paso trae su `id` y su `kind`: `read` (solo texto), `exercise` o `choice`. Un ejercicio lleva `starter`, `solution`, las ejecuciones que se revisan (`runs`: `stdin` con las líneas que leerá `Console.ReadLine()`, y `stdout`, `contains`, `matches` o `throws` con lo esperado) y las `rules` sobre el código (`uses-syntax`, `avoids-syntax`, `declares-variable`, `calls-method`, `uses-type` o `avoids-type`, con `name` o `type` y un `min` opcional). Una pregunta lleva `answer`, el número de la opción correcta contando desde 0.
3. En `es` y `en` van el `slug` de su página, el título, el resumen y, por cada paso, sus textos: `title` y `text` en todos; `instructions`, de 1 a 3 `hints`, `explanation` y `failure` (la frase que sale cuando Enviar falla) en los ejercicios; `question`, `options` y `explanation` en las preguntas. Si el código inicial lleva un comentario, ponlo en el `starter` de cada idioma. Las salidas esperadas van entre comillas, porque YAML lee `5` como número. No escribas `{{` ni `{%`: Jekyll los leería como Liquid, y una cadena con `: ` (dos puntos y espacio) va entre comillas, porque YAML la tomaría por una clave.
   - **Ejemplos del texto:** un bloque ` ```csharp ` seguido de otro ` ```text ` es un programa y lo que imprime; si el programa lee, entre los dos va un bloque ` ```input ` con la entrada. `dotnet test` corre cada uno y comprueba que la salida sea la que muestra el texto. Un bloque ` ```csharp ` sin salida es solo un fragmento y no se corre.
   - **Reglas de sintaxis:** `uses-syntax` y `avoids-syntax` llevan un nombre de `SyntaxKind` de Roslyn (`ForStatement`, `ConstKeyword`, `SingleLineCommentTrivia`: nodos, palabras y comentarios). Cada nombre que uses necesita su etiqueta en `syntax` de `_data/course/ui-csharp.yml`, en los dos idiomas, para que el mensaje diga "la palabra const" y no `ConstKeyword`. Varios nombres separados por `|` son alternativas y se suman (`PostIncrementExpression|PreIncrementExpression` cuenta `i++` y `++i`, para no rechazar una solución válida); la etiqueta de la combinación usa esa misma cadena como clave, entre comillas en el YAML.
   - **Errores:** si un paso puede producir un error del compilador o una excepción que `_data/course/csharp/errors.yml` todavía no explica, agrégalo ahí y agrega su programa mínimo en `dotnet/challenges/Tests/ErrorExplanationTests.cs`.
   - **Cierre de módulo:** `practice` de cada módulo en `_data/course/catalog.yml` lista los retos de C# del laboratorio que practican lo mismo (`challenges`, con el id de `_data/labs/challenges/`, de lo fácil a lo difícil y cada reto en un solo módulo) y las publicaciones del blog sobre el tema (`posts`, con su `ref`). Salen en el temario, debajo de las lecciones del módulo, y al final de su última lección (`_includes/course/practice.html`). Un módulo sin retos remite al playground de C#; `npm test` revisa que los retos y las publicaciones existan.
4. `npm run pages:course` crea sus dos páginas.
5. `npm test` revisa los datos y que las páginas estén al día, y `dotnet test dotnet/challenges/Tests` revisa que la solución de cada ejercicio pase y que su código inicial no resuelva nada.

El plan y el estado del curso están en `PLAN-CURSO.md`; su sección 7 trae la guía de estilo de las lecciones (de tú, una idea por paso, un ejemplo antes de la definición y máximo 7 pasos).

## Curso de SQL Server

El curso "Fundamentos de SQL Server" está publicado desde el 26 de noviembre de 2026 (`status: published` en `_data/course/courses.yml`): el menú, la portada y el índice de cursos enlazan a su temario, `/curso/sql-server/` (en inglés, `/en/course/sql-server/`). Tiene su temario de 14 módulos y, por ahora, los módulos 1 a 5 completos (27 lecciones) y la lección piloto de `TRY...CATCH` del módulo 11, en español e inglés; las demás salen como "Próximamente" en el temario. Para verlo en local, levanta el sitio como en "Ver el sitio en tu computadora"; para que corran los ejercicios hace falta compilar el TypeScript (`npm run build`, que también publica PGlite, como en el laboratorio). Sin JavaScript sus lecciones se leen completas; con JavaScript, los ejercicios corren en el navegador con el mismo motor que los retos de SQL (`labs/course/engines/sql.ts`), y los pasos capturados se contestan y se revelan paso a paso. El plan y el estado están en `PLAN-CURSO-SQLSERVER.md`.

Cada paso dice dónde corre su código: **ejecutable** (T-SQL traducido a PostgreSQL, en el navegador) o **capturado** (la salida pregrabada de un SQL Server real, con su versión y fecha, para lo que ninguna traducción puede correr, como `TRY...CATCH`).

- **Datos:** el temario es `sqlserver` en `_data/course/catalog.yml`, y cada lección, un archivo en `_data/course/sqlserver/<módulo>/`. Las explicaciones de los errores, por número (`"8134"`), están en `_data/course/sqlserver/errors.yml`, y los textos propios de los cursos de SQL, en `_data/course/ui-sql.yml`. La base de ejemplo es la de los retos de SQL (`_data/labs/challenge-datasets.yml`).
- **Páginas:** `npm run pages:course` genera las de las lecciones. Un paso muestra su nivel con una insignia, un ejercicio ejecutable puede traer el cuadro plegado "Ojo: diferencias" y un paso capturado trae el código, la pregunta de predicción y, en un `<details>`, la salida grabada (`_includes/course/captured.html`).
- **Cómo se revisa un ejercicio:** Ejecutar corre el código en el caso de ejemplo y enseña lo que devolvió (la tabla, el error con su renglón o lo que no se puede traducir); Enviar lo corre en todos los casos y los compara con lo que devuelve la solución en cada uno. El caso de ejemplo (`- sample: true`, sin `tables`) usa las filas de ejemplo de la base de ejemplo; el código se traduce de T-SQL a PostgreSQL con `collation: ci` (las columnas de texto no distinguen mayúsculas y, al ordenar, los `NULL` van primero con `ASC`; y `AVG` de enteros trunca, como en SQL Server). Los resultados se dibujan como en los retos (`labs/challenges/results.ts` y `assets/css/results.css`, una copia del CSS de los resultados que `scripts/results-css.test.ts` mantiene igual a la de `labs.css`).
- **Pruebas:** `npm test` revisa la forma de los datos (`scripts/course-data-sql.test.ts`), corre las lecciones en PGlite (`scripts/sqlserver-lessons.test.ts`: la solución de cada ejercicio pasa todos sus casos con datos de verdad, el código inicial no, y cada ejemplo del texto da el resultado que muestra) y prueba el adaptador (`labs/course/engines/sql.test.ts`, también con PGlite) y el paso capturado en el núcleo (`labs/course/captured.test.ts`).
- **Verificar contra un SQL Server de verdad:** las soluciones, los ejemplos del texto y las capturas se pueden comprobar en un SQL Server (2022) con un comando. Hace falta `dotnet` y la cadena de conexión en `MSSQL_CONNECTION`; con el SQL Server local y la autenticación de Windows:

  ```powershell
  $env:MSSQL_CONNECTION = "Server=localhost;Integrated Security=true;TrustServerCertificate=true"
  npm run sqlserver:check
  npm test
  ```

  Con la variable puesta, `npm test` corre además cada solución en cada caso en SQL Server (en una base temporal con la intercalación `SQL_Latin1_General_CP1_CI_AS`, que crea y borra; nunca toca otra) y la compara con lo que da PGlite, y revisa que cada ejemplo del texto sea exacto. Sin la variable, esas pruebas se omiten. `npm run sqlserver:capture` graba las salidas de los pasos capturados en las lecciones. Un contenedor (`mcr.microsoft.com/mssql/server:2022-latest`, que pide aceptar su licencia) sirve igual, con `User Id` y `Password` en la cadena, y es lo que usa CI: `.github/workflows/sqlserver.yml` lo levanta, espera a que acepte conexiones (`npm run sqlserver:wait`) y corre `npm run sqlserver:check` y las pruebas de las lecciones. Ese flujo es aparte de "Sitio": solo corre cuando cambia algo del curso de SQL Server (o a mano, en Actions → SQL Server → Run workflow) y no decide la publicación. Acepta el contrato de licencia de SQL Server (`ACCEPT_EULA=Y`, edición Developer) por pedido de quien mantiene el repositorio. El ejecutor está en `dotnet/sqlserver/Runner` (usa SqlClient, el cliente de SSMS, por eso entra con la autenticación de Windows).

### Agregar una lección del curso de SQL Server

1. Crea `_data/course/sqlserver/<módulo>/<lección>.yml` (los ids, en inglés) copiando una existente (`first-steps/first-query.yml` es ejecutable y `programmable-tsql/try-catch.yml`, capturada) y agrégala a `lessons` de su módulo en `catalog.yml`; quita su título de `planned`.
2. Un **ejercicio** lleva `level` (`executable` o `concept`), `mode` (`query`, `change` o `plan`), `tables` (de la base de ejemplo), `starter`, `solution`, `check` (`rows` o `table`, con su `verify`) y `cases`: el caso de ejemplo (`sample: true`) y al menos uno con datos propios (`tables:` con sus filas; las columnas obligatorias que falten toman el valor de `defaults` en `challenge-datasets.yml`). Sin `expected`, lo esperado de un caso es lo que devuelve la solución en ese mismo caso. Con `ordered: true` cuenta el orden de las filas (el enunciado pide un `ORDER BY`), y `names: [PriceWithTax]` exige esos nombres de columna, sin distinguir mayúsculas, para los ejercicios de alias; sin `names`, las columnas cuentan por posición. Los textos de cada idioma llevan lo mismo que en C#, y `differences` si el motor del navegador hace algo distinto de SQL Server.
3. Un **paso capturado** (en la lección se contesta la predicción y **Ver salida** revela lo grabado; verla sin acertar lo deja en "visto") lleva `script`, `predict: {answer}` (la pregunta, las opciones y la explicación van en cada idioma) y `captured: {server, date, batches}`. `date` va entre comillas. Cada lote trae sus `results` (`columns` y `rows`) y sus `messages`: un `PRINT` es `{text}` y un error, `{number, level, state, line, text}`; cada error necesita su explicación en `errors.yml`. Las capturas no se escriben a mano: `npm run sqlserver:capture` corre el `script` en un SQL Server real y escribe el `captured` del paso (y `npm run sqlserver:check` los vuelve a correr y compara, sin escribir); ver "Verificar contra un SQL Server de verdad". Un script capturado tiene que dar siempre lo mismo: sin `GETDATE()` ni `NEWID()`.
4. **Ejemplos del texto:** un bloque ` ```sql ` seguido de otro ` ```text ` es una consulta y su resultado, con el formato de `psql` (cabecera centrada, números a la derecha, `NULL` para un dato que falta y `(6 filas)` o `(6 rows)` al final); `npm test` los corre en PGlite y los compara. Los encabezados se escriben como los mostraría SQL Server (`Name`) y la prueba no distingue mayúsculas en ellos.
5. `npm run pages:course` crea sus páginas y `npm test` revisa los datos.

## Curso de PostgreSQL

El curso "Fundamentos de PostgreSQL" está publicado desde el 27 de noviembre de 2026 (`status: published`): el menú, la portada y el índice de cursos enlazan a su temario, `/curso/postgresql/` (en inglés, `/en/course/postgresql/`). Tiene sus 14 módulos completos (81 lecciones). El módulo de concurrencia enseña las dos sesiones con tablas en el texto (el navegador tiene una sola conexión) y las extensiones se explican sin ejecutarlas. El plan está en `PLAN-CURSO-POSTGRESQL.md`.

Usa el mismo adaptador y el mismo motor que el curso de SQL Server, con `dialect: postgresql` en `courses.yml`: el código corre tal cual en PGlite (sin traducción ni funciones de T-SQL), los booleanos y los arreglos se muestran como en `psql` (`t`, `{a,b}`), los avisos de `RAISE NOTICE` salen bajo "Mensajes" y los pasos de plan enseñan el `EXPLAIN` con sus reglas.

- **Datos:** el temario es `postgresql` en `catalog.yml`; cada lección, un archivo en `_data/course/postgresql/<módulo>/`; la base de ejemplo, `_data/course/postgresql/dataset.yml` (PostgreSQL, en snake_case y sin acentos), con sus generadores de miles de filas para los planes; y las explicaciones de los errores, por SQLSTATE, `errors.yml`.
- **Ejercicios especiales:** un paso de plan (`check: plan` o `index`) usa un caso con `generate` y `explain: true`; un ejercicio cuya solución provoca un error a propósito declara su `sqlstate`; en `check: table`, la consulta `verify` no debe fallar con un código equivocado (usa el catálogo o una función temporal que atrape el error).
- **Pruebas:** `scripts/postgresql-lessons.test.ts` corre cada solución en todos sus casos, comprueba que el código inicial no pase, compara cada ejemplo del texto y verifica que cada código de `errors.yml` sea el que devuelve PostgreSQL (cada uno tiene ahí su programa mínimo).
- **Agregar una lección:** igual que en el de SQL Server (pasos 1, 2, 4 y 5), con tablas y columnas de `dataset.yml`; no hay pasos capturados. En los ejemplos, la cabecera va en minúsculas, como la escribe PostgreSQL.
- **Cierre de módulo:** los retos de PostgreSQL del laboratorio (`dialect: postgresql`, ver "Agregar un reto de SQL") van en `practice.challenges` de cada módulo. Diez módulos tienen retos (20 en total); los de primeros pasos y transacciones solo enlazan publicaciones, y los de diseño de tablas y administración no tienen cierre.

## Curso de Angular

El curso "Fundamentos de Angular" (`status: published`) tiene sus 14 módulos completos (93 lecciones) en español e inglés, en `/curso/angular/` y `/en/course/angular/`: TypeScript esencial, los componentes, las plantillas, el control de flujo, las señales, componentes a fondo, servicios, formularios, HTTP, enrutamiento, RxJS, rendimiento, un proyecto final guiado y un apéndice sobre el Angular anterior. Cada módulo cierra con una lección «Mini-proyecto» que junta lo aprendido por etapas (el apéndice, con una migración; el primero y el último ya cierran con un proyecto). Enseña Angular 22, sin zone.js. El plan y el estado están en `PLAN-CURSO-ANGULAR.md`.

Todo corre en el navegador del visitante, sin servidor:

- **Compilar:** un worker (`labs/course/engines/angular/worker.ts`) comprueba y transpila con TypeScript 6 los archivos del paso, con un transformador para `input()`, `output()`, `model()` y las consultas (como el oficial) y guardas contra ciclos que no terminan, y revisa las reglas sobre el código.
- **Correr:** la aplicación arranca (en JIT) en un iframe sin origen y sin red (`sandbox.ts`), que recibe por mensaje `assets/labs/angular/sandbox.js`: Angular, RxJS y el arnés de `runtime/`. `HttpClient` responde un servidor simulado con las rutas del paso y el enrutador guarda la dirección en memoria. Los ejercicios de TypeScript corren su programa en el mismo iframe, oculto.
- **Publicar el tiempo de ejecución:** `assets/labs/angular/` no se sube a git: lo genera `npm run build` (o solo `npm run angular`), en local y en el workflow antes de construir el sitio, con el aviso de licencias de Angular, RxJS y TypeScript. `npm run dev` recompila al guardar la lección y el worker, pero no la vista previa: tras cambiar algo de `runtime/`, corre `npm run angular`.
- **Pruebas:** `npm test` revisa los datos (`scripts/course-data-angular.test.ts`), el motor de punta a punta sobre jsdom (`labs/course/engines/angular/engine.test.ts`) y cada lección (`lessons.test.ts`: la solución pasa, el código inicial no, los ejemplos muestran lo que dicen y cada código de `errors.yml` se produce). `npm run angular:check` compila las soluciones y los ejemplos con AOT y `strictTemplates`; el trabajo `angular-aot` del workflow hace lo mismo y además compara el transformador con el oficial (`node tools/angular-aot/oracle.mjs`).
- **Al cambiar de versión de Angular:** actualiza las versiones en `package.json` y en `tools/angular-aot/package.json`, corre `npm install` en la raíz y en `tools/angular-aot/`, y después `npm test`, `npm run angular:check`, `node tools/angular-aot/oracle.mjs` y `npm run build`.

### Agregar una lección del curso de Angular

1. Crea `_data/course/angular/<módulo>/<lección>.yml` (los ids, en inglés) copiando una existente, agrégala a `lessons` de su módulo en `catalog.yml` y quita su título de `planned`.
2. En `shared` van `minutes` y `steps` (`read`, `exercise` o `choice`; una pregunta lleva `answer`, contando desde 0). Un ejercicio dice su `mode`:
   - `component`: hasta tres `files` (`name`, `starter`, `solution` y `readonly: true` en los que no se editan). El primero (o el de `entry`) exporta la clase `App`; las rutas y demás proveedores salen de `appConfig`, exportado ahí o en `app.config.ts`. Opcionales: `url` (la dirección inicial) y `backend` (`delay`, `data` y `routes` con `path`, `method`, `status`, `body`, `collection`, `delay`, `fail` o `headers`).
   - `typescript`: `starter`, `solution` y `runs` (`stdout`, `contains` o `throws`); `types: { errors: [TS2322] }` si debe quedar ese error de tipos (sin él, ninguno).
3. Las revisiones de un componente (`checks`) van en orden, una clave por elemento, con `within` (milisegundos) si tarda: `render` (`selector` y `text`, `texts`, `contains`, `count`, `value`, `checked`, `disabled`, `visible`, `focused`, `attr`, `class`, `noClass` o `style`), `interact` (`click`, `type` con `text`, `select` con `value`, `press` con `key`, `focus`, `blur`, `submit`, `wait`, `navigate` o `back`), `console` (`errors: none`, `logs`, `contains` o `error`), `requests` (`url`, `method`, `params`, `headers`, `body`, `count`) y `url`.
4. Las reglas (`rules`) miran el código: `uses-syntax` y `avoids-syntax` (un nombre de `SyntaxKind` de TypeScript o `ConstKeyword`, `LetKeyword`, `VarKeyword`; cada uno necesita su etiqueta en `syntax` de `ui-angular.yml`), `uses-call` y `avoids-call`, `uses-decorator` y `avoids-decorator`, `avoids-import`, y `template-uses` y `template-avoids` (en la plantilla del decorador o en el `.html`), con `name` y, opcionales, `min` y `file`.
5. En `es` y `en` van el `slug`, el título, el resumen y los textos de cada paso, como en el curso de C#. El código es el mismo en los dos idiomas, con nombres y textos de la aplicación en inglés. Aquí sí se puede escribir `{{ }}`; una cadena con `: ` va entre comillas.
   - **Ejemplos del texto:** un ` ```ts ` seguido de ` ```text ` se corre: si exporta `App`, el texto es lo que se ve; si no, lo que imprime. Un ` ```ts ` solo es un fragmento.
   - **Errores:** si un paso puede dar un código `NG` o `TS` que `angular/errors.yml` no explica, agrégalo ahí y pon su programa mínimo en `labs/course/engines/angular/error-programs.ts`.
6. `npm run pages:course`, `npm test` y `npm run angular:check -- <módulo>/<lección>`; al final, pruébala en el navegador.

## Sección Entrevista

`/entrevista/` y `/en/interview/` son un simulador de preguntas de opción múltiple con dos modos: **examen** (30 preguntas al azar repartidas entre los temas elegidos, 30 minutos y el resultado por tema al terminar) y **práctica** (todas las preguntas de los temas elegidos, con la explicación en cuanto se responde y sin reloj). El intento se guarda en el navegador y sigue al recargar o al cambiar de idioma. El código está en `labs/quiz/` (`session.ts`, la lógica; `page.ts`, la página) y `npm run build` lo compila a `assets/js/labs/quiz.js`.

### Agregar una pregunta

En `_data/interview/questions/<tema>.yml`, con los dos idiomas y cuatro opciones. **La primera opción es la correcta**: el simulador las revuelve al mostrarlas. Para código, agrega `lang` (`csharp`, `sql`, `typescript`, `html` o `text`) y `code`, que no se traducen.

```yaml
- id: sql-ejemplo
  es:
    q: "¿Pregunta?"
    options:
      - "La correcta"
      - "Otra"
      - "Otra más"
      - "La última"
    why: "Por qué es la correcta."
  en:
    q: "Question?"
    options:
      - "The right one"
      - "Another"
      - "One more"
      - "The last one"
    why: "Why it is right."
```

Un tema nuevo se agrega en `_data/interview/topics.yml` (nombre en los dos idiomas y enlaces para repasar) con su archivo en `questions/`. El tema `architecture` reúne Clean Architecture, capas, MVVM, CQRS y microservicios. Otros temas que conviene conocer: `security` (OWASP Top 10, JWT, CORS e inyección), `docker-cicd` (contenedores y GitHub Actions), `integration-tests` (`WebApplicationFactory`, Testcontainers y Playwright) y `behavioral` (preguntas de comportamiento con el método STAR). `npm test` revisa que los dos idiomas estén completos, que haya al menos 50 preguntas en POO, .NET, SQL y API REST y 25 en los demás temas, y que la correcta no sea casi siempre la opción más larga. Los ids no deben cambiar sin necesidad: un intento guardado con una pregunta que ya no existe se descarta.

## CV y cartas de presentación (LaTeX)

Los PDF que se descargan desde el sitio se generan a partir de `latex/`:

```text
latex/
├── cv-es.tex, cv-en.tex          CV en español e inglés
├── carta-es.tex, carta-en.tex    cartas de presentación
├── es/, en/                      secciones del CV (los mismos archivos en los dos idiomas),
│                                 entre ellas proyectos.tex, los proyectos de portafolio
├── yaac-rl.cls                   plantilla: versión modificada de YAAC (Another Awesome CV)
├── fonts/, foto.jpg              fuente Source Sans Pro y foto (cuadrada; se recorta en círculo)
├── compilar.ps1, compilar.sh     compilan y copian los PDF al sitio
├── build/                        archivos de compilación (no se suben a git)
└── privado/                      referencias y respaldo de los proyectos originales (no se suben)
```

### Dependencias para compilar

- **MiKTeX** (Windows). En PowerShell:

  ```powershell
  winget install MiKTeX.MiKTeX
  ```

  Abre una terminal nueva y activa la instalación automática de paquetes, para que MiKTeX no pregunte por cada uno:

  ```powershell
  initexmf --set-config-value=[MPM]AutoInstall=1
  ```

  La primera compilación tarda unos minutos porque MiKTeX descarga los paquetes que faltan (`fontawesome`, `tcolorbox`, `babel`, etc.); las siguientes tardan segundos. Si MiKTeX avisa que nunca has buscado actualizaciones, abre *MiKTeX Console* y busca actualizaciones una vez.
- En Linux o macOS: TeX Live completo (o MacTeX).
- Opcional: la extensión **LaTeX Workshop** de VS Code para editar con vista previa. VS Code la sugiere al abrir el repositorio (`.vscode/extensions.json`).

No necesitas Perl ni `latexmk`: los scripts llaman a XeLaTeX directamente.

### Recompilar los PDF

Desde la carpeta del repositorio:

```powershell
powershell -ExecutionPolicy Bypass -File .\latex\compilar.ps1
```

Compila los cuatro documentos y copia cada PDF a la raíz del repositorio, con el nombre que usa el sitio (así no se rompe ningún enlace):

| Documento | PDF en la raíz | ¿Lo publica el sitio? |
|---|---|---|
| `latex/cv-es.tex` | `Rafael_Leon_Resume_ES.pdf` | Sí |
| `latex/cv-en.tex` | `Rafael_Leon_Resume_EN.pdf` | Sí |
| `latex/carta-es.tex` | `Rafael_Leon_Carta_Presentacion_ES.pdf` | No: una carta se escribe para cada vacante |
| `latex/carta-en.tex` | `Rafael_Leon_Carta_Presentacion_EN.pdf` | No |

Otras formas:

- Solo algunos documentos: `powershell -ExecutionPolicy Bypass -File .\latex\compilar.ps1 -Documentos cv-es,carta-es`
- En VS Code: `Ctrl+Shift+B` ejecuta la tarea *LaTeX: compilar CV y cartas*.
- En Linux o macOS: `./latex/compilar.sh` (o `./latex/compilar.sh cv-es`).

Al publicar, el workflow vuelve a compilar el CV con TeX Live y reemplaza los PDF de la raíz por los recién compilados, así que el sitio siempre publica lo que dicen los `.tex`; los PDF de la raíz sirven para ver el sitio en tu computadora. Haz commit de los `.tex` y, si quieres que coincidan, también de los PDF.

Los años de experiencia no se escriben a mano: `\aniosdeexperiencia` (en `yaac-rl.cls`) los cuenta desde enero de 2018 hasta el día en que se compila, como `career_start` en `_data/profile.yml` para el sitio. Por eso el workflow vuelve a publicar el día 1 de cada mes.

### Editar con vista previa en VS Code

Con LaTeX Workshop instalado, abre cualquier archivo de `latex/` y guarda: se compila ese documento, el PDF se abre en una pestaña al lado (`Ctrl+Alt+V` si no aparece) y se copia a la ruta del sitio. `Ctrl+clic` sobre el PDF te lleva a la línea del código. La configuración está en `.vscode/settings.json`.

### Personalizar una carta

Al inicio de `carta-es.tex` o `carta-en.tex`:

```latex
\empresa{Contoso}
\puesto{Desarrollador .NET Senior}
```

Si los dejas vacíos, la carta es genérica. Si escribes una empresa o un puesto, el script deja ese PDF en `latex/privado/` y no toca la versión genérica de la raíz.

### Referencias (versión privada)

El CV público dice "Referencias disponibles a solicitud". Los datos de contacto de tus referencias están en `latex/privado/referencias-es.tex` y `referencias-en.tex`, que no se suben a git. Para generar los CV con referencias:

```powershell
powershell -ExecutionPolicy Bypass -File .\latex\compilar.ps1 -ConReferencias
```

Quedan en `latex/privado/` como `Rafael_Leon_Resume_ES_con_referencias.pdf` y `..._EN_con_referencias.pdf`.

## Validación y publicación

- Cada pull request y cada push a `main` corren el workflow `Sitio` (`.github/workflows/sitio.yml`): revisa los tipos y el formato, corre las pruebas (el laboratorio y el curso), prueba con .NET los retos de C# y cada ejercicio del curso, publica el motor de C#, compila el laboratorio y construye el sitio con el mismo motor de GitHub Pages. Aparte, el trabajo `angular-aot` compila las soluciones del curso de Angular con el compilador real.
- También compila los cuatro documentos LaTeX con TeX Live y pone los CV recién compilados en la raíz antes de construir el sitio. En los pull requests, los PDF quedan como artefacto `cv-y-cartas` en la ejecución del workflow.
- El día 1 de cada mes el workflow vuelve a publicar el sitio sin que haya cambios, para que los años de experiencia del sitio y del CV estén al día. GitHub pausa los workflows programados de un repositorio público que pasa 60 días sin actividad; si eso pasa, se reactiva en Actions → Sitio → Enable workflow.
- Al mezclar a `main`, el mismo workflow publica el sitio, solo si todo lo anterior pasó. Para eso, en *Settings → Pages → Build and deployment*, *Source* debe ser **GitHub Actions**. Para volver a publicar directo desde la rama, cambia *Source* a *Deploy from a branch* (`main`, `/ (root)`).
- Las direcciones antiguas (`post1.html`, `Post2.html`, etc.) redirigen a las publicaciones nuevas.

## Licencia

- **Código: MIT** ([LICENSE](LICENSE)). Es lo que construye el sitio o lo hace funcionar: las plantillas (`_layouts/`, `_includes/`), los estilos, el JavaScript y el TypeScript (`assets/css/`, `assets/js/`, `labs/`), los scripts y las herramientas (`scripts/`, `tools/`), el código .NET (`dotnet/`), los workflows y los scripts que compilan el CV. Los fragmentos de código de las publicaciones y de las lecciones también se pueden usar con esa licencia.
- **Contenido: todos los derechos reservados.** Los textos (las publicaciones de `_posts/`; las lecciones, los retos y las preguntas de `_data/`, y los textos de las páginas), las imágenes (`assets/img/`), el CV y las cartas (sus fuentes en `latex/` y los PDF) son © 2024-2026 Rafael León Torres. Puedes leerlos y enlazarlos; para copiarlos o publicarlos en otro lugar, pide permiso.
- **De terceros**, cada uno con su licencia:
  - Las fuentes Atkinson Hyperlegible Next y Mono (`assets/fonts/`) y Source Sans Pro (`latex/fonts/`): SIL Open Font License 1.1. El texto de la licencia va junto a las fuentes.
  - `latex/yaac-rl.cls`: versión modificada de YAAC (Another Awesome CV), © 2016 Christophe Roger, con la LaTeX Project Public License 1.3c.
  - Las dependencias de npm y de NuGet, y lo que se compila con ellas (el motor de C# de `assets/labs/csharp/` y la vista previa de Angular de `assets/labs/angular/`), conservan las suyas.
