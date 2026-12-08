import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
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
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { MapaIntegrado, type PuntoMapa } from '@/components/mapa/MapaIntegrado';
import { ConfirmModal, SkeletonLista, useToast } from '@/components/ui';
import { ROLES } from '@/constants/roles';
import { Colores } from '@/constants/tema';
import { useAccionesViaje } from '@/hooks/useAccionesViaje';
import { useRealtime, type EventoTiempoReal } from '@/hooks/useRealtime';
import { useSesion } from '@/hooks/useSesion';
import { useMisViajes } from '@/hooks/useViajes';
import { obtenerUbicacionVehiculo } from '@/services/vehiculos';
import type { AccionViaje } from '@/services/viajes';
import type { Viaje } from '@/types/rutago';
import {
  ESTADO_VIAJE,
  puedeSalir,
  salirCancelaSolicitud,
  fechaLegible,
  idEstado,
  nombreEstado,
  tituloRuta,
  trazoDeRuta,
} from '@/utils/viajes';
import { mensajeDeError } from '@/utils/mensajes';

type AccionConfirmable = AccionViaje | 'bajarse';

type TextosConfirmar = {
  textoCerrar: string;
  textoConfirmar: string;
  destructiva: boolean;
};

type Confirmacion = TextosConfirmar & {
  viaje: Viaje;
  accion: AccionConfirmable;
  titulo: string;
  pregunta: string;
};

/** Botones de la "Ventana de confirmación" del Figma: solo cancelar va en rojo. */
const TEXTOS_CONFIRMAR: Record<AccionConfirmable, TextosConfirmar> = {
  iniciar: { textoCerrar: 'Volver', textoConfirmar: 'Iniciar', destructiva: false },
  finalizar: { textoCerrar: 'Volver', textoConfirmar: 'Finalizar', destructiva: false },
  cancelar: { textoCerrar: 'Conservar', textoConfirmar: 'Cancelar viaje', destructiva: true },
  bajarse: { textoCerrar: 'Volver', textoConfirmar: 'Salir del viaje', destructiva: true },
};

type UbicacionEnVivo = {
  viajeId?: number | null;
  vehiculoId?: number | null;
  latitud?: number | null;
  longitud?: number | null;
  velocidadActual?: number | null;
  ultimaActualizacion?: string;
  fecha?: string;
  origen?: 'rest' | 'websocket';
};

type Propiedades = {
  estados?: number[];
  cabecera?: ReactNode;
  vacioTitulo?: string;
  vacioTexto?: string;
};

