import type { PuntoMapa } from '@/components/mapa/MapaIntegrado';
import type { Viaje } from '@/types/rutago';

export const ESTADO_VIAJE = {
  BUSCANDO: 1,
  ACEPTADO: 2,
  EN_CURSO: 3,
  FINALIZADO: 4,
  CANCELADO: 5,
} as const;

const NOMBRES_ESTADO: Record<number, string> = {
  [ESTADO_VIAJE.BUSCANDO]: 'Buscando conductor',
  [ESTADO_VIAJE.ACEPTADO]: 'Aceptado',
  [ESTADO_VIAJE.EN_CURSO]: 'En curso',
  [ESTADO_VIAJE.FINALIZADO]: 'Finalizado',
  [ESTADO_VIAJE.CANCELADO]: 'Cancelado',
};

export function nombreEstado(viaje: Viaje): string {
  return (
    viaje.estado?.nombre ?? NOMBRES_ESTADO[Number(viaje.estado?.id)] ?? 'Sin estado'
  );
}

export function etiquetaEstado(viaje: Viaje): string {
  const conocido = NOMBRES_ESTADO[Number(viaje.estado?.id)];
  if (conocido) return conocido;
  const codigo = viaje.estado?.nombre?.replace(/_/g, ' ').trim().toLowerCase();
  return codigo ? codigo.charAt(0).toUpperCase() + codigo.slice(1) : 'Sin estado';
}

export function cuposLibres(viaje: Viaje): number | null {
  const capacidad = Number(viaje.vehiculo?.capacidadPasajeros);
  if (!Number.isFinite(capacidad) || capacidad <= 0) return null;
  return Math.max(capacidad - (viaje.pasajeros?.length ?? 0), 0);
}

export function sePuedeUnir(viaje: Viaje): boolean {
  const cupos = cuposLibres(viaje);
  return idEstado(viaje) === ESTADO_VIAJE.ACEPTADO && cupos !== null && cupos > 0;
}

export function puedeSalir(viaje: Viaje): boolean {
  const id = idEstado(viaje);
  return id === ESTADO_VIAJE.BUSCANDO || id === ESTADO_VIAJE.ACEPTADO;
}

export function salirCancelaSolicitud(viaje: Viaje): boolean {
  return (
    idEstado(viaje) === ESTADO_VIAJE.BUSCANDO &&
    !viaje.conductor &&
    (viaje.pasajeros?.length ?? 0) <= 1
  );
}

export function idEstado(viaje: Viaje): number | null {
  return viaje.estado?.id ?? null;
}

export function tituloRuta(viaje: Viaje): string {
  const origen = viaje.ruta?.origen?.nombre;
  const destino = viaje.ruta?.destino?.nombre;
  if (origen && destino) return `${origen} → ${destino}`;
  return viaje.ruta?.nombre ?? `Viaje #${viaje.id}`;
}

export function fechaLegible(valor?: string): string {
  if (!valor) return 'Fecha no disponible';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
  return fecha.toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function esPar(valor: unknown): valor is [unknown, unknown] {
  return Array.isArray(valor) && valor.length >= 2;
}

/**
 * La web guarda `rutaGeometria` como lista de [latitud, longitud] (ya trazada por OSRM);
 * GeoJSON (LineString o Feature) usa [longitud, latitud].
 */
export function trazoDeRuta(geometria?: string | null): PuntoMapa[] {
  if (!geometria) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(geometria);
  } catch {
    return [];
  }

  let pares: unknown;
  let ordenGeoJson = false;
  if (Array.isArray(parsed)) {
    pares = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const objeto = parsed as {
      type?: string;
      coordinates?: unknown;
      geometry?: { coordinates?: unknown };
    };
    pares = objeto.type === 'Feature' ? objeto.geometry?.coordinates : objeto.coordinates;
    ordenGeoJson = true;
  }
  if (!Array.isArray(pares)) return [];

  return pares
    .filter(esPar)
    .map(([a, b]) => {
      const [latitud, longitud] = ordenGeoJson ? [b, a] : [a, b];
      return { latitud: Number(latitud), longitud: Number(longitud), tipo: 'ruta' as const };
    })
    .filter((punto) => Number.isFinite(punto.latitud) && Number.isFinite(punto.longitud));
}
