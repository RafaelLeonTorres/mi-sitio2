// @ts-check
// Graba los videos de demostración de los proyectos: WebM, MP4 y un póster en assets/video/ para
// su artículo y, si se da una carpeta, un GIF para el README de cada repositorio. Cada app tiene
// que estar corriendo con sus datos de ejemplo (docker compose up -d --wait en su carpeta).
//
//   node scripts/videos/grabar-demos.mjs [nombre de la demo | todos] [carpeta para los GIF]
//
// Las direcciones por omisión son las de cada docker-compose.yml; se cambian con variables como
// COMPROBANTE_URL o CRONISTA_URL. Mediateca pide sesión: ver mediateca-demo.yml.
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirGrabadora, pausa } from './grabador.mjs';

const VIDEOS = fileURLToPath(new URL('../../assets/video/', import.meta.url));

/**
 * @typedef {Awaited<ReturnType<typeof abrirGrabadora>>} Grabadora
 * @typedef {object} Demo
 * @property {string} url
 * @property {(g: Grabadora, base: string) => Promise<void>} guion
 * @property {{ ancho: number, fps: number }} [gif] si el GIF pesa mucho (800 px y 10 cuadros por
 *   segundo si no se da)
 */

/**
 * @param {string} base
 * @param {string} ruta
 * @returns {Promise<any>}
 */
async function api(base, ruta) {
  const respuesta = await fetch(base + ruta).catch(() => null);
  if (!respuesta?.ok) {
    throw new Error(
      `${base}${ruta} no respondió. ¿Está corriendo la app? docker compose up -d --wait`,
    );
  }
  return respuesta.json();
}

/**
 * Comprobante: un CFDI con retenciones y descuento, su XML sellado, el diálogo del PDF y el
 * validador con un CFDI que trae errores.
 * @type {Demo['guion']}
 */
async function comprobante(g, base) {
  await g.navegar(`${base}/`);
  await g.esperar("document.body.innerText.includes('Catálogos del SAT publicados')", 'el inicio');
  await g.puntero(640, 430);
  await g.grabar();
  await g.pausa(1800);

  await g.clic('nav a', 'Generar');
  await g.esperar(
    "document.querySelector('main h1')?.textContent.includes('Generar un CFDI')",
    'el formulario',
  );
  await g.pausa(700);
  await g.clic('button', 'Con retenciones y descuento');
  await g.esperar(
    `(() => {
      const totales = document.querySelector('section.totales')?.textContent ?? '';
      return totales.includes('MXN') && !totales.includes('Agrega un concepto');
    })()`,
    'los totales',
  );
  await g.pausa(800);
  await g.desplazar('h2', { texto: 'Conceptos' });
  await g.pausa(2200);
  await g.desplazar('section.totales');
  await g.pausa(2200);

  await g.clic('button', 'Generar CFDI');
  await g.esperar(
    "document.querySelector('section.resultado app-revision-xml')?.textContent.includes('<cfdi:Comprobante')",
    'el XML generado',
  );
  await g.desplazar('section.resultado');
  await g.pausa(1500);
  g.marcarPoster();
  await g.pausa(1500);

  await g.clic('section.resultado button', 'Descargar PDF');
  await g.esperar(
    "document.querySelector('mat-dialog-container .mdc-dialog__surface')",
    'el diálogo',
  );
  await g.pausa(2400);
  await g.clic('mat-dialog-container button', 'Cancelar');
  await g.pausa(600);

  await g.clic('nav a', 'Validar');
  await g.esperar(
    "document.querySelector('main h1')?.textContent.includes('Validar')",
    'el validador',
  );
  await g.pausa(700);
  await g.clic('button', 'Un CFDI con errores');
  await g.esperar(
    "document.querySelector('section.resultado h2')?.textContent.includes('Un CFDI con errores')",
    'el reporte del validador',
  );
  await g.desplazar('section.resultado');
  await g.pausa(2000);
  await g.desplazar('section.grupo');
  await g.pausa(2600);
}

/**
 * Reporteador: un ejemplo con grupos, subtotales y gráfica; después la gráfica cambia de tipo y de
 * categorías, y se descarga el PDF.
 * @type {Demo['guion']}
 */
async function reporteador(g, base) {
  await g.navegar(`${base}/`);
  await g.esperar("document.querySelector('a.ejemplo')", 'los ejemplos');
  await g.puntero(640, 430);
  await g.grabar();
  await g.pausa(1500);

  await g.clic('a.ejemplo', 'Ventas por región y categoría');
  await g.esperar(
    "document.querySelectorAll('app-tabla-reporte tbody tr').length > 5",
    'la vista previa',
  );
  await g.pausa(2200);
  await g.mover('app-tabla-reporte tbody tr');
  await g.evaluar(
    "document.querySelector('app-tabla-reporte .desplazable').scrollTo({ top: 380, behavior: 'smooth' }); true",
  );
  await g.pausa(2000);

  await g.clic('summary', 'Gráfica');
  await g.pausa(800);
  await g.clic('mat-select', 'Tipo de gráfica');
  await g.pausa(500);
  await g.clic('mat-option', 'Dona');
  await g.pausa(2000);
  g.marcarPoster();
  await g.clic('mat-select', 'Categorías');
  await g.pausa(500);
  await g.clic('mat-option', 'Categoría');
  await g.pausa(2200);

  await g.clic('section.resultado button', 'Descargar PDF');
  await g.pausa(2200);
}

