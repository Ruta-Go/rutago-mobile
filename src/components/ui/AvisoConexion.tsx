import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colores, Espacios, Radios, Tipografia } from '@/constants/tema';
import {
  listarPendientes,
  suscribirEstadoSincronizacion,
} from '@/services/colaOffline';
import { conexionActual, suscribirConexion } from '@/services/conexion';

type Estado =
  | { tipo: 'oculto' }
  | { tipo: 'sinConexion' }
  | { tipo: 'sincronizando'; pendientes: number }
  | { tipo: 'sincronizado' };

const DURACION_SINCRONIZADO = 3000;

const ESTILOS = {
  sinConexion: { fondo: Colores.alertaSuave, punto: Colores.alerta, texto: Colores.alertaTexto },
  sincronizando: { fondo: Colores.infoSuave, punto: Colores.info, texto: Colores.infoTexto },
  sincronizado: { fondo: Colores.exitoSuave, punto: Colores.exitoTexto, texto: Colores.exitoTexto },
} as const;

function textos(estado: Exclude<Estado, { tipo: 'oculto' }>): { titulo: string; detalle: string } {
  switch (estado.tipo) {
    case 'sinConexion':
      return {
        titulo: 'Sin conexión',
        detalle: 'Los datos mostrados pueden estar desactualizados.',
      };
    case 'sincronizando':
      return {
        titulo: 'Sincronizando',
        detalle:
          estado.pendientes === 1
            ? 'Enviando 1 operación pendiente…'
            : `Enviando ${estado.pendientes} operaciones pendientes…`,
      };
    case 'sincronizado':
      return { titulo: 'Todo sincronizado', detalle: 'La información está al día.' };
  }
}

/**
 * Franja del Figma "Aviso de conexión y sincronización": naranja sin red, azul
 * mientras se envían los cambios guardados y verde unos segundos al terminar.
 */
export function AvisoConexion() {
  const [estado, setEstado] = useState<Estado>(() =>
    conexionActual() ? { tipo: 'oculto' } : { tipo: 'sinConexion' },
  );
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let activo = true;

    const limpiar = () => {
      if (temporizador.current !== null) {
        clearTimeout(temporizador.current);
        temporizador.current = null;
      }
    };

    const mostrarSincronizado = () => {
      limpiar();
      setEstado({ tipo: 'sincronizado' });
      temporizador.current = setTimeout(() => {
        if (activo) setEstado({ tipo: 'oculto' });
      }, DURACION_SINCRONIZADO);
    };

    const dejarDeEscucharRed = suscribirConexion((conRed) => {
      if (!conRed) {
        limpiar();
        setEstado({ tipo: 'sinConexion' });
        return;
      }
      // Si hay pendientes, el aviso azul llega desde la cola al empezar a enviarlos.
      void listarPendientes().then((pendientes) => {
        if (activo && pendientes.length === 0) mostrarSincronizado();
      });
    });

    const dejarDeEscucharCola = suscribirEstadoSincronizacion(
      ({ sincronizando, pendientes }) => {
        if (!conexionActual()) return;
        if (sincronizando) {
          limpiar();
          setEstado({ tipo: 'sincronizando', pendientes });
        } else {
          mostrarSincronizado();
        }
      },
    );

    return () => {
      activo = false;
      limpiar();
      dejarDeEscucharRed();
      dejarDeEscucharCola();
    };
  }, []);

  if (estado.tipo === 'oculto') return null;

  const colores = ESTILOS[estado.tipo];
  const { titulo, detalle } = textos(estado);

  return (
    <View
      testID={`aviso-conexion-${estado.tipo}`}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${titulo}. ${detalle}`}
      style={[styles.franja, { backgroundColor: colores.fondo }]}>
      <View style={[styles.punto, { backgroundColor: colores.punto }]} />
      <View style={styles.textos}>
        <Text style={[styles.titulo, { color: colores.texto }]}>{titulo}</Text>
        <Text style={[styles.detalle, { color: colores.texto }]}>{detalle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  franja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espacios.md,
    marginHorizontal: Espacios.lg,
    marginTop: Espacios.sm,
    paddingVertical: Espacios.sm,
    paddingHorizontal: Espacios.lg,
    borderRadius: Radios.medio,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: Radios.circulo,
  },
  textos: {
    flex: 1,
  },
  titulo: {
    fontSize: Tipografia.etiqueta,
    fontWeight: '700',
  },
  detalle: {
    fontSize: Tipografia.ayuda,
  },
});
