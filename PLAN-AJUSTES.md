# Plan: ajustes de la auditoría (diciembre de 2026)

El 3 de diciembre de 2026 se auditó el sitio completo: la portada, los 26 artículos, los 4 cursos, el laboratorio, la entrevista, el CV, las cartas y los repositorios de GitHub. Este plan reúne todo lo que salió y cómo se resuelve. La lista original, con el detalle de cada hallazgo, está en `Claude outputs/auditoria-sitio-2026-12-03.md` (fuera de git).

Dónde vive cada cosa:

- **Este plan:** `PLAN-AJUSTES.md` en la raíz del repositorio. Jekyll no lo publica (está en `exclude` de `_config.yml`).
- **Ramas:** la etapa A va en `ajustes-auditoria`, creada desde `origin/main`; la etapa B, en una rama que sale de esa, y la etapa C, en las ramas `worktree-agent-*` y en un repositorio por cada proyecto nuevo (ver la sección 1).
- **Quién hace qué:** lo marcado con **(tú)** depende de tus cuentas (GitHub, NuGet) o de una decisión tuya. Lo demás lo hace Claude en la rama, con commits. El push y los pull requests los haces tú.

Cada casilla se marca al terminar.

---

## 1. Etapas

| Etapa | Qué incluye | Rama |
|---|---|---|
| A | Fases 1 a 6: portada, artículos, CV y cartas, cursos, fuentes y RSS, y lo de GitHub preparado | `ajustes-auditoria` |
| B | Fases 7 a 11: entrevista, demos y videos, retos de PostgreSQL y Angular, curso de SQL Server y PostgreSQL 19 | `ajustes-contenido`, que sale de `ajustes-auditoria` |
| C | Fases 12 y 13: lo que hicieron los agentes del 4 de diciembre (índice de cursos, retos de entrevista, panel local y cursos de React, C++ y Java) y los cinco proyectos nuevos | Ramas `worktree-agent-*`, que salen de `d78b672` (el `main` de GitHub), y un repositorio por proyecto, en carpetas hermanas |

La etapa A se puede publicar en cuanto esté lista (un pull request). La etapa B es contenido nuevo y grande; va después, en su propio pull request. Las ramas de la etapa C se unen después de las dos (fase 12).

**Dónde vamos (4 de diciembre de 2026, 20:45).** Las etapas A y B, hasta el CV en dos hojas (`94bf71b`), ya están en `main`: subiste `ajustes-contenido` y uniste el pull request #61. Falta unir lo de la fase 11: los commits del sitio en `ajustes-contenido` (desde `9ed068a`) y, en cada proyecto, `readme-demo` y `postgresql-19`. La etapa C se detuvo hacia las 18:16, con trabajo sin commit en varias partes (fases 12 y 13). Lo que depende de ti está marcado con **(tú)**.

## 2. Decisiones

1. **Plan aparte.** `PLAN.md` es el plan del laboratorio y ya mide 56 kB. Estos ajustes tocan todo el sitio, así que van en su propio plan.
2. **Proyectos terminados primero y con tarjeta completa.** Cada tarjeta lleva el nombre, qué resuelve en una línea, el stack, el banner del repositorio (claro u oscuro, según el tema) y dos enlaces: el artículo y el código. Los cinco que vienen pasan a un bloque "En camino", más chico y sin enlaces.
3. **El stack sale del título.** El nombre del proyecto va en `name` y el stack en `stack`. El Inventario de farmacia se anuncia con el stack que usan los terminados (.NET 11, Angular 22 y PostgreSQL), no con .NET 9 y Angular 19.
4. **Los años de experiencia se calculan.** El sitio los calcula al compilar, a partir de `career_start` en `_data/profile.yml`; el CV y la carta, a partir del año en que se compilan. Para que el número cambie solo en enero, el workflow vuelve a publicar el sitio el día 1 de cada mes.
5. **Los PDF del CV se compilan al publicar.** En esta computadora no hay TeX, y el workflow ya compila los cuatro documentos con TeX Live en cada pull request. Ahora también los compila antes de construir el sitio, y el sitio publica esos PDF. Los de la raíz quedan para ver el sitio en local (se actualizan con `latex/compilar.ps1`). Desde el 4 de diciembre sí hay TeX aquí: MiKTeX, fuera del PATH, en `%LOCALAPPDATA%\Programs\MiKTeX\miktex\bin\x64`.
6. **Las cartas genéricas salen del sitio.** Son plantillas ("su equipo") y nada las enlaza. Se quitan de lo que publica Jekyll; siguen en el repositorio y en el artefacto `cv-y-cartas` de cada pull request.
7. **Sin notas de trabajo en los artículos.** La prueba con lector de pantalla y la demo pública son tareas tuyas. En los artículos queda, si hace falta, una línea de "limitaciones conocidas" que describe el estado sin hablar de pendientes internos.
8. **Títulos en inglés en minúscula de oración y con coma de Oxford**, como el resto del sitio; los cinco artículos de proyecto ya lo usan.
9. **Artículos relacionados por etiquetas.** "Sigue leyendo" muestra los que comparten más etiquetas y, si faltan, los más recientes. `related` en el front matter permite elegirlos a mano.
10. **El titular no cambia sin ti.** Si el hero dice "Ingeniero de Software Senior" y el puesto actual "Desarrollador de Software" depende de cómo quieras presentarte: queda como pendiente tuyo (fase 6).
11. **PostgreSQL 19 al final y opcional.** Cambiar de versión mayor en cuatro repositorios pide correr sus pruebas y revisar sus artículos; no urge.

## 3. Fases

### Fase 0. Preparación

- [x] Rama `ajustes-auditoria` desde `origin/main`.
- [x] Este plan, en `exclude` de `_config.yml` y en la tabla del README.

### Fase 1. Portada y proyectos

