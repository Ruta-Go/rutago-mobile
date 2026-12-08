/// <reference types="jest" />
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { MapaIntegrado } from '@/components/mapa/MapaIntegrado';
import { AvisoConexion } from '@/components/ui/AvisoConexion';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Skeleton, SkeletonLista, SkeletonTarjeta } from '@/components/ui/Skeleton';

const red = { enLinea: true, suscriptor: null as null | ((enLinea: boolean) => void) };
const cola = {
  pendientes: 0,
  suscriptor: null as null | ((estado: { sincronizando: boolean; pendientes: number }) => void),
};

jest.mock('react-native-webview', () => ({
  WebView: () => null,
}));

jest.mock('@/services/conexion', () => ({
  conexionActual: () => red.enLinea,
  suscribirConexion: (suscriptor: (enLinea: boolean) => void) => {
    red.suscriptor = suscriptor;
    return () => {
      red.suscriptor = null;
    };
  },
}));

jest.mock('@/services/colaOffline', () => ({
  listarPendientes: async () => Array.from({ length: cola.pendientes }),
  suscribirEstadoSincronizacion: (
    suscriptor: (estado: { sincronizando: boolean; pendientes: number }) => void,
  ) => {
    cola.suscriptor = suscriptor;
    return () => {
      cola.suscriptor = null;
    };
  },
}));

function cambiarRed(enLinea: boolean) {
  red.enLinea = enLinea;
  red.suscriptor?.(enLinea);
}

// Va primero: después de las pruebas de Modal y Skeleton el aviso no llega a renderizar (mismo problema de orden del informe de cierre).
describe('AvisoConexion', () => {
  beforeEach(() => {
    red.enLinea = true;
    cola.pendientes = 0;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('no muestra nada con red y sin cambios', async () => {
    await render(<AvisoConexion />);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('pasa de sin conexión a sincronizando y a todo sincronizado', async () => {
    jest.useFakeTimers();
    await render(<AvisoConexion />);

    await act(async () => cambiarRed(false));
    expect(screen.getByText('Sin conexión')).toBeTruthy();

    cola.pendientes = 2;
    await act(async () => cambiarRed(true));
    await act(async () => cola.suscriptor?.({ sincronizando: true, pendientes: 2 }));
    expect(screen.getByText('Enviando 2 operaciones pendientes…')).toBeTruthy();

    await act(async () => cola.suscriptor?.({ sincronizando: false, pendientes: 0 }));
    expect(screen.getByText('Todo sincronizado')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('avisa todo sincronizado al volver la red sin pendientes', async () => {
    await render(<AvisoConexion />);

    await act(async () => cambiarRed(false));
    await act(async () => cambiarRed(true));

    expect(screen.getByText('Todo sincronizado')).toBeTruthy();
  });
});

describe('MapaIntegrado', () => {
  const vehiculo = [{ latitud: 3.88, longitud: -77.03, etiqueta: 'Bus', tipo: 'vehiculo' as const }];

  it('abre el mapa en pantalla completa y lo cierra', async () => {
    await render(<MapaIntegrado puntos={vehiculo} />);

    expect(screen.queryByLabelText('Cerrar mapa')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Ver mapa en pantalla completa'));
    expect(screen.getByLabelText('Cerrar mapa')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Cerrar mapa'));
    expect(screen.queryByLabelText('Cerrar mapa')).toBeNull();
  });

  it('no ofrece pantalla completa cuando no hay nada que mostrar', async () => {
    await render(<MapaIntegrado />);

    expect(screen.getByText('Ubicación no disponible todavía')).toBeTruthy();
    expect(screen.queryByLabelText('Ver mapa en pantalla completa')).toBeNull();
  });
});

describe('ConfirmModal y Skeleton', () => {
  it('anuncia el skeleton como contenido ocupado', async () => {
    await render(<Skeleton etiqueta="Cargando rutas" />);

    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.getByLabelText('Cargando rutas')).toBeTruthy();
    expect(screen.getByTestId('skeleton').props.accessibilityState).toEqual({
      busy: true,
    });
  });

  it('muestra tres filas de carga en SkeletonLista', async () => {
    await render(<SkeletonLista cantidad={3} />);

    expect(screen.getAllByTestId('skeleton')).toHaveLength(6);
  });

  it('dibuja las variantes tarjeta y detalle del Figma', async () => {
    await render(
      <>
        <SkeletonTarjeta variante="tarjeta" />
        <SkeletonTarjeta variante="detalle" />
      </>,
    );

    expect(screen.getByTestId('skeleton-tarjeta')).toBeTruthy();
    expect(screen.getByTestId('skeleton-detalle')).toBeTruthy();
    expect(screen.getAllByTestId('skeleton')).toHaveLength(9);
  });

  it('muestra la confirmación y ejecuta las acciones', async () => {
    const confirmar = jest.fn();
    const cerrar = jest.fn();

    await render(
      <ConfirmModal
        visible
        titulo="Eliminar ruta"
        mensaje="Esta acción no se puede deshacer."
        textoConfirmar="Eliminar"
        onConfirmar={confirmar}
        onCerrar={cerrar}
      />,
    );

    expect(screen.getByText('Eliminar ruta')).toBeTruthy();
    expect(screen.getByText('Esta acción no se puede deshacer.')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Eliminar'));
    fireEvent.press(screen.getByLabelText('Cancelar'));

    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(cerrar).toHaveBeenCalledTimes(1);
  });
});
