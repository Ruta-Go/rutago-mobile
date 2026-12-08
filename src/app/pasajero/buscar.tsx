import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  Pressable,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';

import {
  MapaIntegrado,
  type PuntoMapa,
  type PoligonoMapa,
  type TrazoMapa,
} from '@/components/mapa/MapaIntegrado';
import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { ConfirmModal, SkeletonLista, useToast } from '@/components/ui';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';

import {
  buscarRutasCercanas,
  buscarRutasPorParadas,
  listarBarriosConCache,
  RADIO_BUSQUEDA_METROS,
  type BarrioCatalogo,
  type RutaEncontrada,
} from '@/services/catalogos';
import { radioComoPoligono } from '@/utils/geometria';
import { mensajeDeError } from '@/utils/mensajes';
import { trazoDeRuta } from '@/utils/viajes';

type Ruta = RutaEncontrada;

const UNIVERSIDAD = 'Universidad del Pacífico';

export default function BuscarViajesScreen() {
  const [origen, setOrigen] = useState(UNIVERSIDAD);
  const [destino, setDestino] = useState('');
  const [barrios, setBarrios] = useState<BarrioCatalogo[]>([]);
  const [resultados, setResultados] = useState<Ruta[]>([]);
  const [cargando, setCargando] = useState(false);
  const [busquedaRealizada, setBusquedaRealizada] = useState(false);
  const [ubicacion, setUbicacion] = useState<{
    latitud: number;
    longitud: number;
  } | null>(null);
  const [motorGeo, setMotorGeo] = useState<string | null>(null);
  const [errorDestino, setErrorDestino] = useState<string | null>(null);
  const [pedirAjustes, setPedirAjustes] = useState(false);
  const { mostrar } = useToast();

  /** Catálogo real del backend: barrios de Buenaventura con su comuna. */
  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      try {
        const lista = await listarBarriosConCache();
        if (activo) setBarrios(lista);
      } catch (error) {
        console.warn('[barrios] sin conexión y sin catálogo guardado', error);
      }
    };
    void cargar();
    return () => {
      activo = false;
    };
  }, []);

  const opciones = [UNIVERSIDAD, ...barrios.map((barrio) => barrio.nombre)].filter(
    (nombre, indice, lista) => lista.indexOf(nombre) === indice,
  );

  const buscarViajes = async () => {
    if (!origen.trim() || !destino.trim()) {
      setErrorDestino('Elige el destino.');
      return;
    }

    try {
      setCargando(true);
      setBusquedaRealizada(false);
      setResultados([]);

      setResultados(await buscarRutasPorParadas(origen.trim(), destino.trim()));
      setBusquedaRealizada(true);
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    } finally {
      setCargando(false);
    }
  };

  const buscarCercanas = async () => {
    if (cargando) return;

    try {
      setCargando(true);
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (permiso.status !== 'granted') {
        if (permiso.canAskAgain) {
          mostrar('Debes permitir el uso de la ubicación para buscar rutas cercanas.', {
            tipo: 'advertencia',
          });
        } else {
          setPedirAjustes(true);
        }
        return;
      }

      const gpsActivo = await Location.hasServicesEnabledAsync();
      if (!gpsActivo) {
        mostrar('Ubicación desactivada: activa el GPS para buscar rutas cercanas.', {
          tipo: 'advertencia',
        });
        return;
      }

      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const latitud = posicion.coords.latitude;
      const longitud = posicion.coords.longitude;

      const { rutas, motor } = await buscarRutasCercanas(latitud, longitud);
      setMotorGeo(motor);
      setUbicacion({ latitud, longitud });
      setResultados(rutas);
      setBusquedaRealizada(true);
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    } finally {
      setCargando(false);
    }
  };

  const puntosMapa: PuntoMapa[] = ubicacion
    ? [
        {
          latitud: ubicacion.latitud,
          longitud: ubicacion.longitud,
          etiqueta: 'Tu ubicación actual',
          tipo: 'pasajero',
        },
      ]
    : [];
  const trazosResultados: TrazoMapa[] = resultados.map((ruta) => ({
    puntos: trazoDeRuta(ruta.rutaGeometria),
    inicio: ruta.origen?.nombre,
    fin: ruta.destino?.nombre,
  }));

  /** El mismo radio que se envía al backend: se dibuja para ver qué zona cubre la búsqueda. */
  const poligonoRadio: PoligonoMapa[] = ubicacion
    ? [
        {
          anillos: [
            radioComoPoligono(ubicacion.latitud, ubicacion.longitud, RADIO_BUSQUEDA_METROS),
          ],
          etiqueta: `Radio de búsqueda: ${RADIO_BUSQUEDA_METROS / 1000} km`,
          color: Colores.primario,
        },
      ]
    : [];

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled">
        <EncabezadoPestana
          titulo="Buscar viajes"
          subtitulo="Encuentra un viaje que se adapte a tu destino"
        />

        <View style={styles.accesos}>
          <Pressable
            testID="acceso-disponibles"
            accessibilityRole="button"
            style={({ pressed }) => [styles.acceso, pressed && styles.accesoPresionado]}
            onPress={() => router.push('/viajes-disponibles')}>
            <Text style={styles.accesoTexto}>Viajes disponibles</Text>
          </Pressable>
          <Pressable
            testID="acceso-solicitar"
            accessibilityRole="button"
            style={({ pressed }) => [styles.acceso, pressed && styles.accesoPresionado]}
            onPress={() => router.push('/crear-viaje')}>
            <Text style={styles.accesoTexto}>Solicitar viaje</Text>
          </Pressable>
        </View>

        <View style={styles.tarjeta}>
          <Text style={styles.etiqueta}>Barrio o punto de origen</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.selector}>
            {opciones.map((nombre) => (
              <Pressable
                key={`origen-${nombre}`}
                testID={`origen-${nombre}`}
                onPress={() => setOrigen(nombre)}
                style={[
                  styles.opcion,
                  origen === nombre && styles.opcionSeleccionada,
                ]}>
                <Text
                  style={[
                    styles.opcionTexto,
                    origen === nombre && styles.opcionTextoSeleccionado,
                  ]}>
                  {nombre}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.etiqueta}>Barrio, Universidad o destino</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.selector}>
            {opciones.map((nombre) => (
              <Pressable
                key={`destino-${nombre}`}
                testID={`destino-${nombre}`}
                onPress={() => {
                  setDestino(nombre);
                  setErrorDestino(null);
                }}
                style={[
                  styles.opcion,
                  destino === nombre && styles.opcionSeleccionada,
                ]}>
                <Text
                  style={[
                    styles.opcionTexto,
                    destino === nombre && styles.opcionTextoSeleccionado,
                  ]}>
                  {nombre}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {errorDestino ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {errorDestino}
            </Text>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.boton,
              pressed && styles.botonPresionado,
              cargando && styles.botonDeshabilitado,
            ]}
            onPress={buscarViajes}
            disabled={cargando}>
            {cargando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.textoBoton}>Buscar viajes</Text>
            )}
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.botonSecundario,
              pressed && styles.botonPresionado,
              cargando && styles.botonDeshabilitado,
            ]}
            onPress={() => void buscarCercanas()}
            disabled={cargando}>
            <Text style={styles.textoBotonSecundario}>
              Buscar rutas cerca de mí
            </Text>
          </Pressable>
        </View>

        {ubicacion ? (
          <View style={styles.tarjetaResultado}>
            <Text style={styles.nombreRuta}>Tu ubicación real</Text>
            <Text style={styles.dato}>
              Latitud: {ubicacion.latitud.toFixed(5)} · Longitud:{' '}
              {ubicacion.longitud.toFixed(5)}
            </Text>
            {motorGeo ? (
              <Text style={styles.dato}>
                Cálculo del backend: {motorGeo === 'postgis' ? 'PostGIS' : 'JavaScript'}
              </Text>
            ) : null}
            <MapaIntegrado
              puntos={puntosMapa}
              trazos={trazosResultados}
              poligonos={poligonoRadio}
              altura={200}
            />
          </View>
        ) : null}

        <Text style={styles.resultados}>Viajes disponibles</Text>

        {cargando && (
          <SkeletonLista variante="tarjeta" cantidad={3} />
        )}

        {!cargando && busquedaRealizada && resultados.length === 0 && (
          <View style={styles.vacio}>
            <MaterialCommunityIcons name="bus-alert" size={38} color={Colores.primario} />
            <Text style={styles.vacioTitulo}>No encontramos rutas</Text>
            <Text style={styles.vacioTexto}>
              {ubicacion
                ? `No hay rutas registradas dentro de ${
                    RADIO_BUSQUEDA_METROS / 1000
                  } km de tu ubicación real.`
                : `No hay recorridos configurados entre ${origen} y ${destino}. Prueba con otro barrio o con la Universidad del Pacífico.`}
            </Text>
          </View>
        )}

        {!cargando &&
          resultados.map((ruta) => (
            <View key={ruta.id} style={styles.tarjetaResultado}>
              <Text style={styles.nombreRuta}>
                {ruta.nombre ?? 'Ruta disponible'}
              </Text>

              <Text style={styles.dato}>
                Origen: {ruta.origen?.nombre ?? 'No disponible'}
              </Text>
              <Text style={styles.dato}>
                Destino: {ruta.destino?.nombre ?? 'No disponible'}
              </Text>
              {ruta.paradas && ruta.paradas.length > 0 ? (
                <Text style={styles.dato}>
                  Paradas: {ruta.paradas.join(' · ')}
                </Text>
              ) : null}

              {!!ruta.descripcion && (
                <Text style={styles.dato}>Descripción: {ruta.descripcion}</Text>
              )}
              {ruta.distanciaKm != null && (
                <Text style={styles.dato}>Distancia: {ruta.distanciaKm} km</Text>
              )}
              {ruta.distanciaMetros != null && (
                <Text style={styles.dato}>
                  Cerca de ti: {ruta.distanciaMetros} m
                </Text>
              )}
              {ruta.tiempoEstimadoMinutos != null && (
                <Text style={styles.dato}>
                  Tiempo estimado: {ruta.tiempoEstimadoMinutos} minutos
                </Text>
              )}
              {ruta.costo != null && (
                <Text style={styles.dato}>Costo: ${ruta.costo}</Text>
              )}

              <Pressable
                style={styles.boton}
                onPress={() =>
                  router.push(
                    `/crear-viaje?rutaId=${ruta.id}` as Parameters<
                      typeof router.push
                    >[0],
                  )
                }>
                <Text style={styles.textoBoton}>Solicitar este viaje</Text>
              </Pressable>

              <View style={styles.separador} />
              <Text style={styles.subtitulo}>Horarios disponibles</Text>

              {ruta.horarios && ruta.horarios.length > 0 ? (
                <View style={styles.tarjetaHorario}>
                  {ruta.horarios.map((hora, indice) => (
                    <Text key={`${hora}-${indice}`} style={styles.dato}>
                      Salida {indice + 1}: {hora}
                    </Text>
                  ))}
                </View>
              ) : (
                <Text style={styles.vacioTexto}>
                  No hay horarios registrados para esta ruta.
                </Text>
              )}
            </View>
          ))}
      </ScrollView>

      <ConfirmModal
        visible={pedirAjustes}
        titulo="Permiso de ubicación bloqueado"
        mensaje="Actívalo desde los ajustes del teléfono para buscar rutas cercanas."
        textoCerrar="Ahora no"
        textoConfirmar="Abrir ajustes"
        onCerrar={() => setPedirAjustes(false)}
        onConfirmar={() => {
          setPedirAjustes(false);
          void Linking.openSettings();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  error: {
    color: Colores.error,
    fontSize: Tipografia.ayuda,
    marginTop: Espacios.xs,
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contenido: {
    padding: 24,
    paddingTop: 45,
    paddingBottom: 35,
  },
  accesos: {
    flexDirection: 'row',
    gap: Espacios.sm,
  },
  acceso: {
    flex: 1,
    paddingVertical: Espacios.md,
    borderRadius: Radios.medio,
    backgroundColor: Colores.primarioSuave,
    alignItems: 'center',
  },
  accesoPresionado: {
    opacity: 0.8,
  },
  accesoTexto: {
    color: Colores.primario,
    fontSize: Tipografia.etiqueta,
    fontWeight: '700',
  },
  tarjeta: {
    marginTop: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
  },
  etiqueta: {
    color: '#202936',
    fontWeight: '700',
    marginBottom: 9,
    marginTop: 8,
  },
  selector: {
    marginBottom: 12,
  },
  opcion: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#087A35',
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  opcionSeleccionada: {
    backgroundColor: '#FFD900',
    borderColor: '#E6C200',
  },
  opcionTexto: {
    color: '#1F2937',
    fontSize: 13,
    fontWeight: '700',
  },
  opcionTextoSeleccionado: {
    color: '#111827',
  },
  boton: {
    height: 50,
    backgroundColor: '#087A35',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  botonPresionado: {
    backgroundColor: '#065F28',
  },
  botonDeshabilitado: {
    opacity: 0.7,
  },
  textoBoton: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  botonSecundario: {
    height: 46,
    borderWidth: 1,
    borderColor: '#FFD900',
    backgroundColor: '#FFF9CC',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  textoBotonSecundario: {
    color: '#1F2937',
    fontSize: 14,
    fontWeight: '800',
  },
  resultados: {
    color: '#202936',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 32,
    marginBottom: 15,
  },
  vacio: {
    alignItems: 'center',
    padding: 25,
    marginTop: 5,
    backgroundColor: '#E6F4EC',
    borderRadius: 15,
  },
  vacioTitulo: {
    color: '#087A35',
    fontWeight: '800',
    fontSize: 16,
    marginTop: 12,
  },
  vacioTexto: {
    color: '#687385',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },
  tarjetaResultado: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 15,
    padding: 18,
    marginBottom: 18,
    backgroundColor: '#FFFFFF',
  },
  nombreRuta: {
    color: '#087A35',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  dato: {
    color: '#374151',
    fontSize: 14,
    marginBottom: 8,
  },
  separador: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 14,
  },
  subtitulo: {
    color: '#202936',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  tarjetaHorario: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 14,
    marginBottom: 4,
  },
});
