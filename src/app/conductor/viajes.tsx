import { useState } from 'react';

import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { FiltroSegmentado, type OpcionFiltro } from '@/components/navegacion/FiltroSegmentado';
import ListaMisViajes from '@/components/viajes/ListaMisViajes';
import SolicitudesConductor from '@/components/viajes/SolicitudesConductor';
import { ESTADO_VIAJE } from '@/utils/viajes';

type Filtro = 'disponibles' | 'en-curso' | 'historial';

const OPCIONES: OpcionFiltro<Filtro>[] = [
  { valor: 'disponibles', etiqueta: 'Disponibles' },
  { valor: 'en-curso', etiqueta: 'En curso' },
  { valor: 'historial', etiqueta: 'Historial' },
];

export default function ViajesConductor() {
  const [filtro, setFiltro] = useState<Filtro>('disponibles');

  const cabecera = (
    <>
      <EncabezadoPestana titulo="Viajes" subtitulo="Solicitudes y recorridos asignados" />
      <FiltroSegmentado opciones={OPCIONES} valor={filtro} alCambiar={setFiltro} />
    </>
  );

  if (filtro === 'disponibles') {
    return <SolicitudesConductor cabecera={cabecera} />;
  }

  return (
    <ListaMisViajes
      key={filtro}
      cabecera={cabecera}
      estados={
        filtro === 'en-curso'
          ? [ESTADO_VIAJE.ACEPTADO, ESTADO_VIAJE.EN_CURSO]
          : [ESTADO_VIAJE.FINALIZADO, ESTADO_VIAJE.CANCELADO]
      }
      vacioTitulo={filtro === 'en-curso' ? 'Sin viajes en curso' : 'Sin viajes anteriores'}
      vacioTexto={
        filtro === 'en-curso'
          ? 'Acepta una solicitud en "Disponibles" para empezar un recorrido.'
          : 'Los viajes finalizados o cancelados aparecerán aquí.'
      }
    />
  );
}
