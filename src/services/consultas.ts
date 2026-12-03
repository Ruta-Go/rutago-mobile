import { QueryClient } from '@tanstack/react-query';

export function crearClienteConsultas(gcTime?: number): QueryClient {
  const limpieza = gcTime === undefined ? {} : { gcTime };
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, networkMode: 'always', ...limpieza },
      mutations: { retry: false, networkMode: 'always', ...limpieza },
    },
  });
}

export const clienteConsultas = crearClienteConsultas();

type IdUsuario = string | number | null | undefined;

export const CLAVES = {
  viajes: ['viajes'] as const,
  misViajes: (usuario: IdUsuario) => ['viajes', 'mios', usuario ?? 'anon'] as const,
  disponiblesConductor: ['viajes', 'disponibles', 'conductor'] as const,
  disponiblesPasajero: ['viajes', 'disponibles', 'pasajero'] as const,
  viajesAdmin: ['viajes', 'admin'] as const,
  viaje: (viajeId: number) => ['viajes', 'detalle', viajeId] as const,
  perfil: (usuario: IdUsuario) => ['perfil', usuario ?? 'anon'] as const,
  notificaciones: (usuario: IdUsuario) => ['notificaciones', usuario ?? 'anon'] as const,
};
