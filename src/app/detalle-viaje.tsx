import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';

import { ConfirmModal, SkeletonLista, useToast } from '@/components/ui';
import { ROLES } from '@/constants/roles';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import { useAccionesViaje } from '@/hooks/useAccionesViaje';
import { useSesion } from '@/hooks/useSesion';
import { useUnirseViaje } from '@/hooks/useUnirseViaje';
import { useDetalleViaje } from '@/hooks/useViajes';
import { useUnionesStore } from '@/store/unionesStore';
import type { UsuarioResumen, Viaje } from '@/types/rutago';
import { volverSeguro } from '@/utils/navegacion';
import {
  ESTADO_VIAJE,
  etiquetaEstado,
  idEstado,
  puedeSalir,
  salirCancelaSolicitud,
  sePuedeUnir,
} from '@/utils/viajes';
import { mensajeDeError } from '@/utils/mensajes';

function nombrePersona(persona?: UsuarioResumen): string | null {
  const nombre = [persona?.nombres, persona?.apellidos].filter(Boolean).join(' ');
  return nombre || null;
}

function horaCorta(valor?: string): string | null {
  if (!valor) return null;
  const [horas, minutos] = valor.split(':');
  return horas && minutos ? `${horas}:${minutos}` : valor;
}

function precioLegible(valor?: number | null): string | null {
  if (valor == null || !Number.isFinite(Number(valor))) return null;
  return `$ ${Number(valor).toLocaleString('es-CO', { maximumFractionDigits: 0 })}`;
}

function textoRuta(viaje: Viaje): string | null {
  const nombre = viaje.ruta?.nombre;
  const origen = viaje.ruta?.origen?.nombre;
  const destino = viaje.ruta?.destino?.nombre;
  const trayecto = origen && destino ? `${origen} → ${destino}` : null;
  if (nombre && trayecto) return `${nombre} · ${trayecto}`;
  return nombre ?? trayecto;
}

function Campo({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={styles.campo}>
      <Text style={styles.etiqueta}>{etiqueta.toUpperCase()}</Text>
      <Text style={styles.valor}>{valor}</Text>
    </View>
  );
}

