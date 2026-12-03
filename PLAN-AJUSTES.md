# Plan: ajustes de la auditoría (diciembre de 2026)

El 3 de diciembre de 2026 se auditó el sitio completo: la portada, los 26 artículos, los 4 cursos, el laboratorio, la entrevista, el CV, las cartas y los repositorios de GitHub. Este plan reúne todo lo que salió y cómo se resuelve. La lista original, con el detalle de cada hallazgo, está en `Claude outputs/auditoria-sitio-2026-12-03.md` (fuera de git).

Dónde vive cada cosa:

- **Este plan:** `PLAN-AJUSTES.md` en la raíz del repositorio. Jekyll no lo publica (está en `exclude` de `_config.yml`).
- **Ramas:** la etapa A va en `ajustes-auditoria`, creada desde `origin/main`; la etapa B, en una rama que sale de esa (ver la sección 1).
- **Quién hace qué:** lo marcado con **(tú)** depende de tus cuentas (GitHub, NuGet) o de una decisión tuya. Lo demás lo hace Claude en la rama, con commits. El push y los pull requests los haces tú.

Cada casilla se marca al terminar.

---

## 1. Etapas

| Etapa | Qué incluye | Rama |
|---|---|---|
| A | Fases 1 a 6: portada, artículos, CV y cartas, cursos, fuentes y RSS, y lo de GitHub preparado | `ajustes-auditoria` |
| B | Fases 7 a 11: entrevista, demos y videos, retos de PostgreSQL y Angular, curso de SQL Server y PostgreSQL 19 | `ajustes-contenido`, que sale de `ajustes-auditoria` |

La etapa A se puede publicar en cuanto esté lista (un pull request). La etapa B es contenido nuevo y grande; va después, en su propio pull request.

## 2. Decisiones

1. **Plan aparte.** `PLAN.md` es el plan del laboratorio y ya mide 56 kB. Estos ajustes tocan todo el sitio, así que van en su propio plan.
2. **Proyectos terminados primero y con tarjeta completa.** Cada tarjeta lleva el nombre, qué resuelve en una línea, el stack, el banner del repositorio (claro u oscuro, según el tema) y dos enlaces: el artículo y el código. Los cinco que vienen pasan a un bloque "En camino", más chico y sin enlaces.
3. **El stack sale del título.** El nombre del proyecto va en `name` y el stack en `stack`. El Inventario de farmacia se anuncia con el stack que usan los terminados (.NET 11, Angular 22 y PostgreSQL), no con .NET 9 y Angular 19.
4. **Los años de experiencia se calculan.** El sitio los calcula al compilar, a partir de `career_start` en `_data/profile.yml`; el CV y la carta, a partir del año en que se compilan. Para que el número cambie solo en enero, el workflow vuelve a publicar el sitio el día 1 de cada mes.
5. **Los PDF del CV se compilan al publicar.** En esta computadora no hay TeX, y el workflow ya compila los cuatro documentos con TeX Live en cada pull request. Ahora también los compila antes de construir el sitio, y el sitio publica esos PDF. Los de la raíz quedan para ver el sitio en local (se actualizan con `latex/compilar.ps1`).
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
- [ ] Revisión en el navegador a 320, 375, 768, 1024 y 1280 px, en los dos temas y en los dos idiomas (se hace con la etapa A completa).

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

- [ ] Textos del perfil (nombre, bio, sitio y ubicación) y de cada repositorio (descripción, temas y sitio web).
- [ ] README de perfil en un repositorio local `F:\Respaldo\Respaldo\Cursos\RafaelLeonTorres`, listo para subir.
- [ ] Notas de la versión `v1.0.0` de cada proyecto.
- [ ] **(tú)** Aplicar los textos en GitHub, fijar los cinco proyectos y el sitio, y archivar o volver privados los repositorios de práctica.
- [ ] **(tú)** `mi-sitio2`: el sitio web a la raíz (sin `index.html`) y la descripción.
- [ ] **(tú)** Crear el repositorio `RafaelLeonTorres` en GitHub y subir el README de perfil.
- [ ] **(tú)** Etiquetas y releases `v1.0.0`.
- [ ] **(tú)** Publicar Homoclave en nuget.org (pasos al principio de `.github/workflows/publicar.yml` de su repositorio).
- [ ] **(tú)** Borrar las ramas viejas (comandos en el anexo A).
- [ ] **(tú)** Prueba con lector de pantalla (guía en el anexo B).
- [ ] **(tú)** Decidir el titular (decisión 10) y, si quieres, cambiar la foto.

### Fase 7. Entrevista (etapa B)

- [ ] Angular, de 34 a 50 preguntas.
- [ ] Temas nuevos, con 25 preguntas o más cada uno: seguridad web (OWASP, JWT, CORS e inyección), Docker y CI/CD, PostgreSQL, pruebas de integración y preguntas de comportamiento.

### Fase 8. Demos y videos (etapa B)

- [ ] Video corto (WebM y MP4) de Mediateca, Comprobante, Reporteador y Cronista, grabado con Docker, Edge sin ventana y ffmpeg, en su artículo.
- [ ] GIF de cada uno para su README (los README son de otros repositorios: el push es tuyo).
- [ ] **(tú)** Decidir si alguno tiene demo pública.

### Fase 9. Retos de PostgreSQL y Angular (etapa B)

- [ ] Revisar si los retos de SQL del laboratorio pueden declarar el dialecto de PostgreSQL y, con eso, retos para los módulos del curso de PostgreSQL.
- [ ] Para Angular: retos que usen el motor del curso, o al menos un cierre práctico en cada módulo.

### Fase 10. Curso de SQL Server (etapa B)

- [ ] Las 48 lecciones que faltan (módulos 6 a 14), según `PLAN-CURSO-SQLSERVER.md`, verificadas contra el SQL Server local y con sus capturas.

### Fase 11. PostgreSQL 19 en los proyectos (opcional)

- [ ] Cambiar las imágenes de Docker, Testcontainers y CI de Mediateca, Comprobante, Reporteador y Cronista, correr sus pruebas y actualizar sus artículos. El push de cada repositorio es tuyo.

## 4. Criterios de aceptación

- `npm run check`, `npm test` y `dotnet test dotnet/challenges/Tests` en verde, y Jekyll compila.
- Ninguna página se desborda a lo ancho a 320 px.
- Ninguna descripción pasa de 155 caracteres.
- La portada muestra primero los proyectos terminados, cada uno con su nombre, su stack, su imagen y sus enlaces.
- Ningún artículo publicado habla de tareas internas.
- El CV menciona los proyectos y los cursos, y sus años coinciden con los del sitio.

---

## Anexo A. Textos para GitHub

Se llena en la fase 6.

## Anexo B. Prueba con lector de pantalla (NVDA)

Se llena en la fase 6.
