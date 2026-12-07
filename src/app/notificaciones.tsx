import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';

import { SkeletonLista, useToast } from '@/components/ui';
import { Colores } from '@/constants/tema';
import { useRealtime } from '@/hooks/useRealtime';
import { useNotificaciones } from '@/hooks/useNotificaciones';
import type { Notificacion } from '@/types/rutago';
import {
  estiloDeNotificacion,
  seccionesDeNotificaciones,
  tiempoRelativo,
  viajeDeNotificacion,
} from '@/utils/notificaciones';
import { mensajeDeError } from '@/utils/mensajes';

export default function NotificacionesScreen() {
  const {
    notificaciones,
    cargando,
    refrescando,
    cargandoMas,
    error,
    errorAlCargarMas,
    refrescar,
    cargarMas,
    marcarLeida: marcar,
  } = useNotificaciones();
  const [marcandoTodas, setMarcandoTodas] = useState(false);
  const [expandida, setExpandida] = useState<number | null>(null);
  const { mostrar } = useToast();

  useEffect(() => {
    if (error) mostrar(mensajeDeError(error), { tipo: 'error' });
  }, [error, mostrar]);

  useRealtime((evento) => {
    if (
      evento.tipo === 'notificacion' ||
      evento.tipo === 'notificacion_leida'
    ) {
      void refrescar();
    }
  });

  const marcarLeida = (notificacion: Notificacion) => marcar.mutateAsync(notificacion);

  const abrir = (notificacion: Notificacion) => {
    if (!notificacion.leida) marcar.mutate(notificacion);
    const viajeId = viajeDeNotificacion(notificacion);
    if (viajeId) {
      router.push(
        `/detalle-viaje?viajeId=${viajeId}` as Parameters<typeof router.push>[0],
      );
      return;
    }
    setExpandida((actual) => (actual === notificacion.id ? null : notificacion.id));
  };

  const marcarTodas = async () => {
    const pendientes = notificaciones.filter((n) => !n.leida);
    if (pendientes.length === 0 || marcandoTodas) return;
    setMarcandoTodas(true);
    try {
      const resultados = await Promise.allSettled(pendientes.map(marcarLeida));
      if (resultados.some((r) => r.status === 'rejected')) {
        mostrar('Algunos avisos no se pudieron marcar como leídos.', { tipo: 'error' });
      } else if (
        resultados.some((r) => r.status === 'fulfilled' && r.value.offline)
      ) {
        mostrar('Sin conexión: los avisos se marcarán como leídos cuando vuelva la red.', {
          tipo: 'info',
        });
      }
    } finally {
      setMarcandoTodas(false);
    }
  };

  const hayNoLeidas = notificaciones.some((n) => !n.leida);

  const secciones = useMemo(
    () => (cargando ? [] : seccionesDeNotificaciones(notificaciones)),
    [cargando, notificaciones],
  );

  const renderizar = ({ item: notificacion }: { item: Notificacion }) => {
    const { icono, color, fondo } = estiloDeNotificacion(notificacion);
    const viajeId = viajeDeNotificacion(notificacion);
    const noLeida = !notificacion.leida;
    const abierta = expandida === notificacion.id;
    return (
      <Pressable
        testID={`aviso-${notificacion.id}`}
        accessibilityRole="button"
        accessibilityHint={viajeId ? 'Abre el detalle del viaje' : 'Muestra el mensaje completo'}
        accessibilityState={viajeId ? undefined : { expanded: abierta }}
        onPress={() => abrir(notificacion)}
        style={({ pressed }) => [
          styles.tarjeta,
          noLeida && styles.tarjetaNoLeida,
          pressed && styles.tarjetaPresionada,
        ]}>
        <View style={[styles.circulo, { backgroundColor: fondo }]}>
          <MaterialCommunityIcons name={icono} size={20} color={color} />
        </View>
        <View style={styles.cuerpo}>
          <View style={styles.filaTitulo}>
            <Text
              style={[styles.tituloAviso, !noLeida && styles.tituloLeido]}
              numberOfLines={abierta ? undefined : 1}>
              {notificacion.titulo ?? 'Aviso de RutaGo'}
            </Text>
            <Text style={styles.tiempo}>{tiempoRelativo(notificacion.createdAt)}</Text>
          </View>
          <Text testID={`mensaje-${notificacion.id}`} style={styles.mensaje} numberOfLines={abierta ? undefined : 2}>
            {notificacion.mensaje ?? 'Sin detalle'}
          </Text>
          {viajeId != null && (
            <View style={styles.enlaceViaje}>
              <Text style={styles.textoViaje}>Viaje #{viajeId}</Text>
              <MaterialCommunityIcons name="chevron-right" size={14} color={Colores.primario} />
            </View>
          )}
        </View>
        {noLeida && <View style={styles.puntoNoLeida} accessibilityLabel="Sin leer" />}
      </Pressable>
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <SectionList
        style={styles.contenedor}
        contentContainerStyle={styles.contenido}
        sections={secciones}
        keyExtractor={(notificacion) => String(notificacion.id)}
        renderItem={renderizar}
        renderSectionHeader={({ section }) => (
          <Text style={styles.seccion}>{section.titulo}</Text>
        )}
        stickySectionHeadersEnabled={false}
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
            <View style={styles.encabezado}>
              <Text style={styles.titulo}>Notificaciones</Text>
              {hayNoLeidas && (
                <Pressable
                  accessibilityRole="button"
                  disabled={marcandoTodas}
                  hitSlop={8}
                  onPress={() => void marcarTodas()}>
                  {marcandoTodas ? (
                    <ActivityIndicator size="small" color={Colores.primario} />
                  ) : (
                    <Text style={styles.marcarTodas}>Marcar todas como leídas</Text>
                  )}
                </Pressable>
              )}
            </View>
            {cargando && <SkeletonLista variante="lista" cantidad={4} />}
          </>
        }
        ListEmptyComponent={
          cargando ? undefined : (
            <View style={styles.vacio}>
              <Text style={styles.vacioTitulo}>No hay notificaciones</Text>
              <Text style={styles.vacioTexto}>
                Los cambios de estado de tus viajes aparecerán aquí automáticamente.
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          cargandoMas ? (
            <ActivityIndicator style={styles.pie} color={Colores.primario} />
          ) : errorAlCargarMas ? (
            <Pressable accessibilityRole="button" style={styles.pie} onPress={cargarMas}>
              <Text style={styles.reintentar}>No se pudieron cargar más avisos. Reintentar</Text>
            </Pressable>
          ) : undefined
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: '#F3F4F6' },
  contenido: { paddingHorizontal: 16, paddingTop: 56, paddingBottom: 24 },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  titulo: { color: '#1F2937', fontSize: 22, fontWeight: '800' },
  marcarTodas: { color: '#087A35', fontSize: 13, fontWeight: '600' },
  vacio: {
    alignItems: 'center',
    padding: 25,
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  vacioTitulo: { color: '#1F2937', fontWeight: '800', fontSize: 16 },
  vacioTexto: {
    color: '#6B7280',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },
  seccion: {
    color: Colores.textoSecundario,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 8,
  },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colores.blanco,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colores.transparente,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  tarjetaNoLeida: { borderColor: Colores.primario },
  tarjetaPresionada: { opacity: 0.75 },
  circulo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuerpo: { flex: 1 },
  filaTitulo: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  tituloAviso: { flex: 1, color: Colores.texto, fontSize: 15, fontWeight: '800' },
  tituloLeido: { color: Colores.textoSecundario, fontWeight: '600' },
  mensaje: { color: Colores.carbon, fontSize: 13, marginTop: 2, lineHeight: 18 },
  tiempo: { color: Colores.textoTerciario, fontSize: 11 },
  enlaceViaje: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  textoViaje: { color: Colores.primario, fontSize: 12, fontWeight: '700' },
  pie: { paddingVertical: 16, alignItems: 'center' },
  reintentar: { color: Colores.primario, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  puntoNoLeida: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colores.primario,
    marginLeft: 8,
    marginTop: 6,
  },
});