/**
 * Cronista: el resumen, las tareas, una ejecución que se reintentó y el formulario de una tarea
 * nueva con la vista previa de su programación y de sus reintentos.
 * @type {Demo['guion']}
 */
async function cronista(g, base) {
  // La ejecución que se abre es la última de «Servicio inestable»: falla dos veces y a la tercera
  // sale bien. Si en este momento está corriendo, se espera a que termine.
  const tareas = await api(base, `/api/tareas?q=${encodeURIComponent('Servicio inestable')}`);
  const tarea = tareas.elementos[0];
  if (!tarea) throw new Error('No encontré la tarea «Servicio inestable». ¿Se borró de la base?');
  for (let intento = 0; ; intento++) {
    const { elementos } = await api(base, `/api/ejecuciones?tareaId=${tarea.id}&tamano=1`);
    if (elementos[0]?.estado === 'exitosa' && elementos[0].intentosHechos >= 3) break;
    if (intento === 45) throw new Error('«Servicio inestable» no terminó una ejecución en 90 s.');
    await pausa(2000);
  }

  await g.navegar(`${base}/`);
  await g.esperar(
    "document.querySelector('.indicador') && document.querySelector('svg.grafica')",
    'el resumen',
  );
  await g.puntero(640, 430);
  await g.grabar();
  await g.pausa(1200);
  g.marcarPoster();
  await g.pausa(1000);

  await g.clic('nav a', 'Tareas');
  await g.esperar("document.querySelectorAll('tbody tr').length >= 8", 'las tareas');
  await g.pausa(1600);
  await g.clic(`tr:has(a[href="/tareas/${tarea.id}"]) a[href^="/ejecuciones/"]`);
  await g.esperar("document.querySelectorAll('li.intento').length >= 3", 'los intentos');
  await g.pausa(1200);
  await g.desplazar('li.intento', { margen: 120 });
  await g.pausa(3000);

  await g.clic('nav a', 'Tareas');
  await g.esperar("document.querySelectorAll('tbody tr').length >= 8", 'las tareas');
  await g.pausa(500);
  await g.clic('a', 'Nueva tarea');
  await g.esperar(
    "document.querySelector('.vista-previa ol li') && document.querySelector('#s-reintentos')",
    'el formulario',
  );
  await g.pausa(600);
  await g.clic('input', 'Nombre');
  await g.escribir('Respaldo nocturno de facturas');
  await g.pausa(600);
  await g.desplazar('#s-cuando');
  await g.pausa(900);
  await g.clic('button', 'De lunes a viernes a las 8:00');
  await g.pausa(2400);
  await g.desplazar('#s-reintentos');
  await g.pausa(3000);
}

/**
 * Mediateca: el inicio, la biblioteca de películas con su búsqueda, la ficha con los metadatos, el
 * reproductor (con un salto en la barra de avance) y un álbum de música. Mediateca pide sesión:
 * la cuenta sale de MEDIATECA_USUARIO y MEDIATECA_CLAVE, y la sesión se abre antes de grabar,
 * así que la contraseña no aparece en el video. Conviene una copia aparte con datos de prueba
 * (las películas abiertas de la Blender Foundation y un álbum con licencia libre).
 * @type {Demo['guion']}
 */
