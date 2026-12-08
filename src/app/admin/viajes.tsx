import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { MapaIntegrado, type PuntoMapa } from '@/components/mapa/MapaIntegrado';
import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { FiltroSegmentado, type OpcionFiltro } from '@/components/navegacion/FiltroSegmentado';
import { SkeletonLista } from '@/components/ui';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import { useViajesAdmin } from '@/hooks/useViajes';
import type { Viaje } from '@/types/rutago';
import { textoDeError } from '@/utils/mensajes';
import { ESTADO_VIAJE, fechaLegible, idEstado, nombreEstado, tituloRuta } from '@/utils/viajes';

type Filtro = 'todos' | 'en-vivo' | 'sin-conductor' | 'reportes';

const OPCIONES: OpcionFiltro<Filtro>[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'en-vivo', etiqueta: 'En vivo' },
  { valor: 'sin-conductor', etiqueta: 'Sin conductor' },
  { valor: 'reportes', etiqueta: 'Reportes' },
];

const ESTADOS_FILTRO: Record<Filtro, number[] | null> = {
  todos: null,
  'en-vivo': [ESTADO_VIAJE.EN_CURSO],
  'sin-conductor': [ESTADO_VIAJE.BUSCANDO],
  reportes: [ESTADO_VIAJE.FINALIZADO, ESTADO_VIAJE.CANCELADO],
};

function precioLegible(valor: number): string {
  return `$ ${valor.toLocaleString('es-CO', { maximumFractionDigits: 0 })}`;
}

