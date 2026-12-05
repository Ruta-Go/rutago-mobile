import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';

import { SkeletonLista, useToast } from '@/components/ui';
import { Colores, Tipografia } from '@/constants/tema';
import { volverSeguro } from '@/utils/navegacion';

import { ROLES } from '@/constants/roles';
import { useSesion } from '@/hooks/useSesion';
import { crearNotificacion } from '@/services/notificaciones';
import { opcionesRemotas } from '@/services/recursos';
import { listarUsuarios } from '@/services/usuarios';
import {
  destinatariosDesdeUsuarios,
  filtrarDestinatarios,
  type Destinatario,
} from '@/utils/destinatarios';
import { mensajeDeError } from '@/utils/mensajes';

type Opcion = { id: number; etiqueta: string };

const TIPOS_NOTIFICACION = ['sistema', 'viaje', 'administracion'] as const;

export default function CrearNotificacionScreen() {
  const { usuario } = useSesion();
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);
  const [usuarios, setUsuarios] = useState<Destinatario[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [viajes, setViajes] = useState<Opcion[]>([]);
  const [usuarioId, setUsuarioId] = useState<number | null>(null);
  const [viajeId, setViajeId] = useState<number | null>(null);
  const [tipo, setTipo] = useState<string>(TIPOS_NOTIFICACION[0]);
  const [titulo, setTitulo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<{ destinatario?: string; titulo?: string; mensaje?: string }>(
    {},
  );
  const { mostrar } = useToast();

  const cargar = useCallback(async () => {
    try {
      const [listaUsuarios, listaViajes] = await Promise.all([
        listarUsuarios(),
        opcionesRemotas('/viajes', ['id']),
      ]);
      setUsuarios(destinatariosDesdeUsuarios(listaUsuarios));
      setViajes(listaViajes);
    } catch (error) {
      const texto = mensajeDeError(error, 'No se pudieron cargar los destinatarios.');
      console.warn('Error al cargar destinatarios:', texto);
      mostrar(texto, { tipo: 'error' });
    } finally {
      setCargando(false);
    }
  }, [mostrar]);

  useEffect(() => {
    if (rolId === ROLES.ADMINISTRADOR) void Promise.resolve().then(cargar);
  }, [cargar, rolId]);

  if (rolId !== ROLES.ADMINISTRADOR) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.container, styles.centro]}>
          <Text style={styles.titulo}>Acceso restringido</Text>
          <Text style={styles.descripcion}>
            Sólo un administrador puede enviar notificaciones internas.
          </Text>
          <Pressable style={styles.boton} onPress={() => volverSeguro()}>
            <Text style={styles.textoBoton}>Volver</Text>
          </Pressable>
        </View>
      </>
    );
  }

  const enviar = async () => {
    if (guardando) return;
    const tipoValido = (TIPOS_NOTIFICACION as readonly string[]).includes(tipo);
    const tituloValido = titulo.trim().length >= 2 && titulo.trim().length <= 150;
    const mensajeValido =
      mensaje.trim().length >= 2 && mensaje.trim().length <= 1000;
    const encontrados: typeof errores = {};
    if (usuarioId == null) encontrados.destinatario = 'Selecciona un usuario.';
    if (!tituloValido) encontrados.titulo = 'Escribe un título de 2 a 150 caracteres.';
    if (!mensajeValido) encontrados.mensaje = 'Escribe un mensaje de 2 a 1000 caracteres.';
    setErrores(encontrados);
    if (usuarioId == null || !tipoValido || !tituloValido || !mensajeValido) return;
    try {
      setGuardando(true);
      const creada = await crearNotificacion({
        usuarioId,
        tipo: tipo.trim(),
        titulo: titulo.trim(),
        mensaje: mensaje.trim(),
        ...(viajeId != null ? { viajeId } : {}),
      });
      mostrar(`Notificación enviada: ${creada?.titulo ?? titulo.trim()}`, { tipo: 'exito' });
      router.replace('/admin/panel');
    } catch (error) {
      mostrar(mensajeDeError(error, 'No se pudo crear la notificación.'), { tipo: 'error' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView style={styles.container} contentContainerStyle={styles.contenido}>
        <Pressable style={styles.volver} onPress={() => volverSeguro()}>
          <MaterialCommunityIcons name="arrow-left" size={18} color={Colores.primario} />
          <Text style={styles.volverTexto}>Volver</Text>
        </Pressable>

        <Text style={styles.marca}>RUTA GO</Text>
        <Text style={styles.titulo}>Enviar notificación</Text>
        <Text style={styles.descripcion}>
          La notificación se guarda en la base de datos y se difunde por WebSocket al
          usuario seleccionado.
        </Text>

        {cargando ? (
          <SkeletonLista variante="lista" cantidad={4} separacion={22} />
        ) : (
          <View style={styles.formulario}>
            <Text style={styles.etiqueta}>Usuario destinatario *</Text>
            <TextInput
              style={styles.input}
              value={busqueda}
              onChangeText={setBusqueda}
              placeholder="Buscar por correo o nombre"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              accessibilityLabel="Buscar destinatario"
            />
            <View style={styles.listaDestinatarios}>
              {filtrarDestinatarios(usuarios, busqueda).map((destinatario) => {
                const seleccionado = usuarioId === destinatario.id;
                return (
                  <Pressable
                    key={destinatario.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: seleccionado }}
                    style={[styles.destinatario, seleccionado && styles.opcionSeleccionada]}
                    onPress={() => {
                      setUsuarioId(destinatario.id);
                      setErrores((anteriores) => ({ ...anteriores, destinatario: undefined }));
                    }}>
                    <Text style={styles.correo}>{destinatario.correo}</Text>
                    {destinatario.nombre || destinatario.rol ? (
                      <Text style={styles.detalleDestinatario}>
                        {[destinatario.nombre, destinatario.rol].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
              {filtrarDestinatarios(usuarios, busqueda).length === 0 && (
                <Text style={styles.ayuda}>Ningún usuario coincide con la búsqueda.</Text>
              )}
            </View>
            {errores.destinatario ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {errores.destinatario}
              </Text>
            ) : null}

            <Text style={styles.etiqueta}>Viaje relacionado (opcional)</Text>
            <View style={styles.opciones}>
              <Pressable
                style={[styles.opcion, viajeId == null && styles.opcionSeleccionada]}
                onPress={() => setViajeId(null)}>
                <Text style={styles.textoOpcion}>Sin viaje</Text>
              </Pressable>
              {viajes.map((opcion) => (
                <Pressable
                  key={opcion.id}
                  style={[
                    styles.opcion,
                    viajeId === opcion.id && styles.opcionSeleccionada,
                  ]}
                  onPress={() => setViajeId(opcion.id)}>
                  <Text style={styles.textoOpcion}>{opcion.etiqueta}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.etiqueta}>Tipo *</Text>
            <View style={styles.opciones}>
              {TIPOS_NOTIFICACION.map((opcion) => (
                <Pressable
                  key={opcion}
                  style={[styles.opcion, tipo === opcion && styles.opcionSeleccionada]}
                  onPress={() => setTipo(opcion)}>
                  <Text
                    style={[
                      styles.textoOpcion,
                      tipo === opcion && styles.textoOpcionSeleccionado,
                    ]}>
                    {opcion}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.etiqueta}>Título *</Text>
            <TextInput
              style={styles.input}
              value={titulo}
              onChangeText={(valor) => {
                setTitulo(valor);
                setErrores((anteriores) => ({ ...anteriores, titulo: undefined }));
              }}
              maxLength={150}
            />
            {errores.titulo ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {errores.titulo}
              </Text>
            ) : null}

            <Text style={styles.etiqueta}>Mensaje *</Text>
            <TextInput
              style={[styles.input, styles.textoMultiple]}
              value={mensaje}
              onChangeText={(valor) => {
                setMensaje(valor);
                setErrores((anteriores) => ({ ...anteriores, mensaje: undefined }));
              }}
              multiline
              maxLength={1000}
            />
            {errores.mensaje ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {errores.mensaje}
              </Text>
            ) : null}

            <Pressable
              style={[styles.boton, guardando && styles.botonDeshabilitado]}
              onPress={() => void enviar()}
              disabled={guardando}>
              {guardando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.textoBoton}>Enviar notificación</Text>
              )}
            </Pressable>
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  error: { color: Colores.error, fontSize: Tipografia.ayuda, marginTop: 6 },
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 65, paddingBottom: 40 },
  centro: { justifyContent: 'center', padding: 30 },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginBottom: 22 },
  volverTexto: { color: '#087A35', fontSize: 15, fontWeight: '700' },
  marca: { color: '#087A35', fontSize: 22, fontWeight: '900', letterSpacing: 4 },
  titulo: { color: '#202936', fontSize: 27, fontWeight: '800', marginTop: 16 },
  descripcion: { color: '#687385', fontSize: 14, marginTop: 8, lineHeight: 20 },
  ayuda: { color: '#687385', marginTop: 12 },
  formulario: { marginTop: 22 },
  etiqueta: { color: '#374151', fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  opciones: { flexDirection: 'row', flexWrap: 'wrap' },
  opcion: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 7,
    marginBottom: 7,
  },
  opcionSeleccionada: { borderColor: '#087A35', backgroundColor: '#E6F4EC' },
  textoOpcion: { color: '#374151', fontSize: 13 },
  textoOpcionSeleccionado: { color: '#087A35', fontWeight: '800' },
  listaDestinatarios: { marginTop: 10, gap: 8 },
  destinatario: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  correo: { color: '#1F2937', fontSize: 14, fontWeight: '700' },
  detalleDestinatario: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#202936',
  },
  textoMultiple: { minHeight: 100, textAlignVertical: 'top' },
  boton: {
    backgroundColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  botonDeshabilitado: { opacity: 0.7 },
  textoBoton: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
