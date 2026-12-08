/// <reference types="jest" />
import { leerRespuestaOsrm, trazarRuta } from '@/services/rutas';

const respuestaValida = {
  code: 'Ok',
  routes: [
    {
      distance: 4260,
      duration: 610,
      geometry: {
        coordinates: [
          [-77.03, 3.88],
          [-77.02, 3.89],
          [-77.01, 3.9],
        ],
      },
    },
  ],
};

describe('respuesta de OSRM', () => {
  it('convirtió el trazado a [latitud, longitud] y calculó distancia y tiempo', () => {
    expect(leerRespuestaOsrm(respuestaValida)).toEqual({
      coordenadas: [
        [3.88, -77.03],
        [3.89, -77.02],
        [3.9, -77.01],
      ],
      distanciaKm: 4.3,
      tiempoEstimadoMinutos: 10,
    });
  });

  it('dejó al menos un minuto de tiempo estimado', () => {
    const corta = {
      ...respuestaValida,
      routes: [{ ...respuestaValida.routes[0], duration: 5 }],
    };
    expect(leerRespuestaOsrm(corta).tiempoEstimadoMinutos).toBe(1);
  });

  it('rechazó respuestas sin ruta', () => {
    expect(() => leerRespuestaOsrm({ code: 'NoRoute', routes: [] })).toThrow(
      'No se pudo trazar la ruta',
    );
    expect(() => leerRespuestaOsrm(null)).toThrow('No se pudo trazar la ruta');
    expect(() =>
      leerRespuestaOsrm({ code: 'Ok', routes: [{ geometry: { coordinates: [[-77, 3.8]] } }] }),
    ).toThrow('No se pudo trazar la ruta');
  });
});

describe('trazar ruta', () => {
  const fetchOriginal = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = fetchOriginal;
  });

  it('pidió la ruta en orden longitud,latitud', async () => {
    const fetchSimulado = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => respuestaValida,
    });
    globalThis.fetch = fetchSimulado as unknown as typeof fetch;

    const trazado = await trazarRuta(
      { latitud: 3.88, longitud: -77.03 },
      { latitud: 3.9, longitud: -77.01 },
    );

    expect(fetchSimulado).toHaveBeenCalledWith(
      expect.stringContaining('/route/v1/driving/-77.03,3.88;-77.01,3.9?geometries=geojson&overview=full'),
    );
    expect(trazado.coordenadas).toHaveLength(3);
  });

  it('falló si el servidor de rutas responde con error', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch;

    await expect(
      trazarRuta({ latitud: 3.88, longitud: -77.03 }, { latitud: 3.9, longitud: -77.01 }),
    ).rejects.toThrow('No se pudo trazar la ruta');
  });
});
