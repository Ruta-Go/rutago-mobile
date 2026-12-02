import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { estadoDe, useClaveUsuario } from '@/hooks/useViajes';
import { CLAVES } from '@/services/consultas';
import {
  listarNotificacionesConCache,
  marcarNotificacionLeida,
} from '@/services/notificaciones';
import type { Notificacion } from '@/types/rutago';

const SIN_NOTIFICACIONES: Notificacion[] = [];

export function useNotificaciones() {
  const claveUsuario = useClaveUsuario();
  const clave = CLAVES.notificaciones(claveUsuario);
  const cliente = useQueryClient();

  const consulta = useQuery({
    queryKey: clave,
    queryFn: async () => (await listarNotificacionesConCache(claveUsuario)).datos,
  });

  const fijarLeida = (notificacionId: number, leida: boolean) =>
    cliente.setQueryData<Notificacion[]>(clave, (actuales = []) =>
      actuales.map((n) => (n.id === notificacionId ? { ...n, leida } : n)),
    );

  const marcarLeida = useMutation({
    mutationFn: async (notificacion: Notificacion) => {
      const resultado = await marcarNotificacionLeida(notificacion.id);
      if (!resultado.ok) throw resultado.error ?? new Error('No se pudo marcar el aviso.');
      return resultado;
    },
    onMutate: (notificacion) => fijarLeida(notificacion.id, true),
    onError: (_error, notificacion) => fijarLeida(notificacion.id, false),
  });

  const notificaciones = consulta.data ?? SIN_NOTIFICACIONES;

  return {
    notificaciones,
    noLeidas: notificaciones.filter((n) => !n.leida).length,
    ...estadoDe(consulta),
    marcarLeida,
  };
}
