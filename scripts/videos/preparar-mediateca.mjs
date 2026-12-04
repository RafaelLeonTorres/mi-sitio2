// @ts-check
// Deja lista una copia de Mediateca para grabar su demo: crea la cuenta de administrador (si la
// copia es nueva), una biblioteca por carpeta de ./media (Peliculas, Anime y Musica), las escanea
// y pide los metadatos. Se puede correr otra vez: lo que ya existe no se repite.
//
//   MEDIATECA_URL=http://localhost:18080 MEDIATECA_USUARIO=demo MEDIATECA_CLAVE=… node scripts/videos/preparar-mediateca.mjs
//
// La cuenta es de prueba y sale de las variables, igual que en grabar-demos.mjs; nada se guarda en
// disco. La copia se levanta como dice mediateca-demo.yml.
const base = (process.env['MEDIATECA_URL'] ?? 'http://localhost:18080').replace(/\/$/, '');
const usuario = process.env['MEDIATECA_USUARIO'];
const clave = process.env['MEDIATECA_CLAVE'];
if (!usuario || !clave) throw new Error('Define MEDIATECA_USUARIO y MEDIATECA_CLAVE.');

/** @param {number} ms */
const pausa = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

// Las galletas de la sesión y del token XSRF, que vuelve en la cabecera X-XSRF-TOKEN.
/** @type {Map<string, string>} */
const galletas = new Map();

/**
 * @param {string} metodo
 * @param {string} ruta
 * @param {unknown} [cuerpo]
 * @returns {Promise<any>}
 */
async function peticion(metodo, ruta, cuerpo) {
  /** @type {Record<string, string>} */
  const cabeceras = {
    Cookie: [...galletas].map(([nombre, valor]) => `${nombre}=${valor}`).join('; '),
  };
  const xsrf = galletas.get('XSRF-TOKEN');
  if (xsrf) cabeceras['X-XSRF-TOKEN'] = decodeURIComponent(xsrf);
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  const respuesta = await fetch(base + ruta, {
    method: metodo,
    headers: cabeceras,
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  for (const linea of respuesta.headers.getSetCookie()) {
    const [par = ''] = linea.split(';');
    const igual = par.indexOf('=');
    galletas.set(par.slice(0, igual).trim(), par.slice(igual + 1).trim());
  }
  const texto = await respuesta.text();
  if (!respuesta.ok)
    throw new Error(`${metodo} ${ruta}: ${respuesta.status} ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : null;
}

const { needsSetup } = await peticion('GET', '/api/setup/status');
if (needsSetup) {
  await peticion('POST', '/api/setup', { displayName: 'Demo', userName: usuario, password: clave });
  console.log('Cuenta de administrador creada.');
}
// El token XSRF va ligado al usuario: se pide otro después de crear la cuenta o de iniciar sesión.
if (!(await peticion('GET', '/api/auth/me').catch(() => null))) {
  await peticion('POST', '/api/auth/login', {
    userName: usuario,
    password: clave,
    rememberMe: false,
  });
  await peticion('GET', '/api/auth/me');
}

// Los números son los de LibraryType: 0 películas, 2 anime, 3 música.
const deseadas = [
  { name: 'Películas', type: 0, paths: ['/media/Peliculas'] },
  { name: 'Anime', type: 2, paths: ['/media/Anime'] },
  { name: 'Música', type: 3, paths: ['/media/Musica'] },
];
/** @type {any[]} */
let bibliotecas = await peticion('GET', '/api/admin/libraries');
for (const deseada of deseadas) {
  if (bibliotecas.some((biblioteca) => biblioteca.name === deseada.name)) continue;
  await peticion('POST', '/api/admin/libraries', deseada);
  console.log(`Biblioteca creada: ${deseada.name}`);
}
bibliotecas = await peticion('GET', '/api/admin/libraries');
if (bibliotecas.some((biblioteca) => !biblioteca.lastScan)) {
  await peticion('POST', '/api/admin/libraries/scan-all');
}

/**
 * Consulta las bibliotecas cada 2 segundos hasta que `listo` se cumpla (5 minutos como máximo).
 * @param {(biblioteca: any) => boolean} listo
 */
async function esperar(listo) {
  for (let intento = 0; intento < 150; intento++) {
    bibliotecas = await peticion('GET', '/api/admin/libraries');
    if (bibliotecas.every(listo)) return;
    await pausa(2000);
  }
  throw new Error('Mediateca no terminó en 5 minutos. Revisa docker compose logs worker.');
}

await esperar((biblioteca) => Boolean(biblioteca.lastScan?.finishedAt));
for (const biblioteca of bibliotecas.filter((b) => b.metadata && b.metadata.pending > 0)) {
  await peticion('POST', `/api/admin/libraries/${biblioteca.id}/metadata/fetch`);
}
await esperar((biblioteca) => !biblioteca.metadata || biblioteca.metadata.pending === 0);
for (const biblioteca of bibliotecas) {
  const metadatos = biblioteca.metadata
    ? `; metadatos: ${biblioteca.metadata.matched} encontrados, ${biblioteca.metadata.notFound} sin encontrar`
    : '';
  console.log(`${biblioteca.name}: ${biblioteca.itemCount} elementos${metadatos}`);
}
