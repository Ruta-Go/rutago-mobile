/// <reference types="jest" />
import type { Notificacion } from '@/types/rutago';
import {
  avisoLocalDesdeEvento,
  COLORES_AVISO,
  colorDeNotificacion,
  diaDeNotificacion,
  estiloDeNotificacion,
  iconoDeNotificacion,
  seccionesDeNotificaciones,
  tiempoRelativo,
  viajeDeNotificacion,
} from '@/utils/notificaciones';

function aviso(parcial: Partial<Notificacion>): Notificacion {
  return { id: 1, ...parcial };
}

describe('color del aviso', () => {
  it('usó el color del estado del viaje', () => {
    const conEstado = (estadoId: number) =>
      colorDeNotificacion(aviso({ tipo: 'viaje_estado', datos: { estadoId } }));

    expect(conEstado(2)).toBe(COLORES_AVISO.azul);
    expect(conEstado(3)).toBe(COLORES_AVISO.naranja);
    expect(conEstado(4)).toBe(COLORES_AVISO.gris);
    expect(conEstado(5)).toBe(COLORES_AVISO.rojo);
  });

  it('diferenció avisos de administración, sistema y pasajero nuevo', () => {
    expect(colorDeNotificacion(aviso({ tipo: 'administracion' }))).toBe(
      COLORES_AVISO.rojo,
    );
    expect(colorDeNotificacion(aviso({ tipo: 'sistema' }))).toBe(COLORES_AVISO.gris);
    expect(colorDeNotificacion(aviso({ tipo: 'viaje_pasajero' }))).toBe(
      COLORES_AVISO.verde,
    );
  });
});

describe('ícono del aviso', () => {
  it('usó un ícono por estado del viaje y por tipo de aviso', () => {
    const conEstado = (estadoId: number) =>
      iconoDeNotificacion(aviso({ tipo: 'viaje_estado', datos: { estadoId } }));
    expect(conEstado(1)).toBe('magnify');
    expect(conEstado(3)).toBe('bus');
    expect(conEstado(5)).toBe('close-circle-outline');
    expect(iconoDeNotificacion(aviso({ tipo: 'viaje_pasajero' }))).toBe('account-plus');
    expect(iconoDeNotificacion(aviso({ tipo: 'otro' }))).toBe('bell-outline');
  });

  it('oscureció el amarillo para que el ícono se lea sobre su fondo', () => {
    const estilo = estiloDeNotificacion(aviso({ tipo: 'viaje_estado', datos: { estadoId: 1 } }));
    expect(estilo.color).toBe(COLORES_AVISO.amarilloOscuro);
    expect(estilo.fondo).toBe(`${COLORES_AVISO.amarillo}26`);
  });
});

describe('secciones de avisos', () => {
  const ahora = new Date(2026, 10, 24, 12, 0);
  const haceDias = (dias: number) => new Date(2026, 10, 24 - dias, 9, 0).toISOString();

  it('nombró el día del aviso', () => {
    expect(diaDeNotificacion(haceDias(0), ahora)).toBe('Hoy');
    expect(diaDeNotificacion(haceDias(1), ahora)).toBe('Ayer');
    expect(diaDeNotificacion(haceDias(4), ahora)).toBe('Esta semana');
    expect(diaDeNotificacion(haceDias(9), ahora)).toBe('Anteriores');
    expect(diaDeNotificacion(undefined, ahora)).toBe('Anteriores');
  });

  it('puso primero las sin leer y agrupó las leídas por día', () => {
    const secciones = seccionesDeNotificaciones(
      [
        aviso({ id: 1, leida: false, createdAt: haceDias(3) }),
        aviso({ id: 2, leida: true, createdAt: haceDias(0) }),
        aviso({ id: 3, leida: true, createdAt: haceDias(1) }),
        aviso({ id: 4, leida: true, createdAt: haceDias(1) }),
      ],
      ahora,
    );

    expect(secciones.map((s) => [s.titulo, s.data.map((n) => n.id)])).toEqual([
      ['Sin leer', [1]],
      ['Hoy', [2]],
      ['Ayer', [3, 4]],
    ]);
  });
});

describe('viaje del aviso', () => {
  it('tomó el viaje de la columna o de los datos', () => {
    expect(viajeDeNotificacion(aviso({ viajeId: 8 }))).toBe(8);
    expect(viajeDeNotificacion(aviso({ datos: { viajeId: 12 } }))).toBe(12);
  });

  it('devolvió null sin viaje válido', () => {
    expect(viajeDeNotificacion(aviso({}))).toBeNull();
    expect(viajeDeNotificacion(aviso({ viajeId: null }))).toBeNull();
  });
});

describe('tiempo relativo', () => {
  const ahora = new Date('2026-11-24T12:00:00Z');

  it('mostró minutos, horas y días como en el diseño', () => {
    expect(tiempoRelativo('2026-11-24T11:58:00Z', ahora)).toBe('hace 2 min');
    expect(tiempoRelativo('2026-11-24T11:00:00Z', ahora)).toBe('hace 1 h');
    expect(tiempoRelativo('2026-11-21T12:00:00Z', ahora)).toBe('hace 3 d');
    expect(tiempoRelativo('2026-11-24T11:59:40Z', ahora)).toBe('ahora');
  });

  it('no inventó un tiempo con fechas vacías o inválidas', () => {
    expect(tiempoRelativo(undefined, ahora)).toBe('');
    expect(tiempoRelativo('no-es-fecha', ahora)).toBe('');
  });
});

describe('aviso local desde el WebSocket', () => {
  it('adjuntó el viaje cuando el evento lo trae', () => {
    expect(
      avisoLocalDesdeEvento({ titulo: 'Tu viaje', mensaje: 'En camino', viajeId: 3 }),
    ).toEqual({ titulo: 'Tu viaje', cuerpo: 'En camino', datos: { viajeId: 3 } });
  });

  it('adjuntó la ruta de avisos cuando no hay viaje', () => {
    expect(avisoLocalDesdeEvento({ titulo: 'Recordatorio', mensaje: 'Hola' }).datos).toEqual({
      ruta: '/notificaciones',
    });
  });

  it('usó textos por defecto si el evento viene incompleto', () => {
    expect(avisoLocalDesdeEvento(null)).toEqual({
      titulo: 'Nueva notificación',
      cuerpo: 'Tienes un aviso real de RutaGo.',
      datos: { ruta: '/notificaciones' },
    });
  });
});
