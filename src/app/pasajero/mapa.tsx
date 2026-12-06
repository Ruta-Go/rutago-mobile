import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';

import { MapaIntegrado, type PuntoMapa, type TrazoMapa } from '@/components/mapa/MapaIntegrado';
import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import { useRealtime, type EventoTiempoReal } from '@/hooks/useRealtime';
import { useMisViajes } from '@/hooks/useViajes';
import { textoDeError } from '@/utils/mensajes';
import { ESTADO_VIAJE, idEstado, tituloRuta, trazoDeRuta } from '@/utils/viajes';

type Coordenada = { latitud: number; longitud: number };

type EstadoUbicacion = 'consultando' | 'lista' | 'denegada' | 'bloqueada' | 'apagada' | 'error';

const MENSAJES_UBICACION: Partial<Record<EstadoUbicacion, string>> = {
  denegada: 'Permite el acceso a tu ubicación para verte en el mapa.',
  bloqueada: 'Negaste el permiso de ubicación. Actívalo desde los ajustes del teléfono.',
  apagada: 'Activa el GPS del dispositivo para verte en el mapa.',
  error: 'No se pudo obtener tu ubicación en este momento.',
};

export default function MapaPasajero() {
  const [miUbicacion, setMiUbicacion] = useState<Coordenada | null>(null);
  const [estadoUbicacion, setEstadoUbicacion] = useState<EstadoUbicacion>('consultando');
  const misViajes = useMisViajes();
  const viajes = useMemo(
    () =>
      misViajes.viajes.filter((viaje) => {
        const id = idEstado(viaje);
        return id === ESTADO_VIAJE.ACEPTADO || id === ESTADO_VIAJE.EN_CURSO;
      }),
    [misViajes.viajes],
  );
  const [enVivo, setEnVivo] = useState<Record<number, Coordenada>>({});
  const vehiculos = useMemo(() => {
    const posiciones: Record<number, Coordenada> = {};
    viajes.forEach((viaje) => {
      if (viaje.vehiculo?.latitud != null && viaje.vehiculo?.longitud != null) {
        posiciones[viaje.id] = {
          latitud: Number(viaje.vehiculo.latitud),
          longitud: Number(viaje.vehiculo.longitud),
        };
      }
    });
    return { ...posiciones, ...enVivo };
  }, [enVivo, viajes]);
  const [refrescando, setRefrescando] = useState(false);
  const cargando = misViajes.cargando || estadoUbicacion === 'consultando';
  const error = misViajes.error
    ? textoDeError(misViajes.error, 'No se pudieron consultar tus viajes activos.')
    : null;

  const consultarUbicacion = useCallback(async () => {
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        setEstadoUbicacion(permiso.canAskAgain ? 'denegada' : 'bloqueada');
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setEstadoUbicacion('apagada');
        return;
      }
      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setMiUbicacion({
        latitud: posicion.coords.latitude,
        longitud: posicion.coords.longitude,
      });
      setEstadoUbicacion('lista');
    } catch {
      setEstadoUbicacion('error');
    }
  }, []);

  const refrescarViajes = misViajes.refrescar;
  const cargar = useCallback(async () => {
    setEnVivo({});
    await Promise.all([consultarUbicacion(), refrescarViajes()]);
    setRefrescando(false);
  }, [consultarUbicacion, refrescarViajes]);

  useFocusEffect(
    useCallback(() => {
      void Promise.resolve().then(cargar);
    }, [cargar]),
  );

  const salas = useMemo(() => viajes.map((viaje) => `viaje:${viaje.id}`), [viajes]);

  const alRecibir = useCallback((evento: EventoTiempoReal) => {
    if (evento.tipo !== 'ubicacion' || !evento.payload) return;
    const viajeId = Number(evento.payload.viajeId);
    const latitud = Number(evento.payload.latitud);
    const longitud = Number(evento.payload.longitud);
    if (!viajeId || !Number.isFinite(latitud) || !Number.isFinite(longitud)) return;
    setEnVivo((actuales) => ({ ...actuales, [viajeId]: { latitud, longitud } }));
  }, []);

  useRealtime(alRecibir, salas);

  const puntos: PuntoMapa[] = useMemo(() => {
    const lista: PuntoMapa[] = [];
    if (miUbicacion) {
      lista.push({ ...miUbicacion, etiqueta: 'Tu ubicación', tipo: 'pasajero' });
    }
    viajes.forEach((viaje) => {
      const posicion = vehiculos[viaje.id];
      if (posicion) {
        lista.push({
          ...posicion,
          etiqueta: `${tituloRuta(viaje)} · ${viaje.vehiculo?.placa ?? 'vehículo'}`,
          tipo: 'vehiculo',
        });
      }
    });
    return lista;
  }, [miUbicacion, vehiculos, viajes]);

  const trazos = useMemo<TrazoMapa[]>(
    () =>
      viajes.map((viaje) => ({
        puntos: trazoDeRuta(viaje.ruta?.rutaGeometria),
        inicio: viaje.ruta?.origen?.nombre,
        fin: viaje.ruta?.destino?.nombre,
      })),
    [viajes],
  );

  const mensajeUbicacion = MENSAJES_UBICACION[estadoUbicacion];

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
      <EncabezadoPestana titulo="Mapa" subtitulo="Tu ubicación y los vehículos de tus viajes" />

      {cargando ? (
        <ActivityIndicator size="large" color={Colores.primario} style={styles.carga} />
      ) : (
        <>
          {mensajeUbicacion && (
            <View style={styles.aviso} testID={`aviso-ubicacion-${estadoUbicacion}`}>
              <Text style={styles.avisoTexto}>{mensajeUbicacion}</Text>
              {estadoUbicacion === 'bloqueada' && (
                <Pressable onPress={() => void Linking.openSettings()}>
                  <Text style={styles.avisoAccion}>Abrir ajustes</Text>
                </Pressable>
              )}
            </View>
          )}

          <View style={styles.mapa}>
            <MapaIntegrado puntos={puntos} trazos={trazos} altura={360} />
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          {!error && viajes.length === 0 && (
            <Text style={styles.nota}>
              Cuando tengas un viaje aceptado o en curso, verás aquí el vehículo en vivo.
            </Text>
          )}

          {viajes.map((viaje) => (
            <View key={viaje.id} style={styles.fila}>
              <Text style={styles.filaTitulo}>{tituloRuta(viaje)}</Text>
              <Text style={styles.filaDato}>
                {vehiculos[viaje.id]
                  ? `Vehículo ${viaje.vehiculo?.placa ?? ''} con ubicación reportada`
                  : 'El conductor aún no ha reportado su ubicación'}
              </Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: Colores.blanco },
  contenido: { padding: Espacios.xxl, paddingTop: 52 },
  carga: { marginTop: Espacios.xxxl },
  aviso: {
    backgroundColor: Colores.advertenciaSuave,
    borderRadius: Radios.grande,
    padding: Espacios.md,
    marginBottom: Espacios.md,
  },
  avisoTexto: { color: Colores.texto, fontSize: Tipografia.etiqueta },
  avisoAccion: {
    color: Colores.primario,
    fontSize: Tipografia.etiqueta,
    fontWeight: '700',
    marginTop: Espacios.sm,
  },
  mapa: { borderRadius: Radios.grande, overflow: 'hidden', marginBottom: Espacios.lg },
  error: { color: Colores.error, fontSize: Tipografia.etiqueta },
  nota: { color: Colores.textoSecundario, fontSize: Tipografia.etiqueta, textAlign: 'center' },
  fila: {
    borderWidth: 1,
    borderColor: Colores.bordeSuave,
    borderRadius: Radios.grande,
    padding: Espacios.md,
    marginBottom: Espacios.sm,
  },
  filaTitulo: { color: Colores.primario, fontSize: Tipografia.cuerpo, fontWeight: '700' },
  filaDato: { color: Colores.textoSecundario, fontSize: Tipografia.etiqueta, marginTop: 2 },
});
