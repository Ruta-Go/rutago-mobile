import { api } from '@/services/api';
import { listarRecurso, type Registro } from '@/services/recursos';

export async function listarUsuarios(): Promise<Registro[]> {
  const { items } = await listarRecurso('/usuarios');
  return items;
}

export async function cambiarRolUsuario(usuarioId: number, rolId: number): Promise<void> {
  await api.put(`/usuarios/${usuarioId}/rol`, { rolId });
}
