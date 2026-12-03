/// <reference types="jest" />
import { etiquetaEstado, trazoDeRuta } from '@/utils/viajes';

describe('etiqueta del estado del viaje', () => {
  it('usó el nombre en español según el id', () => {
    expect(etiquetaEstado({ id: 1, estado: { id: 3, nombre: 'EN_CURSO' } })).toBe('En curso');
  });

  it('convirtió códigos desconocidos a texto legible', () => {
    expect(etiquetaEstado({ id: 1, estado: { id: 99, nombre: 'EN_REVISION' } })).toBe(
      'En revision',
    );
    expect(etiquetaEstado({ id: 1 })).toBe('Sin estado');
  });
});

describe('trazo de la ruta guardada', () => {
  const esperado = [
    { latitud: 6.25, longitud: -75.56, tipo: 'ruta' },
    { latitud: 6.26, longitud: -75.57, tipo: 'ruta' },
  ];

  it('leyó la lista [latitud, longitud] que guarda la web', () => {
    expect(trazoDeRuta('[[6.25,-75.56],[6.26,-75.57]]')).toEqual(esperado);
  });

  it('invirtió el orden de GeoJSON LineString y Feature', () => {
    const coordinates = [[-75.56, 6.25], [-75.57, 6.26]];
    expect(trazoDeRuta(JSON.stringify({ type: 'LineString', coordinates }))).toEqual(esperado);
    expect(
      trazoDeRuta(JSON.stringify({ type: 'Feature', geometry: { type: 'LineString', coordinates } })),
    ).toEqual(esperado);
  });

  it('devolvió vacío ante geometría ausente o inválida', () => {
    expect(trazoDeRuta(null)).toEqual([]);
    expect(trazoDeRuta('')).toEqual([]);
    expect(trazoDeRuta('no es json')).toEqual([]);
    expect(trazoDeRuta('{"type":"Point"}')).toEqual([]);
    expect(trazoDeRuta('[[6.25,"x"],[1]]')).toEqual([]);
  });
});
