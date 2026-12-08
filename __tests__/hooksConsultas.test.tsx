/// <reference types="jest" />
jest.mock('@/hooks/useSesion', () => {
  const sesion = { usuario: { id: 7, rolId: 3 } as { id: number; rolId: number } };
  return { useSesion: () => ({ usuario: sesion.usuario }), __sesion: sesion };
});

jest.mock('@/services/viajes', () => ({
  listarMisViajesConCache: jest.fn(),
  cambiarEstadoViaje: jest.fn(),
  bajarseDeViaje: jest.fn(),
  aceptarViaje: jest.fn(),
  crearViaje: jest.fn(),
  listarDisponiblesConductor: jest.fn(),
  listarDisponiblesPasajero: jest.fn(),
  listarViajesAdmin: jest.fn(),
  obtenerViajeConCache: jest.fn(),
}));

jest.mock('@/services/vehiculos', () => ({
  obtenerUbicacionVehiculo: jest.fn(),
}));

jest.mock('@/hooks/useRealtime', () => ({
  useRealtime: jest.fn(),
}));

jest.mock('@/components/mapa/MapaIntegrado', () => ({
  MapaIntegrado: () => null,
}));

jest.mock('@/components/ui', () => ({
  ...jest.requireActual('@/components/ui'),
  useToast: () => ({ mostrar: jest.fn(), ocultar: jest.fn() }),
}));

jest.mock('@/services/gpsFondo', () => ({
  detenerGpsFondo: jest.fn(async () => undefined),
}));

jest.mock('@/services/notificaciones', () => ({
  listarNotificacionesConCache: jest.fn(),
  marcarNotificacionLeida: jest.fn(),
}));

jest.mock('@/services/perfil', () => ({
  obtenerPerfil: jest.fn(),
  obtenerPerfilConductor: jest.fn(),
  actualizarDatosUsuario: jest.fn(),
  actualizarLicencia: jest.fn(),
  actualizarPerfilPasajero: jest.fn(),
  cambiarContrasena: jest.fn(),
  cambiarEstadoConductor: jest.fn(),
}));

import type { ReactNode } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react-native';

import ListaMisViajes from '@/components/viajes/ListaMisViajes';

import { useAccionesViaje } from '@/hooks/useAccionesViaje';
import { useNotificaciones } from '@/hooks/useNotificaciones';
import { usePerfil } from '@/hooks/usePerfil';
import * as moduloSesion from '@/hooks/useSesion';
import { useMisViajes } from '@/hooks/useViajes';
import { dehydrate } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';

import {
  CLAVES,
  borrarDatosGuardados,
  clienteConsultas,
  crearClienteConsultas,
  opcionesPersistencia,
} from '@/services/consultas';
import { detenerGpsFondo } from '@/services/gpsFondo';
import * as notificaciones from '@/services/notificaciones';
import * as perfil from '@/services/perfil';
import { obtenerUbicacionVehiculo } from '@/services/vehiculos';
import * as viajes from '@/services/viajes';

const sesion = (moduloSesion as unknown as { __sesion: { usuario: { id: number; rolId: number } } })
  .__sesion;
const mock = (fn: unknown) => fn as jest.Mock;

let cliente: QueryClient;
function Proveedor({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  cliente = crearClienteConsultas(Infinity);
  sesion.usuario = { id: 7, rolId: 3 };
});

