import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import { useListaPaginada } from '@/hooks/useListaPaginada';
import { useClaveUsuario } from '@/hooks/useViajes';
import { CLAVES } from '@/services/consultas';
import {
  listarNotificacionesConCache,
  marcarNotificacionLeida,
} from '@/services/notificaciones';
import type { PaginaLista } from '@/services/recursos';
import type { Notificacion } from '@/types/rutago';

export function useNotificaciones() {
  const claveUsuario = useClaveUsuario();
  const clave = CLAVES.notificaciones(claveUsuario);
  const cliente = useQueryClient();

  const lista = useListaPaginada(clave, (pagina) =>
    listarNotificacionesConCache(claveUsuario, pagina),
  );

  const fijarLeida = (notificacionId: number, leida: boolean) =>
    cliente.setQueryData<InfiniteData<PaginaLista<Notificacion>>>(clave, (actual) =>
      actual && {
        ...actual,
        pages: actual.pages.map((pagina) => ({
          ...pagina,
          items: pagina.items.map((n) => (n.id === notificacionId ? { ...n, leida } : n)),
        })),
      },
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

  const { items: notificaciones, ...estado } = lista;

  return {
    ...estado,
    notificaciones,
    noLeidas: notificaciones.filter((n) => !n.leida).length,
    marcarLeida,
  };
}
