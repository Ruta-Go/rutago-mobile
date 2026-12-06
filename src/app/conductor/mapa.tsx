import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { isAxiosError } from 'axios';
import { useLocalSearchParams } from 'expo-router';

import { MapaIntegrado, type PuntoMapa } from '@/components/mapa/MapaIntegrado';
import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { SkeletonLista, useToast } from '@/components/ui';

import {
  ESTADOS_VEHICULO,
  ESTADOS_VIAJE,
} from '@/constants/estados';
import { ROLES } from '@/constants/roles';
import { Colores } from '@/constants/tema';
import { useSesion } from '@/hooks/useSesion';
import { obtenerUbicacionVehiculo, reportarUbicacionVehiculo } from '@/services/vehiculos';
import { listarMisViajes } from '@/services/viajes';
import {
  detenerGpsFondo,
  gpsFondoActivo,
  iniciarGpsFondo,
} from '@/services/gpsFondo';
import type { Viaje } from '@/types/rutago';
import { idEstado, nombreEstado, tituloRuta, trazoDeRuta } from '@/utils/viajes';
import { mensajeDeError } from '@/utils/mensajes';

type UltimoReporte = {
  latitud: number;
  longitud: number;
  velocidadKmh: number | null;
  fecha: string;
};

type SuscripcionGPS = Awaited<ReturnType<typeof Location.watchPositionAsync>>;

const ESTADOS_RECHAZO = new Set([400, 401, 403, 404]);

