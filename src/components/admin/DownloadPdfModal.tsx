// src/components/admin/DownloadPdfModal.tsx
import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  FileText,
  User,
  HeartPulse,
  PhoneCall,
  Users,
  GraduationCap,
  Briefcase,
  Layers,
  Paperclip,
  StickyNote,
  CheckCircle2,
  Circle,
  Loader2,
  AlertTriangle,
  Sparkles,
  Info,
  Camera,
  Image as ImageIcon,
} from 'lucide-react';
import { UserInformation, UserDocument, UserProject } from '../../types/userInformation';
import { PdfSectionOptions, DocumentMergeStatus } from '../../types/pdf';
import { pdfGenerationService } from '../../services/pdfGenerationService';
import { userDocumentService } from '../../services/userDocumentService';
import { userInformationService } from '../../services/userInformationService';
import { projectService } from '../../services/projectService';

interface DownloadPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserInformation;
  prefetchedDocuments?: UserDocument[];
  prefetchedProjects?: UserProject[];
  defaultLanguage?: 'FR' | 'EN';
}

export function DownloadPdfModal({
  isOpen,
  onClose,
  user,
  prefetchedDocuments,
  prefetchedProjects,
  defaultLanguage = 'EN',
}: DownloadPdfModalProps) {
  // Sélection de la langue du PDF (Anglais de base ou Français)
  const [pdfLanguage, setPdfLanguage] = useState<'FR' | 'EN'>(defaultLanguage || 'EN');

  useEffect(() => {
    if (defaultLanguage) {
      setPdfLanguage(defaultLanguage);
    }
  }, [defaultLanguage]);

  // Sélection des sections (toutes cochées par défaut pour un dossier complet)
  const [sections, setSections] = useState<PdfSectionOptions>({
    personalInfo: true,
    medicalInfo: true,
    emergencyContact: true,
    references: true,
    education: true,
    experienceSkills: true,
    projects: true,
    documents: true,
    internalNotes: true,
  });

  const [includeAttachedFiles, setIncludeAttachedFiles] = useState<boolean>(true);
  const [documents, setDocuments] = useState<UserDocument[]>(prefetchedDocuments || []);
  const [projects, setProjects] = useState<UserProject[]>(prefetchedProjects || []);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [generating, setGenerating] = useState<boolean>(false);
  const [mergeStatus, setMergeStatus] = useState<DocumentMergeStatus | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Photos de l'employé (Photo 1 et Photo 2)
  const primaryPhotoUrl = user.photo_url?.trim() || null;
  const [secondaryPhotoUrl, setSecondaryPhotoUrl] = useState<string | null>(
    user.photo_2_url?.trim() || null
  );

  const [includePrimaryPhoto, setIncludePrimaryPhoto] = useState<boolean>(true);
  const [includeSecondaryPhoto, setIncludeSecondaryPhoto] = useState<boolean>(true);
  const [downloadingPhoto, setDownloadingPhoto] = useState<string | null>(null);

  // Charger les documents, projets et photo secondaire si pas déjà fournis
  useEffect(() => {
    if (!isOpen || !user.id) return;

    const loadData = async () => {
      setLoadingData(true);
      try {
        if (!prefetchedDocuments) {
          const docs = await userDocumentService.getDocumentsByUserId(user.id);
          setDocuments(docs || []);
        }
        if (!prefetchedProjects) {
          const projs = await projectService.getProjectsByUserId(user.id);
          setProjects(projs || []);
        }
        if (!user.photo_2_url) {
          const p2 = await userInformationService.getSecondaryPhoto(user.id);
          if (p2) {
            setSecondaryPhotoUrl(p2);
          }
        }
      } catch (err) {
        console.warn('Erreur chargement données annexes:', err);
      } finally {
        setLoadingData(false);
      }
    };

    loadData();
  }, [isOpen, user.id, user.photo_2_url, prefetchedDocuments, prefetchedProjects]);

  if (!isOpen) return null;

  const hasPrimaryPhoto = Boolean(primaryPhotoUrl);
  const hasSecondaryPhoto = Boolean(secondaryPhotoUrl);

  const toggleSection = (key: keyof PdfSectionOptions) => {
    setSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSelectAll = () => {
    setSections({
      personalInfo: true,
      medicalInfo: true,
      emergencyContact: true,
      references: true,
      education: true,
      experienceSkills: true,
      projects: true,
      documents: true,
      internalNotes: true,
    });
  };

  const handleDeselectAll = () => {
    setSections({
      personalInfo: false,
      medicalInfo: false,
      emergencyContact: false,
      references: false,
      education: false,
      experienceSkills: false,
      projects: false,
      documents: false,
      internalNotes: false,
    });
  };

  const selectedCount = Object.values(sections).filter(Boolean).length;

  // Téléchargement direct d'une photo individuelle
  const handleDownloadSinglePhoto = async (
    photoUrl: string,
    fileName: string,
    photoKey: string
  ) => {
    setDownloadingPhoto(photoKey);
    try {
      const res = await fetch(photoUrl);
      const blob = await res.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(objectUrl);
    } catch {
      const link = document.createElement('a');
      link.href = photoUrl;
      link.target = '_blank';
      link.download = fileName;
      link.click();
    } finally {
      setDownloadingPhoto(null);
    }
  };

  const handleGenerate = async () => {
    if (selectedCount === 0) {
      setErrorMessage(
        pdfLanguage === 'EN'
          ? 'Please select at least one section to include in the PDF.'
          : 'Veuillez sélectionner au moins une section à inclure dans le PDF.'
      );
      return;
    }

    setGenerating(true);
    setErrorMessage(null);

    try {
      await pdfGenerationService.generateEmployeeDossier(
        user,
        sections,
        {
          includeAttachedFiles: sections.documents && includeAttachedFiles,
          includePrimaryPhoto: Boolean(hasPrimaryPhoto && includePrimaryPhoto),
          includeSecondaryPhoto: Boolean(hasSecondaryPhoto && includeSecondaryPhoto),
          primaryPhotoUrl: primaryPhotoUrl,
          secondaryPhotoUrl: secondaryPhotoUrl,
          language: pdfLanguage,
        },
        documents,
        projects,
        (status) => {
          setMergeStatus(status);
        }
      );

      // Fermer après succès
      setTimeout(() => {
        setGenerating(false);
        setMergeStatus(null);
        onClose();
      }, 700);
    } catch (err: any) {
      console.error('Erreur génération PDF:', err);
      setErrorMessage(
        err.message ||
          (pdfLanguage === 'EN'
            ? 'An error occurred while generating the PDF.'
            : 'Une erreur est survenue lors de la création du PDF.')
      );
      setGenerating(false);
    }
  };

  const isEn = pdfLanguage === 'EN';

  const sectionDefinitions: Array<{
    key: keyof PdfSectionOptions;
    title: string;
    description: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      key: 'personalInfo',
      title: isEn ? '1. Personal Information' : '1. Informations Personnelles',
      description: isEn
        ? 'Civil status, contact info, address, national ID'
        : 'État civil, coordonnées, adresse, identifiant national',
      icon: <User className="w-4 h-4 text-[#110195] dark:text-blue-400" />,
    },
    {
      key: 'medicalInfo',
      title: isEn ? '2. Medical Information' : '2. Informations Médicales',
      description: isEn
        ? 'Blood type, allergies, medications, specific conditions'
        : 'Groupe sanguin, allergies, traitements, conditions particulières',
      icon: <HeartPulse className="w-4 h-4 text-rose-500" />,
    },
    {
      key: 'emergencyContact',
      title: isEn ? '3. Emergency Contact' : '3. Contact d’Urgence',
      description: isEn
        ? 'Primary & secondary emergency contacts and phone numbers'
        : 'Personne à contacter en cas d’urgence & coordonnées',
      icon: <PhoneCall className="w-4 h-4 text-emerald-500" />,
    },
    {
      key: 'references',
      title: isEn ? '4. References' : '4. Références Professionnelles',
      description: isEn
        ? 'Professional and personal reference contacts'
        : 'Contacts de recommandations professionnelles',
      icon: <Users className="w-4 h-4 text-indigo-500" />,
    },
    {
      key: 'education',
      title: isEn ? '5. Education' : '5. Formation & Éducation',
      description: isEn
        ? 'Academic background, degrees, diplomas and institutions'
        : 'Parcours académique, diplômes, universités et années',
      icon: <GraduationCap className="w-4 h-4 text-amber-500" />,
    },
    {
      key: 'experienceSkills',
      title: isEn ? '6. Experience & Skills' : '6. Expérience & Compétences',
      description: isEn
        ? 'Key skills, languages spoken, computer proficiency'
        : 'Années d’expérience, compétences clés, langues parlées',
      icon: <Layers className="w-4 h-4 text-cyan-500" />,
    },
    {
      key: 'projects',
      title: isEn ? '7. Projects & Missions' : '7. Projets & Missions',
      description: isEn
        ? `Assignment history, company clients and rates (${projects.length} project(s))`
        : `Historique des affectations, clients et rémunérations (${projects.length} projet(s))`,
      icon: <Briefcase className="w-4 h-4 text-[#FC9905]" />,
      badge: isEn ? `${projects.length} project(s)` : `${projects.length} projet(s)`,
    },
    {
      key: 'documents',
      title: isEn ? '8. Documents & Attachments' : '8. Documents & Pièces Jointes',
      description: isEn
        ? `Summary listing & full page merge of ${documents.length} attachment(s)`
        : `Listing récapitulatif & fusion des ${documents.length} pièce(s) jointe(s)`,
      icon: <Paperclip className="w-4 h-4 text-purple-500" />,
      badge: isEn ? `${documents.length} doc(s)` : `${documents.length} document(s)`,
    },
    {
      key: 'internalNotes',
      title: isEn ? '9. Internal Notes' : '9. Notes Internes',
      description: isEn
        ? 'Confidential HR administrative follow-up notes'
        : 'Commentaires administratifs et notes internes de suivi',
      icon: <StickyNote className="w-4 h-4 text-amber-600" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] overflow-y-auto flex flex-col">
        {/* En-tête */}
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#110195]/10 dark:bg-[#110195]/30 flex items-center justify-center text-[#110195] dark:text-[#FC9905]">
              <Download className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#110195] dark:text-white">
                {isEn ? 'Download Employee Dossier' : 'Télécharger le Dossier Employé'}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                {isEn
                  ? `Customized PDF generation for ${user.first_name} ${user.last_name}`
                  : `Génération personnalisée du PDF pour ${user.first_name} ${user.last_name}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={generating}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* =========================================================
            LANGUAGE SELECTION (ENGLISH vs FRANÇAIS)
        ========================================================== */}
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider block">
              {isEn ? 'PDF Document Language' : 'Langue du Document PDF'}
            </span>
            <span className="text-[11px] text-gray-500 dark:text-gray-400">
              {isEn
                ? 'Select language for the exported PDF file'
                : 'Sélectionnez la langue d’exportation pour le fichier PDF'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 bg-white dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setPdfLanguage('EN')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                pdfLanguage === 'EN'
                  ? 'bg-[#110195] text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <span>English</span>
              {pdfLanguage === 'EN' && <span className="w-1.5 h-1.5 rounded-full bg-[#FC9905]" />}
            </button>
            <button
              type="button"
              onClick={() => setPdfLanguage('FR')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                pdfLanguage === 'FR'
                  ? 'bg-[#110195] text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <span>Français</span>
              {pdfLanguage === 'FR' && <span className="w-1.5 h-1.5 rounded-full bg-[#FC9905]" />}
            </button>
          </div>
        </div>

        {/* =========================================================
            SÉLECTION DES PHOTOS DE L'EMPLOYÉ (CONDITIONNELLE)
            Affichée UNIQUEMENT si au moins une photo existe
        ========================================================== */}
        {(hasPrimaryPhoto || hasSecondaryPhoto) && (
          <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/50 mb-5 animate-in fade-in space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#110195] dark:text-[#FC9905]" />
                <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Photos de l'employé
                </span>
              </div>
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                {[hasPrimaryPhoto && 'Photo 1 (Profil)', hasSecondaryPhoto && 'Photo 2 (Deuxième)'].filter(Boolean).join(' & ')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option Photo 1 (Affichée uniquement si Photo 1 existe) */}
              {hasPrimaryPhoto && (
                <div
                  className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    includePrimaryPhoto
                      ? 'bg-white dark:bg-gray-800 border-[#110195]/40 shadow-xs'
                      : 'bg-gray-50 dark:bg-gray-900/50 border-gray-200 dark:border-gray-800 opacity-60'
                  }`}
                >
                  <label className="flex items-center gap-3 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={includePrimaryPhoto}
                      onChange={(e) => setIncludePrimaryPhoto(e.target.checked)}
                      disabled={generating}
                      className="w-4 h-4 rounded text-[#110195] focus:ring-[#110195] border-gray-300 cursor-pointer shrink-0"
                    />
                    <img
                      src={primaryPhotoUrl!}
                      alt="Photo 1 - Profil"
                      className="w-10 h-10 rounded-lg object-cover border border-gray-200 dark:border-gray-700 shrink-0 bg-white"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        Photo 1 (Profil)
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                        {includePrimaryPhoto ? 'Incluse dans le PDF' : 'Non incluse'}
                      </p>
                    </div>
                  </label>

                  {/* Bouton de téléchargement direct du fichier photo 1 */}
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadSinglePhoto(
                        primaryPhotoUrl!,
                        `Photo1_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
                        'photo1'
                      )
                    }
                    disabled={downloadingPhoto === 'photo1'}
                    className="p-2 rounded-lg bg-gray-100 hover:bg-[#110195] hover:text-white text-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-[#110195] transition-colors shrink-0 cursor-pointer"
                    title="Télécharger directement Photo 1"
                  >
                    {downloadingPhoto === 'photo1' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}

              {/* Option Photo 2 (Affichée uniquement si Photo 2 existe) */}
              {hasSecondaryPhoto && (
                <div
                  className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    includeSecondaryPhoto
                      ? 'bg-white dark:bg-gray-800 border-[#FC9905]/50 shadow-xs'
                      : 'bg-gray-50 dark:bg-gray-900/50 border-gray-200 dark:border-gray-800 opacity-60'
                  }`}
                >
                  <label className="flex items-center gap-3 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={includeSecondaryPhoto}
                      onChange={(e) => setIncludeSecondaryPhoto(e.target.checked)}
                      disabled={generating}
                      className="w-4 h-4 rounded text-[#FC9905] focus:ring-[#FC9905] border-gray-300 cursor-pointer shrink-0"
                    />
                    <img
                      src={secondaryPhotoUrl!}
                      alt="Photo 2 - Secondaire"
                      className="w-10 h-10 rounded-lg object-cover border border-gray-200 dark:border-gray-700 shrink-0 bg-white"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        Photo 2 (Deuxième)
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                        {includeSecondaryPhoto ? 'Incluse dans le PDF' : 'Non incluse'}
                      </p>
                    </div>
                  </label>

                  {/* Bouton de téléchargement direct du fichier photo 2 */}
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadSinglePhoto(
                        secondaryPhotoUrl!,
                        `Photo2_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
                        'photo2'
                      )
                    }
                    disabled={downloadingPhoto === 'photo2'}
                    className="p-2 rounded-lg bg-gray-100 hover:bg-[#FC9905] hover:text-white text-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-[#FC9905] transition-colors shrink-0 cursor-pointer"
                    title="Télécharger directement Photo 2"
                  >
                    {downloadingPhoto === 'photo2' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Info rapide */}
        <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-900/60 p-3.5 rounded-2xl border border-gray-200/80 dark:border-gray-800 mb-5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#FC9905]" />
            <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
              {selectedCount} section(s) sélectionnée(s) sur 9
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSelectAll}
              disabled={generating}
              className="text-xs font-bold text-[#110195] dark:text-[#FC9905] hover:underline cursor-pointer"
            >
              Tout cocher
            </button>
            <span className="text-xs text-gray-300 dark:text-gray-700">|</span>
            <button
              type="button"
              onClick={handleDeselectAll}
              disabled={generating}
              className="text-xs font-bold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer"
            >
              Tout décocher
            </button>
          </div>
        </div>

        {/* Liste des sections sélectionnables */}
        <div className="space-y-2.5 mb-5 flex-1">
          {sectionDefinitions.map((sec) => {
            const isChecked = sections[sec.key];
            return (
              <div
                key={sec.key}
                onClick={() => !generating && toggleSection(sec.key)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isChecked
                    ? 'bg-blue-50/60 dark:bg-[#110195]/15 border-[#110195]/30 dark:border-[#110195]/50 shadow-xs'
                    : 'bg-white dark:bg-gray-800/40 border-gray-200/80 dark:border-gray-800 hover:border-gray-300 opacity-70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isChecked
                        ? 'bg-white dark:bg-gray-800 shadow-xs'
                        : 'bg-gray-100 dark:bg-gray-800'
                    }`}
                  >
                    {sec.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-bold truncate ${
                          isChecked
                            ? 'text-gray-900 dark:text-white'
                            : 'text-gray-600 dark:text-gray-400'
                        }`}
                      >
                        {sec.title}
                      </span>
                      {sec.badge && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#110195]/10 dark:bg-[#110195]/30 text-[#110195] dark:text-[#FC9905]">
                          {sec.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {sec.description}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {isChecked ? (
                    <CheckCircle2 className="w-5 h-5 text-[#110195] dark:text-[#FC9905]" />
                  ) : (
                    <Circle className="w-5 h-5 text-gray-300 dark:text-gray-600" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Option avancée : Fusionner les fichiers physiques */}
        {sections.documents && (
          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 mb-5 animate-in fade-in">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAttachedFiles}
                onChange={(e) => setIncludeAttachedFiles(e.target.checked)}
                disabled={generating}
                className="mt-1 w-4 h-4 rounded text-[#FC9905] focus:ring-[#FC9905] border-gray-300 cursor-pointer"
              />
              <div className="text-xs">
                <p className="font-bold text-gray-900 dark:text-white">
                  {isEn
                    ? `Attach and merge physical documents (${documents.length} file(s))`
                    : `Rattacher et fusionner les documents physiques (${documents.length} fichier(s))`}
                </p>
                <p className="text-gray-600 dark:text-gray-300 mt-0.5">
                  {isEn
                    ? 'PDF files will be inserted full-page at the end, and images converted into A4 appendices.'
                    : 'Les PDF seront insérés en pleine page à la fin du document et les images converties en annexes A4.'}
                </p>
              </div>
            </label>
          </div>
        )}

        {/* Message d'avertissement confidentialité */}
        <div className="flex items-center gap-2 text-[11px] text-gray-400 dark:text-gray-500 mb-4 px-1">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isEn
              ? 'This document contains confidential personal employee information.'
              : 'Ce dossier contient des données personnelles et confidentielles d\'administration.'}
          </span>
        </div>

        {/* Affichage d'erreur */}
        {errorMessage && (
          <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs font-semibold text-red-600 dark:text-red-300 flex items-center gap-2 mb-4 animate-in fade-in">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Boutons d'action */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={generating}
            className="flex-1 py-3.5 rounded-xl font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isEn ? 'Cancel' : 'Annuler'}
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || selectedCount === 0 || loadingData}
            className="flex-1 py-3.5 rounded-xl font-bold text-white bg-[#FC9905] hover:bg-orange-600 transition-colors shadow-lg shadow-orange-500/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {mergeStatus?.stage === 'merging'
                    ? (isEn
                        ? `Merging documents (${mergeStatus.processed}/${mergeStatus.total})...`
                        : `Fusion documents (${mergeStatus.processed}/${mergeStatus.total})...`)
                    : (isEn ? 'Generating PDF...' : 'Génération du PDF...')}
                </span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>{isEn ? 'Download PDF' : 'Télécharger le PDF'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default DownloadPdfModal;

