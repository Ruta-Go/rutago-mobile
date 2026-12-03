import { useState } from 'react';

import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { FiltroSegmentado, type OpcionFiltro } from '@/components/navegacion/FiltroSegmentado';
import ListaMisViajes from '@/components/viajes/ListaMisViajes';
import { ESTADO_VIAJE } from '@/utils/viajes';

type Filtro = 'activos' | 'historial';

const OPCIONES: OpcionFiltro<Filtro>[] = [
  { valor: 'activos', etiqueta: 'Mis viajes' },
  { valor: 'historial', etiqueta: 'Historial' },
];

const ESTADOS: Record<Filtro, number[]> = {
  activos: [ESTADO_VIAJE.BUSCANDO, ESTADO_VIAJE.ACEPTADO, ESTADO_VIAJE.EN_CURSO],
  historial: [ESTADO_VIAJE.FINALIZADO, ESTADO_VIAJE.CANCELADO],
};

export default function ViajesPasajero() {
  const [filtro, setFiltro] = useState<Filtro>('activos');

  return (
    <ListaMisViajes
      key={filtro}
      estados={ESTADOS[filtro]}
      vacioTitulo={filtro === 'activos' ? 'No tienes viajes activos' : 'Sin viajes anteriores'}
      vacioTexto={
        filtro === 'activos'
          ? 'Busca una ruta o únete a un viaje disponible para verlo aquí.'
          : 'Los viajes finalizados o cancelados aparecerán aquí.'
      }
      cabecera={
        <>
          <EncabezadoPestana titulo="Mis viajes" subtitulo="Viajes en los que participas" />
          <FiltroSegmentado opciones={OPCIONES} valor={filtro} alCambiar={setFiltro} />
        </>
      }
    />
  );
}