describe('useMisViajes y useAccionesViaje', () => {
  it('carga los viajes del usuario y los recarga tras una acción', async () => {
    mock(viajes.listarMisViajesConCache).mockResolvedValue({
      datos: [{ id: 1, estado: { id: 2 } }],
      offline: false,
    });
    mock(viajes.cambiarEstadoViaje).mockResolvedValue('Viaje iniciado.');

    const { result } = await renderHook(
      () => ({ lista: useMisViajes(), acciones: useAccionesViaje() }),
      { wrapper: Proveedor },
    );

    await waitFor(() => expect(result.current.lista.viajes).toHaveLength(1));
    expect(viajes.listarMisViajesConCache).toHaveBeenCalledWith(7);

    await act(async () => {
      await result.current.acciones.cambiarEstado.mutateAsync({ viajeId: 1, accion: 'iniciar' });
    });

    expect(viajes.cambiarEstadoViaje).toHaveBeenCalledWith(1, 'iniciar');
    await waitFor(() => expect(viajes.listarMisViajesConCache).toHaveBeenCalledTimes(2));
    expect(detenerGpsFondo).not.toHaveBeenCalled();
  });

  it.each(['finalizar', 'cancelar'] as const)(
    'detiene el GPS en segundo plano al %s el viaje',
    async (accion) => {
      mock(viajes.cambiarEstadoViaje).mockResolvedValue('Listo.');

      const { result } = await renderHook(() => useAccionesViaje(), { wrapper: Proveedor });
      await act(async () => {
        await result.current.cambiarEstado.mutateAsync({ viajeId: 1, accion });
      });

      expect(detenerGpsFondo).toHaveBeenCalledTimes(1);
    },
  );

  it('indica cuando los viajes vienen de la caché sin conexión', async () => {
    mock(viajes.listarMisViajesConCache).mockResolvedValue({ datos: [], offline: true });

    const { result } = await renderHook(() => useMisViajes(), { wrapper: Proveedor });

    await waitFor(() => expect(result.current.cargando).toBe(false));
    expect(result.current.offline).toBe(true);
  });
});

describe('useNotificaciones', () => {
  it('marca como leída al instante y revierte si el backend falla', async () => {
    mock(notificaciones.listarNotificacionesConCache).mockResolvedValue({
      items: [{ id: 5, leida: false }],
      total: 1,
      haySiguiente: false,
    });
    let responder: (valor: unknown) => void = () => undefined;
    mock(notificaciones.marcarNotificacionLeida).mockReturnValue(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );

    const { result } = await renderHook(() => useNotificaciones(), { wrapper: Proveedor });
    await waitFor(() => expect(result.current.noLeidas).toBe(1));

    await act(async () => {
      result.current.marcarLeida.mutate({ id: 5, leida: false } as never);
    });
    await waitFor(() => expect(result.current.noLeidas).toBe(0));

    await act(async () => {
      responder({ ok: false, offline: false, error: new Error('falló') });
    });
    await waitFor(() => expect(result.current.noLeidas).toBe(1));
  });

  it('suma la página siguiente al pedir más avisos', async () => {
    mock(notificaciones.listarNotificacionesConCache).mockImplementation(
      async (_usuario: unknown, pagina: number) =>
        pagina === 1
          ? { items: [{ id: 1, leida: false }], total: 2, haySiguiente: true }
          : { items: [{ id: 2, leida: true }], total: 2, haySiguiente: false },
    );

    const { result } = await renderHook(() => useNotificaciones(), { wrapper: Proveedor });
    await waitFor(() => expect(result.current.notificaciones).toHaveLength(1));
    expect(result.current.hayMas).toBe(true);

    await act(async () => {
      result.current.cargarMas();
    });

    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));
    expect(result.current.hayMas).toBe(false);
    expect(notificaciones.listarNotificacionesConCache).toHaveBeenLastCalledWith(expect.anything(), 2);
  });
});

describe('usePerfil', () => {
  it('combina el perfil del conductor con su licencia y estado actuales', async () => {
    sesion.usuario = { id: 9, rolId: 2 };
    mock(perfil.obtenerPerfil).mockResolvedValue({
      nombres: 'Carlos',
      conductor: { id: 3, licenciaConducir: 'VIEJA' },
    });
    mock(perfil.obtenerPerfilConductor).mockResolvedValue({
      id: 3,
      licenciaConducir: 'C2-123',
      estado: { id: 1 },
    });

    const { result } = await renderHook(() => usePerfil(), { wrapper: Proveedor });

    await waitFor(() => expect(result.current.perfil?.conductor?.licenciaConducir).toBe('C2-123'));
    expect(result.current.perfil?.nombres).toBe('Carlos');
  });

  it('no consulta el perfil de conductor para un pasajero', async () => {
    mock(perfil.obtenerPerfil).mockResolvedValue({ nombres: 'Ana' });

    const { result } = await renderHook(() => usePerfil(), { wrapper: Proveedor });

    await waitFor(() => expect(result.current.perfil?.nombres).toBe('Ana'));
    expect(perfil.obtenerPerfilConductor).not.toHaveBeenCalled();
  });

  it('actualiza la caché del perfil al guardar la licencia', async () => {
    sesion.usuario = { id: 9, rolId: 2 };
    mock(perfil.obtenerPerfil).mockResolvedValue({ conductor: { id: 3 } });
    mock(perfil.obtenerPerfilConductor).mockResolvedValue({ id: 3, licenciaConducir: 'A1' });
    mock(perfil.actualizarLicencia).mockResolvedValue({ id: 3, licenciaConducir: 'B2' });

    const { result } = await renderHook(() => usePerfil(), { wrapper: Proveedor });
    await waitFor(() => expect(result.current.perfil?.conductor?.licenciaConducir).toBe('A1'));

    await act(async () => {
      await result.current.guardarLicencia.mutateAsync('B2');
    });

    await waitFor(() => expect(result.current.perfil?.conductor?.licenciaConducir).toBe('B2'));
  });
});

