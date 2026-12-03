import { api, extraerDatos } from '@/services/api';
import type { Perfil } from '@/types/rutago';

export type DatosConductor = Perfil['conductor'];
export type DatosPasajero = NonNullable<Perfil['pasajero']>;

export type DatosUsuario = {
  nombres: string;
  apellidos: string;
  correo: string;
};

export type DatosPerfilPasajero = {
  telefono: string;
  direccion: string;
  numeroDocumento?: string;
  fechaNacimiento?: string;
};

export async function obtenerPerfil(): Promise<Perfil> {
  const respuesta = await api.get<unknown>('/usuarios/me/perfil');
  return extraerDatos<Perfil>(respuesta.data);
}

export async function obtenerPerfilConductor(): Promise<DatosConductor> {
  const respuesta = await api.get<unknown>('/conductores/me/perfil');
  return extraerDatos<DatosConductor>(respuesta.data);
}

export async function actualizarDatosUsuario(datos: DatosUsuario): Promise<Perfil> {
  const respuesta = await api.put<unknown>('/usuarios/me/perfil', datos);
  return extraerDatos<Perfil>(respuesta.data);
}

export async function actualizarLicencia(licenciaConducir: string): Promise<DatosConductor> {
  const respuesta = await api.put<unknown>('/conductores/me/perfil', { licenciaConducir });
  return extraerDatos<DatosConductor>(respuesta.data);
}

export async function cambiarEstadoConductor(
  conductorId: number,
  estadoId: number,
): Promise<DatosConductor> {
  const respuesta = await api.patch<unknown>(`/conductores/${conductorId}/estado`, { estadoId });
  return extraerDatos<DatosConductor>(respuesta.data);
}

export async function actualizarPerfilPasajero(
  datos: DatosPerfilPasajero,
): Promise<DatosPasajero> {
  const respuesta = await api.put<unknown>('/pasajeros/me/perfil', datos);
  return extraerDatos<DatosPasajero>(respuesta.data);
}

export async function cambiarContrasena(
  contrasenaActual: string,
  nuevaContrasena: string,
): Promise<string | undefined> {
  const respuesta = await api.put<{ message?: string }>('/usuarios/me/contrasena', {
    contrasenaActual,
    nuevaContrasena,
  });
  return respuesta.data?.message;
}
