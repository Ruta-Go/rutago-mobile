import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notificaciones from 'expo-notifications';
import { Platform } from 'react-native';

import { api, extraerDatos } from '@/services/api';
import { mutarConCola, type ResultadoMutacion } from '@/services/colaOffline';
import { obtenerConCache } from '@/services/offline';
import { leerPagina, REGISTROS_POR_PAGINA, type PaginaLista } from '@/services/recursos';
import type { Notificacion } from '@/types/rutago';

let manejadorInstalado = false;

export type DatosNuevaNotificacion = {
  usuarioId: number;
  tipo: string;
  titulo: string;
  mensaje: string;
  viajeId?: number;
};

export async function listarNotificaciones(pagina = 1): Promise<PaginaLista<Notificacion>> {
  const respuesta = await api.get<unknown>('/notificaciones', {
    params: { paginaActual: pagina, registrosPorPagina: REGISTROS_POR_PAGINA },
  });
  return leerPagina<Notificacion>(respuesta.data);
}

export async function listarNotificacionesConCache(
  claveUsuario: string | number,
  pagina = 1,
): Promise<PaginaLista<Notificacion>> {
  if (pagina > 1) return listarNotificaciones(pagina);
  const { datos } = await obtenerConCache(`notificaciones-p1-${claveUsuario}`, () =>
    listarNotificaciones(1),
  );
  return datos;
}

export function marcarNotificacionLeida(notificacionId: number): Promise<ResultadoMutacion<unknown>> {
  return mutarConCola({ metodo: 'PATCH', url: `/notificaciones/${notificacionId}/leida` });
}

export async function crearNotificacion(
  datos: DatosNuevaNotificacion,
): Promise<{ titulo?: string }> {
  const respuesta = await api.post<unknown>('/notificaciones', datos);
  return extraerDatos<{ titulo?: string }>(respuesta.data);
}

export async function enviarTokenAlBackend(token: string): Promise<boolean> {
  if (Platform.OS === 'web' || !token) return false;

  const plataforma = Platform.OS === 'ios' ? 'ios' : 'android';
  try {
    await api.post('/notificaciones/push-token', { token, plataforma });
    return true;
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'error desconocido';
    console.warn('[notificaciones] no se pudo registrar el token en el backend', mensaje);
    return false;
  }
}

export async function registrarNotificaciones(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  if (!manejadorInstalado) {
    Notificaciones.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    manejadorInstalado = true;
  }

  const permisoActual = await Notificaciones.getPermissionsAsync();
  const permiso = permisoActual.granted
    ? permisoActual
    : await Notificaciones.requestPermissionsAsync();
  if (!permiso.granted) return null;

  const projectId =
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
    (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)
      ?.projectId;
  if (!projectId) return null;

  const enExpoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo';
  if (Platform.OS === 'android' && enExpoGo) {
    return null;
  }

  try {
    const token = await Notificaciones.getExpoPushTokenAsync({ projectId });
    await enviarTokenAlBackend(token.data);
    return token.data;
  } catch (error) {
    console.warn('[notificaciones] no se pudo obtener el token remoto', error);
    return null;
  }
}

export type DestinoPush =
  | '/notificaciones'
  | '/dashboard'
  | `/detalle-viaje?viajeId=${number}`;

const DESTINOS_PERMITIDOS: DestinoPush[] = ['/notificaciones', '/dashboard'];

export function destinoDeNotificacion(datos: unknown): DestinoPush {
  const registro =
    datos && typeof datos === 'object' ? (datos as Record<string, unknown>) : {};

  const viajeId = Number(registro.viajeId);
  if (Number.isInteger(viajeId) && viajeId > 0) {
    return `/detalle-viaje?viajeId=${viajeId}`;
  }

  const ruta = DESTINOS_PERMITIDOS.find((valido) => valido === registro.ruta);
  return ruta ?? '/notificaciones';
}

type ManejadoresNotificacion = {
  alRecibir?: (notificacion: Notificaciones.Notification) => void;
  alTocar: (destino: DestinoPush) => void;
};

export function escucharNotificaciones({
  alRecibir,
  alTocar,
}: ManejadoresNotificacion): () => void {
  if (Platform.OS === 'web') return () => {};

  let ultimoAtendido: string | null = null;

  const atenderRespuesta = (respuesta: Notificaciones.NotificationResponse) => {
    if (
      respuesta.actionIdentifier !== Notificaciones.DEFAULT_ACTION_IDENTIFIER
    ) {
      return;
    }
    const identificador = respuesta.notification.request.identifier;
    if (identificador && identificador === ultimoAtendido) return;
    ultimoAtendido = identificador ?? null;
    alTocar(destinoDeNotificacion(respuesta.notification.request.content.data));
  };

  const recibida = Notificaciones.addNotificationReceivedListener(
    (notificacion) => alRecibir?.(notificacion),
  );
  const tocada =
    Notificaciones.addNotificationResponseReceivedListener(atenderRespuesta);

  const inicial = Notificaciones.getLastNotificationResponse();
  if (inicial) {
    atenderRespuesta(inicial);
    Notificaciones.clearLastNotificationResponse();
  }

  return () => {
    recibida.remove();
    tocada.remove();
  };
}

export function escucharTapPush(
  alTocar: (destino: DestinoPush) => void,
): () => void {
  return escucharNotificaciones({ alTocar });
}

export async function sincronizarContador(): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  try {
    const respuesta = await api.get<unknown>('/notificaciones/no-leidas');
    const total = Number(
      extraerDatos<{ total?: number } | null>(respuesta.data)?.total,
    );
    if (!Number.isInteger(total) || total < 0) return null;
    await Notificaciones.setBadgeCountAsync(total);
    return total;
  } catch (error) {
    console.warn('[notificaciones] no se pudo actualizar el contador', error);
    return null;
  }
}

export async function limpiarContador(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notificaciones.setBadgeCountAsync(0);
  } catch (error) {
    console.warn('[notificaciones] no se pudo limpiar el contador', error);
  }
}

export async function mostrarNotificacionLocal(
  titulo: string,
  cuerpo: string,
  datos?: Record<string, unknown>,
): Promise<void> {
  try {
    await Notificaciones.scheduleNotificationAsync({
      content: datos
        ? { title: titulo, body: cuerpo, sound: true, data: datos }
        : { title: titulo, body: cuerpo, sound: true },
      trigger: null,
    });
  } catch (error) {
    console.warn('[notificaciones] no se pudo mostrar la notificación local', error);
  }
}
