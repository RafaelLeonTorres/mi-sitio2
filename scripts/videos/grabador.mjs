// @ts-check
// Graba en video una app web con Edge o Chrome sin interfaz. Le habla por el protocolo DevTools
// con el WebSocket que trae Node 22, guarda los cuadros que manda Page.startScreencast y los arma
// con ffmpeg en WebM, MP4, GIF y un póster. No instala nada. Lo usa grabar-demos.mjs.
//
// Si no encuentra el navegador o ffmpeg, dile dónde están con las variables NAVEGADOR y FFMPEG.
import { spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** @param {number} ms */
export const pausa = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

function buscarNavegador() {
  const archivos = process.env['ProgramFiles(x86)'];
  const programas = process.env['ProgramFiles'];
  const candidatos = [
    process.env['NAVEGADOR'],
    archivos && join(archivos, 'Microsoft/Edge/Application/msedge.exe'),
    programas && join(programas, 'Microsoft/Edge/Application/msedge.exe'),
    archivos && join(archivos, 'Google/Chrome/Application/chrome.exe'),
    programas && join(programas, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/microsoft-edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  return candidatos.find((ruta) => ruta && existsSync(ruta));
}

const FFMPEG = process.env['FFMPEG'] ?? 'ffmpeg';

// El puntero se dibuja dentro de la página porque el modo sin interfaz no pinta el del sistema.
// Guarda su posición en sessionStorage para aparecer en el mismo lugar si se cambia de documento.
const PUNTERO = `(() => {
  const dibujar = () => {
    if (document.getElementById('grabador-puntero')) return;
    let posicion = [-40, -40];
    try { posicion = JSON.parse(sessionStorage.getItem('grabador-puntero') ?? '[-40, -40]'); } catch {}
    const puntero = document.createElement('div');
    puntero.id = 'grabador-puntero';
    puntero.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M5 3l14 8.6-6.3 1.3-3.2 6.1z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    puntero.style.cssText = 'position:fixed;left:' + posicion[0] + 'px;top:' + posicion[1] + 'px;width:26px;height:26px;' +
      'margin:-3px 0 0 -5px;z-index:2147483647;pointer-events:none;' +
      'transition:left .55s cubic-bezier(.4,0,.2,1),top .55s cubic-bezier(.4,0,.2,1);' +
      'filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))';
    document.documentElement.appendChild(puntero);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dibujar);
  else dibujar();
})()`;

// Funciones que se repiten en cada evaluación dentro de la página. buscar() devuelve el primer
// elemento visible que cumpla el selector y, si se da, cuyo texto, etiqueta (label, aria-label o
// aria-labelledby) sea el texto pedido; si ninguno es igual, el primero que lo contenga.
// quieto() espera a que el elemento deje de moverse: así se sabe que terminó un desplazamiento
// suave, sea de la ventana o de un contenedor con scroll propio.
const AYUDANTES = `
  const normalizar = (t) => (t ?? '').replace(/\\s+/g, ' ').trim();
  const textosDe = (e) => [
    e.textContent,
    ...[...(e.labels ?? [])].map((l) => l.textContent),
    e.getAttribute('aria-label'),
    ...(e.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent),
  ].map(normalizar).filter(Boolean);
  const buscar = (selector, texto) => {
    const visibles = [...document.querySelectorAll(selector)].filter((e) => e.getClientRects().length);
    if (!texto) return visibles[0];
    return visibles.find((e) => textosDe(e).includes(texto)) ??
      visibles.find((e) => textosDe(e).some((t) => t.includes(texto)));
  };
  const quieto = async (elemento) => {
    let anterior = NaN;
    let iguales = 0;
    for (let i = 0; i < 80 && iguales < 4; i++) {
      await new Promise((r) => setTimeout(r, 50));
      const ahora = Math.round(elemento.getBoundingClientRect().top);
      iguales = ahora === anterior ? iguales + 1 : 0;
      anterior = ahora;
    }
  };
`;

/**
 * @typedef {{ archivo: string, t: number, llegada: number }} Cuadro
 * @typedef {object} Salidas
 * @property {string} [webm]
 * @property {string} [mp4]
 * @property {string} [gif]
 * @property {string} [poster] WebP del cuadro marcado con marcarPoster() o, si no hay, del último.
 * @property {number} [anchoGif] 800 píxeles si no se da.
 * @property {number} [fpsGif] 10 si no se da.
 */

/**
 * Abre el navegador con una ventana de `ancho` × `alto` píxeles CSS. Graba a escala 1: los cuadros
 * miden lo mismo que la ventana (los dos números tienen que ser pares para el MP4).
 * @param {{ ancho?: number, alto?: number, tema?: 'light' | 'dark' }} [opciones]
 */
export async function abrirGrabadora({ ancho = 1200, alto = 750, tema = 'light' } = {}) {
  const navegador = buscarNavegador();
  if (!navegador) {
    throw new Error(
      'No encontré Edge ni Chrome. Pon la ruta del ejecutable en la variable NAVEGADOR.',
    );
  }
  if (spawnSync(FFMPEG, ['-version']).status !== 0) {
    throw new Error('No encontré ffmpeg. Pon la ruta del ejecutable en la variable FFMPEG.');
  }

  const perfil = mkdtempSync(join(tmpdir(), 'grabador-perfil-'));
  const carpetaCuadros = mkdtempSync(join(tmpdir(), 'grabador-cuadros-'));
  const proceso = spawn(
    navegador,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${perfil}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--disable-extensions',
      '--disable-features=BackForwardCache',
      '--force-color-profile=srgb',
      // Un reproductor de video o de audio arranca solo, aunque el clic venga de otra página.
      '--autoplay-policy=no-user-gesture-required',
      '--lang=es-MX',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  // Con el puerto 0 el navegador elige uno libre y lo anota en este archivo.
  const archivoPuerto = join(perfil, 'DevToolsActivePort');
  let direccion = '';
  for (let i = 0; i < 200 && !direccion; i++) {
    if (existsSync(archivoPuerto)) {
      const [puerto, ruta] = readFileSync(archivoPuerto, 'utf8').trim().split(/\r?\n/);
      if (puerto && ruta) direccion = `ws://127.0.0.1:${puerto}${ruta}`;
    }
    if (!direccion) await pausa(100);
  }
  if (!direccion) {
    proceso.kill();
    throw new Error('El navegador no abrió el puerto de depuración.');
  }

  const ws = new WebSocket(direccion);
  await new Promise((resolver, rechazar) => {
    ws.addEventListener('open', resolver, { once: true });
    ws.addEventListener('error', () => rechazar(new Error('No pude conectar con el navegador.')), {
      once: true,
    });
  });

  let contador = 0;
  /** @type {Map<number, { resolver: (valor: any) => void, rechazar: (error: Error) => void, metodo: string }>} */
  const pendientes = new Map();
  /** @type {Set<(mensaje: any) => void>} */
  const oyentes = new Set();
  ws.addEventListener('message', (evento) => {
    const mensaje = JSON.parse(String(evento.data));
    if (mensaje.id) {
      const espera = pendientes.get(mensaje.id);
      pendientes.delete(mensaje.id);
      if (mensaje.error) espera?.rechazar(new Error(`${espera.metodo}: ${mensaje.error.message}`));
      else espera?.resolver(mensaje.result);
    } else {
      for (const oyente of oyentes) oyente(mensaje);
    }
  });

  /** @type {string | undefined} */
  let sesion;
  /**
   * @param {string} metodo
   * @param {object} [params]
   * @param {boolean} [conSesion]
   * @returns {Promise<any>}
   */
  const enviar = (metodo, params = {}, conSesion = true) =>
    new Promise((resolver, rechazar) => {
      const id = ++contador;
      pendientes.set(id, { resolver, rechazar, metodo });
      const destino = conSesion && sesion ? { sessionId: sesion } : {};
      ws.send(JSON.stringify({ id, method: metodo, params, ...destino }));
    });
  /** @param {string} metodo */
  const esperarEvento = (metodo) =>
    new Promise((resolver) => {
      /** @param {any} mensaje */
      const oyente = (mensaje) => {
        if (mensaje.method === metodo && mensaje.sessionId === sesion) {
          oyentes.delete(oyente);
          resolver(mensaje.params);
        }
      };
      oyentes.add(oyente);
    });

  const { targetId } = await enviar('Target.createTarget', { url: 'about:blank' }, false);
  ({ sessionId: sesion } = await enviar(
    'Target.attachToTarget',
    { targetId, flatten: true },
    false,
  ));
  await enviar('Page.enable');
  await enviar('Runtime.enable');
  await enviar('Page.addScriptToEvaluateOnNewDocument', { source: PUNTERO });
  // Las descargas (un PDF, un Excel) no hacen falta en el video: se descartan.
  await enviar('Browser.setDownloadBehavior', { behavior: 'deny' }, false).catch(() => {});
  await enviar('Emulation.setDeviceMetricsOverride', {
    width: ancho,
    height: alto,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await enviar('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: tema }],
  });

  /**
   * @param {string} expresion
   * @returns {Promise<any>}
   */
  const evaluar = async (expresion) => {
    const { result, exceptionDetails } = await enviar('Runtime.evaluate', {
      expression: expresion,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  };

  /**
   * Espera a que una expresión de JavaScript sea verdadera en la página.
   * @param {string} expresion
   * @param {string} descripcion
   * @param {number} [limiteMs]
   */
  const esperar = async (expresion, descripcion, limiteMs = 20_000) => {
    const limite = Date.now() + limiteMs;
    while (Date.now() < limite) {
      if (await evaluar(`Boolean(${expresion})`).catch(() => false)) return;
      await pausa(100);
    }
    const visto = await evaluar(
      "document.body.innerText.replace(/\\s+/g, ' ').slice(0, 300)",
    ).catch(() => '(sin respuesta)');
    throw new Error(`Se acabó el tiempo esperando ${descripcion}. La página decía: ${visto}`);
  };

  // Cada cuadro llega con la hora en que se pintó. Solo se guardan mientras se graba, pero todos
  // se confirman: sin la confirmación el navegador deja de mandar cuadros.
  /** @type {Cuadro[]} */
  const cuadros = [];
  let grabando = false;
  let indicePoster = -1;
  oyentes.add((mensaje) => {
    if (mensaje.method !== 'Page.screencastFrame') return;
    const { data, metadata, sessionId: numero } = mensaje.params;
    if (grabando) {
      const archivo = join(carpetaCuadros, `c${String(cuadros.length).padStart(5, '0')}.jpg`);
      writeFileSync(archivo, Buffer.from(data, 'base64'));
      const ahora = Date.now() / 1000;
      const pintado = metadata?.timestamp;
      // La hora del pintado es más precisa; si no viene o no es del mismo reloj, la de llegada.
      const t = typeof pintado === 'number' && Math.abs(ahora - pintado) < 5 ? pintado : ahora;
      cuadros.push({ archivo, t, llegada: ahora });
    }
    enviar('Page.screencastFrameAck', { sessionId: numero }).catch(() => {});
  });

  /**
   * El punto donde se hace clic en un elemento: su centro, 120 píxeles adentro si es muy ancho o,
   * con `enX`, esa fracción de su ancho (en la barra de un reproductor, 0.2 es el 20 %).
   * Si el elemento está fuera de la ventana, primero lo desplaza al centro, con suavidad.
   * @param {string} selector
   * @param {string} [texto]
   * @param {number} [enX]
   * @returns {Promise<{ x: number, y: number }>}
   */
  const centro = async (selector, texto = '', enX) => {
    const punto = await evaluar(`(async () => {
      ${AYUDANTES}
      const elemento = buscar(${JSON.stringify(selector)}, ${JSON.stringify(texto)});
      if (!elemento) return null;
      let caja = elemento.getBoundingClientRect();
      const enCapa = elemento.closest('.cdk-overlay-container');
      if (!enCapa && (caja.top < 64 || caja.bottom > innerHeight - 16)) {
        elemento.scrollIntoView({ block: 'center', behavior: 'smooth' });
        await quieto(elemento);
        caja = elemento.getBoundingClientRect();
      }
      const enX = ${JSON.stringify(enX ?? null)};
      return {
        x: Math.round(caja.left + (enX === null ? Math.min(caja.width / 2, 120) : caja.width * enX)),
        y: Math.round(caja.top + caja.height / 2),
      };
    })()`);
    if (!punto) throw new Error(`No encontré ${selector}${texto ? ` con «${texto}»` : ''}.`);
    return punto;
  };

  /**
   * Lleva el puntero dibujado a un punto de la ventana y después mueve ahí el ratón de verdad, para
   * que se vean los estilos de :hover.
   * @param {number} x
   * @param {number} y
   */
  const llevarPuntero = async (x, y) => {
    await evaluar(`(() => {
      ${PUNTERO};
      const puntero = document.getElementById('grabador-puntero');
      puntero.style.left = '${x}px';
      puntero.style.top = '${y}px';
      try { sessionStorage.setItem('grabador-puntero', '[${x}, ${y}]'); } catch {}
      return true;
    })()`);
    await pausa(600);
    await enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await pausa(100);
  };

  return {
    evaluar,
    esperar,
    pausa,

    /**
     * Abre una dirección y espera a que carguen la página y sus tipografías.
     * @param {string} url
     */
    async navegar(url) {
      const cargada = esperarEvento('Page.loadEventFired');
      const { errorText } = await enviar('Page.navigate', { url });
      if (errorText)
        throw new Error(`No pude abrir ${url} (${errorText}). ¿Está corriendo la app?`);
      await cargada;
      await evaluar('document.fonts.ready.then(() => true)');
    },

    /**
     * Cambia entre el tema claro y el oscuro.
     * @param {'light' | 'dark'} valor
     */
    tema: (valor) =>
      enviar('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-color-scheme', value: valor }],
      }),

    /** Pone el puntero en un punto de la ventana. */
    puntero: llevarPuntero,

    /**
     * Lleva el puntero a un elemento.
     * @param {string} selector
     * @param {string} [texto]
     * @param {{ enX?: number }} [opciones]
     */
    async mover(selector, texto, { enX } = {}) {
      const { x, y } = await centro(selector, texto, enX);
      await llevarPuntero(x, y);
    },

    /**
     * Lleva el puntero a un elemento y le hace clic, con un círculo que marca dónde.
     * @param {string} selector
     * @param {string} [texto]
     * @param {{ enX?: number }} [opciones]
     */
    async clic(selector, texto, { enX } = {}) {
      const { x, y } = await centro(selector, texto, enX);
      await llevarPuntero(x, y);
      await enviar('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x,
        y,
        button: 'left',
        clickCount: 1,
      });
      await evaluar(`(() => {
        const onda = document.createElement('div');
        onda.style.cssText = 'position:fixed;left:${x - 18}px;top:${y - 18}px;width:36px;height:36px;' +
          'border-radius:50%;background:rgba(37,99,235,.35);z-index:2147483646;pointer-events:none;' +
          'transition:transform .45s ease-out,opacity .45s ease-out';
        document.documentElement.appendChild(onda);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          onda.style.transform = 'scale(1.8)';
          onda.style.opacity = '0';
        }));
        setTimeout(() => onda.remove(), 700);
        return true;
      })()`);
      await pausa(90);
      await enviar('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x,
        y,
        button: 'left',
        clickCount: 1,
      });
      await pausa(400);
    },

    /**
     * Escribe letra por letra donde esté el foco.
     * @param {string} texto
     * @param {number} [retraso] milisegundos entre letras
     */
    async escribir(texto, retraso = 60) {
      for (const letra of texto) {
        await enviar('Input.insertText', { text: letra });
        await pausa(retraso);
      }
    },

    /**
     * Oprime una tecla.
     * @param {'Escape' | 'Enter' | 'Tab'} tecla
     */
    async tecla(tecla) {
      const codigos = { Escape: 27, Enter: 13, Tab: 9 };
      for (const type of ['keyDown', 'keyUp']) {
        await enviar('Input.dispatchKeyEvent', {
          type,
          key: tecla,
          code: tecla,
          windowsVirtualKeyCode: codigos[tecla],
        });
      }
      await pausa(300);
    },

    /**
     * Desplaza con suavidad hasta que un elemento quede arriba, con un margen para la barra fija,
     * o, con un número, hasta esa altura del contenedor con scroll de la página.
     * @param {string | number} destino
     * @param {{ texto?: string, margen?: number }} [opciones]
     */
    async desplazar(destino, { texto = '', margen = 80 } = {}) {
      await evaluar(`(async () => {
        ${AYUDANTES}
        const destino = ${JSON.stringify(destino)};
        if (typeof destino === 'number') {
          const principal = document.querySelector('main') ?? document.body;
          let contenedor = principal;
          const desplazable = (e) => e.scrollHeight > e.clientHeight + 4 &&
            /auto|scroll/.test(getComputedStyle(e).overflowY);
          while (contenedor && contenedor !== document.body && !desplazable(contenedor)) {
            contenedor = contenedor.parentElement;
          }
          (contenedor && contenedor !== document.body ? contenedor : window)
            .scrollTo({ top: destino, behavior: 'smooth' });
          await quieto(principal.firstElementChild ?? principal);
          return true;
        }
        const elemento = buscar(destino, ${JSON.stringify(texto)});
        if (!elemento) throw new Error('No encontré ' + destino + ' para desplazarme.');
        elemento.style.scrollMarginTop = '${margen}px';
        elemento.scrollIntoView({ block: 'start', behavior: 'smooth' });
        await quieto(elemento);
        return true;
      })()`);
      await pausa(150);
    },

    /**
     * Guarda una captura PNG de la ventana: sirve para revisar cada paso al escribir un guion.
     * @param {string} archivo
     */
    async capturar(archivo) {
      const { data } = await enviar('Page.captureScreenshot', { format: 'png' });
      mkdirSync(dirname(archivo), { recursive: true });
      writeFileSync(archivo, Buffer.from(data, 'base64'));
    },

    /** Empieza a guardar cuadros. */
    async grabar() {
      cuadros.length = 0;
      indicePoster = -1;
      grabando = true;
      await enviar('Page.startScreencast', {
        format: 'jpeg',
        quality: 95,
        maxWidth: ancho,
        maxHeight: alto,
        everyNthFrame: 1,
      });
      // Un cambio mínimo obliga a pintar un primer cuadro aunque la página esté quieta.
      await evaluar("document.documentElement.style.outline = '0 solid transparent'; true");
      await pausa(300);
    },

    /** El cuadro que se ve en este momento será el póster del video. */
    marcarPoster() {
      indicePoster = cuadros.length - 1;
    },

    /**
     * Deja de grabar, sostiene el último cuadro `finalMs` y arma los archivos que se pidan.
     * @param {Salidas} salidas
     * @param {number} [finalMs]
     */
    async terminar(salidas, finalMs = 1500) {
      const fin = Date.now() / 1000;
      await pausa(300);
      await enviar('Page.stopScreencast');
      grabando = false;
      if (cuadros.length < 2) throw new Error('No llegaron cuadros: ¿la página no se pintó?');
      return armar(cuadros, salidas, { fin, finalMs, indicePoster, carpeta: carpetaCuadros });
    },

    async cerrar() {
      ws.close();
      proceso.kill();
      await pausa(500);
      for (const carpeta of [perfil, carpetaCuadros]) {
        try {
          rmSync(carpeta, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
        } catch {
          // En Windows el navegador puede tardar en soltar su perfil; queda en los temporales.
        }
      }
    },
  };
}

/** @param {string[]} argumentos */
function ffmpeg(argumentos) {
  const { status, stderr } = spawnSync(FFMPEG, ['-y', '-v', 'error', ...argumentos], {
    encoding: 'utf8',
  });
  if (status !== 0) throw new Error(`ffmpeg falló: ${stderr}`);
}

const FPS = 30;

/**
 * Arma los videos a 30 cuadros por segundo. El navegador manda un cuadro solo cuando la página
 * cambia, así que para cada instante del video se toma el último cuadro que había llegado: las
 * pausas conservan su duración real. La secuencia se hace con enlaces duros, sin copiar imágenes.
 * (El demultiplexor concat de ffmpeg con una duración por imagen no sirve: alarga a 1/25 s los
 * cuadros más cortos y las animaciones salen lentas.)
 * @param {Cuadro[]} cuadros
 * @param {Salidas} salidas
 * @param {{ fin: number, finalMs: number, indicePoster: number, carpeta: string }} opciones
 */
function armar(cuadros, salidas, { fin, finalMs, indicePoster, carpeta }) {
  const primero = cuadros[0];
  const ultimo = cuadros[cuadros.length - 1];
  if (!primero || !ultimo) throw new Error('No hay cuadros.');
  // El último cuadro se queda lo que faltaba para terminar (con el reloj de llegada) y finalMs.
  const espera = Math.min(Math.max(fin - ultimo.llegada, 0), 10) + finalMs / 1000;
  const segundos = ultimo.t - primero.t + espera;
  const secuencia = join(carpeta, 'secuencia');
  mkdirSync(secuencia, { recursive: true });
  let j = 0;
  for (let k = 0; k < Math.round(segundos * FPS); k++) {
    const instante = primero.t + k / FPS;
    while ((cuadros[j + 1]?.t ?? Infinity) <= instante) j++;
    const origen = (cuadros[j] ?? ultimo).archivo;
    const destino = join(secuencia, `f${String(k).padStart(5, '0')}.jpg`);
    try {
      linkSync(origen, destino);
    } catch {
      copyFileSync(origen, destino);
    }
  }
  const entrada = ['-framerate', String(FPS), '-i', join(secuencia, 'f%05d.jpg')];

  /** @type {Record<string, string>} */
  const tamanos = {};
  /** @param {string} archivo */
  const preparar = (archivo) => mkdirSync(dirname(archivo), { recursive: true });
  /** @param {string} archivo */
  const anotar = (archivo) => {
    tamanos[archivo] = `${Math.round(statSync(archivo).size / 1024)} kB`;
  };

  if (salidas.mp4) {
    preparar(salidas.mp4);
    ffmpeg([
      ...entrada,
      ...['-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24'],
      ...['-g', '90', '-movflags', '+faststart', '-an', salidas.mp4],
    ]);
    anotar(salidas.mp4);
  }
  if (salidas.webm) {
    preparar(salidas.webm);
    ffmpeg([
      ...entrada,
      ...['-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-g', '90'],
      ...['-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-an', salidas.webm],
    ]);
    anotar(salidas.webm);
  }
  if (salidas.gif) {
    preparar(salidas.gif);
    const ancho = salidas.anchoGif ?? 800;
    const fps = salidas.fpsGif ?? 10;
    const filtro =
      `fps=${fps},scale=${ancho}:-1:flags=lanczos,split[a][b];` +
      '[a]palettegen=max_colors=128:stats_mode=diff[p];' +
      '[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle';
    ffmpeg([...entrada, '-vf', filtro, salidas.gif]);
    anotar(salidas.gif);
  }
  if (salidas.poster) {
    preparar(salidas.poster);
    const cuadro = cuadros[indicePoster] ?? ultimo;
    ffmpeg([
      '-i',
      cuadro.archivo,
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-quality',
      '82',
      salidas.poster,
    ]);
    anotar(salidas.poster);
  }
  return { cuadros: cuadros.length, segundos: Math.round(segundos * 10) / 10, tamanos };
}
