/// <reference types="jest" />
import {
  PESTANAS_ADMIN,
  PESTANAS_CONDUCTOR,
  PESTANAS_PASAJERO,
  inicioPorRol,
} from '@/constants/navegacion';
import { ROLES } from '@/constants/roles';

const titulos = (pestanas: { titulo: string }[]) => pestanas.map((p) => p.titulo);

describe('navegación por rol', () => {
  it('el pasajero tiene Buscar, Mis viajes, Mapa y Perfil', () => {
    expect(titulos(PESTANAS_PASAJERO)).toEqual(['Buscar', 'Mis viajes', 'Mapa', 'Perfil']);
  });

  it('el conductor tiene Inicio, Viajes, Mapa y Perfil', () => {
    expect(titulos(PESTANAS_CONDUCTOR)).toEqual(['Inicio', 'Viajes', 'Mapa', 'Perfil']);
  });

  it('el administrador tiene Panel, Viajes, Mapa y Usuarios', () => {
    expect(titulos(PESTANAS_ADMIN)).toEqual(['Panel', 'Viajes', 'Mapa', 'Usuarios']);
  });

  it('cada pestaña corresponde a un archivo de ruta con nombre único en su rol', () => {
    [PESTANAS_PASAJERO, PESTANAS_CONDUCTOR, PESTANAS_ADMIN].forEach((pestanas) => {
      const nombres = pestanas.map((p) => p.nombre);
      expect(new Set(nombres).size).toBe(nombres.length);
    });
  });

  it('envía a cada rol a su inicio y a la bienvenida si el rol no es válido', () => {
    expect(inicioPorRol(ROLES.PASAJERO)).toBe('/pasajero/buscar');
    expect(inicioPorRol(ROLES.CONDUCTOR)).toBe('/conductor/inicio');
    expect(inicioPorRol(String(ROLES.ADMINISTRADOR))).toBe('/admin/panel');
    expect(inicioPorRol(4)).toBe('/');
    expect(inicioPorRol(undefined)).toBe('/');
  });
});