export default function ReportarUbicacionScreen() {
  const params = useLocalSearchParams<{ viajeId?: string }>();
  const { usuario } = useSesion();
  const { mostrar } = useToast();
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);
  const [viajes, setViajes] = useState<Viaje[]>([]);
  const [viajeId, setViajeId] = useState<number | null>(
    params.viajeId ? Number(params.viajeId) : null,
  );
  const [viajeIdParametro, setViajeIdParametro] = useState(params.viajeId);
  if (params.viajeId !== viajeIdParametro) {
    setViajeIdParametro(params.viajeId);
    if (params.viajeId) setViajeId(Number(params.viajeId));
  }
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [monitoreando, setMonitoreando] = useState(false);
  const [fondoActivo, setFondoActivo] = useState(false);
  const [ultimoReporte, setUltimoReporte] = useState<UltimoReporte | null>(null);
  const suscripcion = useRef<SuscripcionGPS | null>(null);
  const monitoreandoRef = useRef(false);

  const detenerMonitoreo = useCallback(() => {
    suscripcion.current?.remove();
    suscripcion.current = null;
    monitoreandoRef.current = false;
    setMonitoreando(false);
  }, []);

  const cargar = useCallback(async () => {
    try {
      const activos = (await listarMisViajes()).filter((viaje) => {
        const id = idEstado(viaje);
        return (
          (id === ESTADOS_VIAJE.ACEPTADO || id === ESTADOS_VIAJE.EN_CURSO) &&
          Boolean(viaje.vehiculo?.id)
        );
      });
      setViajes(activos);
      if (params.viajeId && !activos.some((viaje) => viaje.id === Number(params.viajeId))) {
        mostrar('El viaje indicado ya no tiene un vehículo asignado.', { tipo: 'advertencia' });
        setViajeId(null);
      }
    } catch (error) {
      const mensaje = mensajeDeError(error, 'No se pudieron cargar tus viajes activos.');
      console.warn('Error al cargar viajes activos:', mensaje);
      mostrar(mensaje, { tipo: 'error' });
    } finally {
      setCargando(false);
    }
  }, [mostrar, params.viajeId]);

  useEffect(() => {
    void Promise.resolve().then(cargar);
  }, [cargar]);

  useEffect(
    () => () => {
      suscripcion.current?.remove();
      suscripcion.current = null;
      monitoreandoRef.current = false;
    },
    [],
  );

  // Recuperé el estado real del reporte en segundo plano al abrir la pantalla.
  useEffect(() => {
    let activo = true;
    void gpsFondoActivo().then((valor) => {
      if (activo) setFondoActivo(valor);
    });
    return () => {
      activo = false;
    };
  }, []);

  const viaje = viajes.find((item) => item.id === viajeId) ?? null;
  const vehiculoId = viaje?.vehiculo?.id;

  useEffect(() => {
    if (!vehiculoId) return;
    let activo = true;

    (async () => {
      try {
        const dato = await obtenerUbicacionVehiculo(vehiculoId);
        if (
          !activo ||
          dato.latitud == null ||
          dato.longitud == null ||
          !Number.isFinite(Number(dato.latitud)) ||
          !Number.isFinite(Number(dato.longitud))
        ) {
          return;
        }
        setUltimoReporte({
          latitud: Number(dato.latitud),
          longitud: Number(dato.longitud),
          velocidadKmh:
            dato.velocidadActual == null ? null : Number(dato.velocidadActual),
          fecha:
            dato.ultimaActualizacion ??
            dato.fecha ??
            new Date().toLocaleString('es-CO'),
        });
      } catch {
        // Sin reporte previo no hay coordenadas reales que mostrar.
      }
    })();

    return () => {
      activo = false;
    };
  }, [vehiculoId]);

  const reportar = useCallback(
    async (latitud: number, longitud: number, velocidad: number | null) => {
      if (!viaje?.vehiculo?.id) {
        mostrar('Selecciona un viaje con vehículo asignado.', { tipo: 'advertencia' });
        return false;
      }
      const estadoId =
        idEstado(viaje) === ESTADOS_VIAJE.EN_CURSO
          ? ESTADOS_VEHICULO.EN_RUTA
          : ESTADOS_VEHICULO.PROXIMO;
      const velocidadKmh =
        velocidad != null && Number.isFinite(velocidad)
          ? Math.round(velocidad * 3.6 * 10) / 10
          : null;

      try {
        setEnviando(true);
        const resultado = await reportarUbicacionVehiculo(viaje.vehiculo.id, {
          latitud,
          longitud,
          estadoId,
          ...(velocidadKmh != null ? { velocidadActual: velocidadKmh } : {}),
        });

        if (!resultado.ok) throw resultado.error;

        /**
         * Sin red conservo en la cola sólo la posición más reciente del
         * vehículo: al reconectar se envía esa y no el histórico de la caída.
         * No marco "último reporte" porque todavía no llegó al servidor.
         */
        if (resultado.offline) {
          if (!monitoreandoRef.current) {
            mostrar('Sin conexión: la ubicación quedó guardada y se enviará cuando vuelva la red.', {
              tipo: 'info',
            });
          }
          return true;
        }

        setUltimoReporte({
          latitud,
          longitud,
          velocidadKmh,
          fecha: new Date().toLocaleTimeString('es-CO'),
        });
        return true;
      } catch (error) {
        const estado = isAxiosError(error) ? error.response?.status : undefined;
        if (
          monitoreandoRef.current &&
          estado !== undefined &&
          ESTADOS_RECHAZO.has(estado)
        ) {
          detenerMonitoreo();
          mostrar(
            `Monitoreo detenido: ${mensajeDeError(error, 'No se pudo reportar la ubicación.')} Dejamos de enviar tu ubicación para este viaje.`,
            { tipo: 'error', duracion: 6000 },
          );
          return false;
        }
        console.warn('Error al reportar ubicación:', mensajeDeError(error, 'No se pudo reportar la ubicación.'));
        if (!monitoreandoRef.current) {
          mostrar(mensajeDeError(error, 'No se pudo reportar la ubicación.'), { tipo: 'error' });
        }
        return false;
      } finally {
        setEnviando(false);
      }
    },
    [detenerMonitoreo, mostrar, viaje],
  );

  const reportarUnaVez = async () => {
    if (rolId !== ROLES.CONDUCTOR) {
      mostrar('Solo un conductor puede reportar ubicación.', { tipo: 'error' });
      return;
    }
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        mostrar('Debes permitir el uso de la ubicación.', { tipo: 'advertencia' });
        return;
      }
      const activos = await Location.hasServicesEnabledAsync();
      if (!activos) {
        mostrar('Ubicación desactivada: activa el GPS del dispositivo.', { tipo: 'advertencia' });
        return;
      }
      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const ok = await reportar(
        posicion.coords.latitude,
        posicion.coords.longitude,
        posicion.coords.speed,
      );
      if (ok) mostrar('Tu ubicación fue reportada.', { tipo: 'exito' });
    } catch (error) {
      mostrar(mensajeDeError(error, 'No se pudo reportar la ubicación.'), { tipo: 'error' });
    }
  };

  const alternarMonitoreo = async () => {
    if (rolId !== ROLES.CONDUCTOR) {
      mostrar('Solo un conductor puede reportar ubicación.', { tipo: 'error' });
      return;
    }
    if (monitoreando) {
      detenerMonitoreo();
      return;
    }
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        mostrar('Debes permitir el uso de la ubicación.', { tipo: 'advertencia' });
        return;
      }
      const activos = await Location.hasServicesEnabledAsync();
      if (!activos) {
        mostrar('Ubicación desactivada: activa el GPS del dispositivo.', { tipo: 'advertencia' });
        return;
      }
      monitoreandoRef.current = true;
      suscripcion.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 10000,
          distanceInterval: 10,
        },
        (posicion) => {
          void reportar(
            posicion.coords.latitude,
            posicion.coords.longitude,
            posicion.coords.speed,
          );
        },
      );
      setMonitoreando(true);
      mostrar('Monitoreo activo: reportaremos tu ubicación cada 10 segundos.', { tipo: 'exito' });
    } catch (error) {
      detenerMonitoreo();
      mostrar(mensajeDeError(error, 'No se pudo reportar la ubicación.'), { tipo: 'error' });
    }
  };

  const alternarFondo = async () => {
    if (rolId !== ROLES.CONDUCTOR) {
      mostrar('Solo un conductor puede reportar ubicación.', { tipo: 'error' });
      return;
    }
    if (!viaje?.vehiculo?.id) {
      mostrar('Selecciona un viaje con vehículo asignado.', { tipo: 'advertencia' });
      return;
    }
    try {
      if (fondoActivo) {
        await detenerGpsFondo();
        setFondoActivo(false);
        mostrar('GPS en segundo plano detenido: dejamos de reportar tu ubicación.', { tipo: 'info' });
        return;
      }
      const estadoId =
        idEstado(viaje) === ESTADOS_VIAJE.EN_CURSO
          ? ESTADOS_VEHICULO.EN_RUTA
          : ESTADOS_VEHICULO.PROXIMO;
      const iniciado = await iniciarGpsFondo(
        viaje.vehiculo.id,
        viaje.id,
        estadoId,
      );
      if (!iniciado) {
        mostrar('Debes permitir la ubicación en segundo plano para usar esta opción.', {
          tipo: 'advertencia',
        });
        return;
      }
      setFondoActivo(true);
      mostrar('GPS en segundo plano activo: reportaremos tu ubicación aunque salgas de la pantalla.', {
        tipo: 'exito',
      });
    } catch (error) {
      mostrar(mensajeDeError(error, 'No se pudo reportar la ubicación.'), { tipo: 'error' });
    }
  };

  const puntosMapa: PuntoMapa[] = ultimoReporte
    ? [
        {
          latitud: ultimoReporte.latitud,
          longitud: ultimoReporte.longitud,
          etiqueta: `Vehículo ${viaje?.vehiculo?.placa ?? ''}`.trim(),
          tipo: 'vehiculo',
        },
      ]
    : [];
  const trazo = trazoDeRuta(viaje?.ruta?.rutaGeometria);
  const inicioRuta = viaje?.ruta?.origen?.nombre;
  const finRuta = viaje?.ruta?.destino?.nombre;

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.contenido}>
        <EncabezadoPestana
          titulo="Mapa"
          subtitulo="Reporta la ubicación real del vehículo a tus pasajeros"
        />

        {rolId !== ROLES.CONDUCTOR ? (
          <View style={styles.vacio}>
            <MaterialCommunityIcons name="lock-outline" size={38} color={Colores.primario} />
            <Text style={styles.vacioTitulo}>Acceso de conductor</Text>
            <Text style={styles.vacioTexto}>
              El reporte de GPS está disponible únicamente para conductores con un viaje activo.
            </Text>
          </View>
        ) : cargando ? (
          <SkeletonLista variante="lista" cantidad={2} separacion={24} />
        ) : viajes.length === 0 ? (
          <View style={styles.vacio}>
            <MaterialCommunityIcons name="map-marker-off-outline" size={38} color={Colores.primario} />
            <Text style={styles.vacioTitulo}>No tienes viajes con vehículo asignado</Text>
            <Text style={styles.vacioTexto}>
              Acepta una solicitud y selecciona un vehículo para habilitar el GPS.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.subtitulo}>Viaje activo</Text>
            {viajes.map((item) => (
              <Pressable
                key={item.id}
                style={[
                  styles.opcion,
                  viajeId === item.id && styles.opcionSeleccionada,
                ]}
                onPress={() => setViajeId(item.id)}>
                <Text style={styles.opcionTitulo}>{tituloRuta(item)}</Text>
                <Text style={styles.opcionDetalle}>
                  #{item.id} · {nombreEstado(item)} · Vehículo {item.vehiculo?.placa}
                </Text>
              </Pressable>
            ))}

            {viaje && (
              <>
                <View style={styles.tarjeta}>
                  <Text style={styles.dato}>Vehículo: {viaje.vehiculo?.placa ?? '—'}</Text>
                  <Text style={styles.dato}>Estado del viaje: {nombreEstado(viaje)}</Text>
                  <Pressable
                    style={[styles.boton, enviando && styles.botonDeshabilitado]}
                    onPress={() => void reportarUnaVez()}
                    disabled={enviando || monitoreando}>
                    {enviando ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.textoBoton}>Enviar mi ubicación actual</Text>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.botonSecundario, enviando && styles.botonDeshabilitado]}
                    onPress={() => void alternarMonitoreo()}
                    disabled={enviando}>
                    <Text style={styles.textoBotonSecundario}>
                      {monitoreando ? 'Detener reporte automático' : 'Reportar cada 10 segundos'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.botonSecundario}
                    onPress={() => void alternarFondo()}>
                    <Text style={styles.textoBotonSecundario}>
                      {fondoActivo
                        ? 'Detener GPS en segundo plano'
                        : 'Activar GPS en segundo plano'}
                    </Text>
                  </Pressable>
                </View>

                {ultimoReporte && (
                  <View style={styles.tarjetaReporte}>
                    <Text style={styles.resumenTitulo}>Último reporte real</Text>
                    <Text style={styles.dato}>
                      Latitud: {ultimoReporte.latitud.toFixed(6)}
                    </Text>
                    <Text style={styles.dato}>
                      Longitud: {ultimoReporte.longitud.toFixed(6)}
                    </Text>
                    <Text style={styles.dato}>
                      Velocidad: {ultimoReporte.velocidadKmh ?? '—'} km/h
                    </Text>
                    <Text style={styles.dato}>Hora: {ultimoReporte.fecha}</Text>
                    <MapaIntegrado
                      puntos={puntosMapa}
                      trazo={trazo}
                      inicio={inicioRuta}
                      fin={finRuta}
                      altura={220}
                    />
                  </View>
                )}

                {!ultimoReporte && trazo.length > 0 && (
                  <View style={styles.tarjetaReporte}>
                    <Text style={styles.resumenTitulo}>Recorrido de la ruta</Text>
                    <MapaIntegrado trazo={trazo} inicio={inicioRuta} fin={finRuta} altura={220} />
                  </View>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 52, paddingBottom: 40 },
  vacio: {
    alignItems: 'center',
    padding: 25,
    marginTop: 28,
    backgroundColor: '#E6F4EC',
    borderRadius: 15,
  },
  vacioTitulo: { color: '#087A35', fontWeight: '800', fontSize: 16, marginTop: 12 },
  vacioTexto: {
    color: '#687385',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },
  subtitulo: {
    color: '#202936',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 28,
    marginBottom: 12,
  },
  opcion: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 14,
    marginBottom: 9,
  },
  opcionSeleccionada: { borderColor: '#087A35', backgroundColor: '#E6F4EC' },
  opcionTitulo: { color: '#202936', fontSize: 15, fontWeight: '800' },
  opcionDetalle: { color: '#687385', fontSize: 13, marginTop: 4 },
  tarjeta: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 15,
    padding: 18,
    marginTop: 24,
  },
  tarjetaReporte: {
    backgroundColor: '#F3F8F5',
    borderRadius: 15,
    padding: 18,
    marginTop: 18,
  },
  resumenTitulo: { color: '#087A35', fontWeight: '800', marginBottom: 10 },
  dato: { color: '#374151', fontSize: 14, marginBottom: 7 },
  boton: {
    backgroundColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 14,
  },
  botonSecundario: {
    borderWidth: 1,
    borderColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 10,
  },
  botonDeshabilitado: { opacity: 0.7 },
  textoBoton: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  textoBotonSecundario: { color: '#087A35', fontSize: 15, fontWeight: '700' },
  botonMapa: { alignSelf: 'flex-start', marginTop: 10 },
  textoBotonMapa: { color: '#087A35', fontSize: 13, fontWeight: '700' },
});
