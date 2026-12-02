import { api, extraerDatos } from '@/services/api';
import { mutarConCola, type ResultadoMutacion } from '@/services/colaOffline';
import { listarRecurso, numero, objeto, texto } from '@/services/recursos';

export type UbicacionVehiculo = {
  viajeId?: number | null;
  vehiculoId?: number | null;
  latitud?: number | string | null;
  longitud?: number | string | null;
  velocidadActual?: number | string | null;
  ultimaActualizacion?: string;
  fecha?: string;
};

export type ReporteUbicacion = {
  latitud: number;
  longitud: number;
  estadoId: number;
  velocidadActual?: number;
};

export type VehiculoFlota = {
  id: number;
  placa: string;
  estado: string;
  latitud: number | null;
  longitud: number | null;
};

export async function obtenerUbicacionVehiculo(vehiculoId: number): Promise<UbicacionVehiculo> {
  const respuesta = await api.get<unknown>(`/vehiculos/${vehiculoId}/ubicacion`);
  return extraerDatos<UbicacionVehiculo>(respuesta.data);
}

export function reportarUbicacionVehiculo(
  vehiculoId: number,
  reporte: ReporteUbicacion,
): Promise<ResultadoMutacion<unknown>> {
  return mutarConCola({
    metodo: 'PUT',
    url: `/vehiculos/${vehiculoId}/ubicacion`,
    cuerpo: reporte,
  });
}

export async function listarFlota(): Promise<VehiculoFlota[]> {
  const { items } = await listarRecurso('/vehiculos');
  return items
    .map((registro) => ({
      id: numero(registro, 'id') ?? 0,
      placa: texto(registro, 'placa'),
      estado: texto(objeto(registro, 'estado'), 'nombre'),
      latitud: numero(registro, 'latitud'),
      longitud: numero(registro, 'longitud'),
    }))
    .filter((vehiculo) => vehiculo.id > 0);
}
