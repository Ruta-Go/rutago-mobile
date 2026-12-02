/// <reference types="jest" />
jest.mock('@/services/api', () => ({
  leerSesion: jest.fn(),
  suscribirseASesion: jest.fn(() => jest.fn()),
}));

jest.mock('@/services/authService', () => ({
  getUser: jest.fn(),
  logout: jest.fn(),
}));

jest.mock('@/services/colaOffline', () => ({
  vaciarCola: jest.fn(),
  listarPendientes: jest.fn(async () => []),
}));

jest.mock('expo-router', () => ({
  router: { replace: jest.fn() },
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

jest.mock('@/services/biometria', () => ({
  obtenerEstadoBiometria: jest.fn(),
  autenticarConBiometria: jest.fn(),
}));

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { BloqueoBiometrico, TIEMPO_BLOQUEO_MS } from '@/components/seguridad/BloqueoBiometrico';
import * as moduloBiometria from '@/services/biometria';
import { useAuthStore } from '@/store/authStore';

const obtenerEstado = moduloBiometria.obtenerEstadoBiometria as jest.Mock;
const autenticar = moduloBiometria.autenticarConBiometria as jest.Mock;

const CON_HUELLA = { disponible: true, tipo: 'huella', etiqueta: 'huella' };
const SIN_BIOMETRIA = { disponible: false, tipo: 'ninguna', etiqueta: '' };

const estadoInicial = useAuthStore.getState();

function montar() {
  return render(
    <BloqueoBiometrico>
      <Text>Contenido privado</Text>
    </BloqueoBiometrico>,
  );
}

describe('bloqueo biométrico', () => {
  let alCambiarEstado: ((estado: AppStateStatus) => void) | null;

  beforeEach(() => {
    jest.clearAllMocks();
    alCambiarEstado = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, manejador) => {
      alCambiarEstado = manejador as (estado: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    useAuthStore.setState(
      { ...estadoInicial, token: 'token', bloqueada: true, cerrarSesion: jest.fn() },
      true,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('pide la huella al abrir la app y muestra el contenido al verificarla', async () => {
    obtenerEstado.mockResolvedValue(CON_HUELLA);
    autenticar.mockResolvedValue(undefined);

    await montar();

    await waitFor(() => expect(autenticar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId('pantalla-bloqueo')).toBeNull());
    expect(useAuthStore.getState().bloqueada).toBe(false);
  });

  it('mantiene el bloqueo y muestra el error si la verificación falla', async () => {
    obtenerEstado.mockResolvedValue(CON_HUELLA);
    autenticar.mockRejectedValue(new Error('No se pudo verificar tu identidad.'));

    await montar();

    expect(await screen.findByText('No se pudo verificar tu identidad.')).toBeTruthy();
    expect(screen.getByTestId('pantalla-bloqueo')).toBeTruthy();
    expect(useAuthStore.getState().bloqueada).toBe(true);
  });

  it('permite cerrar sesión desde la pantalla de bloqueo', async () => {
    obtenerEstado.mockResolvedValue(CON_HUELLA);
    autenticar.mockRejectedValue(new Error('cancelada'));

    await montar();
    await fireEvent.press(await screen.findByTestId('boton-salir-bloqueo'));

    expect(useAuthStore.getState().cerrarSesion).toHaveBeenCalledTimes(1);
  });

  it('no bloquea en dispositivos sin biometría configurada', async () => {
    obtenerEstado.mockResolvedValue(SIN_BIOMETRIA);

    await montar();

    await waitFor(() => expect(useAuthStore.getState().bloqueada).toBe(false));
    expect(screen.queryByTestId('pantalla-bloqueo')).toBeNull();
    expect(autenticar).not.toHaveBeenCalled();
  });

  it('vuelve a bloquear tras estar en segundo plano más del tiempo permitido', async () => {
    obtenerEstado.mockResolvedValue(CON_HUELLA);
    autenticar.mockResolvedValue(undefined);
    await montar();
    await waitFor(() => expect(useAuthStore.getState().bloqueada).toBe(false));

    const ahora = jest.spyOn(Date, 'now');
    ahora.mockReturnValue(1_000);
    await act(async () => alCambiarEstado?.('background'));
    ahora.mockReturnValue(1_000 + TIEMPO_BLOQUEO_MS + 1);
    autenticar.mockReturnValue(new Promise(() => undefined));
    await act(async () => alCambiarEstado?.('active'));

    expect(useAuthStore.getState().bloqueada).toBe(true);
    expect(await screen.findByTestId('pantalla-bloqueo')).toBeTruthy();
  });

  it('no bloquea si la app volvió antes del tiempo permitido', async () => {
    obtenerEstado.mockResolvedValue(CON_HUELLA);
    autenticar.mockResolvedValue(undefined);
    await montar();
    await waitFor(() => expect(useAuthStore.getState().bloqueada).toBe(false));

    const ahora = jest.spyOn(Date, 'now');
    ahora.mockReturnValue(1_000);
    await act(async () => alCambiarEstado?.('background'));
    ahora.mockReturnValue(1_000 + TIEMPO_BLOQUEO_MS - 1);
    await act(async () => alCambiarEstado?.('active'));

    expect(useAuthStore.getState().bloqueada).toBe(false);
  });
});
