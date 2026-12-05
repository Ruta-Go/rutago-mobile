/**
 * En la web expo-sqlite pide wasm y cabeceras COEP/COOP; localStorage basta.
 * Durante el render estático no existe localStorage y todo queda vacío.
 */
const local = (): Storage | null =>
  typeof localStorage === 'undefined' ? null : localStorage;

export const almacenamiento = {
  getItem: async (clave: string): Promise<string | null> => local()?.getItem(clave) ?? null,
  setItem: async (clave: string, valor: string): Promise<void> => {
    local()?.setItem(clave, valor);
  },
  removeItem: async (clave: string): Promise<void> => {
    local()?.removeItem(clave);
  },
  clavesQueEmpiezanCon: async (prefijo: string): Promise<string[]> => {
    const almacen = local();
    return almacen ? Object.keys(almacen).filter((clave) => clave.startsWith(prefijo)) : [];
  },
};
