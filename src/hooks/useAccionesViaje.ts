import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CLAVES } from '@/services/consultas';
import { detenerGpsFondo } from '@/services/gpsFondo';
import {
  aceptarViaje,
  bajarseDeViaje,
  cambiarEstadoViaje,
  crearViaje,
  type AccionViaje,
  type DatosNuevoViaje,
} from '@/services/viajes';

const ACCIONES_QUE_TERMINAN: AccionViaje[] = ['finalizar', 'cancelar'];

export function useAccionesViaje() {
  const cliente = useQueryClient();
  const actualizarViajes = () => cliente.invalidateQueries({ queryKey: CLAVES.viajes });

  const cambiarEstado = useMutation({
    mutationFn: ({ viajeId, accion }: { viajeId: number; accion: AccionViaje }) =>
      cambiarEstadoViaje(viajeId, accion),
    onSuccess: async (_mensaje, { accion }) => {
      if (ACCIONES_QUE_TERMINAN.includes(accion)) {
        await detenerGpsFondo().catch((error) =>
          console.warn('[gps-fondo] no se pudo detener al terminar el viaje', error),
        );
      }
      await actualizarViajes();
    },
  });

  const bajarse = useMutation({
    mutationFn: (viajeId: number) => bajarseDeViaje(viajeId),
    onSuccess: actualizarViajes,
  });

  const aceptar = useMutation({
    mutationFn: ({ viajeId, vehiculoId }: { viajeId: number; vehiculoId: number }) =>
      aceptarViaje(viajeId, vehiculoId),
    onSuccess: actualizarViajes,
  });

  const crear = useMutation({
    mutationFn: (datos: DatosNuevoViaje) => crearViaje(datos),
    onSuccess: actualizarViajes,
  });

  return { cambiarEstado, bajarse, aceptar, crear };
}
