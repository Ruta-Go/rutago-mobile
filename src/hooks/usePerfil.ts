import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ROLES } from '@/constants/roles';
import { estadoDe, useClaveUsuario, type EstadoConsulta } from '@/hooks/useViajes';
import { useSesion } from '@/hooks/useSesion';
import { CLAVES } from '@/services/consultas';
import {
  actualizarDatosUsuario,
  actualizarLicencia,
  actualizarPerfilPasajero,
  cambiarContrasena,
  cambiarEstadoConductor,
  obtenerPerfil,
  obtenerPerfilConductor,
  type DatosPerfilPasajero,
  type DatosUsuario,
} from '@/services/perfil';
import type { Perfil } from '@/types/rutago';

export function usePerfil() {
  const { usuario } = useSesion();
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);
  const claveUsuario = useClaveUsuario();
  const clave = CLAVES.perfil(claveUsuario);
  const cliente = useQueryClient();

  const consulta = useQuery({
    queryKey: clave,
    queryFn: async (): Promise<Perfil> => {
      const perfil = await obtenerPerfil();
      if (rolId !== ROLES.CONDUCTOR) return perfil;
      const conductor = await obtenerPerfilConductor();
      return { ...perfil, conductor: conductor ?? perfil.conductor };
    },
  });

  const combinar = (cambios: Partial<Perfil>) =>
    cliente.setQueryData<Perfil>(clave, (anterior) => ({ ...anterior, ...cambios }));

  const guardarDatos = useMutation({
    mutationFn: (datos: DatosUsuario) => actualizarDatosUsuario(datos),
    onSuccess: (perfil) => combinar(perfil),
  });

  const guardarLicencia = useMutation({
    mutationFn: (licencia: string) => actualizarLicencia(licencia),
    onSuccess: (conductor) => combinar({ conductor }),
  });

  const guardarEstadoConductor = useMutation({
    mutationFn: ({ conductorId, estadoId }: { conductorId: number; estadoId: number }) =>
      cambiarEstadoConductor(conductorId, estadoId),
    onSuccess: (conductor) => combinar({ conductor }),
  });

  const guardarDatosPasajero = useMutation({
    mutationFn: (datos: DatosPerfilPasajero) => actualizarPerfilPasajero(datos),
    onSuccess: (pasajero) => combinar({ pasajero }),
  });

  const guardarContrasena = useMutation({
    mutationFn: ({ actual, nueva }: { actual: string; nueva: string }) =>
      cambiarContrasena(actual, nueva),
  });

  return {
    perfil: consulta.data ?? null,
    ...(estadoDe(consulta) as EstadoConsulta),
    guardarDatos,
    guardarLicencia,
    guardarEstadoConductor,
    guardarDatosPasajero,
    guardarContrasena,
  };
}
