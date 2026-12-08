import { api, extraerDatos, extraerLista } from '@/services/api';
import { mutarConCola, type ResultadoMutacion } from '@/services/colaOffline';
import { obtenerConCache } from '@/services/offline';
import { listarPagina, type PaginaLista } from '@/services/recursos';
import type { Viaje } from '@/types/rutago';

type RespuestaMensaje = { message?: string };

export type AccionViaje = 'iniciar' | 'finalizar' | 'cancelar';

export type DatosNuevoViaje = {
  rutaId: number;
  horarioId: number;
  precioEstimado?: number;
};

export async function listarMisViajes(): Promise<Viaje[]> {
  const respuesta = await api.get<unknown>('/viajes/me/mis-viajes');
  return extraerLista<Viaje>(respuesta.data);
}

export function listarMisViajesConCache(
  claveUsuario: string | number,
): Promise<{ datos: Viaje[]; offline: boolean }> {
  return obtenerConCache<Viaje[]>(`mis-viajes-${claveUsuario}`, listarMisViajes);
}

export async function listarDisponiblesConductor(): Promise<Viaje[]> {
  const respuesta = await api.get<unknown>('/viajes/disponibles');
  return extraerLista<Viaje>(respuesta.data);
}

export async function listarDisponiblesPasajero(): Promise<Viaje[]> {
  const respuesta = await api.get<unknown>('/viajes/disponibles-pasajero');
  return extraerLista<Viaje>(respuesta.data);
}

export async function listarViajesAdmin(
  pagina = 1,
  estados: number[] | null = null,
): Promise<PaginaLista<Viaje>> {
  const resultado = await listarPagina('/viajes', pagina, {
    sortBy: 'createdAt',
    sortOrder: 'DESC',
    ...(estados?.length ? { estadoId: estados.join(',') } : {}),
  });
  return { ...resultado, items: resultado.items as unknown as Viaje[] };
}

export async function obtenerViaje(viajeId: number): Promise<Viaje | null> {
  const respuesta = await api.get<unknown>(`/viajes/${viajeId}`);
  return extraerDatos<Viaje>(respuesta.data) ?? null;
}

export function obtenerViajeConCache(
  viajeId: number,
): Promise<{ datos: Viaje | null; offline: boolean }> {
  return obtenerConCache<Viaje | null>(`viaje-${viajeId}`, () => obtenerViaje(viajeId));
}

export async function crearViaje(datos: DatosNuevoViaje): Promise<string | undefined> {
  const respuesta = await api.post<RespuestaMensaje>('/viajes', datos);
  return respuesta.data?.message;
}

export async function aceptarViaje(
  viajeId: number,
  vehiculoId: number,
): Promise<string | undefined> {
  const respuesta = await api.patch<RespuestaMensaje>(`/viajes/${viajeId}/aceptar`, {
    vehiculoId,
  });
  return respuesta.data?.message;
}

export async function cambiarEstadoViaje(
  viajeId: number,
  accion: AccionViaje,
): Promise<string | undefined> {
  const respuesta = await api.patch<RespuestaMensaje>(`/viajes/${viajeId}/${accion}`);
  return respuesta.data?.message;
}

export async function bajarseDeViaje(viajeId: number): Promise<string | undefined> {
  const respuesta = await api.delete<RespuestaMensaje>(`/viajes/${viajeId}/bajarse`);
  return respuesta.data?.message;
}

export function unirseAViaje(viajeId: number): Promise<ResultadoMutacion<RespuestaMensaje>> {
  return mutarConCola<RespuestaMensaje>({ metodo: 'POST', url: `/viajes/${viajeId}/unirse` });
}
