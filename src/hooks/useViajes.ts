import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { useSesion } from '@/hooks/useSesion';
import { CLAVES } from '@/services/consultas';
import {
  listarDisponiblesConductor,
  listarDisponiblesPasajero,
  listarMisViajesConCache,
  listarViajesAdmin,
  obtenerViajeConCache,
} from '@/services/viajes';
import type { Viaje } from '@/types/rutago';

const SIN_VIAJES: Viaje[] = [];

export type EstadoConsulta = {
  cargando: boolean;
  refrescando: boolean;
  error: unknown;
  refrescar: () => Promise<unknown>;
};

export function estadoDe(consulta: UseQueryResult<unknown>): EstadoConsulta {
  return {
    cargando: consulta.isPending,
    refrescando: consulta.isRefetching,
    error: consulta.error,
    refrescar: consulta.refetch,
  };
}

export function useClaveUsuario(): string | number {
  const { usuario } = useSesion();
  return usuario?.id ?? usuario?.rolId ?? usuario?.rol?.id ?? 'anon';
}

export function useMisViajes(): EstadoConsulta & { viajes: Viaje[]; offline: boolean } {
  const claveUsuario = useClaveUsuario();
  const consulta = useQuery({
    queryKey: CLAVES.misViajes(claveUsuario),
    queryFn: () => listarMisViajesConCache(claveUsuario),
  });
  return {
    viajes: consulta.data?.datos ?? SIN_VIAJES,
    offline: consulta.data?.offline ?? false,
    ...estadoDe(consulta),
  };
}

export function useSolicitudesConductor(): EstadoConsulta & { solicitudes: Viaje[] } {
  const consulta = useQuery({
    queryKey: CLAVES.disponiblesConductor,
    queryFn: listarDisponiblesConductor,
  });
  return { solicitudes: consulta.data ?? SIN_VIAJES, ...estadoDe(consulta) };
}

export function useDisponiblesPasajero(): EstadoConsulta & { viajes: Viaje[] } {
  const consulta = useQuery({
    queryKey: CLAVES.disponiblesPasajero,
    queryFn: listarDisponiblesPasajero,
  });
  return { viajes: consulta.data ?? SIN_VIAJES, ...estadoDe(consulta) };
}

export function useViajesAdmin(): EstadoConsulta & { viajes: Viaje[]; total: number | null } {
  const consulta = useQuery({ queryKey: CLAVES.viajesAdmin, queryFn: listarViajesAdmin });
  return {
    viajes: consulta.data?.viajes ?? SIN_VIAJES,
    total: consulta.data?.total ?? null,
    ...estadoDe(consulta),
  };
}

export function useDetalleViaje(viajeId: number): EstadoConsulta & { viaje: Viaje | null } {
  const valido = Number.isInteger(viajeId) && viajeId > 0;
  const consulta = useQuery({
    queryKey: CLAVES.viaje(viajeId),
    queryFn: () => obtenerViajeConCache(viajeId),
    enabled: valido,
  });
  return {
    viaje: consulta.data?.datos ?? null,
    ...estadoDe(consulta),
    cargando: valido && consulta.isPending,
  };
}
