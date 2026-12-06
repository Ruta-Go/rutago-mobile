/**
 * Red de seguridad para los timers del entorno.
 *
 * En este equipo (Node 26) `Object.prototype.hasOwnProperty` devuelve false
 * sobre el objeto global aunque la clave exista, así que al restaurar los
 * relojes falsos `@sinonjs/fake-timers` borra `setTimeout`, `clearTimeout`,
 * `Date` y compañía en vez de devolverlos. Cualquier prueba que use
 * `jest.useFakeTimers()` dejaría a las siguientes con "setTimeout is not
 * defined". Guardo los valores reales del arranque y los devuelvo en cuanto
 * desaparecen, sin tocar las pruebas que sí usan relojes falsos.
 */
const GLOBALES_RELOJ = [
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'setImmediate',
  'clearImmediate',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'Date',
  'performance',
];

const relojesReales = {};
for (const nombre of GLOBALES_RELOJ) {
  if (typeof globalThis[nombre] !== 'undefined') {
    relojesReales[nombre] = globalThis[nombre];
  }
}

function devolverGlobales() {
  for (const nombre of Object.keys(relojesReales)) {
    if (typeof globalThis[nombre] === 'undefined') {
      globalThis[nombre] = relojesReales[nombre];
    }
  }
}

beforeEach(devolverGlobales);
afterEach(devolverGlobales);
