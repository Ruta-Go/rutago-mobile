import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { Modal, type ModalProps } from '@/components/ui/Modal';

export type ConfirmModalProps = Omit<ModalProps, 'textoCerrar'> & {
  textoCerrar?: string;
  contenido?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Ventana de confirmación del Figma: "Cancelar" con contorno y la acción al lado.
 * El botón es verde; las acciones destructivas (cancelar viaje, eliminar registro)
 * pasan `varianteConfirmar="peligro"` para mostrarlo en rojo.
 */
export function ConfirmModal({
  textoCerrar = 'Cancelar',
  textoConfirmar = 'Confirmar',
  varianteConfirmar = 'primario',
  cerrarAlTocarFondo = false,
  children,
  contenido,
  style,
  ...props
}: ConfirmModalProps) {
  return (
    <Modal
      {...props}
      textoCerrar={textoCerrar}
      textoConfirmar={textoConfirmar}
      varianteConfirmar={varianteConfirmar}
      cerrarAlTocarFondo={cerrarAlTocarFondo}
      style={style}>
      {children ?? contenido}
    </Modal>
  );
}
