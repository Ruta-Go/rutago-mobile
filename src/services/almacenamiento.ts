import Storage from 'expo-sqlite/kv-store';

/** Datos de la app en SQLite; la sesión y los tokens siguen en SecureStore. */
export const almacenamiento = {
  getItem: (clave: string): Promise<string | null> => Storage.getItem(clave),
  setItem: (clave: string, valor: string): Promise<void> => Storage.setItem(clave, valor),
  removeItem: (clave: string): Promise<void> => Storage.removeItem(clave),
  clavesQueEmpiezanCon: async (prefijo: string): Promise<string[]> =>
    (await Storage.getAllKeys()).filter((clave) => clave.startsWith(prefijo)),
};
