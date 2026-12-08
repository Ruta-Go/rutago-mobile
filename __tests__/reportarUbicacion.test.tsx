/// <reference types="jest" />
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ viajeId: '5' }),
}));

jest.mock('expo-location', () => ({
  Accuracy: { High: 4, Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

jest.mock('@/hooks/useSesion', () => ({
  useSesion: () => ({ usuario: { id: 20, rolId: 2 } }),
}));

jest.mock('@/services/api', () => ({
  api: { get: jest.fn() },
  extraerDatos: (cuerpo: { data?: unknown }) => cuerpo?.data ?? cuerpo,
  extraerLista: (cuerpo: { data?: unknown }) =>
    Array.isArray(cuerpo?.data) ? cuerpo.data : [],
}));

jest.mock('@/services/colaOffline', () => ({
  mutarConCola: jest.fn(),
}));

jest.mock('@/services/gpsFondo', () => ({
  gpsFondoActivo: jest.fn(async () => false),
  iniciarGpsFondo: jest.fn(),
  detenerGpsFondo: jest.fn(),
}));

const mockMapa = jest.fn((_propiedades: Record<string, unknown>) => null);
jest.mock('@/components/mapa/MapaIntegrado', () => ({
  MapaIntegrado: (propiedades: Record<string, unknown>) => mockMapa(propiedades),
}));

const mockMostrar = jest.fn();
jest.mock('@/components/ui/Toast', () => ({
  ToastProvider: ({ children }: { children: unknown }) => children,
  useToast: () => ({ mostrar: mockMostrar, ocultar: jest.fn() }),
}));

import * as Location from 'expo-location';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import ReportarUbicacionScreen from '@/app/conductor/mapa';
import { api } from '@/services/api';
import { mutarConCola } from '@/services/colaOffline';

const obtener = api.get as jest.Mock;
const ejecutar = mutarConCola as jest.Mock;
const pedirPermiso = Location.requestForegroundPermissionsAsync as jest.Mock;
const gpsEncendido = Location.hasServicesEnabledAsync as jest.Mock;
const vigilar = Location.watchPositionAsync as jest.Mock;

type CallbackPosicion = (posicion: {
  coords: { latitude: number; longitude: number; speed: number | null };
}) => void;

const viajeActivo = {
  id: 5,
  estado: { id: 3, nombre: 'En curso' },
  vehiculo: { id: 9, placa: 'XYZ987' },
};

function errorHttp(status: number, message: string) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, data: { message } },
  };
}

describe('reportar ubicación: monitoreo en primer plano', () => {
  let quitar: jest.Mock;
  let alRecibirPosicion: CallbackPosicion | null;

  beforeEach(() => {
    jest.clearAllMocks();
    alRecibirPosicion = null;
    quitar = jest.fn();

    obtener.mockImplementation(async (url: string) => {
      if (url === '/viajes/me/mis-viajes') return { data: { data: [viajeActivo] } };
      throw new Error('sin reporte previo');
    });
    pedirPermiso.mockResolvedValue({ status: 'granted', canAskAgain: true });
    gpsEncendido.mockResolvedValue(true);
    vigilar.mockImplementation(async (_opciones: unknown, callback: CallbackPosicion) => {
      alRecibirPosicion = callback;
      return { remove: quitar };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function iniciarMonitoreo() {
    await render(<ReportarUbicacionScreen />);
    await fireEvent.press(await screen.findByText('Reportar cada 10 segundos'));
    await waitFor(() => expect(vigilar).toHaveBeenCalled());
  }

  async function enviarPosicion() {
    await act(async () => {
      alRecibirPosicion?.({ coords: { latitude: 3.88, longitude: -77.03, speed: 5 } });
    });
  }

  it('envía la posición al vehículo asignado mientras el backend la acepta', async () => {
    ejecutar.mockResolvedValue({ ok: true, offline: false, datos: {} });

    await iniciarMonitoreo();
    await enviarPosicion();

    await waitFor(() =>
      expect(ejecutar).toHaveBeenCalledWith({
        metodo: 'PUT',
        url: '/vehiculos/9/ubicacion',
        cuerpo: expect.objectContaining({ latitud: 3.88, longitud: -77.03 }),
      }),
    );
    expect(quitar).not.toHaveBeenCalled();
    expect(screen.getByText('Detener reporte automático')).toBeTruthy();
  });

  it('detiene el monitoreo cuando el backend deja de autorizar el reporte', async () => {
    ejecutar.mockResolvedValue({
      ok: false,
      offline: false,
      error: errorHttp(403, 'Ese vehículo no está asignado a un viaje tuyo.'),
    });

    await iniciarMonitoreo();
    await enviarPosicion();

    await waitFor(() => expect(quitar).toHaveBeenCalledTimes(1));
    expect(mockMostrar).toHaveBeenCalledWith(
      expect.stringContaining('Ese vehículo no está asignado a un viaje tuyo.'),
      expect.objectContaining({ tipo: 'error' }),
    );
    expect(await screen.findByText('Reportar cada 10 segundos')).toBeTruthy();
  });

  it('sigue intentando sin mostrar alertas ante fallos temporales del servidor', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    ejecutar.mockResolvedValue({
      ok: false,
      offline: false,
      error: errorHttp(500, 'Error interno del servidor'),
    });

    await iniciarMonitoreo();
    mockMostrar.mockClear();
    await enviarPosicion();
    await enviarPosicion();

    await waitFor(() => expect(ejecutar).toHaveBeenCalledTimes(2));
    expect(quitar).not.toHaveBeenCalled();
    expect(mockMostrar).not.toHaveBeenCalled();
  });

  it('no inicia el monitoreo si el GPS está apagado', async () => {
    gpsEncendido.mockResolvedValue(false);

    await render(<ReportarUbicacionScreen />);
    await fireEvent.press(await screen.findByText('Reportar cada 10 segundos'));

    await waitFor(() =>
      expect(mockMostrar).toHaveBeenCalledWith(
        'Ubicación desactivada: activa el GPS del dispositivo.',
        { tipo: 'advertencia' },
      ),
    );
    expect(vigilar).not.toHaveBeenCalled();
  });
});

describe('reportar ubicación: recorrido de la ruta', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('dibuja la ruta del viaje aunque todavía no haya un reporte de GPS', async () => {
    obtener.mockImplementation(async (url: string) => {
      if (url === '/viajes/me/mis-viajes') {
        return {
          data: {
            data: [
              {
                ...viajeActivo,
                ruta: {
                  id: 2,
                  origen: { id: 1, nombre: 'Centro' },
                  destino: { id: 2, nombre: 'Norte' },
                  rutaGeometria: JSON.stringify([
                    [3.88, -77.03],
                    [3.89, -77.02],
                  ]),
                },
              },
            ],
          },
        };
      }
      throw new Error('sin reporte previo');
    });

    await render(<ReportarUbicacionScreen />);

    expect(await screen.findByText('Recorrido de la ruta')).toBeTruthy();
    expect(mockMapa).toHaveBeenLastCalledWith(
      expect.objectContaining({
        inicio: 'Centro',
        fin: 'Norte',
        trazo: [
          { latitud: 3.88, longitud: -77.03, tipo: 'ruta' },
          { latitud: 3.89, longitud: -77.02, tipo: 'ruta' },
        ],
      }),
    );
  });
});
