/// <reference types="jest" />
import { render, screen } from '@testing-library/react-native';

import { MapaIntegrado } from '@/components/mapa/MapaIntegrado';
import { poligonosDeGeometria, radioComoPoligono } from '@/utils/geometria';

jest.mock('react-native-webview', () => ({
  WebView: () => null,
}));

/** Distancia en metros entre dos puntos (haversine con el radio medio de la Tierra). */
function distanciaMetros(
  a: { latitud: number; longitud: number },
  b: { latitud: number; longitud: number },
): number {
  const radio = 6371008.8;
  const lat1 = (a.latitud * Math.PI) / 180;
  const lat2 = (b.latitud * Math.PI) / 180;
  const dLat = lat2 - lat1;
  const dLng = ((b.longitud - a.longitud) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radio * Math.asin(Math.sqrt(h));
}

describe('poligonosDeGeometria', () => {
  it('lee un polígono GeoJSON en orden [longitud, latitud]', () => {
    const geojson = JSON.stringify({
      type: 'Polygon',
      coordinates: [
        [
          [-75.56, 6.25],
          [-75.57, 6.26],
          [-75.55, 6.26],
          [-75.56, 6.25],
        ],
      ],
    });

    const poligonos = poligonosDeGeometria(geojson);

    expect(poligonos).toHaveLength(1);
    expect(poligonos[0].anillos).toHaveLength(1);
    expect(poligonos[0].anillos[0]).toHaveLength(4);
    expect(poligonos[0].anillos[0][0]).toEqual({ latitud: 6.25, longitud: -75.56 });
  });

  it('lee un polígono con hueco: el primer anillo es el exterior', () => {
    const geojson = JSON.stringify({
      type: 'Polygon',
      coordinates: [
        [
          [-75.57, 6.24],
          [-75.54, 6.24],
          [-75.54, 6.27],
          [-75.57, 6.27],
          [-75.57, 6.24],
        ],
        [
          [-75.56, 6.25],
          [-75.55, 6.25],
          [-75.55, 6.26],
          [-75.56, 6.26],
          [-75.56, 6.25],
        ],
      ],
    });

    const poligonos = poligonosDeGeometria(geojson);

    expect(poligonos).toHaveLength(1);
    expect(poligonos[0].anillos).toHaveLength(2);
  });

  it('lee un MultiPolygon como varios polígonos', () => {
    const geojson = JSON.stringify({
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [-75.57, 6.24],
            [-75.54, 6.24],
            [-75.54, 6.27],
            [-75.57, 6.24],
          ],
        ],
        [
          [
            [-75.5, 6.3],
            [-75.48, 6.3],
            [-75.48, 6.32],
            [-75.5, 6.3],
          ],
        ],
      ],
    });

    expect(poligonosDeGeometria(geojson)).toHaveLength(2);
  });

  it('desenvuelve un Feature y una FeatureCollection', () => {
    const anillo = [
      [-75.57, 6.24],
      [-75.54, 6.24],
      [-75.54, 6.27],
      [-75.57, 6.24],
    ];
    const feature = JSON.stringify({
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [anillo] },
    });
    const coleccion = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'Polygon', coordinates: [anillo] } },
        { type: 'Feature', geometry: { type: 'Polygon', coordinates: [anillo] } },
      ],
    });

    expect(poligonosDeGeometria(feature)).toHaveLength(1);
    expect(poligonosDeGeometria(coleccion)).toHaveLength(2);
  });

  it('lee la lista simple de la app en orden [latitud, longitud]', () => {
    const lista = '[[6.25,-75.56],[6.26,-75.57],[6.25,-75.55]]';

    const poligonos = poligonosDeGeometria(lista);

    expect(poligonos).toHaveLength(1);
    expect(poligonos[0].anillos[0][0]).toEqual({ latitud: 6.25, longitud: -75.56 });
  });

  it('descarta entradas inválidas', () => {
    expect(poligonosDeGeometria(null)).toEqual([]);
    expect(poligonosDeGeometria('')).toEqual([]);
    expect(poligonosDeGeometria('no es json')).toEqual([]);
    expect(poligonosDeGeometria('{"type":"Point","coordinates":[1,2]}')).toEqual([]);
    expect(poligonosDeGeometria('{"type":"Polygon","coordinates":[[1,2],[3,4]]}')).toEqual([]);
    expect(poligonosDeGeometria('[[6.25,"x"],[1]]')).toEqual([]);
    expect(
      poligonosDeGeometria('[[[999,999],[888,888],[777,777],[999,999]]]'),
    ).toEqual([]);
  });
});

describe('radioComoPoligono', () => {
  const centro = { latitud: 6.25, longitud: -75.56 };

  it('dibuja los vértices a la distancia exacta del radio', () => {
    const vertices = radioComoPoligono(centro.latitud, centro.longitud, 15000);

    expect(vertices).toHaveLength(64);
    for (const vertice of vertices) {
      const distancia = distanciaMetros(centro, vertice);
      expect(distancia).toBeGreaterThan(14999);
      expect(distancia).toBeLessThan(15001);
      expect(Math.abs(vertice.latitud)).toBeLessThanOrEqual(90);
      expect(Math.abs(vertice.longitud)).toBeLessThanOrEqual(180);
    }
  });

  it('acepta otros tamaños de polígono', () => {
    expect(radioComoPoligono(centro.latitud, centro.longitud, 1500, 8)).toHaveLength(8);
  });

  it('descarta parámetros inválidos', () => {
    expect(radioComoPoligono(centro.latitud, centro.longitud, 0)).toEqual([]);
    expect(radioComoPoligono(centro.latitud, centro.longitud, -100)).toEqual([]);
    expect(radioComoPoligono(centro.latitud, centro.longitud, 15000, 2)).toEqual([]);
    expect(radioComoPoligono(Number.NaN, centro.longitud, 15000)).toEqual([]);
    expect(radioComoPoligono(centro.latitud, 999, 15000)).toEqual([]);
  });
});

describe('MapaIntegrado con polígonos', () => {
  it('muestra el mapa cuando solo hay polígonos', async () => {
    await render(
      <MapaIntegrado
        poligonos={[
          { anillos: [radioComoPoligono(6.25, -75.56, 15000)], etiqueta: 'Radio' },
        ]}
      />,
    );

    expect(screen.queryByText('Ubicación no disponible todavía')).toBeNull();
  });

  it('sigue mostrando el aviso sin puntos, trazos ni polígonos', async () => {
    await render(<MapaIntegrado />);

    expect(screen.getByText('Ubicación no disponible todavía')).toBeTruthy();
  });
});
