// src/components/ui/MedicalPinModal.tsx
import React from 'react';
import { FormPinModal } from './FormPinModal';

export interface MedicalPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (verifiedPin: string) => void;
  title?: string;
  description?: string;
}

export function MedicalPinModal({
  isOpen,
  onClose,
  onSuccess,
  title = 'Validation Médicale requise',
  description = 'Veuillez entrer le code PIN du site pour enregistrer et valider les informations médicales.',
}: MedicalPinModalProps) {
  return (
    <FormPinModal
      isOpen={isOpen}
      onClose={onClose}
      onSuccess={onSuccess}
      title={title}
      description={description}
      maxLength={10}
    />
  );
}

export default MedicalPinModal;
