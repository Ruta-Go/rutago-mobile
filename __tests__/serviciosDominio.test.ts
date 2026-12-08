/// <reference types="jest" />
jest.mock('@/services/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  extraerDatos: (cuerpo: { data?: unknown }) => cuerpo?.data ?? cuerpo,
  extraerLista: (cuerpo: { data?: unknown }) => (Array.isArray(cuerpo?.data) ? cuerpo.data : []),
}));

jest.mock('@/services/colaOffline', () => ({
  mutarConCola: jest.fn(),
}));

jest.mock('@/services/recursos', () => ({
  ...jest.requireActual('@/services/recursos'),
  listarRecurso: jest.fn(),
  listarPagina: jest.fn(),
}));

import { AxiosError, AxiosHeaders } from 'axios';

import { api } from '@/services/api';
import { buscarRutasPorParadas, listarBarriosConCache } from '@/services/catalogos';
import { mutarConCola } from '@/services/colaOffline';
import { cambiarContrasena, cambiarEstadoConductor } from '@/services/perfil';
import { leerPagina, listarPagina, listarRecurso } from '@/services/recursos';
import { cambiarRolUsuario } from '@/services/usuarios';
import { listarFlota, reportarUbicacionVehiculo } from '@/services/vehiculos';
import {
  aceptarViaje,
  bajarseDeViaje,
  cambiarEstadoViaje,
  crearViaje,
  listarMisViajes,
  listarViajesAdmin,
  obtenerViaje,
  unirseAViaje,
} from '@/services/viajes';
import { mensajeDeError } from '@/utils/mensajes';

const http = api as unknown as Record<'get' | 'post' | 'put' | 'patch' | 'delete', jest.Mock>;
const cola = mutarConCola as jest.Mock;
const listar = listarRecurso as jest.Mock;
const listarUnaPagina = listarPagina as jest.Mock;

