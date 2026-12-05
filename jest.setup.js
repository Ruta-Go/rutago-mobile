/** Habilité act() para las pruebas de componentes y dejé este archivo listo para mocks globales. */
global.IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Con la caché de Jest vacía la transformación de módulos satura el equipo y el
 * reloj de 5 s de Jest se adelanta: el test se aborta a la mitad y su trabajo
 * pendiente contamina al siguiente. Doy 15 s para que las aserciones siguen
 * siendo las mismas y sólo aguanten la saturación del arranque.
 */
jest.setTimeout(15000);

/** expo-sqlite no tiene módulo nativo en Jest: el almacén clave-valor vive en memoria. */
jest.mock('expo-sqlite/kv-store', () => {
  const almacen = new Map();
  const Storage = {
    getItem: jest.fn(async (clave) => almacen.get(clave) ?? null),
    setItem: jest.fn(async (clave, valor) => {
      almacen.set(clave, valor);
    }),
    removeItem: jest.fn(async (clave) => {
      almacen.delete(clave);
    }),
    getAllKeys: jest.fn(async () => [...almacen.keys()]),
    __almacen: almacen,
  };
  return { __esModule: true, default: Storage, Storage };
});
