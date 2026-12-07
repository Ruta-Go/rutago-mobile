import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import type { Notificacion } from '@/types/rutago';
import { ESTADO_VIAJE } from '@/utils/viajes';

export const COLORES_AVISO = {
  azul: '#2563EB',
  verde: '#087A35',
  naranja: '#F59E0B',
  gris: '#6B7280',
  rojo: '#DC2626',
  amarillo: '#FFD900',
  amarilloOscuro: '#A16207',
} as const;

const COLOR_POR_ESTADO: Record<number, string> = {
  [ESTADO_VIAJE.BUSCANDO]: COLORES_AVISO.amarillo,
  [ESTADO_VIAJE.ACEPTADO]: COLORES_AVISO.azul,
  [ESTADO_VIAJE.EN_CURSO]: COLORES_AVISO.naranja,
  [ESTADO_VIAJE.FINALIZADO]: COLORES_AVISO.gris,
  [ESTADO_VIAJE.CANCELADO]: COLORES_AVISO.rojo,
};

export function colorDeNotificacion(notificacion: Notificacion): string {
  if (notificacion.tipo === 'viaje_estado') {
    const estadoId = Number(notificacion.datos?.estadoId);
    return COLOR_POR_ESTADO[estadoId] ?? COLORES_AVISO.verde;
  }
  if (notificacion.tipo === 'administracion') return COLORES_AVISO.rojo;
  if (notificacion.tipo === 'sistema') return COLORES_AVISO.gris;
  return COLORES_AVISO.verde;
}

export type IconoAviso = ComponentProps<typeof MaterialCommunityIcons>['name'];

const ICONO_POR_ESTADO: Record<number, IconoAviso> = {
  [ESTADO_VIAJE.BUSCANDO]: 'magnify',
  [ESTADO_VIAJE.ACEPTADO]: 'account-check',
  [ESTADO_VIAJE.EN_CURSO]: 'bus',
  [ESTADO_VIAJE.FINALIZADO]: 'flag-checkered',
  [ESTADO_VIAJE.CANCELADO]: 'close-circle-outline',
};

export function iconoDeNotificacion(notificacion: Notificacion): IconoAviso {
  if (notificacion.tipo === 'viaje_estado') {
    return ICONO_POR_ESTADO[Number(notificacion.datos?.estadoId)] ?? 'bus';
  }
  if (notificacion.tipo === 'viaje_pasajero') return 'account-plus';
  if (notificacion.tipo === 'administracion') return 'shield-alert-outline';
  if (notificacion.tipo === 'sistema') return 'information-outline';
  return 'bell-outline';
}

export function estiloDeNotificacion(notificacion: Notificacion): {
  icono: IconoAviso;
  color: string;
  fondo: string;
} {
  const color = colorDeNotificacion(notificacion);
  return {
    icono: iconoDeNotificacion(notificacion),
    color: color === COLORES_AVISO.amarillo ? COLORES_AVISO.amarilloOscuro : color,
    fondo: `${color}26`,
  };
}

export const SECCIONES_AVISOS = ['Sin leer', 'Hoy', 'Ayer', 'Esta semana', 'Anteriores'] as const;

export type SeccionAvisos = { titulo: (typeof SECCIONES_AVISOS)[number]; data: Notificacion[] };

const inicioDelDia = (fecha: Date) =>
  new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();

export function diaDeNotificacion(
  valor: string | undefined,
  ahora: Date = new Date(),
): Exclude<SeccionAvisos['titulo'], 'Sin leer'> {
  const fecha = valor ? new Date(valor) : null;
  if (!fecha || Number.isNaN(fecha.getTime())) return 'Anteriores';
  const dias = Math.round((inicioDelDia(ahora) - inicioDelDia(fecha)) / 86_400_000);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (dias < 7) return 'Esta semana';
  return 'Anteriores';
}

export function seccionesDeNotificaciones(
  notificaciones: Notificacion[],
  ahora: Date = new Date(),
): SeccionAvisos[] {
  const grupos = new Map<SeccionAvisos['titulo'], Notificacion[]>();
  for (const notificacion of notificaciones) {
    const titulo = notificacion.leida ? diaDeNotificacion(notificacion.createdAt, ahora) : 'Sin leer';
    grupos.set(titulo, [...(grupos.get(titulo) ?? []), notificacion]);
  }
  const masReciente = (a: Notificacion, b: Notificacion) =>
    new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
  return SECCIONES_AVISOS.filter((titulo) => grupos.has(titulo)).map((titulo) => ({
    titulo,
    data: [...(grupos.get(titulo) ?? [])].sort(masReciente),
  }));
}

export function viajeDeNotificacion(notificacion: Notificacion): number | null {
  const id = Number(notificacion.viajeId ?? notificacion.datos?.viajeId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export type AvisoLocal = {
  titulo: string;
  cuerpo: string;
  datos: { viajeId: number } | { ruta: '/notificaciones' };
};

export function avisoLocalDesdeEvento(
  payload: Record<string, unknown> | null | undefined,
): AvisoLocal {
  const datos = payload ?? {};
  const viajeId = Number(datos.viajeId);
  return {
    titulo:
      typeof datos.titulo === 'string' && datos.titulo.trim()
        ? datos.titulo
        : 'Nueva notificación',
    cuerpo:
      typeof datos.mensaje === 'string' && datos.mensaje.trim()
        ? datos.mensaje
        : 'Tienes un aviso real de RutaGo.',
    datos:
      Number.isInteger(viajeId) && viajeId > 0
        ? { viajeId }
        : { ruta: '/notificaciones' },
  };
}

export function tiempoRelativo(valor?: string, ahora: Date = new Date()): string {
  if (!valor) return '';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '';

  const minutos = Math.floor((ahora.getTime() - fecha.getTime()) / 60000);
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return `hace ${dias} d`;
  return fecha.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
}
