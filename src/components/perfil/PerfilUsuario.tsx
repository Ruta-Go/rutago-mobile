import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import {
  OPCIONES_ESTADO_CONDUCTOR,
  NOMBRES_ESTADO_CONDUCTOR,
} from '@/constants/estados';
import { ConfirmModal, Input, useToast } from '@/components/ui';
import { ROLES, nombreRol } from '@/constants/roles';
import { usePerfil } from '@/hooks/usePerfil';
import { useSesion } from '@/hooks/useSesion';
import { guardarUsuarioSesion } from '@/services/api';
import {
  MENSAJE_PASSWORD,
  esCorreoValido,
  validarPassword,
} from '@/utils/validacion';
import { mensajeDeError } from '@/utils/mensajes';

type Campo =
  | 'nombres'
  | 'apellidos'
  | 'correo'
  | 'telefono'
  | 'direccion'
  | 'numeroDocumento'
  | 'fechaNacimiento'
  | 'licencia'
  | 'contrasenaActual'
  | 'nuevaContrasena'
  | 'confirmarContrasena';

type Errores = Partial<Record<Campo, string>>;

export default function PerfilUsuario() {
  const { usuario, refrescarSesion, cerrarSesion } = useSesion();
  const { mostrar } = useToast();
  const [errores, setErrores] = useState<Errores>({});
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const datosPerfil = usePerfil();
  const { perfil, cargando, error } = datosPerfil;
  const guardando = [
    datosPerfil.guardarDatos,
    datosPerfil.guardarLicencia,
    datosPerfil.guardarEstadoConductor,
    datosPerfil.guardarDatosPasajero,
    datosPerfil.guardarContrasena,
  ].some((mutacion) => mutacion.isPending);
  const [formularioListo, setFormularioListo] = useState(false);
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasenaActual, setContrasenaActual] = useState('');
  const [nuevaContrasena, setNuevaContrasena] = useState('');
  const [confirmarContrasena, setConfirmarContrasena] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [licencia, setLicencia] = useState('');
  const [estadoConductorId, setEstadoConductorId] = useState<number | null>(null);
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);

  if (perfil && !formularioListo) {
    setFormularioListo(true);
    setNombres(perfil.nombres ?? '');
    setApellidos(perfil.apellidos ?? '');
    setCorreo(perfil.correo ?? '');
    setTelefono(perfil.pasajero?.telefono ?? '');
    setDireccion(perfil.pasajero?.direccion ?? '');
    setNumeroDocumento(perfil.pasajero?.numeroDocumento ?? '');
    setFechaNacimiento(perfil.pasajero?.fechaNacimiento ?? '');
    setLicencia(perfil.conductor?.licenciaConducir ?? '');
    setEstadoConductorId(perfil.conductor?.estado?.id ?? null);
  }

  useEffect(() => {
    if (error) mostrar(mensajeDeError(error), { tipo: 'error' });
  }, [error, mostrar]);

  /** Valida un grupo de campos: deja sus errores bajo cada uno y dice si se puede enviar. */
  const validar = (campos: Campo[], encontrados: Errores): boolean => {
    setErrores((anteriores) => {
      const siguientes = { ...anteriores };
      campos.forEach((campo) => {
        delete siguientes[campo];
      });
      return { ...siguientes, ...encontrados };
    });
    return Object.keys(encontrados).length === 0;
  };

  /** Al escribir en un campo se quita su error. */
  const alCambiar = (campo: Campo, asignar: (valor: string) => void) => (valor: string) => {
    asignar(valor);
    if (errores[campo]) {
      setErrores((anteriores) => {
        const siguientes = { ...anteriores };
        delete siguientes[campo];
        return siguientes;
      });
    }
  };

  const guardar = async () => {
    if (guardando) return;
    const encontrados: Errores = {};
    if (!nombres.trim()) encontrados.nombres = 'Ingresa tus nombres.';
    if (!apellidos.trim()) encontrados.apellidos = 'Ingresa tus apellidos.';
    if (!correo.trim()) encontrados.correo = 'Ingresa tu correo.';
    else if (!esCorreoValido(correo)) encontrados.correo = 'Ingresa un correo electrónico válido.';
    if (!validar(['nombres', 'apellidos', 'correo'], encontrados)) return;

    try {
      const datos = await datosPerfil.guardarDatos.mutateAsync({
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        correo: correo.trim(),
      });
      await guardarUsuarioSesion(datos);
      await refrescarSesion();
      mostrar('Tus datos personales se actualizaron.', { tipo: 'exito' });
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    }
  };

  const guardarLicencia = async () => {
    const encontrados: Errores = {};
    if (licencia.length > 50) encontrados.licencia = 'La licencia no puede exceder 50 caracteres.';
    if (!validar(['licencia'], encontrados)) return;
    try {
      await datosPerfil.guardarLicencia.mutateAsync(licencia.trim());
      mostrar('Tu licencia se actualizó.', { tipo: 'exito' });
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    }
  };

  const cambiarEstadoConductor = async (estadoId: number) => {
    if (!perfil?.conductor?.id) {
      mostrar('No se encontró tu perfil de conductor.', { tipo: 'error' });
      return;
    }
    try {
      const datos = await datosPerfil.guardarEstadoConductor.mutateAsync({
        conductorId: perfil.conductor.id,
        estadoId,
      });
      setEstadoConductorId(datos?.estado?.id ?? estadoId);
      mostrar('Tu estado se actualizó.', { tipo: 'exito' });
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    }
  };

  const guardarPerfilPasajero = async () => {
    const encontrados: Errores = {};
    if (telefono.length > 30) encontrados.telefono = 'Máximo 30 caracteres.';
    if (direccion.length > 300) encontrados.direccion = 'Máximo 300 caracteres.';
    if (numeroDocumento.length > 50) encontrados.numeroDocumento = 'Máximo 50 caracteres.';
    if (fechaNacimiento && !/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)) {
      encontrados.fechaNacimiento = 'Usa el formato AAAA-MM-DD.';
    }
    if (!validar(['telefono', 'direccion', 'numeroDocumento', 'fechaNacimiento'], encontrados)) {
      return;
    }

    try {
      await datosPerfil.guardarDatosPasajero.mutateAsync({
        telefono: telefono.trim(),
        direccion: direccion.trim(),
        ...(numeroDocumento.trim() ? { numeroDocumento: numeroDocumento.trim() } : {}),
        ...(fechaNacimiento ? { fechaNacimiento } : {}),
      });
      mostrar('Tus datos de pasajero se actualizaron.', { tipo: 'exito' });
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    }
  };

  const cambiarContrasena = async () => {
    if (guardando) return;
    const encontrados: Errores = {};
    if (!contrasenaActual) encontrados.contrasenaActual = 'Ingresa tu contraseña actual.';
    if (!nuevaContrasena) encontrados.nuevaContrasena = 'Ingresa la nueva contraseña.';
    else if (validarPassword(nuevaContrasena)) encontrados.nuevaContrasena = MENSAJE_PASSWORD;
    else if (nuevaContrasena !== confirmarContrasena) {
      encontrados.confirmarContrasena = 'No coincide con la nueva contraseña.';
    }
    if (!validar(['contrasenaActual', 'nuevaContrasena', 'confirmarContrasena'], encontrados)) {
      return;
    }

    try {
      const mensaje = await datosPerfil.guardarContrasena.mutateAsync({
        actual: contrasenaActual,
        nueva: nuevaContrasena,
      });
      mostrar(mensaje ?? 'Contraseña actualizada.', { tipo: 'exito' });
      setContrasenaActual('');
      setNuevaContrasena('');
      setConfirmarContrasena('');
    } catch (error) {
      mostrar(mensajeDeError(error), { tipo: 'error' });
    }
  };

  const rol = perfil?.rol?.nombreRol ?? nombreRol(rolId);

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.contenido}>
        <EncabezadoPestana titulo="Mi perfil" subtitulo="Datos reales de tu cuenta de RutaGo" />

        {cargando ? (
          <View style={styles.estado}>
            <ActivityIndicator size="large" color="#087A35" />
            <Text style={styles.estadoTexto}>Consultando tu perfil...</Text>
          </View>
        ) : (
          <>
            <View style={styles.tarjeta}>
              <Text style={styles.etiqueta}>Rol</Text>
              <Text style={styles.valor}>{rol}</Text>

              {perfil?.pasajero?.numeroDocumento ? (
                <>
                  <Text style={styles.etiqueta}>Documento</Text>
                  <Text style={styles.valor}>
                    {perfil.pasajero.numeroDocumento}
                  </Text>
                </>
              ) : null}

              {perfil?.pasajero?.telefono ? (
                <>
                  <Text style={styles.etiqueta}>Teléfono</Text>
                  <Text style={styles.valor}>{perfil.pasajero.telefono}</Text>
                </>
              ) : null}

              {perfil?.pasajero?.direccion ? (
                <>
                  <Text style={styles.etiqueta}>Dirección</Text>
                  <Text style={styles.valor}>{perfil.pasajero.direccion}</Text>
                </>
              ) : null}

              {perfil?.conductor?.licenciaConducir ? (
                <>
                  <Text style={styles.etiqueta}>Licencia</Text>
                  <Text style={styles.valor}>
                    {perfil.conductor.licenciaConducir}
                  </Text>
                </>
              ) : null}

              {perfil?.entidad?.razonSocial ? (
                <>
                  <Text style={styles.etiqueta}>Entidad</Text>
                  <Text style={styles.valor}>
                    {perfil.entidad.razonSocial}
                  </Text>
                </>
              ) : null}
            </View>

            <Text style={styles.subtitulo}>Datos personales</Text>
            <View style={styles.tarjeta}>
              <Input
                etiqueta="Nombres"
                requerido
                value={nombres}
                onChangeText={alCambiar('nombres', setNombres)}
                error={errores.nombres}
                autoCapitalize="words"
                contenedorStyle={styles.campo}
              />
              <Input
                etiqueta="Apellidos"
                requerido
                value={apellidos}
                onChangeText={alCambiar('apellidos', setApellidos)}
                error={errores.apellidos}
                autoCapitalize="words"
                contenedorStyle={styles.campo}
              />
              <Input
                etiqueta="Correo"
                requerido
                value={correo}
                onChangeText={alCambiar('correo', setCorreo)}
                error={errores.correo}
                autoCapitalize="none"
                keyboardType="email-address"
                contenedorStyle={styles.campo}
              />
              <Pressable
                style={[styles.boton, guardando && styles.botonDeshabilitado]}
                onPress={guardar}
                disabled={guardando}>
                {guardando ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.textoBoton}>Guardar cambios</Text>
                )}
              </Pressable>
            </View>

            {rolId === ROLES.PASAJERO && (
              <>
                <Text style={styles.subtitulo}>Datos de pasajero</Text>
                <View style={styles.tarjeta}>
                  <Input
                    etiqueta="Teléfono"
                    value={telefono}
                    onChangeText={alCambiar('telefono', setTelefono)}
                    error={errores.telefono}
                    keyboardType="phone-pad"
                    maxLength={30}
                    contenedorStyle={styles.campo}
                  />
                  <Input
                    etiqueta="Dirección"
                    value={direccion}
                    onChangeText={alCambiar('direccion', setDireccion)}
                    error={errores.direccion}
                    maxLength={300}
                    contenedorStyle={styles.campo}
                  />
                  <Input
                    etiqueta="Número de documento"
                    value={numeroDocumento}
                    onChangeText={alCambiar('numeroDocumento', setNumeroDocumento)}
                    error={errores.numeroDocumento}
                    maxLength={50}
                    contenedorStyle={styles.campo}
                  />
                  <Input
                    etiqueta="Fecha de nacimiento (AAAA-MM-DD)"
                    value={fechaNacimiento}
                    onChangeText={alCambiar('fechaNacimiento', setFechaNacimiento)}
                    error={errores.fechaNacimiento}
                    placeholder="1995-05-20"
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                    contenedorStyle={styles.campo}
                  />
                  <Pressable
                    style={[styles.boton, guardando && styles.botonDeshabilitado]}
                    onPress={() => void guardarPerfilPasajero()}
                    disabled={guardando}>
                    {guardando ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.textoBoton}>Guardar datos de pasajero</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            {rolId === ROLES.CONDUCTOR && (
              <>
                <Text style={styles.subtitulo}>Datos de conductor</Text>
                <View style={styles.tarjeta}>
                  <Input
                    etiqueta="Licencia de conducción"
                    value={licencia}
                    onChangeText={alCambiar('licencia', setLicencia)}
                    error={errores.licencia}
                    maxLength={50}
                    contenedorStyle={styles.campo}
                  />
                  <Pressable
                    style={[styles.boton, guardando && styles.botonDeshabilitado]}
                    onPress={() => void guardarLicencia()}
                    disabled={guardando}>
                    {guardando ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.textoBoton}>Guardar licencia</Text>
                    )}
                  </Pressable>

                  <Text style={styles.etiqueta}>Estado actual</Text>
                  <Text style={styles.valor}>
                    {estadoConductorId != null
                      ? NOMBRES_ESTADO_CONDUCTOR[estadoConductorId] ?? 'Sin estado'
                      : 'Sin estado'}
                  </Text>
                  {OPCIONES_ESTADO_CONDUCTOR.map((opcion) => (
                    <Pressable
                      key={opcion.id}
                      style={[
                        styles.opcionEstado,
                        estadoConductorId === opcion.id && styles.opcionEstadoSeleccionada,
                      ]}
                      onPress={() => void cambiarEstadoConductor(opcion.id)}
                      disabled={guardando}>
                      <Text style={styles.textoOpcionEstado}>{opcion.nombre}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            <Text style={styles.subtitulo}>Contraseña</Text>
            <View style={styles.tarjeta}>
              <Input
                etiqueta="Contraseña actual"
                esContrasena
                value={contrasenaActual}
                onChangeText={alCambiar('contrasenaActual', setContrasenaActual)}
                error={errores.contrasenaActual}
                autoCapitalize="none"
                autoComplete="current-password"
                contenedorStyle={styles.campo}
              />
              <Input
                etiqueta="Nueva contraseña"
                esContrasena
                value={nuevaContrasena}
                onChangeText={alCambiar('nuevaContrasena', setNuevaContrasena)}
                error={errores.nuevaContrasena}
                autoCapitalize="none"
                autoComplete="new-password"
                ayuda={MENSAJE_PASSWORD}
                contenedorStyle={styles.campo}
              />
              <Input
                etiqueta="Confirmar nueva contraseña"
                esContrasena
                value={confirmarContrasena}
                onChangeText={alCambiar('confirmarContrasena', setConfirmarContrasena)}
                error={errores.confirmarContrasena}
                autoCapitalize="none"
                autoComplete="new-password"
                contenedorStyle={styles.campo}
              />
              <Pressable
                style={[styles.boton, guardando && styles.botonDeshabilitado]}
                onPress={cambiarContrasena}
                disabled={guardando}>
                {guardando ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.textoBoton}>Cambiar contraseña</Text>
                )}
              </Pressable>
            </View>
          </>
        )}

        <Pressable
          testID="boton-cerrar-sesion"
          accessibilityRole="button"
          style={({ pressed }) => [styles.cerrarSesion, pressed && styles.botonDeshabilitado]}
          onPress={() => setConfirmarSalida(true)}>
          <Text style={styles.cerrarSesionTexto}>Cerrar sesión</Text>
        </Pressable>
      </ScrollView>

      <ConfirmModal
        visible={confirmarSalida}
        titulo="¿Cerrar sesión?"
        mensaje="Volverás a la pantalla de inicio de sesión."
        textoConfirmar="Salir"
        onCerrar={() => setConfirmarSalida(false)}
        onConfirmar={() => {
          setConfirmarSalida(false);
          void cerrarSesion();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 52 },
  cerrarSesion: {
    marginTop: Espacios.xxl,
    paddingVertical: Espacios.md,
    borderRadius: Radios.medio,
    borderWidth: 1,
    borderColor: Colores.error,
    alignItems: 'center',
  },
  cerrarSesionTexto: { color: Colores.error, fontSize: Tipografia.boton, fontWeight: '700' },
  estado: { alignItems: 'center', padding: 35 },
  estadoTexto: { color: '#687385', marginTop: 12 },
  tarjeta: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 15,
    padding: 18,
    marginTop: 24,
  },
  subtitulo: {
    color: '#202936',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 30,
  },
  etiqueta: {
    color: '#202936',
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 10,
  },
  valor: { color: '#374151', fontSize: 15, marginBottom: 8 },
  campo: { marginBottom: 12 },
  boton: {
    backgroundColor: '#087A35',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 12,
  },
  botonDeshabilitado: { opacity: 0.7 },
  textoBoton: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  opcionEstado: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  opcionEstadoSeleccionada: {
    borderColor: '#087A35',
    backgroundColor: '#E6F4EC',
  },
  textoOpcionEstado: { color: '#374151', fontSize: 14, fontWeight: '600' },
});
