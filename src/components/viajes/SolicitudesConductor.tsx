import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { isAxiosError, type AxiosError } from 'axios';
import { router } from 'expo-router';

import { api, extraerLista } from '@/services/api';
import type { Viaje } from '@/types/rutago';
import { fechaLegible, nombreEstado, tituloRuta } from '@/utils/viajes';

function mensajeError(error: unknown): string {
  const err = error as AxiosError<{ message?: string }>;
  if (err.response?.data?.message) return err.response.data.message;
  if (isAxiosError(error)) {
    return `Error ${err.response?.status ?? 'de conexión'}: ${err.message}`;
  }
  return 'No se pudo completar la operación.';
}

export default function SolicitudesConductor({ cabecera }: { cabecera?: ReactNode }) {
  const [solicitudes, setSolicitudes] = useState<Viaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const respuesta = await api.get<unknown>('/viajes/disponibles');
      setSolicitudes(extraerLista<Viaje>(respuesta.data));
    } catch (error) {
      console.error('Error al cargar solicitudes:', mensajeError(error));
      Alert.alert('Error', mensajeError(error));
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(cargar);
  }, [cargar]);

  const aceptar = (viaje: Viaje) => {
    router.push({ pathname: '/aceptar-viaje', params: { viajeId: String(viaje.id) } });
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contenido}
      refreshControl={
        <RefreshControl
          refreshing={refrescando}
          onRefresh={() => {
            setRefrescando(true);
            void cargar();
          }}
          colors={['#087A35']}
        />
      }>
      {cabecera}

      {cargando && (
        <View style={styles.estado}>
          <ActivityIndicator size="large" color="#087A35" />
          <Text style={styles.estadoTexto}>Consultando solicitudes...</Text>
        </View>
      )}

      {!cargando && solicitudes.length === 0 && (
        <View style={styles.vacio}>
          <Text style={styles.icono}>📋</Text>
          <Text style={styles.vacioTitulo}>No hay solicitudes pendientes</Text>
          <Text style={styles.vacioTexto}>
            Cuando haya viajes esperando conductor, aparecerán aquí.
          </Text>
        </View>
      )}

      {!cargando &&
        solicitudes.map((viaje) => {
          const ocupados = viaje.pasajeros?.length ?? 0;
          const capacidad = viaje.vehiculo?.capacidadPasajeros;
          return (
            <View key={viaje.id} style={styles.tarjeta}>
              <View style={styles.cabecera}>
                <Text style={styles.nombreRuta}>{tituloRuta(viaje)}</Text>
                <Text style={styles.estadoChip}>{nombreEstado(viaje)}</Text>
              </View>

              <Text style={styles.dato}>Solicitud #{viaje.id}</Text>
              <Text style={styles.dato}>
                Horario: {viaje.horario?.horaSalida ?? 'No disponible'}
              </Text>
              <Text style={styles.dato}>Fecha: {fechaLegible(viaje.createdAt)}</Text>
              <Text style={styles.dato}>
                Ocupación: {ocupados}
                {capacidad != null ? ` / ${capacidad}` : ''}
              </Text>

              <Pressable
                testID={`aceptar-${viaje.id}`}
                style={styles.boton}
                onPress={() => aceptar(viaje)}>
                <Text style={styles.textoBoton}>Aceptar viaje</Text>
              </Pressable>
            </View>
          );
        })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 52 },
  estado: { alignItems: 'center', padding: 35 },
  estadoTexto: { color: '#687385', marginTop: 12 },
  vacio: {
    alignItems: 'center',
    padding: 25,
    marginTop: 28,
    backgroundColor: '#E6F4EC',
    borderRadius: 15,
  },
  icono: { fontSize: 38 },
  vacioTitulo: { color: '#087A35', fontWeight: '800', fontSize: 16, marginTop: 12 },
  vacioTexto: {
    color: '#687385',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },
  tarjeta: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 15,
    padding: 18,
    marginTop: 20,
    backgroundColor: '#FFFFFF',
  },
  cabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  nombreRuta: {
    color: '#087A35',
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
    marginRight: 8,
  },
  estadoChip: {
    color: '#202936',
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: '#E6F4EC',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  dato: { color: '#374151', fontSize: 14, marginBottom: 7 },
  boton: {
    backgroundColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  textoBoton: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