export default function ViajesAdmin() {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const consulta = useViajesAdmin(ESTADOS_FILTRO[filtro]);
  const {
    items: viajes,
    total,
    cargando,
    refrescando,
    cargandoMas,
    hayMas,
    errorAlCargarMas,
    refrescar,
    cargarMas,
  } = consulta;
  const error = consulta.error
    ? textoDeError(consulta.error, 'No se pudieron consultar los viajes.')
    : null;

  const resumen = useMemo(() => {
    const finalizados = viajes.filter((v) => idEstado(v) === ESTADO_VIAJE.FINALIZADO);
    const cancelados = viajes.filter((v) => idEstado(v) === ESTADO_VIAJE.CANCELADO);
    const ingresos = finalizados.reduce((suma, v) => suma + Number(v.precioEstimado ?? 0), 0);
    return { finalizados: finalizados.length, cancelados: cancelados.length, ingresos };
  }, [viajes]);

  const puntosEnVivo: PuntoMapa[] = useMemo(
    () =>
      viajes
        .filter((v) => v.vehiculo?.latitud != null && v.vehiculo?.longitud != null)
        .map((v) => ({
          latitud: Number(v.vehiculo?.latitud),
          longitud: Number(v.vehiculo?.longitud),
          etiqueta: `Viaje #${v.id} · ${v.vehiculo?.placa ?? 'vehículo'}`,
          tipo: 'vehiculo' as const,
        })),
    [viajes],
  );

  const subtitulo =
    total == null
      ? 'Seguimiento general'
      : filtro === 'todos'
        ? `${total} viajes registrados`
        : `${total} viajes en esta vista`;

  const renderizar = ({ item: viaje }: { item: Viaje }) => (
    <Pressable
      testID={`viaje-${viaje.id}`}
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/detalle-viaje', params: { viajeId: String(viaje.id) } })
      }
      style={({ pressed }) => [styles.tarjeta, pressed && styles.presionado]}>
      <View style={styles.cabecera}>
        <Text style={styles.ruta}>{tituloRuta(viaje)}</Text>
        <Text style={styles.chip}>{nombreEstado(viaje)}</Text>
      </View>
      <Text style={styles.dato}>Viaje #{viaje.id} · {fechaLegible(viaje.createdAt)}</Text>
      <Text style={styles.dato}>
        Conductor:{' '}
        {[viaje.conductor?.nombres, viaje.conductor?.apellidos].filter(Boolean).join(' ') ||
          'Sin asignar'}
      </Text>
      <Text style={styles.dato}>
        Pasajeros: {viaje.pasajeros?.length ?? 0}
        {viaje.vehiculo?.capacidadPasajeros != null
          ? ` / ${viaje.vehiculo.capacidadPasajeros}`
          : ''}
      </Text>
    </Pressable>
  );

  const listo = !cargando && !error;

  return (
    <FlatList
      testID="lista-viajes"
      style={styles.contenedor}
      contentContainerStyle={styles.contenido}
      data={listo ? viajes : []}
      keyExtractor={(viaje) => String(viaje.id)}
      renderItem={renderizar}
      onEndReached={cargarMas}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          onRefresh={() => void refrescar()}
          colors={[Colores.primario]}
        />
      }
      ListHeaderComponent={
        <>
          <EncabezadoPestana titulo="Viajes" subtitulo={subtitulo} />
          <FiltroSegmentado opciones={OPCIONES} valor={filtro} alCambiar={setFiltro} />

          {cargando && <SkeletonLista variante="tarjeta" cantidad={3} />}

          {!cargando && error && <Text style={styles.error}>{error}</Text>}

          {listo && filtro === 'reportes' && (
            <>
              <View style={styles.resumen} testID="resumen-reportes">
                <View style={styles.indicador}>
                  <Text style={styles.indicadorValor}>{resumen.finalizados}</Text>
                  <Text style={styles.indicadorEtiqueta}>Finalizados</Text>
                </View>
                <View style={styles.indicador}>
                  <Text style={styles.indicadorValor}>{resumen.cancelados}</Text>
                  <Text style={styles.indicadorEtiqueta}>Cancelados</Text>
                </View>
                <View style={styles.indicador}>
                  <Text style={styles.indicadorValor}>{precioLegible(resumen.ingresos)}</Text>
                  <Text style={styles.indicadorEtiqueta}>Ingresos estimados</Text>
                </View>
              </View>
              {hayMas && total != null && (
                <Text style={styles.nota}>
                  Resumen de los {viajes.length} viajes cargados de {total}.
                </Text>
              )}
            </>
          )}

          {listo && filtro === 'en-vivo' && puntosEnVivo.length > 0 && (
            <View style={styles.mapa}>
              <MapaIntegrado puntos={puntosEnVivo} altura={240} />
            </View>
          )}
        </>
      }
      ListEmptyComponent={
        listo ? <Text style={styles.vacio}>No hay viajes en esta vista.</Text> : undefined
      }
      ListFooterComponent={
        cargandoMas ? (
          <ActivityIndicator style={styles.pie} color={Colores.primario} />
        ) : errorAlCargarMas ? (
          <Pressable accessibilityRole="button" style={styles.pie} onPress={cargarMas}>
            <Text style={styles.reintentar}>No se pudieron cargar más viajes. Reintentar</Text>
          </Pressable>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.blanco },
  contenido: { padding: Espacios.xxl, paddingTop: 52 },
  error: { color: Colores.error, fontSize: Tipografia.cuerpo, marginTop: Espacios.lg },
  vacio: {
    color: Colores.textoSecundario,
    fontSize: Tipografia.cuerpo,
    textAlign: 'center',
    marginTop: Espacios.xxl,
  },
  resumen: { flexDirection: 'row', gap: Espacios.sm, marginBottom: Espacios.lg },
  indicador: {
    flex: 1,
    backgroundColor: Colores.primarioSuave,
    borderRadius: Radios.grande,
    padding: Espacios.md,
  },
  indicadorValor: { color: Colores.primario, fontSize: Tipografia.subtitulo, fontWeight: '800' },
  indicadorEtiqueta: { color: Colores.textoSecundario, fontSize: Tipografia.ayuda, marginTop: 2 },
  mapa: { marginBottom: Espacios.lg, borderRadius: Radios.grande, overflow: 'hidden' },
  tarjeta: {
    borderWidth: 1,
    borderColor: Colores.bordeSuave,
    borderRadius: Radios.grande,
    padding: Espacios.lg,
    marginBottom: Espacios.md,
    backgroundColor: Colores.blanco,
  },
  presionado: { opacity: 0.8 },
  cabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Espacios.sm,
    marginBottom: Espacios.sm,
  },
  ruta: { flex: 1, color: Colores.primario, fontSize: Tipografia.cuerpo, fontWeight: '800' },
  chip: {
    color: Colores.texto,
    fontSize: Tipografia.ayuda,
    fontWeight: '700',
    backgroundColor: Colores.primarioSuave,
    paddingHorizontal: Espacios.sm,
    paddingVertical: Espacios.xs,
    borderRadius: Radios.medio,
    overflow: 'hidden',
  },
  dato: { color: Colores.carbon, fontSize: Tipografia.etiqueta, marginBottom: Espacios.xs },
  nota: {
    color: Colores.textoTerciario,
    fontSize: Tipografia.ayuda,
    textAlign: 'center',
    marginBottom: Espacios.lg,
  },
  pie: { paddingVertical: Espacios.lg, alignItems: 'center' },
  reintentar: {
    color: Colores.primario,
    fontSize: Tipografia.etiqueta,
    fontWeight: '600',
    textAlign: 'center',
  },
});
