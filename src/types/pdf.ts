// src/types/pdf.ts

export interface PdfSectionOptions {
  personalInfo: boolean;
  medicalInfo: boolean;
  emergencyContact: boolean;
  references: boolean;
  education: boolean;
  experienceSkills: boolean;
  projects: boolean;
  documents: boolean;
  internalNotes: boolean;
}

export interface PdfGenerationSettings {
  includeAttachedFiles: boolean; // Si true, fusionne les PDF & convertit les images en pages
  includePrimaryPhoto?: boolean; // Si true, inclut la photo principale (Photo 1) dans le PDF
  includeSecondaryPhoto?: boolean; // Si true, inclut la deuxième photo (Photo 2) dans le PDF
  primaryPhotoUrl?: string | null;
  secondaryPhotoUrl?: string | null;
  primaryColor?: string; // Par défaut #110195
  accentColor?: string; // Par défaut #FC9905
  language?: 'FR' | 'EN'; // Langue du PDF généré (FR ou EN)
}

export interface DocumentMergeStatus {
  total: number;
  processed: number;
  currentDocumentName?: string;
  stage: 'data_fetching' | 'generating_report' | 'fetching_documents' | 'merging' | 'completed' | 'error';
  errorMessage?: string;
}
