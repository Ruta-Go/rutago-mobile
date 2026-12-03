import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import {
  autenticarConBiometria,
  obtenerEstadoBiometria,
  type EstadoBiometria,
} from '@/services/biometria';
import { useAuthStore } from '@/store/authStore';

export const TIEMPO_BLOQUEO_MS = 30_000;

export function BloqueoBiometrico({ children }: { children: ReactNode }) {
  const bloqueada = useAuthStore((estado) => estado.bloqueada);
  const bloquear = useAuthStore((estado) => estado.bloquear);
  const desbloquear = useAuthStore((estado) => estado.desbloquear);
  const cerrarSesion = useAuthStore((estado) => estado.cerrarSesion);

  const [biometria, setBiometria] = useState<EstadoBiometria | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const salioEn = useRef<number | null>(null);
  const intentoAutomatico = useRef(false);

  useEffect(() => {
    let activo = true;
    void obtenerEstadoBiometria().then((estado) => {
      if (!activo) return;
      setBiometria(estado);
      if (!estado.disponible) desbloquear();
    });
    return () => {
      activo = false;
    };
  }, [desbloquear]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') {
        salioEn.current = Date.now();
        return;
      }
      if (estado === 'active' && salioEn.current != null) {
        const ausencia = Date.now() - salioEn.current;
        salioEn.current = null;
        if (ausencia >= TIEMPO_BLOQUEO_MS && biometria?.disponible) bloquear();
      }
    });
    return () => suscripcion.remove();
  }, [biometria, bloquear]);

  const verificar = useCallback(async () => {
    setVerificando(true);
    setError(null);
    try {
      await autenticarConBiometria();
      desbloquear();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo verificar tu identidad.');
    } finally {
      setVerificando(false);
    }
  }, [desbloquear]);

  const mostrarBloqueo = bloqueada && biometria?.disponible !== false;

  useEffect(() => {
    if (!mostrarBloqueo) {
      intentoAutomatico.current = false;
      return;
    }
    if (biometria?.disponible && !intentoAutomatico.current) {
      intentoAutomatico.current = true;
      void Promise.resolve().then(verificar);
    }
  }, [biometria, mostrarBloqueo, verificar]);

  return (
    <View style={styles.contenedor}>
      {children}
      {mostrarBloqueo && (
        <View style={styles.bloqueo} testID="pantalla-bloqueo">
          <View style={styles.icono}>
            <MaterialCommunityIcons
              name={biometria?.tipo === 'faceid' ? 'face-recognition' : 'fingerprint'}
              size={42}
              color={Colores.blanco}
            />
          </View>
          <Text style={styles.titulo}>RutaGo está bloqueada</Text>
          <Text style={styles.texto}>
            Confirma tu identidad para continuar con tu sesión.
          </Text>
          {error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            testID="boton-desbloquear"
            accessibilityRole="button"
            disabled={verificando || !biometria?.disponible}
            onPress={() => void verificar()}
            style={({ pressed }) => [
              styles.boton,
              (verificando || pressed) && styles.botonPresionado,
            ]}>
            <Text style={styles.botonTexto}>
              {verificando
                ? 'Verificando...'
                : `Desbloquear con ${biometria?.etiqueta || 'biometría'}`}
            </Text>
          </Pressable>

          <Pressable
            testID="boton-salir-bloqueo"
            accessibilityRole="button"
            onPress={() => void cerrarSesion()}
            style={styles.salir}>
            <Text style={styles.salirTexto}>Cerrar sesión</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1 },
  bloqueo: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colores.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Espacios.xxxl,
  },
  icono: {
    width: 84,
    height: 84,
    borderRadius: Radios.circulo,
    backgroundColor: Colores.primario,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Espacios.xl,
  },
  titulo: {
    color: Colores.texto,
    fontSize: Tipografia.titulo,
    fontWeight: '800',
    textAlign: 'center',
  },
  texto: {
    color: Colores.textoSecundario,
    fontSize: Tipografia.cuerpo,
    textAlign: 'center',
    marginTop: Espacios.sm,
  },
  error: {
    color: Colores.error,
    fontSize: Tipografia.etiqueta,
    textAlign: 'center',
    marginTop: Espacios.md,
  },
  boton: {
    alignSelf: 'stretch',
    marginTop: Espacios.xxl,
    paddingVertical: Espacios.md,
    borderRadius: Radios.medio,
    backgroundColor: Colores.primario,
    alignItems: 'center',
  },
  botonPresionado: { opacity: 0.8 },
  botonTexto: { color: Colores.blanco, fontSize: Tipografia.boton, fontWeight: '700' },
  salir: { marginTop: Espacios.lg, padding: Espacios.sm },
  salirTexto: { color: Colores.error, fontSize: Tipografia.etiqueta, fontWeight: '700' },
});
