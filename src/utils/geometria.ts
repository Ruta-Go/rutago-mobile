import type { PoligonoMapa } from '@/components/mapa/MapaIntegrado';

/** Radio medio de la Tierra en metros (IUGG). */
const RADIO_TERRESTRE_METROS = 6371008.8;

function esPar(valor: unknown): valor is [unknown, unknown] {
  return Array.isArray(valor) && valor.length >= 2;
}

function puntoValido(latitud: number, longitud: number): boolean {
  return (
    Number.isFinite(latitud) &&
    Number.isFinite(longitud) &&
    Math.abs(latitud) <= 90 &&
    Math.abs(longitud) <= 180
  );
}

/**
 * Convierte un par de coordenadas en punto de mapa. GeoJSON usa
 * [longitud, latitud]; las listas simples de la app usan [latitud, longitud],
 * la misma convención que `trazoDeRuta`.
 */
function aPunto(par: [unknown, unknown], ordenGeoJson: boolean): {
  latitud: number;
  longitud: number;
} | null {
  const [a, b] = par;
  const [latitud, longitud] = ordenGeoJson ? [b, a] : [a, b];
  const lat = Number(latitud);
  const lng = Number(longitud);
  if (!puntoValido(lat, lng)) return null;
  return { latitud: lat, longitud: lng };
}

function anilloValido(puntos: { latitud: number; longitud: number }[]): boolean {
  return puntos.length >= 3;
}

function anillosDesde(coordenadas: unknown, ordenGeoJson: boolean): {
  latitud: number;
  longitud: number;
}[][] {
  if (!Array.isArray(coordenadas)) return [];
  return coordenadas
    .filter(esPar)
    .map((anillo) =>
      anillo
        .filter(esPar)
        .map((par) => aPunto(par, ordenGeoJson))
        .filter((punto): punto is { latitud: number; longitud: number } => punto !== null),
    )
    .filter(anilloValido);
}

function poligonosDesdeCoordenadas(tipo: string, coordenadas: unknown): {
  latitud: number;
  longitud: number;
}[][][] {
  if (tipo === 'Polygon') {
    const anillos = anillosDesde(coordenadas, true);
    return anillos.length > 0 ? [anillos] : [];
  }
  if (tipo === 'MultiPolygon') {
    if (!Array.isArray(coordenadas)) return [];
    return coordenadas
      .map((poligono) => anillosDesde(poligono, true))
      .filter((anillos) => anillos.length > 0);
  }
  return [];
}

/**
 * Lee geometrías de polígono desde una cadena: GeoJSON `Polygon`,
 * `MultiPolygon`, `Feature` o `FeatureCollection` (coordenadas
 * [longitud, latitud]), o una lista simple de puntos [latitud, longitud]
 * como la que guarda la app para `rutaGeometria`.
 *
 * Devuelve cada polígono como lista de anillos: el primero es el contorno
 * exterior y los siguientes son huecos, el mismo orden que interpreta Leaflet.
 */
export function poligonosDeGeometria(geometria?: string | null): PoligonoMapa[] {
  if (!geometria) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(geometria);
  } catch {
    return [];
  }

  if (Array.isArray(parsed)) {
    // Lista simple de la app: un solo anillo en orden [latitud, longitud].
    if (parsed.every(esPar)) {
      const anillo = parsed
        .map((par) => aPunto(par, false))
        .filter((punto): punto is { latitud: number; longitud: number } => punto !== null);
      return anilloValido(anillo) ? [{ anillos: [anillo] }] : [];
    }
    // Coordenadas GeoJSON sueltas: un solo polígono en orden [longitud, latitud].
    const anillos = anillosDesde(parsed, true);
    return anillos.length > 0 ? [{ anillos }] : [];
  }

  if (!parsed || typeof parsed !== 'object') return [];

  const objeto = parsed as {
    type?: string;
    coordinates?: unknown;
    geometry?: { type?: string; coordinates?: unknown };
    features?: unknown[];
  };

  if (objeto.type === 'Feature') {
    const figura = objeto.geometry;
    if (!figura?.type) return [];
    return poligonosDesdeCoordenadas(figura.type, figura.coordinates).map((anillos) => ({
      anillos,
    }));
  }

  if (objeto.type === 'FeatureCollection' && Array.isArray(objeto.features)) {
    return objeto.features.flatMap((caracteristica) => {
      const figura = caracteristica as {
        geometry?: { type?: string; coordinates?: unknown };
      };
      if (!figura?.geometry?.type) return [];
      return poligonosDesdeCoordenadas(figura.geometry.type, figura.geometry.coordinates).map(
        (anillos) => ({ anillos }),
      );
    });
  }

  return poligonosDesdeCoordenadas(objeto.type ?? '', objeto.coordinates).map((anillos) => ({
    anillos,
  }));
}

/**
 * Aproxima un círculo geográfico como polígono de `lados` vértices usando la
 * fórmula de destino esférico: todos los vértices quedan a la misma distancia
 * del centro. Sirve para dibujar el radio real de una búsqueda por distancia.
 */
export function radioComoPoligono(
  latitud: number,
  longitud: number,
  radioMetros: number,
  lados = 64,
): { latitud: number; longitud: number }[] {
  if (
    !puntoValido(latitud, longitud) ||
    !Number.isFinite(radioMetros) ||
    radioMetros <= 0 ||
    !Number.isInteger(lados) ||
    lados < 3
  ) {
    return [];
  }

  const phi1 = (latitud * Math.PI) / 180;
  const lambda1 = (longitud * Math.PI) / 180;
  const delta = radioMetros / RADIO_TERRESTRE_METROS;
  const puntos: { latitud: number; longitud: number }[] = [];

  for (let indice = 0; indice < lados; indice += 1) {
    const rumbo = (2 * Math.PI * indice) / lados;
    const phi2 = Math.asin(
      Math.sin(phi1) * Math.cos(delta) + Math.cos(phi1) * Math.sin(delta) * Math.cos(rumbo),
    );
    const lambda2 =
      lambda1 +
      Math.atan2(
        Math.sin(rumbo) * Math.sin(delta) * Math.cos(phi1),
        Math.cos(delta) - Math.sin(phi1) * Math.sin(phi2),
      );
    const lat = (phi2 * 180) / Math.PI;
    const lng = (((lambda2 * 180) / Math.PI + 540) % 360) - 180;
    puntos.push({ latitud: lat, longitud: lng });
  }

  return puntos;
}
