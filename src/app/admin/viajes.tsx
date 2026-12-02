import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { MapaIntegrado, type PuntoMapa } from '@/components/mapa/MapaIntegrado';
import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { FiltroSegmentado, type OpcionFiltro } from '@/components/navegacion/FiltroSegmentado';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import { listarRecurso } from '@/services/recursos';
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
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const resultado = await listarRecurso('/viajes', { sortBy: 'createdAt', sortOrder: 'DESC' });
      setViajes(resultado.items as unknown as Viaje[]);
      setTotal(resultado.total);
      setError(null);
    } catch (err) {
      setError(textoDeError(err, 'No se pudieron consultar los viajes.'));
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(cargar);
  }, [cargar]);

  const estados = ESTADOS_FILTRO[filtro];
  const visibles = useMemo(
    () => (estados ? viajes.filter((viaje) => estados.includes(idEstado(viaje) ?? -1)) : viajes),
    [estados, viajes],
  );

  const resumen = useMemo(() => {
    const finalizados = viajes.filter((v) => idEstado(v) === ESTADO_VIAJE.FINALIZADO);
    const cancelados = viajes.filter((v) => idEstado(v) === ESTADO_VIAJE.CANCELADO);
    const ingresos = finalizados.reduce((suma, v) => suma + Number(v.precioEstimado ?? 0), 0);
    return { finalizados: finalizados.length, cancelados: cancelados.length, ingresos };
  }, [viajes]);

  const puntosEnVivo: PuntoMapa[] = useMemo(
    () =>
      visibles
        .filter((v) => v.vehiculo?.latitud != null && v.vehiculo?.longitud != null)
        .map((v) => ({
          latitud: Number(v.vehiculo?.latitud),
          longitud: Number(v.vehiculo?.longitud),
          etiqueta: `Viaje #${v.id} · ${v.vehiculo?.placa ?? 'vehículo'}`,
          tipo: 'vehiculo' as const,
        })),
    [visibles],
  );

  return (
    <ScrollView
      style={styles.contenedor}
      contentContainerStyle={styles.contenido}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          onRefresh={() => {
            setRefrescando(true);
            void cargar();
          }}
          colors={[Colores.primario]}
        />
      }>
      <EncabezadoPestana
        titulo="Viajes"
        subtitulo={total != null ? `${total} viajes registrados` : 'Seguimiento general'}
      />
      <FiltroSegmentado opciones={OPCIONES} valor={filtro} alCambiar={setFiltro} />

      {cargando && <ActivityIndicator size="large" color={Colores.primario} style={styles.carga} />}

      {!cargando && error && <Text style={styles.error}>{error}</Text>}

      {!cargando && !error && filtro === 'reportes' && (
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
      )}

      {!cargando && !error && filtro === 'en-vivo' && puntosEnVivo.length > 0 && (
        <View style={styles.mapa}>
          <MapaIntegrado puntos={puntosEnVivo} altura={240} />
        </View>
      )}

      {!cargando && !error && visibles.length === 0 && (
        <Text style={styles.vacio}>No hay viajes en esta vista.</Text>
      )}

      {!cargando &&
        !error &&
        visibles.map((viaje) => (
          <Pressable
            key={viaje.id}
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
        ))}

      {!cargando && !error && total != null && total > viajes.length && (
        <Text style={styles.nota}>
          Se muestran los {viajes.length} viajes más recientes de {total}.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.blanco },
  contenido: { padding: Espacios.xxl, paddingTop: 52 },
  carga: { marginTop: Espacios.xxxl },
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
    marginTop: Espacios.md,
  },
});