describe('caché guardada en el celular', () => {
  const almacen = (Storage as unknown as { __almacen: Map<string, string> }).__almacen;

  it('guarda viajes, perfil y notificaciones, y nada más', () => {
    const cliente = crearClienteConsultas(Infinity);
    cliente.setQueryData(CLAVES.misViajes(1), { datos: [], offline: false });
    cliente.setQueryData(CLAVES.viaje(4), { id: 4 });
    cliente.setQueryData(CLAVES.perfil(1), { id: 1 });
    cliente.setQueryData(CLAVES.notificaciones(1), []);
    cliente.setQueryData(['catalogos', 'roles'], []);

    const guardadas = dehydrate(cliente, opcionesPersistencia.dehydrateOptions).queries.map(
      (consulta) => consulta.queryKey[0],
    );

    expect(guardadas.sort()).toEqual(['notificaciones', 'perfil', 'viajes', 'viajes']);
    cliente.clear();
  });

  it('no guarda consultas que fallaron', async () => {
    const cliente = crearClienteConsultas(Infinity);
    await cliente
      .fetchQuery({ queryKey: CLAVES.viaje(9), queryFn: () => Promise.reject(new Error('sin red')) })
      .catch(() => undefined);

    expect(dehydrate(cliente, opcionesPersistencia.dehydrateOptions).queries).toHaveLength(0);
    cliente.clear();
  });

  it('dura lo mismo en memoria que guardada, como pide TanStack', () => {
    expect(clienteConsultas.getDefaultOptions().queries?.gcTime).toBe(opcionesPersistencia.maxAge);
  });

  it('al cerrar sesión borra la caché en memoria, la guardada y la offline', async () => {
    clienteConsultas.setQueryData(CLAVES.perfil(1), { id: 1 });
    almacen.set('rutago_consultas', '{}');
    almacen.set('rutago_cache_mis-viajes-1', '[]');

    await borrarDatosGuardados();

    expect(clienteConsultas.getQueryData(CLAVES.perfil(1))).toBeUndefined();
    expect(almacen.has('rutago_consultas')).toBe(false);
    expect(almacen.has('rutago_cache_mis-viajes-1')).toBe(false);
  });
});

describe('Mis viajes', () => {
  it('al deslizar para recargar vuelve a pedir la ubicación del bus', async () => {
    mock(viajes.listarMisViajesConCache).mockResolvedValue({
      datos: [{ id: 1, estado: { id: 2 }, vehiculo: { id: 3, placa: 'OKN-789' } }],
      offline: false,
    });
    mock(obtenerUbicacionVehiculo).mockResolvedValue({ id: 3, latitud: 3.88, longitud: -77.03 });

    await render(
      <Proveedor>
        <ListaMisViajes />
      </Proveedor>,
    );
    await waitFor(() => expect(obtenerUbicacionVehiculo).toHaveBeenCalledTimes(1));

    await act(async () => {
      screen.getByTestId('lista-mis-viajes').props.refreshControl.props.onRefresh();
    });

    await waitFor(() => expect(obtenerUbicacionVehiculo).toHaveBeenCalledTimes(2));
    expect(obtenerUbicacionVehiculo).toHaveBeenLastCalledWith(3);
  });
});
