/// <reference types="jest" />
/** Verifiqué que el reporte en segundo plano exista al cargar, use la API real y se detenga solo. */
jest.mock('@/services/api', () => ({ api: { put: jest.fn() } }));

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));

jest.mock('expo-location', () => ({
  Accuracy: { High: 5 },
  requestBackgroundPermissionsAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn(),
  hasStartedLocationUpdatesAsync: jest.fn(),
}));

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
}));

import { AxiosError, AxiosHeaders } from 'axios';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';

import { api } from '@/services/api';
import {
  TAREA_GPS_FONDO,
  detenerGpsFondo,
  iniciarGpsFondo,
  reportarDesdeFondo,
} from '@/services/gpsFondo';

const registroAlCargar = [...(TaskManager.defineTask as jest.Mock).mock.calls];

const permiso = Location.requestBackgroundPermissionsAsync as jest.Mock;
const iniciar = Location.startLocationUpdatesAsync as jest.Mock;
const detener = Location.stopLocationUpdatesAsync as jest.Mock;
const consultar = Location.hasStartedLocationUpdatesAsync as jest.Mock;
const guardar = SecureStore.setItemAsync as jest.Mock;
const borrar = SecureStore.deleteItemAsync as jest.Mock;
const leer = SecureStore.getItemAsync as jest.Mock;
const enviar = api.put as jest.Mock;

const contexto: Record<string, string> = {
  rutago_gps_vehiculo: '12',
  rutago_gps_estado: '2',
};

function ubicacion(speed: number | null = 5) {
  return {
    data: { locations: [{ coords: { latitude: 3.88, longitude: -77.03, speed } }] },
    error: null,
    executionInfo: { eventId: '1', taskName: TAREA_GPS_FONDO },
  } as unknown as Parameters<typeof reportarDesdeFondo>[0];
}

function errorHttp(status: number) {
  return new AxiosError('fallo', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  });
}

describe('GPS en segundo plano', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    permiso.mockResolvedValue({ status: 'granted' });
    consultar.mockResolvedValue(true);
    leer.mockImplementation(async (clave: string) => contexto[clave] ?? null);
    enviar.mockResolvedValue({ data: {} });
  });

  it('registró la tarea al cargar, para cuando Android relanza la app', () => {
    expect(registroAlCargar).toEqual([[TAREA_GPS_FONDO, reportarDesdeFondo]]);
  });

  it('guardó el contexto del viaje y reporta cada 30 segundos', async () => {
    const resultado = await iniciarGpsFondo(12, 34, 2);

    expect(resultado).toBe(true);
    expect(guardar).toHaveBeenCalledWith('rutago_gps_vehiculo', '12');
    expect(guardar).toHaveBeenCalledWith('rutago_gps_viaje', '34');
    expect(iniciar).toHaveBeenCalledWith(
      TAREA_GPS_FONDO,
      expect.objectContaining({ timeInterval: 30000 }),
    );
  });

  it('envía la coordenada con el cliente que renueva el token', async () => {
    await reportarDesdeFondo(ubicacion(5));

    expect(enviar).toHaveBeenCalledWith('/vehiculos/12/ubicacion', {
      latitud: 3.88,
      longitud: -77.03,
      estadoId: 2,
      velocidadActual: 18,
    });
  });

  it('no envía nada si no hay vehículo guardado', async () => {
    leer.mockResolvedValue(null);

    await reportarDesdeFondo(ubicacion());

    expect(enviar).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404])('se detiene sola cuando el backend responde %i', async (status) => {
    enviar.mockRejectedValue(errorHttp(status));

    await reportarDesdeFondo(ubicacion());

    expect(detener).toHaveBeenCalledWith(TAREA_GPS_FONDO);
    expect(borrar).toHaveBeenCalledWith('rutago_gps_vehiculo');
  });

  it('sigue activa si solo falla la red', async () => {
    const aviso = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    enviar.mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'));

    await reportarDesdeFondo(ubicacion());

    expect(detener).not.toHaveBeenCalled();
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it('detuvo la tarea y limpió el contexto', async () => {
    await detenerGpsFondo();

    expect(consultar).toHaveBeenCalledWith(TAREA_GPS_FONDO);
    expect(detener).toHaveBeenCalledWith(TAREA_GPS_FONDO);
    expect(borrar).toHaveBeenCalledWith('rutago_gps_vehiculo');
  });

  it('no inicia si el permiso de fondo es denegado', async () => {
    permiso.mockResolvedValue({ status: 'denied' });

    const resultado = await iniciarGpsFondo(12, 34, 2);

    expect(resultado).toBe(false);
    expect(iniciar).not.toHaveBeenCalled();
    expect(guardar).not.toHaveBeenCalled();
  });

  it('no intenta detener si la tarea no está activa', async () => {
    consultar.mockResolvedValue(false);

    await detenerGpsFondo();

    expect(detener).not.toHaveBeenCalled();
    expect(borrar).toHaveBeenCalledWith('rutago_gps_vehiculo');
    expect(borrar).toHaveBeenCalledWith('rutago_gps_viaje');
    expect(borrar).toHaveBeenCalledWith('rutago_gps_estado');
  });
});