export default function DetalleViajeScreen() {
  const params = useLocalSearchParams<{ viajeId?: string }>();
  const viajeId = Number(params.viajeId);
  const { usuario } = useSesion();
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);

  const consulta = useDetalleViaje(viajeId);
  const { viaje, cargando, refrescando, refrescar } = consulta;
  const idValido = Number.isInteger(viajeId) && viajeId > 0;
  const error = !idValido
    ? 'No se indicó un viaje válido.'
    : consulta.error
      ? mensajeDeError(consulta.error)
      : null;
  const { cambiarEstado, bajarse } = useAccionesViaje();
  const cancelando = cambiarEstado.isPending;
  const saliendo = bajarse.isPending;
  const { mostrar } = useToast();
  const [confirmar, setConfirmar] = useState<'cancelar' | 'unirse' | 'salir' | null>(null);

  const estado = viaje ? idEstado(viaje) : null;
  const puedeCancelar =
    rolId === ROLES.CONDUCTOR &&
    estado != null &&
    estado <= ESTADO_VIAJE.EN_CURSO;
  const viajeActivo =
    estado === ESTADO_VIAJE.ACEPTADO || estado === ESTADO_VIAJE.EN_CURSO;

  const cancelar = () => {
    if (viaje) setConfirmar('cancelar');
  };

  const cancelarConfirmado = async () => {
    if (!viaje) return;
    try {
      const mensaje = await cambiarEstado.mutateAsync({
        viajeId: viaje.id,
        accion: 'cancelar',
      });
      mostrar(mensaje ?? 'Viaje cancelado.', { tipo: 'exito' });
    } catch (err) {
      mostrar(mensajeDeError(err), { tipo: 'error' });
    } finally {
      setConfirmar(null);
    }
  };

  const capacidad = viaje?.vehiculo?.capacidadPasajeros;
  const ocupados = viaje?.pasajeros?.length ?? 0;

  const union = useUnionesStore((s) => (viaje ? s.uniones[viaje.id] : undefined));
  const { mutate: unirse, isPending: uniendose } = useUnirseViaje({
    onExito: (resultado) => {
      mostrar(
        resultado.offline ? `Guardado sin conexión: ${resultado.mensaje}` : resultado.mensaje,
        { tipo: resultado.offline ? 'info' : 'exito' },
      );
    },
    onFallo: (mensaje) => {
      mostrar(`No se pudo unir al viaje: ${mensaje}`, { tipo: 'error' });
      void refrescar();
    },
  });

  const yaEsPasajero = Boolean(
    usuario?.id != null &&
      viaje?.pasajeros?.some(
        (pasajero) => String(pasajero.usuarioId ?? pasajero.id) === String(usuario.id),
      ),
  );
  const esPasajero = rolId === ROLES.PASAJERO;
  const sinCupo =
    estado === ESTADO_VIAJE.ACEPTADO && capacidad != null && ocupados >= capacidad;
  const unionEnProceso = union?.estado === 'enviando' || union?.estado === 'pendiente';
  const puedeUnirse = esPasajero && viaje != null && sePuedeUnir(viaje) && !yaEsPasajero;
  const puedeSalirDelViaje = esPasajero && viaje != null && yaEsPasajero && puedeSalir(viaje);

  const salirConfirmado = async () => {
    if (!viaje) return;
    try {
      const mensaje = await bajarse.mutateAsync(viaje.id);
      mostrar(mensaje ?? 'Saliste del viaje.', { tipo: 'exito' });
      void refrescar();
    } catch (err) {
      mostrar(mensajeDeError(err), { tipo: 'error' });
    } finally {
      setConfirmar(null);
    }
  };

  const confirmarUnion = () => {
    if (!viaje || uniendose || unionEnProceso) return;
    setConfirmar('unirse');
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.encabezado}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={12}
          onPress={() => volverSeguro('/notificaciones')}>
          <Text style={styles.atras}>‹</Text>
        </Pressable>
        <Text style={styles.titulo}>
          {Number.isInteger(viajeId) && viajeId > 0 ? `Viaje #${viajeId}` : 'Viaje'}
        </Text>
      </View>

      <ScrollView
        style={styles.contenedor}
        contentContainerStyle={styles.contenido}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => void refrescar()}
            colors={['#087A35']}
          />
        }>
        {cargando && (
          <SkeletonLista variante="detalle" cantidad={1} />
        )}

        {!cargando && error && !viaje && (
          <View style={styles.aviso}>
            <Text style={styles.avisoError}>{error}</Text>
          </View>
        )}

        {!cargando && viaje && (
          <>
            <Text style={styles.chip}>{etiquetaEstado(viaje)}</Text>

            <Campo etiqueta="Ruta" valor={textoRuta(viaje) ?? 'Sin ruta'} />
            <Campo
              etiqueta="Salida"
              valor={horaCorta(viaje.horario?.horaSalida) ?? 'Sin horario'}
            />
            <Campo
              etiqueta="Conductor"
              valor={nombrePersona(viaje.conductor) ?? 'Sin conductor asignado'}
            />
            <Campo
              etiqueta="Vehículo"
              valor={viaje.vehiculo?.placa ?? 'Sin vehículo asignado'}
            />
            <Campo
              etiqueta="Pasajeros"
              valor={capacidad ? `${ocupados} de ${capacidad}` : String(ocupados)}
            />
            <Campo
              etiqueta="Precio"
              valor={precioLegible(viaje.precioEstimado) ?? 'Por definir'}
            />

            <View style={[styles.estadoViaje, viajeActivo && styles.estadoActivo]}>
              <View style={[styles.punto, viajeActivo && styles.puntoActivo]} />
              <Text style={[styles.estadoViajeTexto, viajeActivo && styles.estadoActivoTexto]}>
                {estado === ESTADO_VIAJE.EN_CURSO
                  ? 'Viaje en curso · ubicación en vivo en Mis viajes'
                  : estado === ESTADO_VIAJE.ACEPTADO
                    ? 'Conductor asignado · esperando la salida'
                    : etiquetaEstado(viaje)}
              </Text>
            </View>

            {puedeUnirse && (
              <Pressable
                testID="boton-unirse"
                accessibilityRole="button"
                accessibilityState={{ disabled: uniendose || unionEnProceso, busy: uniendose }}
                style={[
                  styles.botonUnirse,
                  (uniendose || unionEnProceso) && styles.botonDeshabilitado,
                ]}
                disabled={uniendose || unionEnProceso}
                onPress={confirmarUnion}>
                {uniendose ? (
                  <ActivityIndicator size="small" color={Colores.blanco} />
                ) : (
                  <Text style={styles.textoUnirse}>
                    {union?.estado === 'pendiente'
                      ? 'Solicitud guardada · se enviará con conexión'
                      : 'Unirse al viaje'}
                  </Text>
                )}
              </Pressable>
            )}

            {esPasajero && !yaEsPasajero && sinCupo && (
              <Text style={styles.avisoCupo}>Este viaje ya no tiene cupos disponibles.</Text>
            )}

            {puedeSalirDelViaje && (
              <Pressable
                testID="boton-salir"
                accessibilityRole="button"
                style={[styles.botonCancelar, saliendo && styles.botonDeshabilitado]}
                disabled={saliendo}
                onPress={() => setConfirmar('salir')}>
                {saliendo ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.textoCancelar}>Salir del viaje</Text>
                )}
              </Pressable>
            )}

            {puedeCancelar && (
              <Pressable
                style={[styles.botonCancelar, cancelando && styles.botonDeshabilitado]}
                disabled={cancelando}
                onPress={cancelar}>
                {cancelando ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.textoCancelar}>Cancelar viaje</Text>
                )}
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      <ConfirmModal
        visible={confirmar === 'cancelar'}
        titulo="¿Cancelar el viaje?"
        mensaje="Esta acción no se puede deshacer."
        textoCerrar="Conservar"
        textoConfirmar="Cancelar viaje"
        varianteConfirmar="peligro"
        cargando={cancelando}
        onCerrar={() => setConfirmar(null)}
        onConfirmar={() => void cancelarConfirmado()}
      />
      <ConfirmModal
        visible={confirmar === 'salir'}
        titulo="Salir del viaje"
        mensaje={
          viaje && salirCancelaSolicitud(viaje)
            ? `Eres el único pasajero del viaje #${viaje.id}: al salir se cancelará la solicitud.`
            : 'Los demás pasajeros seguirán en el viaje.'
        }
        textoCerrar="Volver"
        textoConfirmar="Salir del viaje"
        varianteConfirmar="peligro"
        cargando={saliendo}
        onCerrar={() => setConfirmar(null)}
        onConfirmar={() => void salirConfirmado()}
      />
      <ConfirmModal
        visible={confirmar === 'unirse'}
        titulo="¿Te unes a este viaje?"
        mensaje={viaje ? `Viaje #${viaje.id}. Ocuparás un cupo del vehículo.` : undefined}
        textoConfirmar="Unirme"
        onCerrar={() => setConfirmar(null)}
        onConfirmar={() => {
          setConfirmar(null);
          if (viaje) unirse(viaje);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 28,
    backgroundColor: '#FFFFFF',
  },
  atras: { fontSize: 30, lineHeight: 30, color: '#1F2937' },
  titulo: { fontSize: 20, fontWeight: '800', color: '#1F2937' },
  contenedor: { flex: 1, backgroundColor: '#F3F4F6' },
  contenido: { padding: 20, paddingBottom: 32 },
  aviso: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 16,
  },
  avisoError: { color: '#DC2626', fontSize: 14 },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: '#E7F4EC',
    color: '#087A35',
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 14,
    overflow: 'hidden',
  },
  campo: { marginBottom: 14 },
  etiqueta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  valor: { fontSize: 15, color: '#1F2937', marginTop: 3 },
  estadoViaje: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    padding: 14,
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  estadoActivo: { backgroundColor: '#E7F4EC', borderColor: '#CBE7D5' },
  punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#9CA3AF' },
  puntoActivo: { backgroundColor: '#087A35' },
  estadoViajeTexto: { fontSize: 13, color: '#374151', flex: 1 },
  estadoActivoTexto: { color: '#065F28' },
  botonCancelar: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  botonDeshabilitado: { opacity: 0.6 },
  botonUnirse: {
    backgroundColor: Colores.primario,
    borderRadius: Radios.medio,
    paddingVertical: Espacios.md,
    paddingHorizontal: Espacios.lg,
    alignItems: 'center',
    marginTop: Espacios.xl,
  },
  textoUnirse: {
    color: Colores.blanco,
    fontSize: Tipografia.cuerpo,
    fontWeight: '700',
    textAlign: 'center',
  },
  avisoCupo: {
    color: Colores.textoSecundario,
    fontSize: Tipografia.etiqueta,
    textAlign: 'center',
    marginTop: Espacios.xl,
  },
  textoCancelar: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
