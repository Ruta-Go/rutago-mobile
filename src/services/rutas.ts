const OSRM_URL = process.env.EXPO_PUBLIC_OSRM_URL || 'https://router.project-osrm.org';

export type Coordenada = { latitud: number; longitud: number };

export type TrazadoRuta = {
  coordenadas: [number, number][];
  distanciaKm: number;
  tiempoEstimadoMinutos: number;
};

const ERROR_TRAZADO = 'No se pudo trazar la ruta entre esos puntos. Intenta con otros puntos.';

export function leerRespuestaOsrm(datos: unknown): TrazadoRuta {
  const respuesta = datos as {
    code?: string;
    routes?: { distance?: number; duration?: number; geometry?: { coordinates?: unknown } }[];
  } | null;
  const ruta = respuesta?.code === 'Ok' ? respuesta.routes?.[0] : undefined;
  const pares = ruta?.geometry?.coordinates;
  if (!ruta || !Array.isArray(pares)) throw new Error(ERROR_TRAZADO);

  const coordenadas = pares
    .filter((par): par is [number, number] => Array.isArray(par) && par.length >= 2)
    .map(([longitud, latitud]) => [Number(latitud), Number(longitud)] as [number, number])
    .filter(([latitud, longitud]) => Number.isFinite(latitud) && Number.isFinite(longitud));
  if (coordenadas.length < 2) throw new Error(ERROR_TRAZADO);

  return {
    coordenadas,
    distanciaKm: Math.round(((ruta.distance ?? 0) / 1000) * 10) / 10,
    tiempoEstimadoMinutos: Math.max(1, Math.round((ruta.duration ?? 0) / 60)),
  };
}

export async function trazarRuta(origen: Coordenada, destino: Coordenada): Promise<TrazadoRuta> {
  const puntos = `${origen.longitud},${origen.latitud};${destino.longitud},${destino.latitud}`;
  const respuesta = await fetch(
    `${OSRM_URL}/route/v1/driving/${puntos}?geometries=geojson&overview=full`,
  );
  if (!respuesta.ok) throw new Error(ERROR_TRAZADO);
  return leerRespuestaOsrm(await respuesta.json());
}
