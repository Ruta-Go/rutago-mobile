/// <reference types="jest" />
import type { Viaje } from '@/types/rutago';
import { puedeSalir, salirCancelaSolicitud } from '@/utils/viajes';

function viaje(estadoId: number, pasajeros: number, conConductor = false): Viaje {
  return {
    id: 7,
    estado: { id: estadoId },
    conductor: conConductor ? { id: 3, nombres: 'Carlos' } : undefined,
    pasajeros: Array.from({ length: pasajeros }, (_, i) => ({ id: i + 1 })),
  };
}

describe('Salir del viaje', () => {
  it('se ofreció mientras el viaje busca conductor o está aceptado', () => {
    expect(puedeSalir(viaje(1, 1))).toBe(true);
    expect(puedeSalir(viaje(2, 2, true))).toBe(true);
  });

  it('no se ofreció en viajes en curso, finalizados o cancelados', () => {
    expect(puedeSalir(viaje(3, 1, true))).toBe(false);
    expect(puedeSalir(viaje(4, 1, true))).toBe(false);
    expect(puedeSalir(viaje(5, 1))).toBe(false);
  });

  it('avisó que se cancela la solicitud solo si queda vacía y sin conductor', () => {
    expect(salirCancelaSolicitud(viaje(1, 1))).toBe(true);
    expect(salirCancelaSolicitud(viaje(1, 2))).toBe(false);
    expect(salirCancelaSolicitud(viaje(2, 1, true))).toBe(false);
  });
});
