/// <reference types="jest" />
/** Simulé la UI compartida para probar el flujo real del login sin montar el provider global. */
jest.mock('@/components/ui', () => {
  const React = require('react');
  const { Pressable, Text, TextInput, View } = require('react-native');
  const mostrar = jest.fn();

  return {
    Marca: () => null,
    Card: ({ children }: { children: any }) =>
      React.createElement(View, null, children),
    Button: ({
      titulo,
      onPress,
    }: {
      titulo: string;
      onPress: () => void;
    }) =>
      React.createElement(
        Pressable,
        { testID: 'boton-ingresar', onPress },
        React.createElement(Text, null, titulo),
      ),
    Input: ({
      etiqueta,
      value,
      onChangeText,
    }: {
      etiqueta: string;
      value: string;
      onChangeText: (texto: string) => void;
    }) =>
      React.createElement(TextInput, {
        testID: etiqueta,
        value,
        onChangeText,
        placeholder: etiqueta,
      }),
    useToast: () => ({ mostrar }),
    __mostrar: mostrar,
  };
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({}),
}));

jest.mock('@/hooks/useAuth', () => {
  const iniciarSesion = jest.fn();
  return {
    useAuth: () => ({ iniciarSesion }),
    __iniciarSesion: iniciarSesion,
  };
});

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import PantallaInicioSesion from '@/app/iniciar-sesion';
import * as moduloAuth from '@/hooks/useAuth';
import * as moduloUI from '@/components/ui';

const iniciarSesion = (
  moduloAuth as unknown as { __iniciarSesion: jest.Mock }
).__iniciarSesion;
const mostrar = (moduloUI as unknown as { __mostrar: jest.Mock }).__mostrar;
const reemplazar = router.replace as jest.Mock;

describe('pantalla de login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    iniciarSesion.mockResolvedValue({ success: true, message: 'ok' });
  });

  it('inicia sesión con correo y contraseña y redirige al inicio del rol', async () => {
    await render(<PantallaInicioSesion />);

    await fireEvent.changeText(
      screen.getByTestId('Correo electrónico'),
      'ana@correo.com',
    );
    await fireEvent.changeText(screen.getByTestId('Contraseña'), 'clave123');
    await fireEvent.press(screen.getByTestId('boton-ingresar'));

    await waitFor(() =>
      expect(iniciarSesion).toHaveBeenCalledWith('ana@correo.com', 'clave123'),
    );
    expect(reemplazar).toHaveBeenCalledWith('/dashboard');
  });

  it('no llama al backend si el correo no es válido', async () => {
    await render(<PantallaInicioSesion />);

    await fireEvent.changeText(screen.getByTestId('Correo electrónico'), 'ana');
    await fireEvent.changeText(screen.getByTestId('Contraseña'), 'clave123');
    await fireEvent.press(screen.getByTestId('boton-ingresar'));

    expect(iniciarSesion).not.toHaveBeenCalled();
    expect(reemplazar).not.toHaveBeenCalled();
  });

  it('muestra el error del backend sin navegar', async () => {
    iniciarSesion.mockRejectedValue(new Error('Correo o contraseña incorrectos.'));
    await render(<PantallaInicioSesion />);

    await fireEvent.changeText(
      screen.getByTestId('Correo electrónico'),
      'ana@correo.com',
    );
    await fireEvent.changeText(screen.getByTestId('Contraseña'), 'mala');
    await fireEvent.press(screen.getByTestId('boton-ingresar'));

    await waitFor(() => expect(mostrar).toHaveBeenCalled());
    expect(mostrar.mock.calls[0][1]).toEqual({ tipo: 'error' });
    expect(reemplazar).not.toHaveBeenCalled();
  });

  it('ya no ofrece ingreso biométrico: la huella protege la sesión abierta', async () => {
    await render(<PantallaInicioSesion />);

    expect(screen.queryByTestId('boton-biometria')).toBeNull();
  });
});
