/// <reference types="jest" />
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ viajeId: '7' }),
}));

jest.mock('@/hooks/useSesion', () => {
  const sesion = { usuario: { id: 50, rolId: 3 } as { id: number; rolId: number } };
  return {
    useSesion: () => ({ usuario: sesion.usuario }),
    __sesion: sesion,
  };
});

jest.mock('@/services/api', () => ({
  api: { get: jest.fn(), patch: jest.fn() },
  extraerDatos: (cuerpo: { data?: unknown }) => cuerpo?.data ?? cuerpo,
}));

jest.mock('@/services/colaOffline', () => ({
  mutarConCola: jest.fn(),
  listarPendientes: jest.fn(async () => []),
}));

const mockMostrar = jest.fn();
jest.mock('@/components/ui/Toast', () => ({
  ToastProvider: ({ children }: { children: unknown }) => children,
  useToast: () => ({ mostrar: mockMostrar, ocultar: jest.fn() }),
}));

import type { ReactElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';

import DetalleViajeScreen from '@/app/detalle-viaje';
import * as moduloSesion from '@/hooks/useSesion';
import { api } from '@/services/api';
import { mutarConCola } from '@/services/colaOffline';
import { useUnionesStore } from '@/store/unionesStore';
import { crearClienteConsultas } from '@/services/consultas';
import type { Viaje } from '@/types/rutago';

const sesion = (moduloSesion as unknown as {
  __sesion: { usuario: { id: number; rolId: number } };
}).__sesion;
const obtener = api.get as jest.Mock;
const ejecutar = mutarConCola as jest.Mock;
const almacen = (Storage as unknown as { __almacen: Map<string, string> }).__almacen;

function conConsultas(pantalla: ReactElement) {
  return <QueryClientProvider client={crearClienteConsultas(Infinity)}>{pantalla}</QueryClientProvider>;
}

function viajeBase(cambios: Partial<Viaje> = {}): Viaje {
  return {
    id: 7,
    estado: { id: 2, nombre: 'Aceptado' },
    conductor: { id: 4, nombres: 'Carlos', apellidos: 'Molina' },
    vehiculo: { id: 3, placa: 'ABC123', capacidadPasajeros: 4 },
    pasajeros: [{ id: 99, usuarioId: 99, nombres: 'Otra persona' }],
    ...cambios,
  };
}

function responderViaje(viaje: Viaje) {
  obtener.mockResolvedValue({ data: { success: true, data: viaje } });
}

async function unirseConfirmando() {
  await fireEvent.press(await screen.findByTestId('boton-unirse'));
  await fireEvent.press(await screen.findByLabelText('Unirme'));
}

describe('detalle de viaje: unirse', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useUnionesStore.setState({ uniones: {} });
    sesion.usuario = { id: 50, rolId: 3 };
    almacen.clear();
  });

  it('permite al pasajero unirse desde el detalle y recarga el viaje', async () => {
    responderViaje(viajeBase());
    ejecutar.mockResolvedValue({
      ok: true,
      offline: false,
      datos: { message: 'Te uniste al viaje.' },
    });

    await render(conConsultas(<DetalleViajeScreen />));
    await unirseConfirmando();

    await waitFor(() =>
      expect(ejecutar).toHaveBeenCalledWith({ metodo: 'POST', url: '/viajes/7/unirse' }),
    );
    await waitFor(() => expect(obtener).toHaveBeenCalledTimes(2));
    expect(mockMostrar).toHaveBeenCalledWith('Te uniste al viaje.', { tipo: 'exito' });
  });

  it('muestra el rechazo del backend y recupera el estado real', async () => {
    responderViaje(viajeBase());
    ejecutar.mockResolvedValue({
      ok: false,
      offline: false,
      error: new Error('El viaje no tiene cupos disponibles'),
    });

    await render(conConsultas(<DetalleViajeScreen />));
    await unirseConfirmando();

    await waitFor(() =>
      expect(mockMostrar).toHaveBeenCalledWith(
        'No se pudo unir al viaje: El viaje no tiene cupos disponibles',
        { tipo: 'error' },
      ),
    );
    expect(useUnionesStore.getState().uniones[7]).toBeUndefined();
    await waitFor(() => expect(obtener).toHaveBeenCalledTimes(2));
  });

  it('no ofrece unirse si el pasajero ya está en el viaje', async () => {
    responderViaje(
      viajeBase({ pasajeros: [{ id: 50, usuarioId: 50, nombres: 'Yo' }] }),
    );

    await render(conConsultas(<DetalleViajeScreen />));
    await screen.findByText('ABC123');

    expect(screen.queryByTestId('boton-unirse')).toBeNull();
  });

  it('avisa que no hay cupos en lugar de ofrecer unirse', async () => {
    responderViaje(
      viajeBase({
        vehiculo: { id: 3, capacidadPasajeros: 1 },
        pasajeros: [{ id: 99, usuarioId: 99 }],
      }),
    );

    await render(conConsultas(<DetalleViajeScreen />));

    expect(await screen.findByText('Este viaje ya no tiene cupos disponibles.')).toBeTruthy();
    expect(screen.queryByTestId('boton-unirse')).toBeNull();
  });

  it('no ofrece unirse a solicitudes que buscan conductor', async () => {
    responderViaje(viajeBase({ estado: { id: 1, nombre: 'Buscando conductor' }, conductor: undefined }));

    await render(conConsultas(<DetalleViajeScreen />));
    await screen.findByText('ABC123');

    expect(screen.queryByTestId('boton-unirse')).toBeNull();
  });

  it('ofrece salir del viaje al pasajero inscrito y no cancelarlo', async () => {
    responderViaje(
      viajeBase({ pasajeros: [{ id: 50, usuarioId: 50, nombres: 'Yo' }] }),
    );

    await render(conConsultas(<DetalleViajeScreen />));
    await screen.findByText('ABC123');

    expect(screen.getByTestId('boton-salir')).toBeTruthy();
    expect(screen.queryByText('Cancelar viaje')).toBeNull();
  });

  it('no ofrece unirse en viajes en curso', async () => {
    responderViaje(viajeBase({ estado: { id: 3, nombre: 'En curso' } }));

    await render(conConsultas(<DetalleViajeScreen />));
    await screen.findByText('ABC123');

    expect(screen.queryByTestId('boton-unirse')).toBeNull();
  });

  it('no ofrece unirse a un conductor', async () => {
    sesion.usuario = { id: 50, rolId: 2 };
    responderViaje(viajeBase());

    await render(conConsultas(<DetalleViajeScreen />));
    await screen.findByText('ABC123');

    expect(screen.queryByTestId('boton-unirse')).toBeNull();
  });
});

describe('detalle de viaje sin conexión', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sesion.usuario = { id: 50, rolId: 3 };
    almacen.clear();
  });

  it('muestra el viaje guardado sin el mensaje de error', async () => {
    responderViaje(viajeBase());
    const primera = await render(conConsultas(<DetalleViajeScreen />));
    await screen.findByText('ABC123');
    await primera.unmount();

    obtener.mockRejectedValue(new Error('Network Error'));
    await render(conConsultas(<DetalleViajeScreen />));

    expect(await screen.findByText('ABC123')).toBeTruthy();
    expect(screen.queryByText(/Network Error/)).toBeNull();
  });

  it('sin viaje guardado muestra el error', async () => {
    obtener.mockRejectedValue(new Error('Network Error'));
    await render(conConsultas(<DetalleViajeScreen />));

    expect(await screen.findByText(/Network Error/)).toBeTruthy();
  });
});
