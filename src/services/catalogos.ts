import { isAxiosError } from 'axios';

import { api, extraerLista } from '@/services/api';
import { obtenerConCache } from '@/services/offline';
import type { Comuna, Horario, Ruta, Vehiculo } from '@/types/rutago';

export async function listarRutas(): Promise<Ruta[]> {
  const respuesta = await api.get<unknown>('/rutas', {
    params: { paginaActual: 1, registrosPorPagina: 100 },
  });
  return extraerLista<Ruta>(respuesta.data);
}

export async function listarHorariosPorRuta(rutaId: number): Promise<Horario[]> {
  const respuesta = await api.get<unknown>(`/horarios/ruta/${rutaId}`);
  return extraerLista<Horario>(respuesta.data);
}

export async function listarComunas(): Promise<Comuna[]> {
  const respuesta = await api.get<unknown>('/comunas', {
    params: { paginaActual: 1, registrosPorPagina: 100 },
  });
  return extraerLista<Comuna>(respuesta.data);
}

export async function listarVehiculos(): Promise<Vehiculo[]> {
  const respuesta = await api.get<unknown>('/vehiculos', {
    params: { paginaActual: 1, registrosPorPagina: 100 },
  });
  return extraerLista<Vehiculo>(respuesta.data);
}

export type BarrioCatalogo = { id: number; nombre: string; comuna?: { nombre?: string } };

export type RutaEncontrada = Ruta & {
  horarios?: string[] | null;
  distanciaMetros?: number;
  paradas?: string[];
};

export async function listarBarrios(): Promise<BarrioCatalogo[]> {
  const respuesta = await api.get<unknown>('/barrios', {
    params: { paginaActual: 1, registrosPorPagina: 100 },
  });
  return extraerLista<BarrioCatalogo>(respuesta.data);
}

export async function listarBarriosConCache(): Promise<BarrioCatalogo[]> {
  return (await obtenerConCache<BarrioCatalogo[]>('barrios', listarBarrios)).datos;
}

export async function buscarRutasPorParadas(
  origen: string,
  destino: string,
): Promise<RutaEncontrada[]> {
  try {
    const respuesta = await api.get<unknown>('/rutas/por-paradas', { params: { origen, destino } });
    return extraerLista<RutaEncontrada>(respuesta.data);
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return [];
    throw error;
  }
}

/** Radio real que se le envía al backend en la búsqueda por distancia. */
export const RADIO_BUSQUEDA_METROS = 15000;

export async function buscarRutasCercanas(
  latitud: number,
  longitud: number,
): Promise<{ rutas: RutaEncontrada[]; motor: string | null }> {
  const respuesta = await api.post<unknown>('/rutas/cercanas', {
    latitud,
    longitud,
    radioMetros: RADIO_BUSQUEDA_METROS,
    limite: 20,
  });
  const cuerpo = respuesta.data as { motor?: string };
  return { rutas: extraerLista<RutaEncontrada>(respuesta.data), motor: cuerpo?.motor ?? null };
}

export function etiquetaRuta(ruta: Ruta): string {
  const origen = ruta.origen?.nombre;
  const destino = ruta.destino?.nombre;
  if (origen && destino) return `${origen} → ${destino} · ${ruta.nombre ?? `Ruta #${ruta.id}`}`;
  return ruta.nombre ?? `Ruta #${ruta.id}`;
}
