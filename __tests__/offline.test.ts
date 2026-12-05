/// <reference types="jest" />
/** Verifiqué que la caché offline devuelva datos reales guardados y nunca invente registros. */
import Storage from 'expo-sqlite/kv-store';

import { borrarCacheOffline, obtenerConCache } from '@/services/offline';

const almacen = (Storage as unknown as { __almacen: Map<string, string> }).__almacen;

describe('servicio offline', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    almacen.clear();
  });

  it('guardó la respuesta de red en SQLite y la devolvió sin modo offline', async () => {
    const consulta = jest.fn().mockResolvedValue([{ id: 1 }]);

    const resultado = await obtenerConCache('mis-viajes-1', consulta);

    expect(resultado).toEqual({ datos: [{ id: 1 }], offline: false });
    expect(almacen.get('rutago_cache_mis-viajes-1')).toBe(JSON.stringify([{ id: 1 }]));
  });

  it('devolvió la caché real cuando la red falló', async () => {
    await obtenerConCache('notificaciones-1', async () => [{ id: 7 }]);
    const consulta = jest.fn().mockRejectedValue(new Error('sin red'));

    const resultado = await obtenerConCache('notificaciones-1', consulta);

    expect(resultado).toEqual({ datos: [{ id: 7 }], offline: true });
  });

  it('propagó el error cuando no había caché', async () => {
    const consulta = jest.fn().mockRejectedValue(new Error('sin red'));

    await expect(obtenerConCache('vacío', consulta)).rejects.toThrow('sin red');
  });

  it('guardó listas grandes que no cabían en SecureStore', async () => {
    const viajes = Array.from({ length: 200 }, (_, id) => ({ id, ruta: 'Ruta larga '.repeat(5) }));

    await obtenerConCache('mis-viajes-2', async () => viajes);
    const resultado = await obtenerConCache('mis-viajes-2', async () => {
      throw new Error('sin red');
    });

    expect(JSON.stringify(viajes).length).toBeGreaterThan(2048);
    expect(resultado).toEqual({ datos: viajes, offline: true });
  });

  it('al borrar la caché offline quitó solo sus claves', async () => {
    almacen.set('otra_clave', 'x');
    await obtenerConCache('mis-viajes-1', async () => [{ id: 1 }]);
    await obtenerConCache('notificaciones-1', async () => [{ id: 2 }]);

    await borrarCacheOffline();

    expect([...almacen.keys()]).toEqual(['otra_clave']);
  });
});
