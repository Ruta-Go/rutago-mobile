import { useEffect } from 'react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BloqueoBiometrico } from '@/components/seguridad/BloqueoBiometrico';
import { AvisoConexion, ToastProvider } from '@/components/ui';
import { ROLES } from '@/constants/roles';
import { Colores } from '@/constants/tema';
import { SesionProvider, useSesion } from '@/hooks/useSesion';
import { useSincronizacionUniones } from '@/hooks/useSincronizacionUniones';
import { iniciarSincronizacionAutomatica } from '@/services/colaOffline';
import { clienteConsultas, opcionesPersistencia } from '@/services/consultas';
import { FUENTES_ICONOS } from '@/services/fuentes';
import '@/services/gpsFondo';
import { GestorNotificaciones } from '@/components/notificaciones/GestorNotificaciones';

void SplashScreen.preventAutoHideAsync();

function Navegador() {
  const { token, usuario, cargando } = useSesion();
  const autenticado = Boolean(token);
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);

  if (cargando) {
    return (
      <View style={styles.cargando}>
        <ActivityIndicator size="large" color={Colores.primario} />
      </View>
    );
  }

  return (
    <BloqueoBiometrico>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!autenticado} redirectTo="/dashboard">
          <Stack.Screen name="index" />
          <Stack.Screen name="iniciar-sesion" />
          <Stack.Screen name="registro" />
          <Stack.Screen name="recuperar-password" />
        </Stack.Protected>

        <Stack.Protected guard={autenticado} redirectTo="/">
          <Stack.Screen name="dashboard" />
          <Stack.Screen name="detalle-viaje" />
          <Stack.Screen name="notificaciones" />

          <Stack.Protected guard={rolId === ROLES.PASAJERO} redirectTo="/dashboard">
            <Stack.Screen name="pasajero" />
            <Stack.Screen name="crear-viaje" />
            <Stack.Screen name="viajes-disponibles" />
          </Stack.Protected>

          <Stack.Protected guard={rolId === ROLES.CONDUCTOR} redirectTo="/dashboard">
            <Stack.Screen name="conductor" />
            <Stack.Screen name="aceptar-viaje" />
          </Stack.Protected>

          <Stack.Protected guard={rolId === ROLES.ADMINISTRADOR} redirectTo="/dashboard">
            <Stack.Screen name="admin" />
            <Stack.Screen name="gestion" />
            <Stack.Screen name="gestion-detalle" />
            <Stack.Screen name="crear-notificacion" />
            <Stack.Screen name="mi-perfil" />
          </Stack.Protected>
        </Stack.Protected>
      </Stack>
    </BloqueoBiometrico>
  );
}

export default function RootLayout() {
  const [fuentesListas, errorFuentes] = useFonts(FUENTES_ICONOS);

  useSincronizacionUniones();

  useEffect(() => iniciarSincronizacionAutomatica(), []);

  useEffect(() => {
    if (fuentesListas || errorFuentes) {
      void SplashScreen.hideAsync();
    }
  }, [fuentesListas, errorFuentes]);

  return (
    <PersistQueryClientProvider client={clienteConsultas} persistOptions={opcionesPersistencia}>
      <ToastProvider>
        <SesionProvider>
          <StatusBar style="dark" />
          <GestorNotificaciones />
          <View style={styles.contenedorAplicacion}>
            <View style={styles.franjaIdentidad} />
            <AvisoConexion />
            {!fuentesListas && !errorFuentes ? (
              <View style={styles.cargando}>
                <ActivityIndicator size="large" color={Colores.primario} />
              </View>
            ) : (
              <View style={styles.cuerpo}>
                <Navegador />
              </View>
            )}
          </View>
        </SesionProvider>
      </ToastProvider>
    </PersistQueryClientProvider>
  );
}

const styles = StyleSheet.create({
  contenedorAplicacion: {
    flex: 1,
    backgroundColor: Colores.blanco,
  },
  franjaIdentidad: {
    height: 4,
    backgroundColor: Colores.secundario,
  },
  cuerpo: {
    flex: 1,
  },
  cargando: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colores.blanco,
  },
});