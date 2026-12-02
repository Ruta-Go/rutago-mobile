/// <reference types="jest" />
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

jest.mock('@/components/mapa/MapaIntegrado', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    MapaIntegrado: ({ puntos }: { puntos?: unknown[] }) =>
      React.createElement(Text, { testID: 'mapa' }, `puntos:${puntos?.length ?? 0}`),
  };
});

jest.mock('@/services/recursos', () => ({
  listarRecurso: jest.fn(),
}));

import type { ReactElement } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import ViajesAdmin from '@/app/admin/viajes';
import { listarRecurso } from '@/services/recursos';
import { crearClienteConsultas } from '@/services/consultas';

const listar = listarRecurso as jest.Mock;
const empujar = router.push as jest.Mock;

function conConsultas(pantalla: ReactElement) {
  return <QueryClientProvider client={crearClienteConsultas(Infinity)}>{pantalla}</QueryClientProvider>;
}

const viajes = [
  { id: 1, estado: { id: 1, nombre: 'Buscando conductor' } },
  {
    id: 2,
    estado: { id: 3, nombre: 'En curso' },
    vehiculo: { id: 9, placa: 'ABC123', latitud: 3.88, longitud: -77.03 },
  },
  { id: 3, estado: { id: 4, nombre: 'Finalizado' }, precioEstimado: 5000 },
  { id: 4, estado: { id: 4, nombre: 'Finalizado' }, precioEstimado: 3000 },
  { id: 5, estado: { id: 5, nombre: 'Cancelado' } },
];

describe('viajes del administrador', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listar.mockResolvedValue({ items: viajes, total: viajes.length });
  });

  it('lista todos los viajes y abre el detalle al tocar uno', async () => {
    await render(conConsultas(<ViajesAdmin />));

    expect(await screen.findByTestId('viaje-1')).toBeTruthy();
    expect(screen.getByTestId('viaje-5')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('viaje-2'));
    expect(empujar).toHaveBeenCalledWith({
      pathname: '/detalle-viaje',
      params: { viajeId: '2' },
    });
  });

  it('filtra los viajes sin conductor', async () => {
    await render(conConsultas(<ViajesAdmin />));
    await screen.findByTestId('viaje-1');

    await fireEvent.press(screen.getByTestId('filtro-sin-conductor'));

    expect(screen.getByTestId('viaje-1')).toBeTruthy();
    expect(screen.queryByTestId('viaje-2')).toBeNull();
    expect(screen.queryByTestId('viaje-3')).toBeNull();
  });

  it('muestra en vivo solo los viajes en curso con su vehículo en el mapa', async () => {
    await render(conConsultas(<ViajesAdmin />));
    await screen.findByTestId('viaje-1');

    await fireEvent.press(screen.getByTestId('filtro-en-vivo'));

    expect(screen.getByTestId('viaje-2')).toBeTruthy();
    expect(screen.queryByTestId('viaje-1')).toBeNull();
    expect(screen.getByTestId('mapa').props.children).toBe('puntos:1');
  });

  it('resume finalizados, cancelados e ingresos en reportes', async () => {
    await render(conConsultas(<ViajesAdmin />));
    await screen.findByTestId('viaje-1');

    await fireEvent.press(screen.getByTestId('filtro-reportes'));

    expect(screen.getByTestId('resumen-reportes')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText(/8[.,]000/)).toBeTruthy();
    expect(screen.queryByTestId('viaje-1')).toBeNull();
    expect(screen.getByTestId('viaje-3')).toBeTruthy();
  });
});