export default function ListaMisViajes({
  estados,
  cabecera,
  vacioTitulo = 'Todavía no tienes viajes',
  vacioTexto = 'Cuando solicites o te asignen un viaje, aparecerá aquí con su estado real.',
}: Propiedades) {
  const { usuario } = useSesion();
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);
  const { viajes, cargando, refrescando, error, refrescar } = useMisViajes();
  const acciones = useAccionesViaje();
  const [ubicaciones, setUbicaciones] = useState<Record<number, UbicacionEnVivo>>(
    {},
  );
  const [accionEnCurso, setAccionEnCurso] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const { mostrar } = useToast();

  const cargarUbicaciones = useCallback(async (lista: Viaje[]) => {
    const activos = lista.filter((viaje) => {
      const id = idEstado(viaje);
      return (
        (id === ESTADO_VIAJE.ACEPTADO || id === ESTADO_VIAJE.EN_CURSO) &&
        Boolean(viaje.vehiculo?.id)
      );
    });

    if (activos.length === 0) {
      setUbicaciones({});
      return;
    }

    const resultados = await Promise.all(
      activos.map(async (viaje) => {
        const vehiculoId = viaje.vehiculo?.id;
        if (!vehiculoId) return null;
        try {
          const ubicacion = await obtenerUbicacionVehiculo(vehiculoId);
          return {
            ...(ubicacion as UbicacionEnVivo),
            origen: 'rest' as const,
          };
        } catch (error) {
          console.warn(`[ubicación] viaje ${viaje.id}:`, mensajeDeError(error));
          return null;
        }
      }),
    );

    const datos: Record<number, UbicacionEnVivo> = {};
    resultados.forEach((resultado, indice) => {
      if (resultado) datos[activos[indice].id] = resultado;
    });
    setUbicaciones(datos);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => cargarUbicaciones(viajes));
  }, [cargarUbicaciones, viajes]);

  useEffect(() => {
    if (error) mostrar(mensajeDeError(error), { tipo: 'error' });
  }, [error, mostrar]);

  const manejarUbicacion = useCallback((evento: EventoTiempoReal) => {
    if (evento.tipo !== 'ubicacion' || !evento.payload) return;
    const dato = evento.payload as unknown as UbicacionEnVivo;
    if (!dato.viajeId) return;
    const viajeId = Number(dato.viajeId);
    setUbicaciones((actuales) => ({
      ...actuales,
      [viajeId]: {
        ...actuales[viajeId],
        ...dato,
        fecha: evento.fecha,
        origen: 'websocket' as const,
      },
    }));
  }, []);

  const salasViaje = useMemo(
    () =>
      viajes
        .filter((viaje) => {
          const id = idEstado(viaje);
          return id === ESTADO_VIAJE.ACEPTADO || id === ESTADO_VIAJE.EN_CURSO;
        })
        .map((viaje) => `viaje:${viaje.id}`),
    [viajes],
  );

  useRealtime(manejarUbicacion, salasViaje);

  const ejecutarAccion = (
    viaje: Viaje,
    endpoint: AccionViaje,
    titulo: string,
    pregunta: string,
  ) => {
    setConfirmacion({ viaje, accion: endpoint, titulo, pregunta, ...TEXTOS_CONFIRMAR[endpoint] });
  };

  const bajarse = (viaje: Viaje) => {
    setConfirmacion({
      viaje,
      accion: 'bajarse',
      titulo: 'Salir del viaje',
      pregunta: salirCancelaSolicitud(viaje)
        ? `Eres el único pasajero del viaje #${viaje.id}: al salir se cancelará la solicitud.`
        : `¿Quieres salir del viaje #${viaje.id}? Los demás pasajeros seguirán en él.`,
      ...TEXTOS_CONFIRMAR.bajarse,
    });
  };

  const confirmarAccion = async () => {
    if (!confirmacion || accionEnCurso) return;
    const { viaje, accion } = confirmacion;
    setAccionEnCurso(`${viaje.id}-${accion}`);
    try {
      const mensaje =
        accion === 'bajarse'
          ? await acciones.bajarse.mutateAsync(viaje.id)
          : await acciones.cambiarEstado.mutateAsync({ viajeId: viaje.id, accion });
      mostrar(mensaje ?? (accion === 'bajarse' ? 'Saliste del viaje.' : 'Viaje actualizado.'), {
        tipo: 'exito',
      });
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    } finally {
      setAccionEnCurso(null);
      setConfirmacion(null);
    }
  };

  const estado = (viaje: Viaje) => idEstado(viaje);
  const visibles = estados
    ? viajes.filter((viaje) => estados.includes(idEstado(viaje) ?? -1))
    : viajes;

  return (
    <>
      <ScrollView
        testID="lista-mis-viajes"
        style={styles.container}
        contentContainerStyle={styles.contenido}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => void Promise.all([refrescar(), cargarUbicaciones(viajes)])}
            colors={['#087A35']}
          />
        }>
        {cabecera}

        {cargando && (
          <SkeletonLista variante="tarjeta" cantidad={3} />
        )}

        {!cargando && visibles.length === 0 && (
          <View style={styles.vacio}>
            <MaterialCommunityIcons name="car-off" size={38} color={Colores.primario} />
            <Text style={styles.vacioTitulo}>{vacioTitulo}</Text>
            <Text style={styles.vacioTexto}>{vacioTexto}</Text>
          </View>
        )}

        {!cargando &&
          visibles.map((viaje) => {
            const id = estado(viaje);
            const ubicacion = ubicaciones[viaje.id];
            const latitud = ubicacion?.latitud ?? viaje.vehiculo?.latitud;
            const longitud = ubicacion?.longitud ?? viaje.vehiculo?.longitud;
            const viajeActivo =
              id === ESTADO_VIAJE.ACEPTADO || id === ESTADO_VIAJE.EN_CURSO;
            const puntosMapa: PuntoMapa[] =
              latitud != null && longitud != null
                ? [
                    {
                      latitud: Number(latitud),
                      longitud: Number(longitud),
                      etiqueta: viaje.vehiculo?.placa
                        ? `Vehículo ${viaje.vehiculo.placa}`
                        : 'Vehículo del viaje',
                      tipo: 'vehiculo',
                    },
                  ]
                : [];
            const trazo = trazoDeRuta(viaje.ruta?.rutaGeometria);
            return (
              <View key={viaje.id} style={styles.tarjeta}>
                <View style={styles.cabecera}>
                  <Text style={styles.nombreRuta}>{tituloRuta(viaje)}</Text>
                  <Text style={styles.estadoChip}>{nombreEstado(viaje)}</Text>
                </View>

                <Text style={styles.dato}>Viaje #{viaje.id}</Text>
                <Text style={styles.dato}>
                  Horario: {viaje.horario?.horaSalida ?? 'No disponible'}
                </Text>
                <Text style={styles.dato}>
                  Fecha: {fechaLegible(viaje.createdAt)}
                </Text>
                {viaje.vehiculo?.placa ? (
                  <Text style={styles.dato}>Vehículo: {viaje.vehiculo.placa}</Text>
                ) : null}
                {viaje.conductor?.nombres ? (
                  <Text style={styles.dato}>
                    Conductor: {viaje.conductor.nombres} {viaje.conductor.apellidos ?? ''}
                  </Text>
                ) : null}
                {viaje.precioEstimado != null ? (
                  <Text style={styles.dato}>Precio estimado: ${viaje.precioEstimado}</Text>
                ) : null}

                {viajeActivo ? (
                  <View style={styles.ubicacion}>
                    <View style={styles.ubicacionCabecera}>
                      <MaterialCommunityIcons
                        name="map-marker"
                        size={16}
                        color={Colores.primario}
                      />
                      <Text style={styles.ubicacionTitulo}>
                        {ubicacion?.origen === 'websocket'
                          ? 'Ubicación en vivo'
                          : 'Última ubicación reportada'}
                      </Text>
                    </View>
                    {latitud != null && longitud != null ? (
                      <>
                        <Text style={styles.ubicacionDato}>
                          Latitud: {Number(latitud).toFixed(5)}
                        </Text>
                        <Text style={styles.ubicacionDato}>
                          Longitud: {Number(longitud).toFixed(5)}
                        </Text>
                        <Text style={styles.ubicacionDato}>
                          Actualizado:{' '}
                          {fechaLegible(
                            ubicacion?.fecha ??
                              ubicacion?.ultimaActualizacion ??
                              viaje.vehiculo?.ultimaActualizacion,
                          )}
                        </Text>
                        <MapaIntegrado
                          puntos={puntosMapa}
                          trazo={trazo}
                          inicio={viaje.ruta?.origen?.nombre}
                          fin={viaje.ruta?.destino?.nombre}
                          altura={220}
                        />
                      </>
                    ) : trazo.length > 0 ? (
                      <MapaIntegrado
                        trazo={trazo}
                        inicio={viaje.ruta?.origen?.nombre}
                        fin={viaje.ruta?.destino?.nombre}
                        altura={220}
                      />
                    ) : (
                      <>
                        <Text style={styles.ubicacionDato}>
                          El conductor todavía no ha reportado coordenadas.
                        </Text>
                        <MapaIntegrado altura={180} />
                      </>
                    )}
                  </View>
                ) : trazo.length > 0 ? (
                  <View style={styles.ubicacion}>
                    <MapaIntegrado
                      trazo={trazo}
                      inicio={viaje.ruta?.origen?.nombre}
                      fin={viaje.ruta?.destino?.nombre}
                      altura={220}
                    />
                  </View>
                ) : null}

                <View style={styles.acciones}>
                  <Pressable
                    testID={`detalle-${viaje.id}`}
                    style={styles.botonSecundario}
                    onPress={() =>
                      router.push({
                        pathname: '/detalle-viaje',
                        params: { viajeId: String(viaje.id) },
                      })
                    }>
                    <Text style={styles.textoBotonSecundario}>Ver detalle</Text>
                  </Pressable>

                  {rolId === ROLES.CONDUCTOR &&
                    (id === ESTADO_VIAJE.ACEPTADO ||
                      id === ESTADO_VIAJE.EN_CURSO) && (
                      <Pressable
                        style={styles.botonAccion}
                        onPress={() =>
                          router.push({
                            pathname: '/conductor/mapa',
                            params: { viajeId: String(viaje.id) },
                          })
                        }>
                        <Text style={styles.textoBoton}>Reportar GPS</Text>
                      </Pressable>
                    )}

                  {rolId === ROLES.CONDUCTOR && id === ESTADO_VIAJE.ACEPTADO && (
                    <Pressable
                      style={styles.botonAccion}
                      disabled={accionEnCurso !== null}
                      onPress={() =>
                        ejecutarAccion(
                          viaje,
                          'iniciar',
                          'Iniciar viaje',
                          '¿Confirmas que el viaje está iniciando?',
                        )
                      }>
                      {accionEnCurso === `${viaje.id}-iniciar` ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.textoBoton}>Iniciar</Text>
                      )}
                    </Pressable>
                  )}

                  {rolId === ROLES.CONDUCTOR && id === ESTADO_VIAJE.EN_CURSO && (
                    <Pressable
                      style={styles.botonAccion}
                      disabled={accionEnCurso !== null}
                      onPress={() =>
                        ejecutarAccion(
                          viaje,
                          'finalizar',
                          'Finalizar viaje',
                          '¿Confirmas que el viaje terminó?',
                        )
                      }>
                      {accionEnCurso === `${viaje.id}-finalizar` ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.textoBoton}>Finalizar</Text>
                      )}
                    </Pressable>
                  )}

                  {rolId === ROLES.CONDUCTOR &&
                    id != null &&
                    id <= ESTADO_VIAJE.EN_CURSO && (
                      <Pressable
                        style={styles.botonSecundario}
                        disabled={accionEnCurso !== null}
                        onPress={() =>
                          ejecutarAccion(
                            viaje,
                            'cancelar',
                            '¿Cancelar el viaje?',
                            'Esta acción no se puede deshacer.',
                          )
                        }>
                        {accionEnCurso === `${viaje.id}-cancelar` ? (
                          <ActivityIndicator size="small" color="#087A35" />
                        ) : (
                          <Text style={styles.textoBotonSecundario}>Cancelar</Text>
                        )}
                      </Pressable>
                    )}

                  {rolId === ROLES.PASAJERO && puedeSalir(viaje) && (
                      <Pressable
                        testID={`bajarse-${viaje.id}`}
                        style={styles.botonSecundario}
                        disabled={accionEnCurso !== null}
                        onPress={() => bajarse(viaje)}>
                        {accionEnCurso === `${viaje.id}-bajarse` ? (
                          <ActivityIndicator size="small" color={Colores.primario} />
                        ) : (
                          <Text style={styles.textoBotonSecundario}>Salir del viaje</Text>
                        )}
                      </Pressable>
                    )}
                </View>
              </View>
            );
          })}
      </ScrollView>

      <ConfirmModal
        visible={confirmacion != null}
        titulo={confirmacion?.titulo}
        mensaje={confirmacion?.pregunta}
        textoCerrar={confirmacion?.textoCerrar}
        textoConfirmar={confirmacion?.textoConfirmar}
        varianteConfirmar={confirmacion?.destructiva ? 'peligro' : 'primario'}
        cargando={accionEnCurso != null}
        onCerrar={() => setConfirmacion(null)}
        onConfirmar={() => void confirmarAccion()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 52 },
  vacio: {
    alignItems: 'center',
    padding: 25,
    marginTop: 28,
    backgroundColor: '#E6F4EC',
    borderRadius: 15,
  },
  ubicacionCabecera: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
  ubicacion: {
    backgroundColor: '#F3F8F5',
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
  },
  ubicacionTitulo: {
    color: '#087A35',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 6,
  },
  ubicacionDato: { color: '#374151', fontSize: 13, marginBottom: 4 },
  botonMapa: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#087A35',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 6,
  },
  textoBotonMapa: { color: '#087A35', fontSize: 13, fontWeight: '700' },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 },
  botonAccion: {
    backgroundColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 20,
    marginRight: 10,
    marginBottom: 8,
  },
  botonSecundario: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  textoBoton: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  textoBotonSecundario: { color: '#374151', fontSize: 14, fontWeight: '700' },
});
