import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, type Href } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { EncabezadoPestana } from '@/components/navegacion/EncabezadoPestana';
import { RECURSOS } from '@/constants/gestion';
import type { NombreIcono } from '@/constants/navegacion';
import { ROLES, nombreRol } from '@/constants/roles';
import { SkeletonLista } from '@/components/ui';
import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import { useSesion } from '@/hooks/useSesion';
import { listarRecurso } from '@/services/recursos';
import { mensajeDeError } from '@/utils/mensajes';

type Modulo = {
  clave: string;
  titulo: string;
  descripcion: string;
  icono: NombreIcono;
  ruta: Href;
  recurso?: keyof typeof RECURSOS;
};

const MODULOS_ADMIN: Modulo[] = [
  { clave: 'usuarios', titulo: 'Usuarios', descripcion: 'Cuentas, roles y estado', icono: 'account-group', ruta: '/admin/usuarios', recurso: 'usuarios' },
  { clave: 'conductores', titulo: 'Conductores', descripcion: 'Licencias y estados', icono: 'card-account-details', ruta: '/gestion?recurso=conductores', recurso: 'conductores' },
  { clave: 'pasajeros', titulo: 'Pasajeros', descripcion: 'Datos y documentos', icono: 'ticket-account', ruta: '/gestion?recurso=pasajeros', recurso: 'pasajeros' },
  { clave: 'vehiculos', titulo: 'Vehículos', descripcion: 'Placas, estados y GPS', icono: 'bus', ruta: '/gestion?recurso=vehiculos', recurso: 'vehiculos' },
  { clave: 'rutas', titulo: 'Rutas', descripcion: 'Orígenes y destinos reales', icono: 'map-marker-path', ruta: '/gestion?recurso=rutas', recurso: 'rutas' },
  { clave: 'horarios', titulo: 'Horarios', descripcion: 'Salidas y frecuencias', icono: 'clock-outline', ruta: '/gestion?recurso=horarios', recurso: 'horarios' },
  { clave: 'viajes', titulo: 'Viajes', descripcion: 'Estados y asignaciones', icono: 'car', ruta: '/gestion?recurso=viajes', recurso: 'viajes' },
  { clave: 'comunas', titulo: 'Comunas', descripcion: 'Catálogo de ubicación', icono: 'map-marker', ruta: '/gestion?recurso=comunas', recurso: 'comunas' },
  { clave: 'barrios', titulo: 'Barrios', descripcion: 'Catálogo de ubicación', icono: 'home-group', ruta: '/gestion?recurso=barrios', recurso: 'barrios' },
  { clave: 'notificacion', titulo: 'Enviar notificación', descripcion: 'Aviso interno real por usuario', icono: 'bell-outline', ruta: '/crear-notificacion' },
  { clave: 'perfil', titulo: 'Mi perfil', descripcion: 'Datos de tu cuenta y contraseña', icono: 'account', ruta: '/mi-perfil' },
];

export default function PanelGestionScreen() {
  const { usuario, cerrarSesion } = useSesion();
  const rolId = Number(usuario?.rolId ?? usuario?.rol?.id);
  const modulos = useMemo(
    () => (rolId === ROLES.ADMINISTRADOR ? MODULOS_ADMIN : ([] as Modulo[])),
    [rolId],
  );

  const [conteos, setConteos] = useState<Record<string, number>>({});
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    if (modulos.length === 0) {
      setCargando(false);
      setRefrescando(false);
      return;
    }
    const conEndpoints = modulos.filter((modulo) => modulo.recurso);
    const resultados = await Promise.allSettled(
      conEndpoints.map((modulo) =>
        listarRecurso(RECURSOS[modulo.recurso as string].endpoint),
      ),
    );
    const nuevosConteos: Record<string, number> = {};
    resultados.forEach((resultado, indice) => {
      if (resultado.status === 'fulfilled') {
        nuevosConteos[conEndpoints[indice].clave] =
          resultado.value.total ?? resultado.value.items.length;
      } else {
        console.warn(
          `No se pudo contar ${conEndpoints[indice].clave}:`,
          mensajeDeError(resultado.reason, 'No se pudo consultar el panel.'),
        );
      }
    });
    setConteos(nuevosConteos);
    setCargando(false);
    setRefrescando(false);
  }, [modulos]);

  useEffect(() => {
    void Promise.resolve().then(cargar);
  }, [cargar]);

  return (
    <>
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
        <EncabezadoPestana titulo="Panel de gestión" subtitulo={nombreRol(rolId)} />

        {cargando ? (
          <SkeletonLista variante="tarjeta" cantidad={4} separacion={26} />
        ) : (
          <View style={styles.rejilla}>
            {modulos.map((modulo) => (
              <Pressable
                key={modulo.clave}
                testID={`modulo-${modulo.clave}`}
                style={styles.tarjeta}
                onPress={() => router.push(modulo.ruta)}>
                <MaterialCommunityIcons
                  name={modulo.icono}
                  size={26}
                  color={Colores.primario}
                  style={styles.icono}
                />
                <Text style={styles.tarjetaTitulo}>{modulo.titulo}</Text>
                <Text style={styles.tarjetaDescripcion}>{modulo.descripcion}</Text>
                {modulo.clave in conteos && (
                  <Text style={styles.conteo}>
                    {conteos[modulo.clave]} registrado
                    {conteos[modulo.clave] === 1 ? '' : 's'}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
        )}

        <Pressable
          testID="boton-cerrar-sesion"
          accessibilityRole="button"
          style={({ pressed }) => [styles.cerrarSesion, pressed && styles.presionado]}
          onPress={() => void cerrarSesion()}>
          <Text style={styles.cerrarSesionTexto}>Cerrar sesión</Text>
        </Pressable>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  contenido: { padding: 24, paddingTop: 52, paddingBottom: 40 },
  rejilla: { marginTop: 26 },
  tarjeta: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 15,
    padding: 17,
    marginBottom: 12,
  },
  icono: { marginBottom: 8 },
  tarjetaTitulo: { color: '#202936', fontSize: 17, fontWeight: '800' },
  tarjetaDescripcion: { color: '#687385', fontSize: 13, marginTop: 5, lineHeight: 19 },
  conteo: { color: '#087A35', fontSize: 13, fontWeight: '700', marginTop: 9 },
  cerrarSesion: {
    marginTop: Espacios.lg,
    paddingVertical: Espacios.md,
    borderRadius: Radios.medio,
    borderWidth: 1,
    borderColor: Colores.error,
    alignItems: 'center',
  },
  cerrarSesionTexto: { color: Colores.error, fontSize: Tipografia.boton, fontWeight: '700' },
  presionado: { opacity: 0.8 },
});
