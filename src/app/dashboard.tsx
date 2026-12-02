import { Redirect } from 'expo-router';

import { inicioPorRol } from '@/constants/navegacion';
import { useSesion } from '@/hooks/useSesion';

export default function RedireccionInicio() {
  const { usuario } = useSesion();
  return <Redirect href={inicioPorRol(usuario?.rolId ?? usuario?.rol?.id)} />;
}
