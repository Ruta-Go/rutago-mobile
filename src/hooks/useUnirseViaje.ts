import { useMutation, useQueryClient } from "@tanstack/react-query";

import { CLAVES } from "@/services/consultas";
import { unirseAViaje } from "@/services/viajes";
import { useUnionesStore } from "@/store/unionesStore";
import type { Viaje } from "@/types/rutago";
import { tituloRuta } from "@/utils/viajes";
import { mensajeDeError } from "@/utils/mensajes";

export type ResultadoUnion = {
  viajeId: number;

  offline: boolean;
  mensaje: string;
};

type OpcionesUnion = {
  onExito?: (resultado: ResultadoUnion, viaje: Viaje) => void;
  onFallo?: (mensaje: string, viaje: Viaje) => void;
  onTerminado?: (
    resultado: ResultadoUnion | null,
    error: unknown | null,
    viaje: Viaje,
  ) => void;
};

export function useUnirseViaje(opciones: OpcionesUnion = {}) {
  const cliente = useQueryClient();

  return useMutation<ResultadoUnion, unknown, Viaje>({
    mutationFn: async (viaje) => {
      const resultado = await unirseAViaje(viaje.id);

      if (!resultado.ok) {
        throw resultado.error ?? new Error("No se pudo unir al viaje.");
      }

      return {
        viajeId: viaje.id,
        offline: resultado.offline,
        mensaje: resultado.offline
          ? "Guardamos tu solicitud. Se enviará sola cuando vuelva la conexión."
          : (resultado.datos?.message ?? "Te uniste al viaje."),
      };
    },

    onMutate: (viaje) => {
      useUnionesStore.getState().marcarEnviando(viaje.id, tituloRuta(viaje));
    },

    onSuccess: (resultado, viaje) => {
      const store = useUnionesStore.getState();
      if (resultado.offline) {
        store.marcarPendiente(viaje.id, tituloRuta(viaje));
      } else {
        store.marcarSincronizada(viaje.id, tituloRuta(viaje));
        void cliente.invalidateQueries({ queryKey: CLAVES.viajes });
      }
      opciones.onExito?.(resultado, viaje);
    },

    onError: (error, viaje) => {
      useUnionesStore.getState().quitar(viaje.id);
      opciones.onFallo?.(mensajeDeError(error, "No se pudo unir al viaje."), viaje);
    },

    onSettled: (resultado, error, viaje) => {
      opciones.onTerminado?.(resultado ?? null, error ?? null, viaje);
    },
  });
}
