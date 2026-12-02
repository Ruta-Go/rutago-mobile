import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import { ROLES } from '@/constants/roles';

export type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type Pestana = {
  nombre: string;
  titulo: string;
  icono: NombreIcono;
};

export const PESTANAS_PASAJERO: Pestana[] = [
  { nombre: 'buscar', titulo: 'Buscar', icono: 'magnify' },
  { nombre: 'viajes', titulo: 'Mis viajes', icono: 'car-outline' },
  { nombre: 'mapa', titulo: 'Mapa', icono: 'map-outline' },
  { nombre: 'perfil', titulo: 'Perfil', icono: 'account-outline' },
];

export const PESTANAS_CONDUCTOR: Pestana[] = [
  { nombre: 'inicio', titulo: 'Inicio', icono: 'home-outline' },
  { nombre: 'viajes', titulo: 'Viajes', icono: 'steering' },
  { nombre: 'mapa', titulo: 'Mapa', icono: 'map-outline' },
  { nombre: 'perfil', titulo: 'Perfil', icono: 'account-outline' },
];

export const PESTANAS_ADMIN: Pestana[] = [
  { nombre: 'panel', titulo: 'Panel', icono: 'view-dashboard-outline' },
  { nombre: 'viajes', titulo: 'Viajes', icono: 'car-multiple' },
  { nombre: 'mapa', titulo: 'Mapa', icono: 'map-outline' },
  { nombre: 'usuarios', titulo: 'Usuarios', icono: 'account-group-outline' },
];

export type RutaInicio = '/pasajero/buscar' | '/conductor/inicio' | '/admin/panel' | '/';

export function inicioPorRol(rolId: number | string | null | undefined): RutaInicio {
  switch (Number(rolId)) {
    case ROLES.PASAJERO:
      return '/pasajero/buscar';
    case ROLES.CONDUCTOR:
      return '/conductor/inicio';
    case ROLES.ADMINISTRADOR:
      return '/admin/panel';
    default:
      return '/';
  }
}