- [x] `_data/projects.yml` con `name`, `summary`, `stack` e `image`. Primero los terminados (Mediateca, Comprobante, Reporteador, Cronista y Homoclave) y al final los que vienen.
- [x] Imágenes de las tarjetas en `assets/img/proyectos/` (WebP de 960 × 600): una captura de cada aplicación, sacada de `docs/capturas` de su repositorio (la de Mediateca, de su artículo), y para Homoclave, que no tiene pantallas, el código que la usa con su salida. Los banners de los repositorios no sirven aquí: llevan el texto en español.
- [x] Tarjetas nuevas en `_layouts/home.html` y sus estilos en `assets/css/main.css`: la primera ocupa las dos columnas.
- [x] Bloque "En camino" con los cinco que vienen.
- [x] `projects.intro` nuevo (es/en) y los textos de las tarjetas en `_data/ui.yml`.
- [x] Hero: botón "Ver proyectos" y una línea de cifras que se cuentan solas (proyectos terminados, cursos publicados y publicaciones del idioma). "Escríbeme" pasa junto a LinkedIn y GitHub, para que los botones quepan en una línea.
- [x] "Sobre mí" menciona el portafolio, los cursos, el laboratorio y el simulador de entrevista.
- [x] Años de experiencia calculados en "Sobre mí" y en la introducción de Experiencia. La descripción de la portada (que no pasa por Liquid) dice "desde 2018".
- [x] Habilidades al día: C# 15, .NET 11, EF Core 11 y Angular 22, y GitHub Actions, Testcontainers, Vitest, QuestPDF y Open XML SDK. La experiencia en EMA conserva .NET 9.
- [x] A 1024 px, el bloque de código del hero sin barra de desplazamiento y el menú a la vista: entre 1024 y 1200 px muestra seis enlaces (sin Sobre mí, Experiencia y Habilidades, que están justo debajo del hero) y el menú del botón queda para menos de 1024 px.
- [x] Revisión en el navegador a 320, 375, 768, 1024 y 1280 px, en los dos temas y en los dos idiomas, con la etapa A completa: la portada, el blog, artículos de cada tipo, los cursos, el laboratorio y la entrevista. Ninguna página se desborda, el contraste pasa en los dos temas y el foco del teclado se ve (el enlace para saltar al contenido, los botones del hero y las tarjetas). Salieron dos cosas, ya corregidas: en el índice del blog los títulos de las publicaciones pasaban de h1 a h3 (ahora son h2; en la portada siguen en h3, bajo "Publicaciones") y la descripción del simulador de arquitecturas pasaba de 155 caracteres. Las migas de pan miden menos de 24 px de alto, pero cumplen por el espacio que las separa (WCAG 2.5.8); las casillas nativas de los ejercicios ya estaban así.

### Fase 2. Artículos

- [x] `overflow-wrap: anywhere` en `:not(pre) > code` (y `break-word` en párrafos y listas, por los enlaces que muestran la dirección), y ningún artículo desbordado a 320 y 375 px.
- [x] Imagen para redes de cada artículo de proyecto (1200 × 630, con la imagen de su tarjeta) en `image:`. Se dibuja con `npm run og` (`scripts/og-images.mjs`) desde `_data/projects.yml`, que ahora tiene `tagline`.
- [x] Imágenes en el artículo de Homoclave: las partes de la CURP y el RFC (es/en) y la salida real del ejemplo.
- [x] Descripciones de 155 caracteres o menos, en los 26 artículos.
- [x] Títulos que quepan en el buscador: unos 60 caracteres, contando " | Rafael León" (`seo_title` en el front matter).
- [x] "Sigue leyendo" por etiquetas, con `related` opcional.
- [x] Caja al final de cada artículo con el CV, el correo y LinkedIn.
- [x] Índice en los artículos largos (cinco secciones o más).
- [x] Cierres de Comprobante, Reporteador y Cronista (es/en) sin pendientes internos. También salió la nota sobre "la versión anterior de este post" en SOLID.
- [x] Comprobante enlaza Homoclave donde habla de validar el RFC.
- [x] "PostgreSQL vs SQL Server hoy" enlaza también Reporteador y Cronista.
- [x] Títulos en inglés: minúscula de oración y coma de Oxford.
- [x] Los cuatro artículos antiguos (POO, Colecciones, SOLID y APIs REST), ampliados a 1,200 palabras o más y al día con .NET 11, en los dos idiomas, con los ejemplos nuevos compilados con el SDK 11. Llevan `last_modified_at`, y el encabezado muestra "Actualizado el …".
- [ ] Cuando Homoclave esté en nuget.org **(tú)**: quitar "Publicar el paquete en nuget.org" de su artículo (es/en) y poner la insignia de NuGet en su README.

### Fase 3. CV y cartas

- [x] Sección de proyectos en el CV (`latex/es/proyectos.tex` y `latex/en/proyectos.tex`): los cinco, con su stack y su enlace. Va después de la experiencia, con el comando nuevo `\proyecto` de `yaac-rl.cls`.
- [x] Los cursos, el laboratorio y el simulador en el CV, como contenido propio: la última entrada de la misma sección ("Sitio personal" / "Personal website").
- [x] Años calculados en el CV y en la carta: `\aniosdeexperiencia` cuenta desde enero de 2018 hasta el día en que se compila, igual que `career_start`.
- [x] Habilidades del CV iguales a las del sitio: C# 15, .NET 11, EF Core 11, Angular 22, DMVs, Testcontainers, Vitest, QuestPDF, Xfinium, Open XML SDK, EPPlus y GitHub Actions.
- [x] Cartas (es/en): la frase sobre el sitio menciona los proyectos y los cursos (el laboratorio y el simulador quedaron en el CV para no alargar la carta).
- [x] Workflow: compilar los PDF antes de construir el sitio y publicarlos; las cartas genéricas, fuera del sitio y del mapa del sitio; publicación mensual. Los cuatro documentos se compilan en el trabajo `build` (el trabajo `latex` aparte ya no hace falta) y en los pull requests quedan como artefacto `cv-y-cartas`. No se pudo compilar aquí (no hay TeX): revisa el artefacto del pull request, sobre todo si el CV pasó a otra página.
- [x] README: cómo se publican ahora los PDF.
- [x] El CV en dos hojas (al compilarlo aquí salió de 3) y «más de 700 preguntas» de entrevista en lugar de «más de 500»: en `latex/yaac-rl.cls`, márgenes de 1.3 y 1.2 cm, menos espacio entre puestos, y cada grupo de habilidades y cada proyecto en un solo párrafo. Revisado el 4 de diciembre con MiKTeX: los dos CV salen en 2 hojas, sin cajas desbordadas; la carta sigue en una hoja, porque fija sus propios márgenes, y la versión privada con referencias sale de 3, con las referencias completas en la tercera. Las dos hojas van llenas (el texto llega al 93 % de la segunda en español y al 96 % en inglés): lo que se agregue al CV tiene que salir de otra parte. Los PDF de la raíz no se tocaron, porque el README los deja opcionales: siguen siendo los del 17 de noviembre.
- [ ] **(tú)** Borrar del repositorio los PDF de las cartas de la raíz si ya no los quieres ahí (`git rm`): el sitio ya no los publica.

### Fase 4. Cursos: títulos, descripciones y enlaces

- [x] El nombre del curso en el `<title>` de cada lección, para que "WHERE" de PostgreSQL y de SQL Server no se vean iguales en el buscador: "WHERE · PostgreSQL | Rafael León". Lo arma `_includes/head.html` para las lecciones de los cuatro cursos; el encabezado de la página no cambia.
- [x] Descripciones distintas en las lecciones que PostgreSQL y SQL Server repetían: eran 13 parejas (18 descripciones contando las de inglés). Cada una dice ahora lo propio de su curso: la intercalación de SQL Server, `ILIKE`, `IS DISTINCT FROM`, `TRY_CAST` frente a `::`, el promedio de enteros...
- [x] Más enlaces de los módulos a artículos y proyectos (`practice.posts`). PostgreSQL: filtrar → paginar por llave (APIs REST); agrupar → Reporteador; ventana y modificar datos → PostgreSQL vs SQL Server; índices → Mediateca y Comprobante; transacciones → Cronista y Mediateca; tipos y extensiones → PostgreSQL vs SQL Server y Mediateca. SQL Server: primeros pasos, ventana y concurrencia → PostgreSQL vs SQL Server; filtrar → APIs REST; tipos, diseño de tablas e índices → SQL Server 2025.