async function mediateca(g, base) {
  const usuario = process.env['MEDIATECA_USUARIO'];
  const clave = process.env['MEDIATECA_CLAVE'];
  if (!usuario || !clave) {
    throw new Error('Mediateca pide sesión: define MEDIATECA_USUARIO y MEDIATECA_CLAVE.');
  }
  await g.navegar(`${base}/`);
  const cuenta = JSON.stringify({ userName: usuario, password: clave, rememberMe: false });
  // El token XSRF llega en una galleta con /api/auth/me y vuelve en la cabecera X-XSRF-TOKEN. Va
  // ligado al usuario: después de iniciar sesión se pide otro.
  const xsrf = `decodeURIComponent((document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN=')) ?? '=').split('=')[1])`;
  const estado = await g.evaluar(`(async () => {
    await fetch('/api/auth/me');
    const respuesta = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': ${xsrf} },
      body: JSON.stringify(${cuenta}),
    });
    await fetch('/api/auth/me');
    return respuesta.status;
  })()`);
  if (estado >= 300) throw new Error(`Mediateca no aceptó la cuenta (${estado}).`);

  const posteresListos = `(() => {
    const posteres = [...document.querySelectorAll('a.card img')];
    return posteres.length >= 3 && posteres.every((imagen) => imagen.complete);
  })()`;
  await g.navegar(`${base}/`);
  await g.esperar(posteresListos, 'los pósteres del inicio');
  // Cada grabación empieza sin progreso guardado, para que la ficha diga «Reproducir» y no
  // «Continuar desde…» (una película o un álbum marcados como no vistos pierden su posición).
  await g.evaluar(`(async () => {
    const ids = [...document.querySelectorAll('a.card')].map((a) => a.pathname.split('/').pop());
    const cabeceras = { 'X-XSRF-TOKEN': ${xsrf} };
    for (const id of ids) await fetch('/api/items/' + id + '/played', { method: 'DELETE', headers: cabeceras });
    return true;
  })()`);
  await g.navegar(`${base}/`);
  await g.esperar(posteresListos, 'los pósteres del inicio');
  await g.puntero(640, 430);
  await g.grabar();
  await g.pausa(2000);

  await g.clic('a.library', 'Películas');
  await g.esperar(
    "document.querySelector('h1')?.textContent.includes('Películas') && document.querySelectorAll('a.card').length >= 3",
    'la biblioteca de películas',
  );
  await g.pausa(1200);
  await g.clic('input', 'Buscar por título');
  await g.escribir('bunny', 90);
  await g.esperar(
    "document.querySelectorAll('a.card').length === 1",
    'el resultado de la búsqueda',
  );
  await g.pausa(1000);
  await g.clic('a.card', 'Big Buck Bunny');
  await g.esperar(
    "document.querySelector('h1')?.textContent.includes('Big Buck Bunny') && document.querySelector('a[href^=\"/reproducir/\"]')",
    'la ficha',
  );
  await g.pausa(1800);
  g.marcarPoster();
  await g.pausa(800);

  await g.clic('a[href^="/reproducir/"]');
  await g.esperar("document.querySelector('video')?.currentTime > 0.5", 'que empiece el video');
  await g.pausa(1500);
  // Un clic en la barra de avance salta a los dos minutos.
  await g.clic('input', 'Barra de avance', { enX: 0.19 });
  await g.pausa(4500);

  await g.clic('a', 'Volver al detalle');
  await g.esperar(
    "document.querySelector('h1')?.textContent.includes('Big Buck Bunny')",
    'la ficha',
  );
  await g.pausa(800);
  await g.clic('a', 'Inicio');
  await g.esperar(posteresListos, 'el inicio');
  await g.pausa(1500);
  await g.clic('a.library', 'Música');
  await g.esperar("document.querySelector('a.card')", 'la biblioteca de música');
  await g.pausa(800);
  await g.clic('a.card', 'Ghosts');
  await g.esperar("document.querySelectorAll('a.child').length > 10", 'las pistas del álbum');
  await g.pausa(1500);
  await g.clic('button', 'Reproducir álbum');
  // El audio no está en la página: la pista que suena se marca con el ícono del ecualizador.
  await g.esperar(
    "[...document.querySelectorAll('mat-icon')].some((icono) => icono.textContent.trim() === 'equalizer')",
    'que empiece la música',
  );
  await g.pausa(3500);
}

/** @type {Record<string, Demo>} */
const DEMOS = {
  comprobante: { url: 'http://localhost:8081', guion: comprobante },
  reporteador: { url: 'http://localhost:8082', guion: reporteador },
  cronista: { url: 'http://localhost:8083', guion: cronista },
  // Los cuadros de las películas pesan en un GIF: el de Mediateca va más chico y más lento.
  mediateca: { url: 'http://localhost:8080', guion: mediateca, gif: { ancho: 720, fps: 8 } },
};

const pedido = process.argv[2] ?? 'todos';
const carpetaGif = process.argv[3] ? resolve(process.argv[3]) : undefined;
const nombres = pedido === 'todos' ? Object.keys(DEMOS) : [pedido];

for (const nombre of nombres) {
  const demo = DEMOS[nombre];
  if (!demo) {
    throw new Error(
      `No conozco la demo «${nombre}». Hay: ${Object.keys(DEMOS).join(', ')} y todos.`,
    );
  }
  const base = (process.env[`${nombre.toUpperCase()}_URL`] ?? demo.url).replace(/\/$/, '');
  const g = await abrirGrabadora();
  try {
    await demo.guion(g, base);
    const resultado = await g.terminar({
      webm: join(VIDEOS, `${nombre}.webm`),
      mp4: join(VIDEOS, `${nombre}.mp4`),
      poster: join(VIDEOS, `${nombre}.webp`),
      ...(carpetaGif ? { gif: join(carpetaGif, `${nombre}.gif`) } : {}),
      ...(demo.gif ? { anchoGif: demo.gif.ancho, fpsGif: demo.gif.fps } : {}),
    });
    console.log(nombre, resultado);
  } finally {
    await g.cerrar();
  }
}
