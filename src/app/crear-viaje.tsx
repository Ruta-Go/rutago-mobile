import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { Input, SkeletonLista, useToast } from '@/components/ui';
import { Colores, Tipografia } from '@/constants/tema';
import { volverSeguro } from '@/utils/navegacion';

import { etiquetaRuta, listarHorariosPorRuta, listarRutas } from '@/services/catalogos';
import { useAccionesViaje } from '@/hooks/useAccionesViaje';
import type { Horario, Ruta } from '@/types/rutago';
import { mensajeDeError } from '@/utils/mensajes';

export default function CrearViajeScreen() {
  const params = useLocalSearchParams<{ rutaId?: string }>();
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [rutaId, setRutaId] = useState<number | null>(
    params.rutaId ? Number(params.rutaId) : null,
  );
  const [horarioId, setHorarioId] = useState<number | null>(null);
  const [precio, setPrecio] = useState('');
  const [cargando, setCargando] = useState(true);
  const [errores, setErrores] = useState<{ seleccion?: string; precio?: string }>({});
  const { crear } = useAccionesViaje();
  const { mostrar } = useToast();
  const guardando = crear.isPending;

  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      try {
        const lista = await listarRutas();
        if (!activo) return;
        setRutas(lista);
        if (params.rutaId && !lista.some((ruta) => ruta.id === Number(params.rutaId))) {
          mostrar('La ruta indicada ya no está disponible.', { tipo: 'advertencia' });
          setRutaId(null);
        }
      } catch (error) {
        const mensaje = mensajeDeError(error, 'No se pudieron cargar las rutas.');
        console.warn('Error al cargar rutas:', mensaje);
        mostrar(mensaje, { tipo: 'error' });
      } finally {
        if (activo) setCargando(false);
      }
    };
    void cargar();
    return () => {
      activo = false;
    };
  }, [mostrar, params.rutaId]);

  const seleccionarRuta = (id: number) => {
    setRutaId(id);
    setHorarios([]);
    setHorarioId(null);
    setErrores((anteriores) => ({ ...anteriores, seleccion: undefined }));
  };

  useEffect(() => {
    let activo = true;
    if (rutaId == null) return () => {
      activo = false;
    };

    const cargar = async () => {
      try {
        const lista = await listarHorariosPorRuta(rutaId);
        if (activo) setHorarios(lista);
      } catch (error) {
        const mensaje = mensajeDeError(error, 'No se pudieron cargar los horarios.');
        console.warn('Error al cargar horarios:', mensaje);
        mostrar(mensaje, { tipo: 'error' });
      }
    };
    void cargar();
    return () => {
      activo = false;
    };
  }, [mostrar, rutaId]);

  const enviar = useCallback(async () => {
    const precioNumero = precio.trim() ? Number(precio) : undefined;
    const encontrados: { seleccion?: string; precio?: string } = {};
    if (rutaId == null || horarioId == null) {
      encontrados.seleccion = 'Selecciona una ruta y un horario.';
    }
    if (precioNumero !== undefined && (!Number.isFinite(precioNumero) || precioNumero <= 0)) {
      encontrados.precio = 'Ingresa un precio positivo o deja el campo vacío.';
    }
    setErrores(encontrados);
    if (rutaId == null || horarioId == null || encontrados.precio) return;

    try {
      const mensaje =
        (await crear.mutateAsync({
          rutaId,
          horarioId,
          ...(precioNumero !== undefined ? { precioEstimado: precioNumero } : {}),
        })) ?? 'Tu solicitud fue registrada.';
      mostrar(mensaje, { tipo: 'exito' });
      router.replace('/pasajero/viajes');
    } catch (error) {
      mostrar(mensajeDeError(error, 'No se pudo solicitar el viaje.'), { tipo: 'error' });
    }
  }, [crear, horarioId, mostrar, precio, rutaId]);

  const rutaSeleccionada = rutas.find((ruta) => ruta.id === rutaId);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled">
        <Pressable style={styles.volver} onPress={() => volverSeguro()}>
          <MaterialCommunityIcons name="arrow-left" size={18} color={Colores.primario} />
          <Text style={styles.volverTexto}>Volver</Text>
        </Pressable>

        <Text style={styles.marca}>RUTA GO</Text>
        <Text style={styles.titulo}>Solicitar viaje</Text>
        <Text style={styles.descripcion}>
          Elige una ruta y un horario reales del sistema.
        </Text>

        {cargando ? (
          <SkeletonLista variante="lista" cantidad={3} separacion={28} />
        ) : (
          <>
            <Text style={styles.subtitulo}>1. Ruta</Text>
            {rutas.length === 0 ? (
              <Text style={styles.vacio}>
                No hay rutas registradas. Un administrador debe crearlas primero.
              </Text>
            ) : (
              rutas.map((ruta) => (
                <Pressable
                  key={ruta.id}
                  style={[
                    styles.opcion,
                    rutaId === ruta.id && styles.opcionSeleccionada,
                  ]}
                  onPress={() => seleccionarRuta(ruta.id)}>
                  <Text
                    style={[
                      styles.opcionTexto,
                      rutaId === ruta.id && styles.opcionTextoSeleccionada,
                    ]}>
                    {etiquetaRuta(ruta)}
                  </Text>
                </Pressable>
              ))
            )}

            <Text style={styles.subtitulo}>2. Horario</Text>
            {rutaId == null ? (
              <Text style={styles.vacio}>Selecciona primero una ruta.</Text>
            ) : horarios.length === 0 ? (
              <Text style={styles.vacio}>
                Esta ruta no tiene horarios registrados.
              </Text>
            ) : (
              horarios.map((horario) => (
                <Pressable
                  key={horario.id}
                  style={[
                    styles.opcion,
                    horarioId === horario.id && styles.opcionSeleccionada,
                  ]}
                  onPress={() => {
                    setHorarioId(horario.id);
                    setErrores((anteriores) => ({ ...anteriores, seleccion: undefined }));
                  }}>
                  <Text
                    style={[
                      styles.opcionTexto,
                      horarioId === horario.id && styles.opcionTextoSeleccionada,
                    ]}>
                    Salida {horario.horaSalida ?? 'sin hora'}
                    {horario.frecuenciaMinutos != null
                      ? ` · cada ${horario.frecuenciaMinutos} min`
                      : ''}
                  </Text>
                </Pressable>
              ))
            )}
            {errores.seleccion ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {errores.seleccion}
              </Text>
            ) : null}

            <Text style={styles.subtitulo}>3. Precio estimado (opcional)</Text>
            <Input
              accessibilityLabel="Precio estimado"
              placeholder="Ej. 8500"
              value={precio}
              onChangeText={(valor) => {
                setPrecio(valor);
                if (errores.precio) setErrores((anteriores) => ({ ...anteriores, precio: undefined }));
              }}
              error={errores.precio}
              keyboardType="decimal-pad"
            />

            {rutaSeleccionada != null && (
              <View style={styles.resumen}>
                <Text style={styles.resumenTitulo}>Resumen</Text>
                <Text style={styles.resumenTexto}>{etiquetaRuta(rutaSeleccionada)}</Text>
                <Text style={styles.resumenTexto}>
                  Horario: {horarios.find((h) => h.id === horarioId)?.horaSalida ?? 'sin seleccionar'}
                </Text>
              </View>
            )}

            <Pressable
              style={[styles.boton, guardando && styles.botonDeshabilitado]}
              onPress={() => void enviar()}
              disabled={guardando}>
              {guardando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.textoBoton}>Enviar solicitud</Text>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 65, paddingBottom: 40 },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginBottom: 22 },
  volverTexto: { color: '#087A35', fontSize: 15, fontWeight: '700' },
  marca: { color: '#087A35', fontSize: 22, fontWeight: '900', letterSpacing: 4 },
  titulo: { color: '#202936', fontSize: 27, fontWeight: '800', marginTop: 16 },
  descripcion: { color: '#687385', fontSize: 14, marginTop: 8, lineHeight: 20 },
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
  opcionTexto: { color: '#374151', fontSize: 14 },
  opcionTextoSeleccionada: { color: '#065F33', fontWeight: '700' },
  error: { color: Colores.error, fontSize: Tipografia.ayuda, marginTop: 8 },
  vacio: { color: '#687385', fontSize: 14, lineHeight: 20 },
  resumen: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 14,
    marginTop: 24,
  },
  resumenTitulo: { color: '#202936', fontWeight: '800', marginBottom: 8 },
  resumenTexto: { color: '#374151', fontSize: 14, marginBottom: 5 },
  boton: {
    backgroundColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 26,
  },
  botonDeshabilitado: { opacity: 0.7 },
  textoBoton: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