function errorHttp(status: number, data?: unknown) {
  return new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('servicio de viajes', () => {
  it('lista mis viajes desde el endpoint del usuario', async () => {
    http.get.mockResolvedValue({ data: { success: true, data: [{ id: 1 }] } });

    await expect(listarMisViajes()).resolves.toEqual([{ id: 1 }]);
    expect(http.get).toHaveBeenCalledWith('/viajes/me/mis-viajes');
  });

  it('obtiene el detalle desenvuelto o null', async () => {
    http.get.mockResolvedValue({ data: { success: true, data: { id: 7 } } });
    await expect(obtenerViaje(7)).resolves.toEqual({ id: 7 });
    expect(http.get).toHaveBeenCalledWith('/viajes/7');
  });

  it('envía las acciones de estado al endpoint correspondiente', async () => {
    http.patch.mockResolvedValue({ data: { message: 'Viaje iniciado.' } });

    await expect(cambiarEstadoViaje(3, 'iniciar')).resolves.toBe('Viaje iniciado.');
    await cambiarEstadoViaje(3, 'cancelar');

    expect(http.patch).toHaveBeenNthCalledWith(1, '/viajes/3/iniciar');
    expect(http.patch).toHaveBeenNthCalledWith(2, '/viajes/3/cancelar');
  });

  it('acepta un viaje con el vehículo elegido', async () => {
    http.patch.mockResolvedValue({ data: { message: 'Aceptado' } });
    await aceptarViaje(4, 9);
    expect(http.patch).toHaveBeenCalledWith('/viajes/4/aceptar', { vehiculoId: 9 });
  });

  it('crea, se baja y se une usando los métodos del backend', async () => {
    http.post.mockResolvedValue({ data: { message: 'Creado' } });
    http.delete.mockResolvedValue({ data: { message: 'Saliste' } });
    cola.mockResolvedValue({ ok: true, offline: false });

    await expect(crearViaje({ rutaId: 1, horarioId: 2 })).resolves.toBe('Creado');
    await expect(bajarseDeViaje(5)).resolves.toBe('Saliste');
    await unirseAViaje(6);

    expect(http.post).toHaveBeenCalledWith('/viajes', { rutaId: 1, horarioId: 2 });
    expect(http.delete).toHaveBeenCalledWith('/viajes/5/bajarse');
    expect(cola).toHaveBeenCalledWith({ metodo: 'POST', url: '/viajes/6/unirse' });
  });

  it('lista los viajes del administrador del más reciente al más antiguo', async () => {
    const pagina = { items: [{ id: 2 }], total: 40, haySiguiente: true };
    listarUnaPagina.mockResolvedValue(pagina);

    await expect(listarViajesAdmin()).resolves.toEqual(pagina);
    expect(listarUnaPagina).toHaveBeenCalledWith('/viajes', 1, {
      sortBy: 'createdAt',
      sortOrder: 'DESC',
    });
  });

  it('pide al backend los viajes de varios estados en una sola consulta', async () => {
    listarUnaPagina.mockResolvedValue({ items: [], total: 0, haySiguiente: false });

    await listarViajesAdmin(2, [4, 5]);

    expect(listarUnaPagina).toHaveBeenCalledWith('/viajes', 2, {
      sortBy: 'createdAt',
      sortOrder: 'DESC',
      estadoId: '4,5',
    });
  });

  it('lee el total y si hay más páginas de la respuesta paginada', () => {
    const cuerpo = {
      success: true,
      data: [{ id: 1 }],
      paginacion: { totalRegistros: 41, tienePaginaSiguiente: true },
    };

    expect(leerPagina(cuerpo)).toEqual({ items: [{ id: 1 }], total: 41, haySiguiente: true });
    expect(leerPagina({ success: true, data: [] })).toEqual({
      items: [],
      total: null,
      haySiguiente: false,
    });
  });
});

describe('servicio de vehículos', () => {
  it('reporta la ubicación con PUT a través de la cola sin conexión', async () => {
    cola.mockResolvedValue({ ok: true, offline: false });
    await reportarUbicacionVehiculo(9, { latitud: 3.8, longitud: -77, estadoId: 2 });
    expect(cola).toHaveBeenCalledWith({
      metodo: 'PUT',
      url: '/vehiculos/9/ubicacion',
      cuerpo: { latitud: 3.8, longitud: -77, estadoId: 2 },
    });
  });

  it('normaliza la flota y descarta registros sin id', async () => {
    listar.mockResolvedValue({
      items: [
        { id: 1, placa: 'ABC123', estado: { nombre: 'En ruta' }, latitud: '3.88', longitud: null },
        { placa: 'SIN-ID' },
      ],
      total: 2,
    });

    await expect(listarFlota()).resolves.toEqual([
      { id: 1, placa: 'ABC123', estado: 'En ruta', latitud: 3.88, longitud: null },
    ]);
  });
});

describe('servicios de perfil y usuarios', () => {
  it('cambia el rol con PUT, el único método que acepta el backend', async () => {
    http.put.mockResolvedValue({ data: {} });
    await cambiarRolUsuario(12, 2);
    expect(http.put).toHaveBeenCalledWith('/usuarios/12/rol', { rolId: 2 });
    expect(http.patch).not.toHaveBeenCalled();
  });

  it('cambia la contraseña y el estado del conductor', async () => {
    http.put.mockResolvedValue({ data: { message: 'Contraseña actualizada' } });
    http.patch.mockResolvedValue({ data: { data: { id: 3, estado: { id: 1 } } } });

    await expect(cambiarContrasena('vieja', 'Nueva123*')).resolves.toBe('Contraseña actualizada');
    await expect(cambiarEstadoConductor(3, 1)).resolves.toEqual({ id: 3, estado: { id: 1 } });

    expect(http.put).toHaveBeenCalledWith('/usuarios/me/contrasena', {
      contrasenaActual: 'vieja',
      nuevaContrasena: 'Nueva123*',
    });
    expect(http.patch).toHaveBeenCalledWith('/conductores/3/estado', { estadoId: 1 });
  });
});

describe('búsqueda de rutas', () => {
  it('interpreta el 404 del backend como "sin resultados"', async () => {
    http.get.mockRejectedValue(errorHttp(404));
    await expect(buscarRutasPorParadas('A', 'B')).resolves.toEqual([]);
  });

  it('propaga los demás errores', async () => {
    http.get.mockRejectedValue(errorHttp(500));
    await expect(buscarRutasPorParadas('A', 'B')).rejects.toBeInstanceOf(AxiosError);
  });
});

describe('catálogo de barrios', () => {
  it('sin red devolvió los barrios guardados la última vez', async () => {
    const barrios = [{ id: 1, nombre: 'Bellavista' }];
    http.get.mockResolvedValueOnce({ data: { data: barrios } });
    await listarBarriosConCache();

    http.get.mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'));

    await expect(listarBarriosConCache()).resolves.toEqual(barrios);
  });
});

describe('mensajeDeError', () => {
  it('prioriza el mensaje del backend', () => {
    expect(mensajeDeError(errorHttp(400, { message: 'Viaje sin cupo' }))).toBe('Viaje sin cupo');
    expect(mensajeDeError(errorHttp(400, { error: 'Dato inválido' }))).toBe('Dato inválido');
  });

  it('indica el código cuando el backend no envía mensaje', () => {
    expect(mensajeDeError(errorHttp(503))).toBe('Error 503: Request failed');
  });

  it('usa el mensaje del error o el texto de respaldo', () => {
    expect(mensajeDeError(new Error('GPS apagado'))).toBe('GPS apagado');
    expect(mensajeDeError(null, 'No se pudo guardar.')).toBe('No se pudo guardar.');
    expect(mensajeDeError(undefined)).toBe('No se pudo completar la operación.');
  });
});