### Fase 5. Fuentes, RSS y licencia

- [x] Fuentes alojadas en el sitio (Atkinson Hyperlegible Next y Mono, con su licencia OFL) en `assets/fonts/`, sin Google Fonts. Son los mismos seis archivos que servía Google (latin y latin-ext; unos 103 KB en total, y el navegador baja solo los que usa la página), con sus `@font-face` al principio de `main.css` y la del texto precargada. `npm run og` también las usa.
- [x] RSS: un feed por idioma con todas las publicaciones, enlazado desde las páginas de ese idioma: `feed.xml` (español) y `en/feed.xml` (inglés), con `_includes/atom.xml`. Sale jekyll-feed, que mezclaba los idiomas y traía solo diez; cada entrada conserva su `id`, así que los lectores no las repiten.
- [x] Licencia del repositorio del sitio: MIT para el código; los textos, las imágenes y el CV, con todos los derechos reservados. `LICENSE` trae solo el texto de MIT, para que GitHub lo reconozca; qué es código, qué es contenido y qué es de terceros (las fuentes y la clase LaTeX) está en la sección "Licencia" del README.

### Fase 6. GitHub y pendientes tuyos

Claude deja todo escrito (anexo A); tú lo aplicas.

- [x] Textos del perfil (nombre, bio, sitio y ubicación) y de cada repositorio (descripción, temas y sitio web): anexo A.1 y A.2.
- [x] README de perfil en un repositorio local `F:\Respaldo\Respaldo\Cursos\RafaelLeonTorres`, listo para subir (un commit en `main`; cómo subirlo, en el anexo A.1).
- [x] Notas de la versión `v1.0.0` de cada proyecto: anexo A.4, con los comandos de las etiquetas.
- [ ] **(tú)** Antes de las etiquetas: subir y unir la rama `readme-demo` de Mediateca, Comprobante, Reporteador y Cronista (anexo A.3). `fase-6-portafolio` de Mediateca ya está unida (pull request #3), y el "Estado" de los README de Mediateca y Comprobante ya está al día en esas ramas.
- [ ] **(tú)** Aplicar los textos en GitHub, fijar los cinco proyectos y el sitio, y archivar o volver privados los repositorios de práctica.
- [ ] **(tú)** `mi-sitio2`: el sitio web a la raíz (sin `index.html`) y la descripción.
- [ ] **(tú)** Crear el repositorio `RafaelLeonTorres` en GitHub y subir el README de perfil.
- [ ] **(tú)** Etiquetas y releases `v1.0.0`.
- [ ] **(tú)** Publicar Homoclave en nuget.org (pasos al principio de `.github/workflows/publicar.yml` de su repositorio).
- [ ] **(tú)** Borrar las ramas viejas (comandos en el anexo A).
- [ ] **(tú)** Prueba con lector de pantalla (guía en el anexo B).
- [ ] **(tú)** Decidir el titular (decisión 10) y, si quieres, cambiar la foto.

### Fase 7. Entrevista (etapa B)

- [x] Angular, de 34 a 50 preguntas: `viewChild` y `toSignal`, `@let`, entradas requeridas y `booleanAttribute`, `host`, encapsulación, rutas con `withComponentInputBinding`, guards con `RedirectCommand`, interceptores funcionales, hidratación, Vitest y `forkJoin`, revisadas contra la documentación de angular.dev.
- [x] Temas nuevos, con 25 preguntas o más cada uno: seguridad web (27: OWASP Top 10:2025, JWT, CORS e inyección), Docker y CI/CD (26), PostgreSQL (26, comprobadas en PGlite con PostgreSQL 18), pruebas de integración (26) y preguntas de comportamiento (26). El banco queda en 713 preguntas de 20 temas. En las nuevas, la correcta es la opción más larga en un 16 % (la prueba pide menos de 40 %), y el detalle que salió de las opciones pasó a la explicación. Revisado en el navegador: los 20 temas, el modo práctica con todas las preguntas nuevas y 320 px en modo claro y oscuro, sin desbordes.

### Fase 8. Demos y videos (etapa B)

- [x] Video corto (WebM y MP4) de Mediateca, Comprobante, Reporteador y Cronista, grabado con Docker, Edge sin ventana y ffmpeg, en su artículo. Duran de 27 a 37 s, a 1200 × 750 y 30 cuadros por segundo, y pesan de 1 a 2.5 MB. Cada uno lleva su póster, `preload="none"` y un pie que describe el recorrido. Los scripts están en `scripts/videos/` (README, «Video de demostración»). Revisado a 320, 768, 1024 y 1280 px, en claro y en oscuro, sin desbordes.
- [x] GIF de cada uno para su README (los README son de otros repositorios: el push es tuyo). Están en una rama `readme-demo` de cada proyecto, con un commit. En Mediateca la rama trae además cuatro capturas, el crédito del contenido libre y la fase 6 terminada, y en Comprobante, el estado con la fase 8 publicada. Cómo subirlas: anexo A.3.
- [ ] **(tú)** Decidir si alguno tiene demo pública.

### Fase 9. Retos de PostgreSQL y Angular (etapa B)

- [x] Revisar si los retos de SQL del laboratorio pueden declarar el dialecto de PostgreSQL y, con eso, retos para los módulos del curso de PostgreSQL. Hecho el 4 de diciembre de 2026: un reto con `dialect: postgresql` corre tal cual sobre la base del curso, y hay 20 (14 de consultas, 3 de optimización y 3 de cambios de datos) en su propia sección del catálogo, en la entrevista y en el cierre de diez módulos del curso.
- [x] Para Angular: un cierre práctico en cada módulo. Hecho el 4 de diciembre de 2026: una lección «Mini-proyecto» al final de cada módulo que no tenía una (11: Primeros pasos ya cierra con «Un proyecto real», Señales con «Contador de tareas» y el Proyecto final no la necesita). El curso pasó de 82 a 93 lecciones. Cada una sigue el formato de `_data/course/angular/signals/task-counter.yml`: una lectura con un ejemplo que corre, dos etapas, una pregunta y «Tu turno», en español y en inglés. Son: `typescript/typed-cart`, `templates/product-card`, `control-flow/order-list`, `components/contact-list`, `services/favorites`, `forms/booking`, `http/product-search`, `routing/catalog-routes`, `rxjs/live-search`, `performance/fast-list` y `legacy/migration` (el primer ejercicio del apéndice).
  - **Verificado:** `npx vitest run` completo y `npm run check`; las pruebas de cada lección (`labs/course/engines/angular/lessons.test.ts`) y la comprobación AOT (`npm run angular:check`), que compilan las soluciones y los ejemplos de la lectura.
  - **Límite que salió al correr todo:** `scripts/course-data-angular.test.ts` pide de 1 a 3 archivos por ejercicio. Tres mini-proyectos traían 4 a 6 y se reagruparon (por ejemplo, los archivos de solo lectura pasaron a un solo `app.ts`).
  - Sigue sin haber retos del laboratorio con el motor de Angular: el cierre práctico es la lección.

### Fase 10. Curso de SQL Server (etapa B)

- [x] Las 48 lecciones que faltan (módulos 6 a 14), según `PLAN-CURSO-SQLSERVER.md`, verificadas contra el SQL Server local y con sus capturas. El curso tiene ya sus 76 lecciones. Cada módulo tiene su commit (de `f848b20` a `12cdd19`), después del de las sesiones y los planes en el ejecutor (`3987de8`). Lo que queda del curso (los dos mini-proyectos, los retos al cierre de cada módulo, el visor de planes y el cierre) sigue en `PLAN-CURSO-SQLSERVER.md`.
  - [x] Módulo 6: Subconsultas y CTE (6 lecciones). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 7: Funciones de ventana (5). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 8: Modificar datos (6). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 9: Diseñar tablas (6). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 10: Índices y planes (6). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 11: T-SQL programable (5 nuevas, con la piloto). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 12: Objetos programables (5). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 13: Concurrencia (5). Hecho el 4 de diciembre de 2026.
  - [x] Módulo 14: Seguridad y operación (4). Hecho el 4 de diciembre de 2026.

### Fase 11. PostgreSQL 19 en los proyectos (opcional)

- [x] Cambiar las imágenes de Docker, Testcontainers y CI de Mediateca, Comprobante, Reporteador y Cronista, correr sus pruebas y actualizar sus artículos. Hecho el 4 de diciembre de 2026.
  - Un commit en la rama `postgresql-19` de cada proyecto, que sale de `readme-demo`: Mediateca `98c2d4e`, Comprobante `f7e18db`, Reporteador `975243d` y Cronista `715d71f`. Traen `postgres:19` en `docker-compose.yml` y en Testcontainers, los comentarios de la CI, el PLAN.md, el README y, en Reporteador y Cronista, el banner, vuelto a dibujar.
  - Pruebas del backend contra la 19, todas en verde: Mediateca 602 unitarias y 137 de integración; Comprobante 571 y 94; Reporteador 106 y 44; Cronista 388 y 191. Además, Cronista completo en Docker, como proyecto aparte (`cronista-pg19`, ya borrado), pasó lo esencial de su prueba de humo: dos trabajadores latiendo, los reintentos, un error permanente que no se reintenta y los avisos en vivo a través de nginx.
  - Comprobado en un volumen desechable: la imagen de la 19 no arranca sobre datos de la 18. Se detiene con un error que dice que hay datos en `/var/lib/postgresql/18/docker` (no con «database files are incompatible», como decían los README antes de corregirlos). El README de Mediateca trae la sección «Pasar de PostgreSQL 18 a 19». El respaldo se hace dentro del contenedor (`pg_dumpall -f` y `docker compose cp`), porque en Windows PowerShell 5.1 `>` guarda en UTF-16 y la tubería hacia `docker` cambia los acentos por `?`. Solo se borra `mediateca_pgdata`; `appdata` se queda.
  - En el sitio (`ajustes-contenido`): la ficha de los cuatro proyectos (`_data/projects.yml`) y sus imágenes para compartir (`npm run og`), los ocho artículos y el CV (`latex/*/proyectos.tex`; sigue en dos hojas, 93 % y 96 % de la segunda). Los PDF de la raíz no se tocaron.
  - [ ] **(tú)** Antes de levantar tus contenedores con esta rama: pasar los datos de Mediateca como dice su README. En Comprobante, Reporteador y Cronista, `docker compose down -v` antes de levantar: siembran de nuevo sus datos de ejemplo, y se pierde lo que hayas creado a mano en ellos (en Cronista, tus tareas).
  - [ ] **(tú)** Subir cada `postgresql-19` y unirla después de `readme-demo` (los comandos están en A.3). La etiqueta `v1.0.0` va al final (A.4).

### Fase 12. Ramas de los agentes en el sitio (etapa C)

El 4 de diciembre trabajaron agentes en paralelo, en worktrees (`.claude/worktrees/agent-*`, ramas `worktree-agent-*`). Salieron de `d78b672`, no de `ajustes-contenido`, así que cada rama se une aparte y choca donde la auditoría también cambió. Unirlas es tuyo. No borres los worktrees de C++ y de Java: su motor sin commit solo está ahí.

- [x] **Índice de cursos con ilustraciones** (`worktree-agent-af7886939f0318c1b`, commits `0cfc30c` y `d0081fd`): tarjetas con una ilustración original, sus módulos y sus lecciones, iguales en la portada y en el índice, para los siete cursos (también React, C++ y Java, que aún no se publican). Choca con `ajustes-contenido` en `_layouts/home.html`, `assets/css/main.css` y `assets/css/course.css`.
- [x] **Retos de entrevista** (`worktree-agent-a7b0c575ed245b446`, `363d5f5`): una API de tareas en C# (`tasks-api`, categoría `api` del laboratorio) y una app de tareas en Angular, con pruebas ocultas. Verificado con `npm run check` y la suite completa; solo fallaron 3 pruebas de `labs/course/engines/angular/engine.test.ts` por tiempo, con varios agentes corriendo (solas pasan). Choca con `ajustes-contenido` en `README.md`, `_data/course/catalog.yml`, `_data/labs/challenge-ui.yml` y `scripts/challenges-data.test.ts`.
  - [ ] **(tú)** Decidir si aceptas `System.Text.Json` en el motor de C# del navegador (`dotnet/challenges/Core/Challenges.Core.csproj`) y el módulo 15, «Retos de entrevista», en el curso de Angular.
- [x] **Panel de administración local** (`worktree-agent-ae08bc8d1c2b1447a`, `52b73af`, `d28f8ec` y `85b12a9`): `npm run admin` abre `http://127.0.0.1:4470/` para editar el CV, las preguntas de Entrevista y los retos; el sitio publicado no lo incluye. Verificado: 6,825 pruebas en verde, y compila el CV con `xelatex`. Choca en `README.md`, `_config.yml` y `package.json`.
  - [ ] **(tú)** Elegir la contraseña con `npm run admin:clave` (solo se guarda su hash, fuera de git). Para «Compilar a PDF», `xelatex` tiene que estar en el PATH (MiKTeX ya está instalado) o descargada la imagen de TeX Live de Docker.
- [ ] **Curso de React** (`worktree-agent-aa1a588626473f2dd`, `edb60f2`, `12a70d0` y `40445ac`, sin cambios pendientes): el plan, el motor y el módulo 1 (7 lecciones), con el curso en `status: preview`. Siguen los módulos 2 a 14 y el cierre, según `PLAN-CURSO-REACT.md` de esa rama. Choca en `_config.yml`, `_data/course/catalog.yml` y `package.json`.
- [ ] **Curso de C++** (`worktree-agent-a01704876f67d3df4`, `09a3bb2`): el plan está hecho. El motor (fase 1 de `PLAN-CURSO-CPP.md`) quedó empezado y sin commit: las dependencias en `package.json`, cinco archivos de `labs/course/engines/cpp/` (`toolchain`, `wasi`, `sysroot`, `diagnostics` y `rules`) y `scripts/cpp-sysroot.mjs`. Faltan `program`, `worker`, `engine` y `scripts/cpp-engine.mjs`, el registro del motor y las pruebas.
- [ ] **Curso de Java** (`worktree-agent-aeb09691c76375720`, `f26c308`): el plan está hecho. El motor (fase 1 de `PLAN-CURSO-JAVA.md`) quedó empezado y sin commit: `labs/course/engines/java/`, `scripts/java-engine*` y su registro en archivos compartidos (`engine.ts`, `types.ts`, `main.ts`, `lesson.html`, `editor-api.ts`, `budget.mjs`, `build-labs.mjs` y `course-pages.mjs`). Son los mismos archivos donde se registra el motor de React: conviene unir React primero y rehacer encima el registro de Java.
- [ ] **(tú)** Unir las ramas, en este orden: la fase 11 en `ajustes-contenido` (las etapas A y B ya están en `main`, por el pull request #61); después el índice de cursos, el panel, los retos y React; C++ y Java, cuando su motor tenga commit.
- [ ] Después de cada unión: `npm run check`, `npm test` y la revisión en el navegador sobre la rama unida. Si fallan pruebas de `engine.test.ts` de Angular por tiempo, repetir ese archivo solo antes de culpar al cambio.

### Fase 13. Proyectos nuevos (etapa C)

Son los cinco que la portada anuncia "En camino". Cada uno tiene su carpeta junto a los demás proyectos (`F:\Respaldo\Respaldo\Cursos\<Nombre>`), con su repositorio local en `main`, todavía sin remoto, y un PLAN.md que manda. Cada uno deja su artículo (es/en), `tarjeta.yml` y `tarjeta.webp` en `docs/articulo/` para pasarlos al sitio. Revisado el 4 de diciembre a las 19:50: todos compilan y sus pruebas unitarias pasan, salvo donde se dice. Las de integración (con Testcontainers) no se volvieron a correr.

- [ ] **Anaquel**, inventario de farmacia con lotes y caducidades (puerto 8084). La fase 1 (núcleo) tiene su commit; pasan 164 pruebas unitarias. La fase 2 (datos) está escrita y sin commit; según su plan, sus 53 pruebas de integración pasaron contra PostgreSQL 19. Sigue: el commit de la fase 2 y la API (fase 3).
- [ ] **Consultorio**, agenda de citas con JWT y roles (8085). La fase 1 (núcleo) tiene su commit; pasan 125 unitarias. La fase 2 (datos: migración, repositorios y siete archivos de pruebas de integración) está escrita y sin commit, y esas pruebas no se han corrido. Sigue: correrlas, el commit y la API.
- [ ] **Trama**, inspector de mensajes HL7 v2 (8086). Se llamaba Segmento, pero chocaba con la clase `Segmento` de su propio modelo. La fase 1 (analizador) tiene su commit. La fase 2 (diccionario, perfiles, validación, anonimizador, ACK y comparación) está escrita y sin commit, y fallan 4 de sus 214 pruebas unitarias: OBX-5 con el tipo de OBX-2, el código de PID-8, las fechas con zona horaria en el anonimizador y el nulo explícito. Sigue: corregirlas, probar el comparador y el ACK, y el commit.
- [ ] **Centinela**, monitor de consultas lentas en SQL Server (8087). Las fases 0 a 2 (núcleo de análisis y generador de carga con planes reales) tienen su commit; pasan 125 unitarias. La fase 3 (almacén, migración, recolector y lector del servidor) está escrita y sin commit, todavía sin pruebas de integración. Sigue: esas pruebas, el commit y la API.
- [ ] **Dictamen**, revisión de pull requests con IA (8088). Las fases 0 y 1 tienen su commit, y de la 2, los clientes de Claude y de GitHub; no hay cambios sin commit y pasan 285 unitarias. La solución completa no compila porque `Dictamen.Api` todavía no tiene `Program.cs` (error CS5001); se arregla con la API. Sigue: el esquema y las migraciones (lo que falta de la fase 2) y la API.
- [ ] **(tú)** Crear en GitHub los repositorios `anaquel`, `consultorio`, `trama`, `centinela` y `dictamen` cuando quieras publicarlos; el remoto local se llama como el proyecto.
- [ ] **(tú)** Decidir: la EULA de la imagen de SQL Server en la CI de Centinela, si alguno tiene demo pública y la prueba de Dictamen con una clave real de Anthropic.
- [ ] Ponerlos en el sitio conforme terminen: su tarjeta sale de "En camino", y entran el artículo, las imágenes para redes y el video del recorrido. Si van también en el CV, hay que quitar algo a cambio: sus dos hojas van llenas (fase 3).

## 4. Criterios de aceptación

- `npm run check`, `npm test` y `dotnet test dotnet/challenges/Tests` en verde, y Jekyll compila.
- Ninguna página se desborda a lo ancho a 320 px.
- Ninguna descripción pasa de 155 caracteres.
- La portada muestra primero los proyectos terminados, cada uno con su nombre, su stack, su imagen y sus enlaces.
- Ningún artículo publicado habla de tareas internas.
- El CV menciona los proyectos y los cursos, y sus años coinciden con los del sitio.

---

## Anexo A. Textos para GitHub

Todo esto lo aplicas tú en GitHub. Los textos van en español, como los README; si prefieres el perfil en inglés, cada uno trae su versión.

### A.1 Perfil (github.com/settings/profile)

| Campo | Texto |
|---|---|
| Name | Rafael León Torres |
| Bio (máximo 160) | Ingeniero de software: C#/.NET, Angular, SQL Server y PostgreSQL. Escribo proyectos con pruebas y cursos interactivos. |
| Bio en inglés | Software engineer: C#/.NET, Angular, SQL Server, and PostgreSQL. I build tested projects and write interactive courses. |
| URL | `https://rafaelleontorres.github.io/mi-sitio2/` |
| Location | Tu ciudad y "México" (el sitio no dice la ciudad, así que no la invento). |
| Social accounts | `https://www.linkedin.com/in/rafael-leon-torres-75410999/` |

La bio no dice "Senior" a propósito: eso depende de la decisión 10. **Fijados** (Customize your pins), en este orden: `mediateca`, `comprobante`, `reporteador`, `cronista`, `homoclave` y `mi-sitio2`.

**README de perfil:** está listo en `F:\Respaldo\Respaldo\Cursos\RafaelLeonTorres` (un commit en `main`). Crea en GitHub un repositorio público llamado exactamente `RafaelLeonTorres`, vacío (sin README ni licencia), y desde esa carpeta:

```powershell
git remote add origin https://github.com/RafaelLeonTorres/RafaelLeonTorres.git
```

```powershell
git push -u origin main
```

### A.2 Repositorios (engrane de "About": Description, Website y Topics)

| Repositorio | Description | Website |
|---|---|---|
| `mediateca` | Gestor multimedia: escanea tus carpetas, completa los metadatos y reproduce en el navegador, con permisos por usuario. .NET 11, Angular 22 y PostgreSQL. | `https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-mediateca/` |
| `comprobante` | Genera y valida CFDI 4.0 con las reglas del SAT (esquemas, matriz de errores y sello) y dibuja su PDF, sin timbrado. .NET 11, Angular 22 y PostgreSQL. | `https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-comprobante/` |
| `reporteador` | Reportes en PDF y Excel desde un mismo motor: columnas, filtros, grupos, totales y gráficas, con vista previa. .NET 11, Angular 22 y PostgreSQL. | `https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-reporteador/` |
| `cronista` | Tareas programadas con reintentos y un panel en vivo; varios trabajadores sobre PostgreSQL sin ejecutar nada dos veces. .NET 11 y Angular 22. | `https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-cronista/` |
| `homoclave` | Librería .NET para la CURP y el RFC de México: valida, explica cada error, lee los datos y calcula la clave. Sin dependencias, compatible con AOT. | `https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-homoclave/` (cuando esté en nuget.org, su página ahí) |
| `mi-sitio2` | Mi sitio: portafolio, blog, cursos interactivos de C#, SQL Server, PostgreSQL y Angular, laboratorio y simulador de entrevistas. Jekyll en GitHub Pages. | `https://rafaelleontorres.github.io/mi-sitio2/` (la raíz, sin `index.html`) |

En inglés, si las prefieres:

- `mediateca`: Media library manager: scans your folders, fills in metadata, and streams in the browser, with per-user permissions. .NET 11, Angular 22, PostgreSQL.
- `comprobante`: Builds and validates Mexican CFDI 4.0 e-invoices against the SAT rules (schemas, error matrix, and seal) and renders them as PDF. .NET 11, Angular 22, PostgreSQL.
- `reporteador`: PDF and Excel reports from a single engine: columns, filters, groups, totals, and charts, with a live preview. .NET 11, Angular 22, PostgreSQL.
- `cronista`: Scheduled jobs with retries and a live dashboard; multiple workers on PostgreSQL without running anything twice. .NET 11, Angular 22.
- `homoclave`: .NET library for Mexico's CURP and RFC: validates them, explains each error, reads their data, and computes the key. No dependencies, AOT-compatible.
- `mi-sitio2`: My website: portfolio, blog, interactive C#, SQL Server, PostgreSQL, and Angular courses, a lab, and an interview simulator. Jekyll on GitHub Pages.

Topics:

- `mediateca`: `dotnet` `csharp` `aspnet-core` `entity-framework-core` `angular` `postgresql` `docker` `ffmpeg` `media-library` `self-hosted` `video-streaming`
- `comprobante`: `dotnet` `csharp` `aspnet-core` `angular` `postgresql` `cfdi` `cfdi-40` `sat` `factura-electronica` `e-invoicing` `xml` `xsd` `questpdf` `docker`
- `reporteador`: `dotnet` `csharp` `aspnet-core` `angular` `postgresql` `reporting` `pdf` `excel` `questpdf` `openxml` `docker`
- `cronista`: `dotnet` `csharp` `aspnet-core` `angular` `postgresql` `job-scheduler` `cron` `background-jobs` `retry` `server-sent-events` `testcontainers` `docker`
- `homoclave`: `dotnet` `csharp` `nuget` `curp` `rfc` `mexico` `validation` `aspnet-core` `aot`
- `mi-sitio2`: `jekyll` `github-pages` `portfolio` `blog` `csharp` `sql-server` `postgresql` `angular` `webassembly` `roslyn` `pglite` `interactive-tutorial`

**Repositorios de práctica:** archiva (Settings → Danger Zone → Archive this repository) o vuelve privados `PeliculasAngular`, `PeliculasReact`, `ApiPeliculas`, `CRUD_Angular_NET_SQL` y `WorkerServiceNet`. `ValidadorCurp` mejor privado: hace lo mismo que Homoclave.

**En cada repositorio**, Settings → General → Pull Requests → *Automatically delete head branches*: así las ramas se borran solas al unir cada pull request.

### A.3 Antes de la versión 1.0.0

Cada proyecto tiene una rama `readme-demo`, hecha desde el `main` de GitHub, con un commit: el GIF del recorrido en su README (fase 8).

- **Mediateca.** `fase-6-portafolio` ya está unida (pull request #3). `readme-demo` trae además la sección Capturas (el GIF, cuatro capturas y el crédito del contenido libre), el "Estado" con la fase 6 terminada y su PLAN.md al día.
- **Comprobante.** `readme-demo` trae además el "Estado" con la fase 8 publicada y las casillas de esa fase marcadas en su PLAN.md.
- **Reporteador y Cronista.** Solo el GIF.

Súbelas y abre un pull request en cada repositorio; el CI de cada uno lo revisa:

```powershell
git -C F:\Respaldo\Respaldo\Cursos\JellifinClon push -u mediateca readme-demo
git -C F:\Respaldo\Respaldo\Cursos\Comprobante push -u comprobante readme-demo
git -C F:\Respaldo\Respaldo\Cursos\Reporteador push -u reporteador readme-demo
git -C F:\Respaldo\Respaldo\Cursos\Cronista push -u cronista readme-demo
```

Las cuatro carpetas están en `postgresql-19`, que sale de `readme-demo` con un commit más: PostgreSQL 19 (fase 11). Los comandos de arriba suben `readme-demo` por su nombre, así que funcionan igual. Cuando esté unida `readme-demo`, sube `postgresql-19` y abre otro pull request en cada repositorio (si lo abres antes, mostrará también el commit del GIF):

```powershell
git -C F:\Respaldo\Respaldo\Cursos\JellifinClon push -u mediateca postgresql-19
git -C F:\Respaldo\Respaldo\Cursos\Comprobante push -u comprobante postgresql-19
git -C F:\Respaldo\Respaldo\Cursos\Reporteador push -u reporteador postgresql-19
git -C F:\Respaldo\Respaldo\Cursos\Cronista push -u cronista postgresql-19
```

Cuando unas los pull requests, el anexo A.5 dice cómo volver a `main` y borrar las ramas.
- **Homoclave.** La etiqueta `v1.0.0` dispara `publicar.yml`, que publica en nuget.org: antes configura Trusted Publishing y el secreto `NUGET_USER` (los pasos están al principio de ese archivo). Cuando el paquete esté publicado: la fecha en `CHANGELOG.md` en lugar de "(sin publicar)", el "Estado" del README, la insignia de NuGet en el README y, en el sitio, quitar "Publicar el paquete en nuget.org" del cierre del artículo (es/en). Esto último lo hago yo cuando me digas.

### A.4 Etiquetas y notas de la versión 1.0.0

Una etiqueta `v1.0.0` sobre el `main` de GitHub de cada proyecto, después de unir `readme-demo` y `postgresql-19` (A.3): las notas de abajo ya dicen PostgreSQL 19. Por ejemplo, para Cronista (en los demás cambia la carpeta y el remoto: `mediateca` está en `JellifinClon`, y cada remoto se llama como su repositorio):

```powershell
git -C F:\Respaldo\Respaldo\Cursos\Cronista fetch cronista
```

```powershell
git -C F:\Respaldo\Respaldo\Cursos\Cronista tag -a v1.0.0 cronista/main -m "Cronista 1.0.0"
```

```powershell
git -C F:\Respaldo\Respaldo\Cursos\Cronista push cronista v1.0.0
```

Después, en GitHub: Releases → Draft a new release → la etiqueta `v1.0.0`, título "v1.0.0" y el texto de abajo.

#### Mediateca

```markdown
Primera versión de Mediateca: un gestor para tu colección de películas, series, anime y música, que la organiza con sus metadatos y la reproduce en el navegador, con permisos por usuario.

### Qué trae
- Bibliotecas en cualquier carpeta de tus discos, montados de solo lectura, con escaneo incremental en un proceso aparte, a mano o con horario.
- Metadatos de IMDb (por OMDb) para películas y series, y de AniList para el anime.
- Reproductor propio que retoma donde te quedaste, con "Continuar viendo", "A continuación" y subtítulos.
- Usuarios y permisos: cada quien ve solo las bibliotecas que le das.
- Primer arranque en un comando: crea la base de datos, pide la cuenta de administrador y queda corriendo.

### Cómo probarlo
Con Docker Desktop, en Windows: `powershell -ExecutionPolicy Bypass -File .\setup.ps1`, y abre http://localhost:8080. Los pasos para macOS y Linux están en el README.

### Con qué está hecho
.NET 11, EF Core 11, PostgreSQL 19 y Angular 22, en cuatro contenedores. Pruebas unitarias, de integración (con un PostgreSQL real, por Testcontainers) y de Angular en cada pull request.

Cómo funciona y por qué se hizo así: https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-mediateca/
```

#### Comprobante

```markdown
Primera versión de Comprobante: genera y valida XML de CFDI 4.0, sin timbrado, y dibuja su representación impresa en PDF.

### Qué trae
- CFDI 4.0 de ingreso y de egreso con los emisores de prueba del SAT, con importes e impuestos calculados con los redondeos del Anexo 20.
- Sello con los certificados de prueba del SAT: la cadena original sale del XSLT oficial y el sello es RSA con SHA-256.
- Validación de cualquier XML CFDI 4.0 contra los esquemas del SAT, las reglas de la matriz de errores y el sello, con el código de cada hallazgo.
- 19 catálogos del SAT (151,346 filas) en PostgreSQL, con búsqueda por clave y por texto.
- PDF con plantilla propia en hoja carta: logo, código QR del SAT y conceptos.

### Cómo probarlo
Con Docker: `docker compose up -d --build --wait`, y abre http://localhost:8081.

### Con qué está hecho
.NET 11, EF Core 11, PostgreSQL 19, Angular 22 y QuestPDF, en tres contenedores. 571 pruebas unitarias y 94 de integración en el backend (contra un PostgreSQL 19 real) y 262 en Angular.

Cómo funciona y por qué se hizo así: https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-comprobante/
```

#### Reporteador

```markdown
Primera versión de Reporteador: reportes en PDF y Excel sobre las ventas de una distribuidora ficticia, con vista previa, que salen de un mismo motor.

### Qué trae
- Cuatro orígenes (ventas, pedidos, productos y clientes), con hasta 12 columnas, 8 filtros, 3 niveles de grupo y 3 criterios de orden.
- Suma, promedio, mínimo, máximo, conteo y porcentajes ponderados.
- Vista previa que se actualiza sola, con cada error junto al filtro que lo causa.
- PDF con encabezados repetidos, subtotales, gráfica en vector y "Página X de Y"; Excel con números y fechas de verdad, fórmulas SUBTOTAL y grupos que se contraen.
- API REST con OpenAPI y Scalar.

### Cómo probarlo
Con Docker: `docker compose up -d --build --wait`, y abre http://localhost:8082.

### Con qué está hecho
.NET 11, EF Core 11, PostgreSQL 19, Angular 22, QuestPDF y Open XML SDK, en tres contenedores. 106 pruebas unitarias y 44 de integración en el backend y 65 en Angular; los libros abren en Excel sin pedir reparación.

Cómo funciona y por qué se hizo así: https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-reporteador/
```

#### Cronista

```markdown
Primera versión de Cronista: un servicio de tareas programadas con reintentos y un panel en vivo.

### Qué trae
- Cuatro formas de programar: cron (con zona horaria y horario de verano), intervalo fijo sin deriva, una sola vez y a pedido.
- Reintentos que sobreviven a un reinicio: hasta 10 intentos con espera fija, lineal o exponencial, tope y jitter.
- Varios trabajadores sin duplicar: cada ejecución la toma uno solo (FOR UPDATE SKIP LOCKED) con un arrendamiento; si un trabajador muere, otro la recoge.
- Cuatro tipos de tarea (http, con guardia contra SSRF; espera; falla, y purga). Agregar otro es implementar una interfaz.
- Panel en vivo con indicadores, gráfica, tareas e historial de cada intento, y API REST con OpenAPI y Scalar.

### Cómo probarlo
Con Docker: `docker compose up -d --build --wait`, y abre http://localhost:8083. Las tareas de ejemplo empiezan a correr solas.

### Con qué está hecho
.NET 11, EF Core 11, PostgreSQL 19 y Angular 22, en cinco contenedores. 388 pruebas unitarias y 191 de integración en el backend (contra un PostgreSQL 19 real), 281 en Angular y una prueba de humo en la CI.

Cómo funciona y por qué se hizo así: https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-cronista/
```

#### Homoclave

```markdown
Primera versión de Homoclave, una librería de .NET para la CURP y el RFC de México.

- Validación de la CURP: formato, fecha, sexo (H, M, X), entidad, palabras inconvenientes y dígito verificador.
- Validación del RFC de personas físicas y morales: formato, fecha, genéricos, palabras inconvenientes y dígito verificador.
- Todos los problemas en un solo resultado, cada uno con un código estable, un mensaje en español y su gravedad.
- Correspondencia de una CURP o un RFC con los datos de una persona.
- Cálculo de las primeras 16 posiciones de la CURP y del RFC probable de una persona física.
- `IParsable`, `ISpanParsable`, conversores de System.Text.Json y atributos `[Curp]` y `[Rfc]`.

.NET 8 o posterior, sin dependencias, compatible con recorte y AOT. 145 pruebas en .NET 8, 10 y 11, en Linux y en Windows.

    dotnet add package Homoclave

Cómo funciona y por qué se hizo así: https://rafaelleontorres.github.io/mi-sitio2/blog/como-funciona-homoclave/
```

### A.5 Ramas viejas

**`mi-sitio2`.** Todas estas ya están en `main` (lo revisé con `git branch --merged origin/main`). `ajustes-auditoria` también, por el pull request #61, y nunca se subió: se borra con `git branch -d ajustes-auditoria`. `ajustes-contenido` se queda hasta que se una el pull request de la fase 11, igual que las ramas `worktree-agent-*` (fase 12), que además necesitan `git worktree remove` antes de borrarse.

```powershell
git push origin --delete curso-interactivo cv-carta-latex laboratorio-fase-0 laboratorio-fase-1 laboratorio-fase-2 laboratorio-fase-3 laboratorio-fase-4 laboratorio-fase-5 laboratorio-fase-6 proyecto-comprobante proyecto-cronista proyecto-homoclave proyecto-mediateca proyecto-reporteador rediseno-jekyll-2026
```

```powershell
git branch -d curso-interactivo cv-carta-latex laboratorio-fase-0 laboratorio-fase-1 laboratorio-fase-2 laboratorio-fase-3 laboratorio-fase-4 laboratorio-fase-5 laboratorio-fase-6 proyecto-comprobante proyecto-cronista proyecto-homoclave proyecto-mediateca proyecto-reporteador rediseno-jekyll-2026 master
```

**Proyectos.** Primero une las ramas `readme-demo` y `postgresql-19` (A.3). Después, en cada carpeta se pasa a `main`, se pone al día con el de GitHub y se borran las ramas ya unidas: `readme-demo`, `postgresql-19` y las de antes (`fase-6-portafolio` de Mediateca ya está unida, por el pull request #3). Si activaste *Automatically delete head branches* (A.2), GitHub ya borró sus `readme-demo` y `postgresql-19`, y el `push --delete` avisa que no existen; las demás se borran igual.

```powershell
cd F:\Respaldo\Respaldo\Cursos\JellifinClon; git fetch mediateca; git switch main; git merge --ff-only mediateca/main; git branch -d fase-6-portafolio readme-demo postgresql-19; git push mediateca --delete fase-6-portafolio readme-demo postgresql-19
```

```powershell
cd F:\Respaldo\Respaldo\Cursos\Comprobante; git fetch comprobante; git switch main; git merge --ff-only comprobante/main; git branch -d readme-demo postgresql-19; git push comprobante --delete readme-demo postgresql-19
```

```powershell
cd F:\Respaldo\Respaldo\Cursos\Reporteador; git fetch reporteador; git switch main; git merge --ff-only reporteador/main; git branch -d implementacion retoques readme-demo postgresql-19; git push reporteador --delete implementacion retoques readme-demo postgresql-19
```

```powershell
cd F:\Respaldo\Respaldo\Cursos\Cronista; git fetch cronista; git switch main; git merge --ff-only cronista/main; git branch -d implementacion readme-demo postgresql-19; git push cronista --delete implementacion readme-demo postgresql-19
```

En Homoclave estás en `implementacion` y tu `main` local está atrás del de GitHub; por eso primero se pasa a `main` y se pone al día:

```powershell
cd F:\Respaldo\Respaldo\Cursos\Homoclave; git fetch homoclave; git switch main; git merge --ff-only homoclave/main; git branch -d implementacion; git push homoclave --delete implementacion
```

## Anexo B. Prueba con lector de pantalla (NVDA)

Una hora alcanza para el sitio; cada proyecto, unos 20 minutos. La revisión automática (contraste, desbordes, nombres accesibles) ya está hecha; esto es lo que solo se sabe escuchando.

### Preparación

1. Instala NVDA desde nvaccess.org (gratis). Úsalo con Edge, Chrome o Firefox.
2. La tecla NVDA es **Insert**. Abre NVDA → Herramientas → **Visor de voz**: muestra por escrito lo que dice, y de ahí copias lo que anotes.
3. Si va muy rápido: Insert + Ctrl + flecha abajo baja la velocidad. **Ctrl** lo calla.

| Tecla | Qué hace |
|---|---|
| Insert + T | Lee el título de la pestaña |
| Insert + flecha abajo | Lee todo desde donde estás |
| H y Shift + H, o 1 a 6 | Siguiente o anterior encabezado, o del nivel que pulses |
| D | Siguiente región (encabezado del sitio, navegación, contenido, pie) |
| K, B, F, T, G | Siguiente enlace, botón, campo de formulario, tabla, imagen |
| Insert + F7 | Lista de enlaces, encabezados y regiones de la página |
| Tab y Shift + Tab | Lo que se puede enfocar, en orden |
| Insert + Espacio | Cambia entre modo exploración (leer) y modo foco (escribir en un campo o un editor) |
| Ctrl + Alt + flechas | Moverse por las celdas de una tabla |

### Qué revisar

**En cada página:** que el título se lea al cargar; que el primer Tab sea "Saltar al contenido" y lleve al contenido; que haya un solo encabezado de nivel 1 y los demás vayan en orden; que en Insert + F7 ningún enlace se llame igual que otro que lleva a otro lugar ("Leer el artículo" debe decir de cuál).

1. **Inicio (español e inglés).** Las regiones con D; el botón del tema dice su nombre y si está activado; "English" se pronuncia en inglés; el bloque de código del inicio no estorba al leer; las tarjetas de proyecto dicen el nombre, qué hacen y adónde llevan sus dos enlaces.
2. **Una publicación** (por ejemplo, Cronista). El índice dice si está abierto o cerrado; el botón "Copiar" de un bloque de código dice qué copió; las imágenes se describen bien; en una tabla, al moverte con Ctrl + Alt + flechas se leen los encabezados; la caja de "Sigue leyendo" y la de contacto al final.
3. **Una lección del curso de C# y una de SQL.** Entrar al editor (modo foco), escribir y salir de él con el teclado sin quedar atrapado; al ejecutar, el resultado (bien o mal) se lee solo, sin buscarlo; las pistas y la solución dicen si están abiertas; en una pregunta de opción, el grupo tiene nombre y la respuesta se anuncia.
4. **Laboratorio.** Un simulador y un reto: los controles tienen nombre y lo que cambia se anuncia o se encuentra fácil.
5. **Entrevista.** Elegir tema y modo, contestar una pregunta (la retroalimentación se lee sola), el avance y el resultado final.

**En los proyectos** (Reporteador, Comprobante y Cronista; sus README dicen que esta prueba falta): los campos de los formularios dicen su nombre y sus errores; las tablas se leen con sus encabezados; un diálogo recibe el foco al abrirse y lo devuelve al cerrarse; en el panel de Cronista, lo que se actualiza en vivo no interrumpe a cada rato; en Reporteador, abre un PDF con NVDA y revisa que lea la tabla en orden.

### Cómo anotarlo

Una fila por hallazgo, y me pasas la tabla para corregirlo:

| Página | Qué hiciste (teclas) | Qué dijo NVDA | Qué esperabas | ¿Te impidió seguir? |
|---|---|---|---|---|
| | | | | |
