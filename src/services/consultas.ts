import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';

import { almacenamiento } from '@/services/almacenamiento';
import { borrarCacheOffline } from '@/services/offline';

export function crearClienteConsultas(gcTime?: number): QueryClient {
  const limpieza = gcTime === undefined ? {} : { gcTime };
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, networkMode: 'always', ...limpieza },
      mutations: { retry: false, networkMode: 'always', ...limpieza },
    },
  });
}

/** Lo guardado en el celular vale un día; TanStack pide que gcTime no sea menor. */
const DURACION_CACHE = 24 * 60 * 60 * 1000;

export const clienteConsultas = crearClienteConsultas(DURACION_CACHE);

const RAICES_GUARDADAS = ['viajes', 'perfil', 'notificaciones'];

const persistidorConsultas = createAsyncStoragePersister({
  storage: almacenamiento,
  key: 'rutago_consultas',
});

export const opcionesPersistencia = {
  persister: persistidorConsultas,
  maxAge: DURACION_CACHE,
  // Con cada versión nueva de la app se descarta lo guardado por la anterior.
  buster: Constants.expoConfig?.version ?? '',
  dehydrateOptions: {
    shouldDehydrateQuery: (consulta) =>
      consulta.state.status === 'success' &&
      RAICES_GUARDADAS.includes(String(consulta.queryKey[0])),
  },
} satisfies Omit<PersistQueryClientOptions, 'queryClient'>;

export async function borrarDatosGuardados(): Promise<void> {
  clienteConsultas.clear();
  await Promise.all([persistidorConsultas.removeClient(), borrarCacheOffline()]);
}

type IdUsuario = string | number | null | undefined;

export const CLAVES = {
  viajes: ['viajes'] as const,
  misViajes: (usuario: IdUsuario) => ['viajes', 'mios', usuario ?? 'anon'] as const,
  disponiblesConductor: ['viajes', 'disponibles', 'conductor'] as const,
  disponiblesPasajero: ['viajes', 'disponibles', 'pasajero'] as const,
  viajesAdmin: (estados: string) => ['viajes', 'admin', estados] as const,
  viaje: (viajeId: number) => ['viajes', 'detalle', viajeId] as const,
  perfil: (usuario: IdUsuario) => ['perfil', usuario ?? 'anon'] as const,
  notificaciones: (usuario: IdUsuario) => ['notificaciones', 'paginas', usuario ?? 'anon'] as const,
  gestion: (recurso: string, termino: string) => ['gestion', recurso, termino] as const,
};
