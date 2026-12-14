
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Save,
  Loader2,
  Upload,
  User,
  UserRound,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  HeartPulse,
  ShieldAlert,
  GraduationCap,
  Languages,
  Briefcase,
  FileText,
  Users,
  Droplets,
  Pill,
  AlertTriangle,
  CheckCircle2,
  Camera,
  Contact,
  Building2,
  ShieldCheck,
  Link as LinkIcon,
  ZoomIn,
  Trash2,
  Image as ImageIcon,
  MessageSquare,
  Eye,
  Plus,
  Download,
  Edit2,
  FolderKanban,
  FileCheck,
} from 'lucide-react';

import { UserInformation, UserProject, UserDocument } from '../../types/userInformation';
import { userInformationService } from '../../services/userInformationService';
import { documentService } from '../../services/documentService';
import { userProjectService } from '../../services/userProjectService';
import PhotoLightboxModal from './PhotoLightboxModal';
import { AddProjectModal } from './settings/AddProjectModal';
import {
  filterAllowedInput,
  InputRestrictionType,
  isValidEmail,
  isValidName,
  isValidNationalId,
  isValidPhone,
  sanitizeObject,
  formatDateForInput,
  normalizeDateForSave,
} from '../../utils/security';

export const RELIGION_OPTIONS = [
  { value: 'Christianisme', label: 'Christianisme (Christianity)' },
  { value: 'Catholicisme', label: 'Catholicisme (Catholicism)' },
  { value: 'Protestantisme', label: 'Protestantisme (Protestantism)' },
  { value: 'Évangélique', label: 'Évangélique (Evangelical)' },
  { value: 'Baptiste', label: 'Baptiste (Baptist)' },
  { value: 'Adventiste', label: 'Adventiste (Adventist)' },
  { value: 'Témoins de Jéhovah', label: 'Témoins de Jéhovah (Jehovah’s Witnesses)' },
  { value: 'Islam', label: 'Islam' },
  { value: 'Judaïsme', label: 'Judaïsme (Judaism)' },
  { value: 'Vaudou', label: 'Vaudou (Vodou)' },
  { value: 'Agnostique', label: 'Agnostique (Agnostic)' },
  { value: 'Athée', label: 'Athée (Atheist)' },
  { value: 'Autre', label: 'Autre (Other)...' },
];

export const LANGUAGE_OPTIONS = [
  { id: 'Spanish', label: 'Spanish (Espagnol)' },
  { id: 'English', label: 'English (Anglais)' },
  { id: 'French', label: 'French (Français)' },
  { id: 'Creole', label: 'Creole (Créole)' },
  { id: 'Other', label: 'Other (Autre)' },
];

interface EmployeeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    data: Partial<UserInformation>,
    photoFile?: File,
    photo2File?: File,
    photo2Url?: string
  ) => Promise<void>;
  initialData?: UserInformation | null;
  title: string;
}

interface InputFieldProps {
  label: string;
  name: string;
  value: any;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  icon?: React.ElementType;
  description?: string;
  restriction?: InputRestrictionType;
  maxLength?: number;
  error?: string;
  labelRight?: React.ReactNode;
}

const InputField = ({
  label,
  name,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
  icon: Icon,
  description,
  restriction,
  maxLength,
  error,
  labelRight,
}: InputFieldProps) => {
  let inputMode: 'text' | 'numeric' | 'tel' | 'email' | undefined;
  if (restriction === 'numeric') inputMode = 'numeric';
  else if (restriction === 'phone') inputMode = 'tel';
  else if (restriction === 'email' || type === 'email') inputMode = 'email';
  else if (type === 'tel') inputMode = 'tel';

  const handleInternalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (restriction) {
      const orig = e.target.value;
      const clean = filterAllowedInput(orig, restriction);
      if (clean !== orig) {
        e.target.value = clean;
      }
    }
    onChange(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      e.key === 'Backspace' ||
      e.key === 'Delete' ||
      e.key === 'Tab' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'Enter' ||
      e.key === 'Escape' ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }

    if (restriction === 'numeric') {
      if (!/^[0-9.]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'phone') {
      if (!/^[0-9+\s().\-]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'national_id') {
      if (!/^[a-zA-Z0-9\-\s/]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'name' || restriction === 'location') {
      if (/^[0-9<>/{}[\]=;:+_!@#$%^&*()\\|?`~]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'email') {
      if (/\s/.test(e.key) || /["'`;<>()]/.test(e.key)) {
        e.preventDefault();
      }
    }
  };

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`employee-${name}`}
          className="flex items-center gap-2 text-sm font-semibold text-[#110195] dark:text-white select-none"
        >
          {Icon && (
            <Icon className="w-4 h-4 text-[#110195] dark:text-[#FC9905]" strokeWidth={2} />
          )}
          <span>{label}</span>
          {required && <span className="text-[#FC9905]">*</span>}
        </label>
        {labelRight && <div>{labelRight}</div>}
      </div>
      {description && (
        <p className="text-[11px] text-gray-500 dark:text-gray-400">
          {description}
        </p>
      )}
      <input
        id={`employee-${name}`}
        type={type}
        name={name}
        inputMode={inputMode}
        maxLength={maxLength}
        required={required}
        value={(value as string) || ''}
        onChange={handleInternalChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className={`
          pointer-events-auto
          relative
          z-10
          w-full
          h-11
          px-4
          rounded-lg
          border
          ${error ? 'border-red-500 ring-1 ring-red-500' : 'border-gray-300 dark:border-gray-700'}
          bg-white
          dark:bg-[#0B0F19]
          text-gray-900
          dark:text-white
          placeholder:text-gray-400
          dark:placeholder:text-gray-600
          outline-none
          cursor-text
          transition-all
          focus:border-[#110195]
          focus:ring-2
          focus:ring-[#110195]/20
          hover:border-[#FC9905]
        `}
      />
      {error && (
        <span className="text-red-500 text-xs font-medium block">
          {error}
        </span>
      )}
    </div>
  );
};

interface SelectFieldProps {
  label: string;
  name: string;
  value: any;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
  icon?: React.ElementType;
  description?: string;
}

const SelectField = ({
  label,
  name,
  value,
  onChange,
  children,
  icon: Icon,
  description,
}: SelectFieldProps) => {
  const strVal = typeof value === 'string' ? value.trim() : '';
  const isPlaceholder = !strVal || [
    'select status',
    'select gender',
    'select training',
    'select level',
    'select marital status',
    'select role',
    'sélectionner',
    'selectionner',
    'choisir',
  ].includes(strVal.toLowerCase());

  let controlledValue = isPlaceholder ? '' : strVal;
  if (name === 'status' && controlledValue) {
    controlledValue = controlledValue.toLowerCase();
  }

  return (
    <div className="w-full space-y-1.5">
      <label
        htmlFor={`employee-${name}`}
        className="flex items-center gap-2 text-sm font-semibold text-[#110195] dark:text-white select-none"
      >
        {Icon && (
          <Icon className="w-4 h-4 text-[#110195] dark:text-[#FC9905]" strokeWidth={2} />
        )}
        <span>{label}</span>
      </label>
      {description && (
        <p className="text-[11px] text-gray-500 dark:text-gray-400">
          {description}
        </p>
      )}
      <select
        id={`employee-${name}`}
        name={name}
        value={controlledValue}
        onChange={(e) => {
          const v = e.target.value;
          const isBlankPlaceholder = !v || [
            'select status',
            'select gender',
            'select training',
            'select level',
            'select marital status',
            'select role',
            'sélectionner',
            'selectionner',
            'choisir',
          ].includes(v.trim().toLowerCase());

          if (isBlankPlaceholder) {
            const syntheticEvent = {
              ...e,
              target: {
                ...e.target,
                name,
                value: '',
              },
            } as React.ChangeEvent<HTMLSelectElement>;
            onChange(syntheticEvent);
          } else {
            onChange(e);
          }
        }}
        className="
          pointer-events-auto
          relative
          z-10
          w-full
          h-11
          px-4
          rounded-lg
          border
          border-gray-300
          dark:border-gray-700
          bg-white
          dark:bg-[#0B0F19]
          text-gray-900
          dark:text-white
          outline-none
          cursor-pointer
          transition-all
          focus:border-[#110195]
          focus:ring-2
          focus:ring-[#110195]/20
          hover:border-[#FC9905]
        "
      >
        {children}
      </select>
    </div>
  );
};

const SectionHeader = ({
  icon: Icon,
  title: sectionTitle,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) => (
  <div className="flex items-start gap-3 pb-4 border-b border-[#110195]/15 dark:border-gray-800">
    <div className="w-10 h-10 shrink-0 rounded-lg bg-[#110195] flex items-center justify-center">
      <Icon className="w-5 h-5 text-white" strokeWidth={2} />
    </div>
    <div>
      <h3 className="text-base font-bold text-[#110195] dark:text-white">
        {sectionTitle}
      </h3>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
        {description}
      </p>
    </div>
  </div>
);

export default function EmployeeFormModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  title,
}: EmployeeFormModalProps) {
  const [formData, setFormData] =
    useState<Partial<UserInformation>>({});

  const [photoFile, setPhotoFile] =
    useState<File | undefined>();

  const [photoPreview, setPhotoPreview] =
    useState<string | null>(null);

  const [photo2File, setPhoto2File] =
    useState<File | undefined>();

  const [photo2Preview, setPhoto2Preview] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photo2UrlInput, setPhoto2UrlInput] = useState('');
  const [isPhotoLightboxOpen, setIsPhotoLightboxOpen] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [lightboxTitle, setLightboxTitle] = useState<string>('Employee Photo');
  const [lightboxFileName, setLightboxFileName] = useState<string>('photo_employee.jpg');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Projects state for editing employee project assignments
  const [projects, setProjects] = useState<UserProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState<boolean>(false);
  const [projectSuccessMsg, setProjectSuccessMsg] = useState<string | null>(null);
  const [isAddProjectModalOpen, setIsAddProjectModalOpen] = useState<boolean>(false);
  const [projectsRefreshKey, setProjectsRefreshKey] = useState<number>(0);

  // Religion state
  const [selectedReligion, setSelectedReligion] = useState<string>('');
  const [customReligion, setCustomReligion] = useState<string>('');

  // Spoken languages state
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [otherLanguage, setOtherLanguage] = useState<string>('');

  // ID Photo state
  const [idPhotoUrl, setIdPhotoUrl] = useState<string | null>(null);
  const [isIdLightboxOpen, setIsIdLightboxOpen] = useState(false);
  const [uploadingIdCard, setUploadingIdCard] = useState(false);
  const idFileInputRef = useRef<HTMLInputElement | null>(null);

  // Documents state for editing employee documents
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState<boolean>(false);
  const [documentSuccessMsg, setDocumentSuccessMsg] = useState<string | null>(null);
  const [documentErrorMsg, setDocumentErrorMsg] = useState<string | null>(null);

  // Add Document Modal state
  const [isAddDocModalOpen, setIsAddDocModalOpen] = useState<boolean>(false);
  const [newDocFile, setNewDocFile] = useState<File | null>(null);
  const [newDocName, setNewDocName] = useState<string>('');
  const [newDocType, setNewDocType] = useState<string>('Contrat de travail');
  const [newDocIssueDate, setNewDocIssueDate] = useState<string>('');
  const [newDocExpiryDate, setNewDocExpiryDate] = useState<string>('');
  const [newDocNotes, setNewDocNotes] = useState<string>('');
  const [uploadingDoc, setUploadingDoc] = useState<boolean>(false);

  // Edit Document Modal state
  const [editingDoc, setEditingDoc] = useState<UserDocument | null>(null);
  const [editDocName, setEditDocName] = useState<string>('');
  const [editDocType, setEditDocType] = useState<string>('Contrat de travail');
  const [editDocIssueDate, setEditDocIssueDate] = useState<string>('');
  const [editDocExpiryDate, setEditDocExpiryDate] = useState<string>('');
  const [editDocNotes, setEditDocNotes] = useState<string>('');
  const [editDocFile, setEditDocFile] = useState<File | null>(null);
  const [savingDocEdit, setSavingDocEdit] = useState<boolean>(false);

  // Delete Document Modal state
  const [deletingDoc, setDeletingDoc] = useState<UserDocument | null>(null);
  const [deletingDocLoading, setDeletingDocLoading] = useState<boolean>(false);

  useEffect(() => {
    if (initialData) {
      const dobFormatted = formatDateForInput(initialData.date_of_birth);
      const joinedDateFormatted = formatDateForInput(
        initialData.date_joined_company || (initialData as any).joined_company_date
      );
      setFormData({
        role: initialData.role || 'staff',
        ...initialData,
        date_of_birth: dobFormatted,
        date_joined_company: joinedDateFormatted,
        joined_company_date: joinedDateFormatted,
        status: initialData.status ? initialData.status.toLowerCase() : 'active',
      });
      setPhotoPreview(initialData.photo_url || null);
      setPhotoUrlInput(initialData.photo_url || '');

      // Initialize Religion Select / Other Input
      const rawRel = (initialData.religion || '').trim();
      const matchedRel = RELIGION_OPTIONS.find(
        (r) => r.value.toLowerCase() === rawRel.toLowerCase() && r.value !== 'Autre'
      );
      if (matchedRel) {
        setSelectedReligion(matchedRel.value);
        setCustomReligion('');
      } else if (rawRel) {
        setSelectedReligion('Autre');
        const customText = rawRel.replace(/^Autre\s*\((.*)\)$/i, '$1').replace(/^Autre:?\s*/i, '');
        setCustomReligion(customText || rawRel);
      } else {
        setSelectedReligion('');
        setCustomReligion('');
      }

      // Initialize Spoken Languages Pastilles (Chips)
      const rawLang = (initialData.spoken_languages || initialData.languages || '').trim();
      const parsedLangs: string[] = [];
      let parsedOther = '';
      if (/english|anglais/i.test(rawLang)) parsedLangs.push('English');
      if (/french|français/i.test(rawLang)) parsedLangs.push('French');
      if (/spanish|espagnol/i.test(rawLang)) parsedLangs.push('Spanish');
      if (/creole|créole/i.test(rawLang)) parsedLangs.push('Creole');

      const langTokens = rawLang.split(/[,;/+]+/).map((s) => s.trim()).filter(Boolean);
      const knownLangRegex = /^(english|anglais|french|français|spanish|espagnol|creole|créole)$/i;
      const extras = langTokens.filter((t) => !knownLangRegex.test(t));
      if (extras.length > 0) {
        parsedLangs.push('Other');
        parsedOther = extras.join(', ').replace(/^Other\s*\((.*)\)$/i, '$1').replace(/^Other:?\s*/i, '');
      } else if (/other|autre/i.test(rawLang) && !parsedLangs.includes('Other')) {
        parsedLangs.push('Other');
      }
      setSelectedLanguages(parsedLangs);
      setOtherLanguage(parsedOther);

      // Load secondary photo if available in initialData or fetch from user_documents
      if (initialData.photo_2_url) {
        setPhoto2Preview(initialData.photo_2_url);
        setPhoto2UrlInput(initialData.photo_2_url);
      } else if (initialData.id) {
        userInformationService.getSecondaryPhoto(initialData.id).then((p2) => {
          if (p2) {
            setPhoto2Preview(p2);
            setPhoto2UrlInput(p2);
          } else {
            setPhoto2Preview(null);
            setPhoto2UrlInput('');
          }
        });
      } else {
        setPhoto2Preview(null);
        setPhoto2UrlInput('');
      }

      // Load ID card photo if available in initialData or fetch from user_documents
      const directIdUrl = initialData.id_url || (initialData as any).id_photo_url || (initialData as any).idCardUrl || null;
      if (directIdUrl) {
        setIdPhotoUrl(directIdUrl);
      }

      // Load documents if editing existing employee
      if (initialData.id) {
        setLoadingDocuments(true);
        documentService
          .getDocumentsByUserId(initialData.id)
          .then((docs) => {
            const docList = docs || [];
            setDocuments(docList);
            if (!directIdUrl) {
              const idDoc = docList.find(
                (d) =>
                  (d.document_type && /id|cin|nif|pièce|identit/i.test(d.document_type)) ||
                  (d.document_name && /id|cin|nif|pièce|identit/i.test(d.document_name))
              );
              if (idDoc?.file_url) {
                setIdPhotoUrl(idDoc.file_url);
              } else {
                setIdPhotoUrl(null);
              }
            }
          })
          .catch((err) => {
            console.warn('Error loading employee documents:', err);
            setDocuments([]);
            if (!directIdUrl) setIdPhotoUrl(null);
          })
          .finally(() => setLoadingDocuments(false));
      } else {
        setDocuments([]);
        if (!directIdUrl) setIdPhotoUrl(null);
      }

      // Load projects if editing existing employee
      if (initialData.id) {
        setLoadingProjects(true);
        userProjectService
          .getProjectsByUserId(initialData.id)
          .then((data) => setProjects(data || []))
          .catch((err) => console.warn('Error loading employee projects:', err))
          .finally(() => setLoadingProjects(false));
      } else {
        setProjects([]);
      }
    } else {
      setFormData({
        role: 'staff',
        status: 'active',
        education_graduated: false,
      });

      setSelectedReligion('');
      setCustomReligion('');
      setSelectedLanguages([]);
      setOtherLanguage('');
      setPhotoPreview(null);
      setPhotoUrlInput('');
      setPhoto2Preview(null);
      setPhoto2UrlInput('');
      setIdPhotoUrl(null);
      setProjects([]);
      setDocuments([]);
      setDocumentSuccessMsg(null);
      setDocumentErrorMsg(null);
    }

    setPhotoFile(undefined);
    setPhoto2File(undefined);
    setFieldErrors({});
    setFormError(null);
  }, [initialData, isOpen, projectsRefreshKey]);

  // ID photo file upload handler
  const handleIdFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIdCard(true);
    try {
      const empId = initialData?.id || 'temp';
      const empName = `${formData.last_name || ''}_${formData.first_name || ''}`;
      const publicUrl = await userInformationService.uploadIdCard(empId, file, empName);
      setIdPhotoUrl(publicUrl);
      setFormData((prev) => ({ ...prev, id_url: publicUrl }));
    } catch (err) {
      console.warn('Error uploading ID photo:', err);
    } finally {
      setUploadingIdCard(false);
    }
  };

  const handleReligionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedReligion(val);
    if (val !== 'Autre') {
      setCustomReligion('');
      setFormData((prev) => ({ ...prev, religion: val }));
    } else {
      const relVal = customReligion.trim() ? `Autre (${customReligion.trim()})` : 'Autre';
      setFormData((prev) => ({ ...prev, religion: relVal }));
    }
  };

  const handleCustomReligionChange = (val: string) => {
    setCustomReligion(val);
    const relVal = val.trim() ? `Autre (${val.trim()})` : 'Autre';
    setFormData((prev) => ({ ...prev, religion: relVal }));
  };

  const toggleLanguagePill = (langId: string) => {
    setSelectedLanguages((prev) => {
      let updated: string[];
      if (prev.includes(langId)) {
        updated = prev.filter((l) => l !== langId);
      } else {
        updated = [...prev, langId];
      }

      const parts = updated.filter((l) => l !== 'Other');
      if (updated.includes('Other') && otherLanguage.trim()) {
        parts.push(`Other (${otherLanguage.trim()})`);
      } else if (updated.includes('Other')) {
        parts.push('Other');
      }

      const joined = parts.join(', ');
      setFormData((prevData) => ({
        ...prevData,
        spoken_languages: joined,
        languages: joined,
      }));

      return updated;
    });
  };

  const handleOtherLanguageChange = (val: string) => {
    setOtherLanguage(val);
    const parts = selectedLanguages.filter((l) => l !== 'Other');
    if (val.trim()) {
      parts.push(`Other (${val.trim()})`);
    } else if (selectedLanguages.includes('Other')) {
      parts.push('Other');
    }
    const joined = parts.join(', ');
    setFormData((prevData) => ({
      ...prevData,
      spoken_languages: joined,
      languages: joined,
    }));
  };

  const handleUpdateProjectField = (projectId: string, field: keyof UserProject, value: any) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, [field]: value } : p))
    );
  };

  const handleSaveIndividualProject = async (proj: UserProject) => {
    try {
      await userProjectService.updateProject(proj.id, proj);
      setProjectSuccessMsg(`Projet "${proj.project_name}" mis à jour avec succès !`);
      setTimeout(() => setProjectSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Error saving project:', err);
      alert('Erreur lors de la mise à jour du projet: ' + (err.message || ''));
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette affectation de projet ?')) return;
    try {
      await userProjectService.deleteProject(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err: any) {
      console.error('Error deleting project:', err);
      alert('Erreur lors de la suppression du projet: ' + (err.message || ''));
    }
  };

  // Fermeture avec la touche Escape + verrouillage du défilement du corps
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose, loading]);

  if (!isOpen) return null;

  /*
   * ============================================================
   * FORM CHANGE
   * ============================================================
   */

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement |
      HTMLSelectElement |
      HTMLTextAreaElement
    >
  ) => {
    const target = e.target;
    const { name, value, type } = target;

    let finalVal: any = value;
    if (type === 'checkbox') {
      finalVal = (target as HTMLInputElement).checked;
    } else if (typeof value === 'string') {
      const isPlaceholder = !value.trim() || [
        'select status',
        'select gender',
        'select training',
        'select level',
        'select marital status',
        'select role',
        'sélectionner',
        'selectionner',
        'choisir',
      ].includes(value.trim().toLowerCase());

      if (isPlaceholder) {
        finalVal = '';
      } else if (name === 'status') {
        finalVal = value.trim().toLowerCase();
      } else if (
        name === 'phone_primary' ||
        name === 'phone_secondary' ||
        name === 'emergency_contact_phone' ||
        name === 'emergency_contact_2_phone' ||
        name === 'work_reference_phone' ||
        name === 'personal_reference_phone'
      ) {
        finalVal = filterAllowedInput(value, 'phone');
      } else if (name === 'national_id') {
        finalVal = filterAllowedInput(value, 'national_id');
      } else if (
        name === 'first_name' ||
        name === 'last_name' ||
        name === 'preferred_name' ||
        name === 'emergency_contact_name' ||
        name === 'emergency_contact_2_name' ||
        name === 'work_reference_name' ||
        name === 'personal_reference_name' ||
        name === 'emergency_contact_relationship' ||
        name === 'emergency_contact_2_relationship' ||
        name === 'religion'
      ) {
        finalVal = filterAllowedInput(value, 'name');
      } else if (name === 'city' || name === 'country') {
        finalVal = filterAllowedInput(value, 'location');
      } else if (name === 'email') {
        finalVal = filterAllowedInput(value, 'email');
      } else if (
        name === 'monthly_salary' ||
        name === 'hourly_rate'
      ) {
        finalVal = value.replace(/[^0-9.]/g, '');
      } else if (
        name === 'vacation_days_allocated' ||
        name === 'sick_days_allocated'
      ) {
        finalVal = filterAllowedInput(value, 'numeric');
      }
    }

    setFormData((prev) => ({
      ...prev,
      [name]: finalVal,
      ...(name === 'date_joined_company' ? { joined_company_date: finalVal } : {}),
      ...(name === 'joined_company_date' ? { date_joined_company: finalVal } : {}),
    }));

    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  /*
   * ============================================================
   * PHOTOS (PRIMARY & SECONDARY)
   * ============================================================
   */

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoUrlInput('');
  };

  const handlePhotoUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const url = e.target.value;
    setPhotoUrlInput(url);
    setFormData((prev) => ({ ...prev, photo_url: url }));
    setPhotoFile(undefined);
    setPhotoPreview(url || null);
  };

  const handleRemovePhoto1 = () => {
    setPhotoFile(undefined);
    setPhotoPreview(null);
    setPhotoUrlInput('');
    setFormData((prev) => ({ ...prev, photo_url: null }));
  };

  const handlePhoto2Change = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhoto2File(file);
    setPhoto2Preview(URL.createObjectURL(file));
    setPhoto2UrlInput('');
  };

  const handlePhoto2UrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const url = e.target.value;
    setPhoto2UrlInput(url);
    setFormData((prev) => ({ ...prev, photo_2_url: url }));
    setPhoto2File(undefined);
    setPhoto2Preview(url || null);
  };

  const handleRemovePhoto2 = () => {
    setPhoto2File(undefined);
    setPhoto2Preview(null);
    setPhoto2UrlInput('');
    setFormData((prev) => ({ ...prev, photo_2_url: null }));
  };

  const openLightbox = (imageUrl: string, title: string, fileName?: string) => {
    setLightboxImageUrl(imageUrl);
    setLightboxTitle(title);
    if (fileName) {
      setLightboxFileName(fileName);
    } else {
      const empName = `${formData.first_name || 'employee'}_${formData.last_name || ''}`.trim();
      setLightboxFileName(`Photo_${empName}.jpg`);
    }
    setIsPhotoLightboxOpen(true);
  };

  // Document action handlers
  const handleViewDoc = (doc: UserDocument) => {
    const url = doc.file_url || doc.document_url;
    if (!url) return;
    const isImageOrPdf = url.match(/\.(jpeg|jpg|png|webp|pdf)($|\?)/i) || 
      (doc.file_type && /image|pdf/i.test(doc.file_type));
    if (isImageOrPdf) {
      openLightbox(url, `${doc.document_name} (${doc.document_type || 'Document'})`, doc.document_name);
    } else {
      window.open(url, '_blank');
    }
  };

  const handleDownloadDoc = (doc: UserDocument) => {
    const url = doc.file_url || doc.document_url;
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.download = doc.document_name || 'document';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocFile) {
      setDocumentErrorMsg('Veuillez sélectionner un fichier à téléverser.');
      return;
    }
    if (!newDocName.trim()) {
      setDocumentErrorMsg('Veuillez indiquer un nom pour le document.');
      return;
    }
    const empId = initialData?.id;
    if (!empId) {
      setDocumentErrorMsg("Veuillez d'abord enregistrer l'employé pour pouvoir lui associer des documents.");
      return;
    }

    setUploadingDoc(true);
    setDocumentErrorMsg(null);
    try {
      // 1. Upload to storage
      const { publicUrl } = await documentService.uploadDocument(newDocFile, empId);

      // 2. Insert record in user_documents
      const added = await documentService.addDocument(empId, {
        document_name: newDocName.trim(),
        document_type: newDocType,
        file_url: publicUrl,
        file_size: newDocFile.size,
        file_type: newDocFile.type,
        issue_date: newDocIssueDate || null,
        expiry_date: newDocExpiryDate || null,
        notes: newDocNotes.trim() || null,
      });

      // If document is ID card, also update idPhotoUrl
      if (/id|cin|nif|pièce|identit/i.test(newDocType) || /id|cin|nif|pièce|identit/i.test(newDocName)) {
        setIdPhotoUrl(publicUrl);
        setFormData((prev) => ({ ...prev, id_url: publicUrl }));
      }

      setDocuments((prev) => [added, ...prev]);
      setDocumentSuccessMsg(`Document "${newDocName.trim()}" ajouté avec succès !`);
      setTimeout(() => setDocumentSuccessMsg(null), 4000);

      // Reset modal state
      setNewDocFile(null);
      setNewDocName('');
      setNewDocType('Contrat de travail');
      setNewDocIssueDate('');
      setNewDocExpiryDate('');
      setNewDocNotes('');
      setIsAddDocModalOpen(false);
    } catch (err: any) {
      console.error('Error adding document:', err);
      setDocumentErrorMsg(err?.message || "Erreur lors de l'ajout du document.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSaveDocEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    if (!editDocName.trim()) {
      setDocumentErrorMsg('Le nom du document ne peut pas être vide.');
      return;
    }

    setSavingDocEdit(true);
    setDocumentErrorMsg(null);
    try {
      let fileUrl = editingDoc.file_url;
      let fileSize = editingDoc.file_size;
      let fileType = editingDoc.file_type;

      // If replacement file was selected
      if (editDocFile && initialData?.id) {
        const { publicUrl } = await documentService.uploadDocument(editDocFile, initialData.id);
        fileUrl = publicUrl;
        fileSize = editDocFile.size;
        fileType = editDocFile.type;
      }

      const updated = await documentService.updateDocument(editingDoc.id, {
        document_name: editDocName.trim(),
        document_type: editDocType,
        file_url: fileUrl,
        file_size: fileSize || undefined,
        file_type: fileType || undefined,
        issue_date: editDocIssueDate || null,
        expiry_date: editDocExpiryDate || null,
        notes: editDocNotes.trim() || null,
      });

      setDocuments((prev) => prev.map((d) => (d.id === editingDoc.id ? { ...d, ...updated } : d)));
      setDocumentSuccessMsg(`Document "${editDocName.trim()}" mis à jour avec succès !`);
      setTimeout(() => setDocumentSuccessMsg(null), 4000);

      setEditingDoc(null);
      setEditDocFile(null);
    } catch (err: any) {
      console.error('Error updating document:', err);
      setDocumentErrorMsg(err?.message || 'Erreur lors de la mise à jour du document.');
    } finally {
      setSavingDocEdit(false);
    }
  };

  const handleConfirmDeleteDoc = async () => {
    if (!deletingDoc) return;
    setDeletingDocLoading(true);
    setDocumentErrorMsg(null);
    try {
      let filePath: string | undefined;
      const fileUrl = deletingDoc.file_url || deletingDoc.document_url;
      if (fileUrl) {
        const parts = fileUrl.split('/agent-documents/');
        if (parts.length > 1) {
          filePath = decodeURIComponent(parts[1]);
        } else {
          const userParts = fileUrl.split('/user-documents/');
          if (userParts.length > 1) {
            filePath = decodeURIComponent(userParts[1]);
          }
        }
      }

      await documentService.deleteDocument(deletingDoc.id, filePath);
      setDocuments((prev) => prev.filter((d) => d.id !== deletingDoc.id));
      setDocumentSuccessMsg(`Document "${deletingDoc.document_name}" supprimé avec succès.`);
      setTimeout(() => setDocumentSuccessMsg(null), 4000);
      setDeletingDoc(null);
    } catch (err: any) {
      console.error('Error deleting document:', err);
      setDocumentErrorMsg(err?.message || 'Erreur lors de la suppression du document.');
    } finally {
      setDeletingDocLoading(false);
    }
  };

  /*
   * ============================================================
   * SUBMIT
   * ============================================================
   */

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    const errors: Record<string, string> = {};

    if (!formData.first_name || !String(formData.first_name).trim()) {
      errors.first_name = 'First name is required.';
    } else if (!isValidName(String(formData.first_name))) {
      errors.first_name = 'First name must contain letters only.';
    }

    if (!formData.last_name || !String(formData.last_name).trim()) {
      errors.last_name = 'Last name is required.';
    } else if (!isValidName(String(formData.last_name))) {
      errors.last_name = 'Last name must contain letters only.';
    }

    if (formData.email && String(formData.email).trim()) {
      if (!isValidEmail(String(formData.email))) {
        errors.email = 'Please enter a valid email address.';
      }
    }

    if (formData.phone_primary && String(formData.phone_primary).trim()) {
      if (!isValidPhone(String(formData.phone_primary))) {
        errors.phone_primary = 'Phone number cannot contain letters and must have at least 7 digits.';
      }
    }

    if (formData.phone_secondary && String(formData.phone_secondary).trim()) {
      if (!isValidPhone(String(formData.phone_secondary))) {
        errors.phone_secondary = 'Secondary phone cannot contain letters and must have at least 7 digits.';
      }
    }

    if (formData.emergency_contact_phone && String(formData.emergency_contact_phone).trim()) {
      if (!isValidPhone(String(formData.emergency_contact_phone))) {
        errors.emergency_contact_phone = 'Emergency phone cannot contain letters.';
      }
    }

    if (formData.emergency_contact_2_phone && String(formData.emergency_contact_2_phone).trim()) {
      if (!isValidPhone(String(formData.emergency_contact_2_phone))) {
        errors.emergency_contact_2_phone = 'Secondary emergency phone cannot contain letters.';
      }
    }

    if (formData.national_id && String(formData.national_id).trim()) {
      if (!isValidNationalId(String(formData.national_id))) {
        errors.national_id = 'Please enter a valid NIF/CIN or National ID.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please resolve the highlighted errors before saving.');
      return;
    }

    if (loading) return;

    setLoading(true);
    setFormError(null);

    try {
      // Deep sanitization against XSS and injection
      const sanitized = sanitizeObject(formData);
      if (idPhotoUrl) {
        sanitized.id_url = idPhotoUrl;
      }
      const effectivePhoto2Url = photo2UrlInput.trim() || (photo2Preview && !photo2File ? photo2Preview : undefined);
      
      // Save any edited projects
      if (initialData?.id && projects.length > 0) {
        for (const proj of projects) {
          if (proj.id) {
            try {
              await userProjectService.updateProject(proj.id, proj);
            } catch (pErr) {
              console.warn('Error saving project during employee update:', pErr);
            }
          }
        }
      }

      await onSave(sanitized, photoFile, photo2File, effectivePhoto2Url);
      onClose();
    } catch (err: any) {
      console.error(err);
      setFormError(err.message || 'Error saving employee data');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden">
      {/* Backdrop sombre flouté */}
      <div 
        className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
        onClick={() => {
          if (!loading) onClose();
        }}
      />

      {/* Boîte de dialogue modale centrée */}
      <div 
        className="relative w-full max-w-5xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[92vh] flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >

        {/* ======================================================
            COMPANY HEADER
        ======================================================= */}

        <div className="shrink-0 bg-white dark:bg-[#111827] border-b border-[#110195]/15 dark:border-gray-800">

          <div className="relative">

            <img
              src="/header.png"
              alt="Oversea Staffing Solutions"
              draggable={false}
              className="
                block
                w-full
                h-[85px]
                sm:h-[100px]
                object-contain
                bg-white
                dark:bg-[#111827]
              "
            />

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              aria-label="Close"
              className="
                absolute
                top-3
                right-3
                z-20
                w-9
                h-9
                flex
                items-center
                justify-center
                rounded-full
                bg-white
                dark:bg-gray-800
                border
                border-gray-200
                dark:border-gray-700
                text-[#110195]
                dark:text-gray-200
                hover:bg-[#110195]
                hover:text-white
                dark:hover:bg-[#FC9905]
                dark:hover:text-white
                transition-all
                shadow-sm
                disabled:opacity-50
                cursor-pointer
              "
            >
              <X className="w-5 h-5" />
            </button>

          </div>

          <div
            className="
              px-6
              sm:px-8
              py-3.5
              bg-[#110195]/[0.04]
              dark:bg-gray-800/40
              border-t
              border-[#FC9905]/20
            "
          >

            <div
              className="
                max-w-4xl
                mx-auto
                flex
                items-center
                justify-between
                gap-4
              "
            >

              <div>

                <div className="flex items-center gap-2">

                  <UserRound
                    className="w-5 h-5 text-[#110195] dark:text-[#FC9905]"
                    strokeWidth={2}
                  />

                  <h2
                    className="
                      text-xl
                      font-bold
                      text-[#110195]
                      dark:text-white
                    "
                  >
                    {title}
                  </h2>

                </div>

                <p
                  className="
                    text-xs
                    text-gray-500
                    dark:text-gray-400
                    mt-1
                    ml-7
                  "
                >
                  Complete all applicable employee information below.
                </p>

              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddProjectModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FC9905] hover:bg-[#e68a00] text-white text-xs font-bold shadow-md transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                  title="Lier à un projet existant ou créer un nouveau projet"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Add Project</span>
                </button>

                <div
                  className="
                    hidden
                    sm:flex
                    items-center
                    gap-2
                    text-xs
                    font-medium
                    text-[#110195]
                    dark:text-[#FC9905]
                  "
                >
                  <FileText className="w-4 h-4" />
                  Employee Record
                </div>
              </div>

            </div>

          </div>

        </div>


        {/* ======================================================
            FORM
        ======================================================= */}

        <form
          id="employee-form"
          onSubmit={handleSubmit}
          className="
            flex
            flex-col
            flex-1
            min-h-0
          "
        >

          {/* ====================================================
              SCROLLABLE CONTENT
          ===================================================== */}

          <div
            className="
              relative
              z-0
              flex-1
              min-h-0
              overflow-y-auto
              overflow-x-hidden
              pointer-events-auto
            "
          >

            <div
              className="
                w-full
                max-w-4xl
                mx-auto
                px-6
                sm:px-8
                py-8
                space-y-10
              "
            >

              {formError && (
                <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl text-red-700 dark:text-red-300 text-sm flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-red-500" />
                  <span className="font-medium">{formError}</span>
                </div>
              )}

              {/* ==================================================
                  EMPLOYEE INFORMATION
              =================================================== */}

              <section>

                <SectionHeader
                  icon={User}
                  title="Employee Information"
                  description="Basic identification and primary contact information."
                />

                <div
                  className="
                    grid
                    grid-cols-1
                    lg:grid-cols-[360px_minmax(0,1fr)]
                    gap-8
                    mt-6
                  "
                >

                  {/* PHOTOS: 1 (PROFILE) & 2 (SECONDARY) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-gray-50/80 dark:bg-[#0B0F19] border border-gray-200 dark:border-gray-800">
                    
                    {/* PHOTO 1: PHOTO DE PROFIL */}
                    <div className="flex flex-col items-center">
                      <div className="flex items-center justify-between w-full mb-2 px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#110195] dark:text-[#FC9905] flex items-center gap-1">
                          <User className="w-3 h-3" />
                          <span>Photo 1 (Profil)</span>
                        </span>
                        {photoPreview && (
                          <button
                            type="button"
                            onClick={handleRemovePhoto1}
                            className="p-1 rounded-md text-gray-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer"
                            title="Supprimer la photo 1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div
                        className="
                          relative
                          w-32
                          h-40
                          rounded-xl
                          overflow-hidden
                          border-2
                          border-dashed
                          border-[#110195]/30
                          bg-white
                          dark:bg-gray-900
                          group
                          mb-3
                          shadow-xs
                        "
                      >
                        {photoPreview ? (
                          <div
                            onClick={() => openLightbox(photoPreview, `${formData.first_name || ''} ${formData.last_name || ''} - Photo 1 (Profil)`)}
                            className="w-full h-full relative cursor-pointer group/photo"
                            title="Cliquer pour agrandir et télécharger la photo"
                          >
                            <img
                              src={photoPreview}
                              alt="Employee preview"
                              className="
                                block
                                w-full
                                h-full
                                object-cover
                                transition-transform
                                duration-300
                                group-hover/photo:scale-105
                              "
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/photo:opacity-100 transition-opacity flex flex-col items-center justify-center text-white p-1 text-center pointer-events-none">
                              <ZoomIn className="w-5 h-5 mb-0.5 text-[#FC9905]" />
                              <span className="text-[9px] font-bold uppercase tracking-wider">Agrandir</span>
                            </div>
                          </div>
                        ) : (
                          <div
                            className="
                              w-full
                              h-full
                              flex
                              flex-col
                              items-center
                              justify-center
                              gap-1.5
                              text-[#110195]/50
                            "
                          >
                            <Camera className="w-6 h-6" />
                            <span className="text-[10px] font-semibold text-center px-2">
                              Photo Principale
                            </span>
                          </div>
                        )}

                        <label
                          htmlFor="employee-photo"
                          className="
                            absolute
                            inset-x-0
                            bottom-0
                            z-20
                            h-8
                            bg-[#110195]/90
                            hover:bg-[#110195]
                            text-white
                            flex
                            items-center
                            justify-center
                            gap-1.5
                            cursor-pointer
                            opacity-0
                            group-hover:opacity-100
                            transition-opacity
                          "
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-bold">
                            Changer
                          </span>
                          <input
                            id="employee-photo"
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoChange}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="w-full">
                        <InputField
                          label="URL Photo 1"
                          name="photoUrlInput"
                          placeholder="https://..."
                          icon={LinkIcon}
                          value={photoUrlInput}
                          onChange={handlePhotoUrlChange}
                        />
                      </div>

                      {photoFile && (
                        <p className="text-[10px] text-gray-500 truncate max-w-[130px] mt-1 font-mono">
                          {photoFile.name}
                        </p>
                      )}
                    </div>

                    {/* PHOTO 2: DEUXIÈME PHOTO / ID / DOCUMENT */}
                    <div className="flex flex-col items-center">
                      <div className="flex items-center justify-between w-full mb-2 px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#110195] dark:text-[#FC9905] flex items-center gap-1">
                          <ImageIcon className="w-3 h-3" />
                          <span>Photo 2 (Deuxième)</span>
                        </span>
                        {photo2Preview && (
                          <button
                            type="button"
                            onClick={handleRemovePhoto2}
                            className="p-1 rounded-md text-gray-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer"
                            title="Supprimer la photo 2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div
                        className="
                          relative
                          w-32
                          h-40
                          rounded-xl
                          overflow-hidden
                          border-2
                          border-dashed
                          border-[#FC9905]/40
                          bg-white
                          dark:bg-gray-900
                          group
                          mb-3
                          shadow-xs
                        "
                      >
                        {photo2Preview ? (
                          <div
                            onClick={() => openLightbox(photo2Preview, `${formData.first_name || ''} ${formData.last_name || ''} - Photo 2 (Deuxième)`)}
                            className="w-full h-full relative cursor-pointer group/photo"
                            title="Cliquer pour agrandir et télécharger la photo 2"
                          >
                            <img
                              src={photo2Preview}
                              alt="Second employee preview"
                              className="
                                block
                                w-full
                                h-full
                                object-cover
                                transition-transform
                                duration-300
                                group-hover/photo:scale-105
                              "
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/photo:opacity-100 transition-opacity flex flex-col items-center justify-center text-white p-1 text-center pointer-events-none">
                              <ZoomIn className="w-5 h-5 mb-0.5 text-[#FC9905]" />
                              <span className="text-[9px] font-bold uppercase tracking-wider">Agrandir</span>
                            </div>
                          </div>
                        ) : (
                          <div
                            className="
                              w-full
                              h-full
                              flex
                              flex-col
                              items-center
                              justify-center
                              gap-1.5
                              text-[#FC9905]/70
                            "
                          >
                            <ImageIcon className="w-6 h-6" />
                            <span className="text-[10px] font-semibold text-center px-2">
                              Deuxième Photo
                            </span>
                          </div>
                        )}

                        <label
                          htmlFor="employee-photo-2"
                          className="
                            absolute
                            inset-x-0
                            bottom-0
                            z-20
                            h-8
                            bg-[#FC9905]/95
                            hover:bg-[#FC9905]
                            text-white
                            flex
                            items-center
                            justify-center
                            gap-1.5
                            cursor-pointer
                            opacity-0
                            group-hover:opacity-100
                            transition-opacity
                          "
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-bold">
                            Changer
                          </span>
                          <input
                            id="employee-photo-2"
                            type="file"
                            accept="image/*"
                            onChange={handlePhoto2Change}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="w-full">
                        <InputField
                          label="URL Photo 2"
                          name="photo2UrlInput"
                          placeholder="https://..."
                          icon={LinkIcon}
                          value={photo2UrlInput}
                          onChange={handlePhoto2UrlChange}
                        />
                      </div>

                      {photo2File && (
                        <p className="text-[10px] text-gray-500 truncate max-w-[130px] mt-1 font-mono">
                          {photo2File.name}
                        </p>
                      )}
                    </div>

                  </div>


                  {/* BASIC INFORMATION */}

                  <div
                    className="
                      grid
                      grid-cols-1
                      sm:grid-cols-2
                      gap-x-5
                      gap-y-5
                    "
                  >

                    <InputField
                      label="First Name"
                      name="first_name"
                      required
                      restriction="name"
                      maxLength={50}
                      error={fieldErrors.first_name}
                      placeholder="Enter first name"
                      icon={User}
                      value={formData.first_name}
                      onChange={handleChange}
                    />

                    <InputField
                      label="Last Name"
                      name="last_name"
                      required
                      restriction="name"
                      maxLength={50}
                      error={fieldErrors.last_name}
                      placeholder="Enter last name"
                      icon={User}
                      value={formData.last_name}
                      onChange={handleChange}
                    />

                    <InputField
                      label="Preferred Name"
                      name="preferred_name"
                      restriction="name"
                      maxLength={50}
                      error={fieldErrors.preferred_name}
                      placeholder="Preferred name"
                      icon={UserRound}
                      value={formData.preferred_name}
                      onChange={handleChange}
                    />

                    <InputField
                      label="Email Address"
                      name="email"
                      type="email"
                      restriction="email"
                      maxLength={100}
                      error={fieldErrors.email}
                      placeholder="employee@example.com"
                      icon={Mail}
                      value={formData.email}
                      onChange={handleChange}
                    />

                    <InputField
                      label="Primary Phone"
                      name="phone_primary"
                      type="tel"
                      restriction="phone"
                      maxLength={25}
                      error={fieldErrors.phone_primary}
                      placeholder="+1 (000) 000-0000"
                      icon={Phone}
                      value={formData.phone_primary}
                      onChange={handleChange}
                    />

                    <SelectField
                      label="Role"
                      name="role"
                      icon={ShieldCheck}
                      value={formData.role || 'staff'}
                      onChange={(e) => {
                        const newRole = e.target.value;
                        handleChange(e);
                        if (newRole.toLowerCase() === 'agent' && !formData.position) {
                          setFormData(prev => ({ ...prev, role: newRole, position: 'Customer Service Agent' }));
                        }
                      }}
                    >
                      <option value="staff">
                        Staff
                      </option>
                      <option value="agent">
                        Agent
                      </option>
                    </SelectField>

                    <SelectField
                      label="Employment Status"
                      name="status"
                      icon={Briefcase}
                      value={formData.status || 'active'}
                      onChange={handleChange}
                    >
                      <option value="" disabled hidden>
                        Select status
                      </option>
                      <option value="active">
                        Active
                      </option>
                      <option value="candidate">
                        Candidate
                      </option>
                      <option value="selected">
                        Selected
                      </option>
                      <option value="inactive">
                        Inactive
                      </option>
                      <option value="fired">
                        Fired
                      </option>
                      <option value="terminated">
                        Terminated
                      </option>
                      <option value="not_eligible_to_rehire">
                        Not Eligible to Rehire
                      </option>
                      <option value="demissionne">
                        Resigned
                      </option>
                    </SelectField>

                    {/* Position Field */}
                    {(formData.role || 'staff').toLowerCase() === 'agent' ? (
                      <div className="space-y-3 sm:col-span-2">
                        <SelectField
                          label="Position / Title"
                          name="positionSelect"
                          icon={Briefcase}
                          value={
                            formData.position === 'Customer Service Agent' || formData.position === 'Interpreter'
                              ? formData.position
                              : formData.position
                              ? 'Other'
                              : 'Customer Service Agent'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'Customer Service Agent' || val === 'Interpreter') {
                              setFormData(prev => ({ ...prev, position: val }));
                            } else {
                              setFormData(prev => ({
                                ...prev,
                                position: prev.position && prev.position !== 'Customer Service Agent' && prev.position !== 'Interpreter' ? prev.position : ''
                              }));
                            }
                          }}
                        >
                          <option value="Customer Service Agent">Customer Service Agent</option>
                          <option value="Interpreter">Interpreter</option>
                          <option value="Other">Other (Manual Entry)...</option>
                        </SelectField>

                        {(
                          formData.position !== 'Customer Service Agent' &&
                          formData.position !== 'Interpreter'
                        ) && (
                          <InputField
                            label="Manual Position Entry"
                            name="position"
                            placeholder="Type custom position manually..."
                            icon={Briefcase}
                            value={formData.position || ''}
                            onChange={handleChange}
                          />
                        )}
                      </div>
                    ) : (
                      <InputField
                        label="Position / Title"
                        name="position"
                        placeholder="e.g. Operations Manager, HR Specialist..."
                        icon={Briefcase}
                        value={formData.position || ''}
                        onChange={handleChange}
                      />
                    )}

                  </div>

                </div>

              </section>


              {/* ==================================================
                  PERSONAL INFORMATION
              =================================================== */}

              <section>

                <SectionHeader
                  icon={Contact}
                  title="Personal Information"
                  description="Personal details, address and employee background information."
                />

                <div
                  className="
                    grid
                    grid-cols-1
                    sm:grid-cols-2
                    lg:grid-cols-3
                    gap-x-5
                    gap-y-5
                    mt-6
                  "
                >

                  <InputField
                    label="Date of Birth"
                    name="date_of_birth"
                    type="date"
                    icon={CalendarDays}
                    value={formData.date_of_birth}
                    onChange={handleChange}
                  />

                  <SelectField
                    label="Gender"
                    name="gender"
                    icon={Users}
                    value={formData.gender}
                    onChange={handleChange}
                  >
                    <option value="" disabled hidden>
                      Select gender
                    </option>

                    <option value="Male">
                      Male
                    </option>

                    <option value="Female">
                      Female
                    </option>

                    <option value="Other">
                      Other
                    </option>
                  </SelectField>

                  <InputField
                    label="Joined Company Date"
                    name="date_joined_company"
                    type="date"
                    icon={CalendarDays}
                    value={formData.date_joined_company}
                    onChange={handleChange}
                  />

                  <SelectField
                    label="Marital Status"
                    name="marital_status"
                    icon={Users}
                    value={formData.marital_status}
                    onChange={handleChange}
                  >
                    <option value="" disabled hidden>Select status</option>
                    <option value="Single">Single (Célibataire)</option>
                    <option value="In a Relationship">In a Relationship (En couple)</option>
                    <option value="Married">Married (Marié/e)</option>
                    <option value="Divorced">Divorced (Divorcé/e)</option>
                    <option value="Widowed">Widowed (Veuf/Veuve)</option>
                  </SelectField>

                  <InputField
                    label="National ID / NIF-CIN"
                    name="national_id"
                    restriction="national_id"
                    maxLength={30}
                    error={fieldErrors.national_id}
                    placeholder="ID Number"
                    icon={FileText}
                    value={formData.national_id}
                    onChange={handleChange}
                    labelRight={
                      <div className="flex items-center gap-1.5">
                        {idPhotoUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              const empName = `${formData.first_name || 'employee'}_${formData.last_name || ''}`.trim();
                              openLightbox(
                                idPhotoUrl,
                                `${formData.first_name || ''} ${formData.last_name || ''} - Pièce d'Identité / National ID`,
                                `ID_${empName}.jpg`
                              );
                              setIsIdLightboxOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#110195]/10 text-[#110195] dark:text-[#FC9905] hover:bg-[#110195] hover:text-white border border-[#110195]/20 shadow-2xs transition-all cursor-pointer group"
                            title="Voir et télécharger la photo de la pièce d'identité"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#FC9905] group-hover:text-white transition-colors" />
                            <span>Voir Photo ID</span>
                          </button>
                        )}
                        <input
                          ref={idFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleIdFileUpload}
                        />
                        <button
                          type="button"
                          onClick={() => idFileInputRef.current?.click()}
                          disabled={uploadingIdCard}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 border border-gray-200 dark:border-gray-700 transition-colors cursor-pointer disabled:opacity-50"
                          title="Importer / Modifier la photo de la pièce d'identité"
                        >
                          {uploadingIdCard ? (
                            <Loader2 className="w-3 h-3 animate-spin text-[#FC9905]" />
                          ) : (
                            <Camera className="w-3 h-3 text-[#FC9905]" />
                          )}
                          <span>{idPhotoUrl ? 'Modifier' : 'Ajouter Photo ID'}</span>
                        </button>
                      </div>
                    }
                  />

                  <InputField
                    label="Secondary Phone"
                    name="phone_secondary"
                    type="tel"
                    restriction="phone"
                    maxLength={25}
                    error={fieldErrors.phone_secondary}
                    placeholder="+1 (000) 000-0000"
                    icon={Phone}
                    value={formData.phone_secondary}
                    onChange={handleChange}
                  />

                  <div className="sm:col-span-2">

                    <InputField
                      label="Address 1"
                      name="address_1"
                      restriction="text"
                      maxLength={200}
                      placeholder="Street address"
                      icon={MapPin}
                      value={formData.address_1}
                      onChange={handleChange}
                    />

                  </div>

                  <InputField
                    label="Address 2"
                    name="address_2"
                    restriction="text"
                    maxLength={200}
                    placeholder="Apartment, unit, etc."
                    icon={MapPin}
                    value={formData.address_2}
                    onChange={handleChange}
                  />

                  <InputField
                    label="City"
                    name="city"
                    restriction="location"
                    maxLength={60}
                    placeholder="City"
                    icon={Building2}
                    value={formData.city}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Country"
                    name="country"
                    restriction="location"
                    maxLength={60}
                    placeholder="Country"
                    icon={MapPin}
                    value={formData.country}
                    onChange={handleChange}
                  />

                  {/* Religion Dropdown matching CompleteForm */}
                  <div className="space-y-1.5">
                    <SelectField
                      label="Religion"
                      name="religion"
                      icon={UserRound}
                      value={selectedReligion}
                      onChange={handleReligionChange}
                    >
                      <option value="" disabled hidden>
                        Select religion
                      </option>
                      {RELIGION_OPTIONS.map((rel) => (
                        <option key={rel.value} value={rel.value}>
                          {rel.label}
                        </option>
                      ))}
                    </SelectField>
                    {selectedReligion === 'Autre' && (
                      <div className="pt-1 animate-in fade-in duration-150">
                        <input
                          type="text"
                          placeholder="Précisez votre religion / Specify religion..."
                          value={customReligion}
                          onChange={(e) => handleCustomReligionChange(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-lg border text-sm transition-all outline-none border-gray-300 dark:border-gray-700 focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 bg-white dark:bg-[#0B0F19] text-gray-900 dark:text-white placeholder-gray-400"
                        />
                      </div>
                    )}
                  </div>

                  {/* Langues Parlées sous forme de Pastilles (Chips) matching CompleteForm */}
                  <div className="sm:col-span-2 lg:col-span-3 space-y-2 pt-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                      <Languages className="w-4 h-4 text-[#110195] dark:text-[#FC9905]" />
                      <span>Langues Parlées (Languages)</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      {LANGUAGE_OPTIONS.map((lang) => {
                        const isSelected = selectedLanguages.includes(lang.id);
                        return (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => toggleLanguagePill(lang.id)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                              isSelected
                                ? 'bg-[#110195] text-white border-[#110195] shadow-xs scale-102'
                                : 'bg-white dark:bg-[#0B0F19] text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-[#110195] hover:bg-gray-50 dark:hover:bg-gray-800'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black ${
                                isSelected ? 'bg-[#FC9905] text-white' : 'bg-gray-100 dark:bg-gray-800 text-transparent'
                              }`}
                            >
                              ✓
                            </span>
                            <span>{lang.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {selectedLanguages.includes('Other') && (
                      <div className="pt-2 animate-in fade-in duration-150">
                        <input
                          type="text"
                          placeholder="Précisez les autres langues parlées (ex: Portugais, Allemand...)..."
                          value={otherLanguage}
                          onChange={(e) => handleOtherLanguageChange(e.target.value)}
                          className="w-full max-w-md px-3.5 py-2 rounded-lg border text-xs transition-all outline-none border-gray-300 dark:border-gray-700 focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 bg-white dark:bg-[#0B0F19] text-gray-900 dark:text-white placeholder-gray-400"
                        />
                      </div>
                    )}
                  </div>

                </div>

              </section>


              {/* ==================================================
                  MEDICAL INFORMATION
              =================================================== */}

              <section>

                <SectionHeader
                  icon={HeartPulse}
                  title="Medical Information"
                  description="Confidential medical information for the employee record."
                />

                <div
                  className="
                    grid
                    grid-cols-1
                    sm:grid-cols-2
                    gap-x-5
                    gap-y-5
                    mt-6
                  "
                >

                  <InputField
                    label="Blood Type"
                    name="blood_type"
                    restriction="text"
                    maxLength={10}
                    placeholder="e.g. O+, A+, B-"
                    icon={Droplets}
                    value={formData.blood_type}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Chronic Illness"
                    name="chronic_illness"
                    restriction="text"
                    maxLength={250}
                    placeholder="Enter if applicable"
                    icon={HeartPulse}
                    value={formData.chronic_illness}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Allergies"
                    name="allergies"
                    restriction="text"
                    maxLength={250}
                    placeholder="List known allergies"
                    icon={AlertTriangle}
                    value={formData.allergies}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Smell Intolerance"
                    name="smell_intolerance"
                    restriction="text"
                    maxLength={250}
                    placeholder="Enter if applicable"
                    icon={AlertTriangle}
                    value={formData.smell_intolerance}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Under Medication"
                    name="under_medication"
                    restriction="text"
                    maxLength={250}
                    placeholder="Current medication"
                    icon={Pill}
                    value={formData.under_medication}
                    onChange={handleChange}
                  />

                </div>

              </section>


              {/* ==================================================
                  EMERGENCY CONTACT
              =================================================== */}

              <section>

                <SectionHeader
                  icon={ShieldAlert}
                  title="Emergency Contact"
                  description="Person to contact in case of an emergency."
                />

                <div
                  className="
                    grid
                    grid-cols-1
                    sm:grid-cols-3
                    gap-x-5
                    gap-y-5
                    mt-6
                  "
                >

                  <InputField
                    label="Contact Name"
                    name="emergency_contact_name"
                    restriction="name"
                    maxLength={60}
                    error={fieldErrors.emergency_contact_name}
                    placeholder="Full name"
                    icon={User}
                    value={formData.emergency_contact_name}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Contact Phone"
                    name="emergency_contact_phone"
                    type="tel"
                    restriction="phone"
                    maxLength={25}
                    error={fieldErrors.emergency_contact_phone}
                    placeholder="+1 (000) 000-0000"
                    icon={Phone}
                    value={formData.emergency_contact_phone}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Relationship"
                    name="emergency_contact_relationship"
                    restriction="name"
                    maxLength={60}
                    error={fieldErrors.emergency_contact_relationship}
                    placeholder="Parent, spouse..."
                    icon={Users}
                    value={formData.emergency_contact_relationship}
                    onChange={handleChange}
                  />

                </div>

                {/* Emergency Contact 2 (Secondary) */}
                <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-800">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Secondary Emergency Contact (Contact d'urgence 2)
                  </span>
                  <div
                    className="
                      grid
                      grid-cols-1
                      md:grid-cols-3
                      gap-x-5
                      gap-y-5
                      mt-3
                    "
                  >
                    <InputField
                      label="Contact 2 Name"
                      name="emergency_contact_2_name"
                      restriction="name"
                      maxLength={60}
                      error={fieldErrors.emergency_contact_2_name}
                      placeholder="Full name"
                      icon={User}
                      value={formData.emergency_contact_2_name}
                      onChange={handleChange}
                    />

                    <InputField
                      label="Contact 2 Phone"
                      name="emergency_contact_2_phone"
                      type="tel"
                      restriction="phone"
                      maxLength={25}
                      error={fieldErrors.emergency_contact_2_phone}
                      placeholder="+1 (000) 000-0000"
                      icon={Phone}
                      value={formData.emergency_contact_2_phone}
                      onChange={handleChange}
                    />

                    <InputField
                      label="Contact 2 Relationship"
                      name="emergency_contact_2_relationship"
                      restriction="name"
                      maxLength={60}
                      error={fieldErrors.emergency_contact_2_relationship}
                      placeholder="Sibling, friend..."
                      icon={Users}
                      value={formData.emergency_contact_2_relationship}
                      onChange={handleChange}
                    />
                  </div>
                </div>

              </section>


              {/* ==================================================
                  REFERENCES
              =================================================== */}

              <section>

                <SectionHeader
                  icon={Contact}
                  title="References"
                  description="Personal and work references."
                />

                <div
                  className="
                    grid
                    grid-cols-1
                    sm:grid-cols-2
                    gap-x-5
                    gap-y-5
                    mt-6
                  "
                >

                  <InputField
                    label="Personal Reference Name"
                    name="personal_reference_name"
                    restriction="name"
                    maxLength={60}
                    placeholder="Full name"
                    icon={User}
                    value={formData.personal_reference_name}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Personal Reference Phone"
                    name="personal_reference_phone"
                    type="tel"
                    restriction="phone"
                    maxLength={25}
                    placeholder="+1 (000) 000-0000"
                    icon={Phone}
                    value={formData.personal_reference_phone}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Work Reference Name"
                    name="work_reference_name"
                    restriction="name"
                    maxLength={60}
                    placeholder="Full name"
                    icon={User}
                    value={formData.work_reference_name}
                    onChange={handleChange}
                  />

                  <InputField
                    label="Work Reference Phone"
                    name="work_reference_phone"
                    type="tel"
                    restriction="phone"
                    maxLength={25}
                    placeholder="+1 (000) 000-0000"
                    icon={Phone}
                    value={formData.work_reference_phone}
                    onChange={handleChange}
                  />

                </div>

              </section>


              {/* ==================================================
                  EDUCATION
              =================================================== */}

              <section>

                <SectionHeader
                  icon={GraduationCap}
                  title="Education"
                  description="Educational background and qualification information."
                />

                <div className="mt-6 space-y-5">

                  {/* GRADUATED */}

                  <label
                    htmlFor="education_graduated"
                    className="
                      flex
                      items-center
                      gap-3
                      p-4
                      rounded-lg
                      border
                      border-[#110195]/15
                      dark:border-gray-800
                      bg-[#110195]/[0.03]
                      dark:bg-[#0B0F19]
                      cursor-pointer
                    "
                  >

                    <input
                      type="checkbox"
                      id="education_graduated"
                      name="education_graduated"
                      checked={
                        formData.education_graduated || false
                      }
                      onChange={handleChange}
                      className="
                        w-5
                        h-5
                        rounded
                        border-gray-300
                        text-[#FC9905]
                        focus:ring-[#110195]
                        cursor-pointer
                      "
                    />

                    <div className="flex items-center gap-2">

                      <CheckCircle2
                        className="w-4 h-4 text-[#FC9905]"
                        strokeWidth={2}
                      />

                      <div>

                        <span
                          className="
                            block
                            text-sm
                            font-semibold
                            text-[#110195]
                            dark:text-gray-200
                          "
                        >
                          Graduated
                        </span>

                        <span
                          className="
                            block
                            text-[11px]
                            text-gray-500
                            dark:text-gray-400
                          "
                        >
                          Confirm whether the employee has graduated.
                        </span>

                      </div>

                    </div>

                  </label>


                  <InputField
                    label="Field of Study"
                    name="education_field"
                    restriction="text"
                    maxLength={150}
                    placeholder="Business, IT, Accounting..."
                    icon={GraduationCap}
                    value={formData.education_field}
                    onChange={handleChange}
                  />
                  
                  <SelectField
                    label="Academic Training"
                    name="academic_training"
                    icon={GraduationCap}
                    value={formData.academic_training}
                    onChange={handleChange}
                  >
                    <option value="" disabled hidden>Select training</option>
                    <option value="Technical School">Technical School</option>
                    <option value="Bacc">Bacc</option>
                    <option value="Professional">Professional</option>
                    <option value="University">University</option>
                  </SelectField>


                  <div className="space-y-1.5">

                    <label
                      htmlFor="additional_details"
                      className="
                        flex
                        items-center
                        gap-2
                        text-sm
                        font-semibold
                        text-[#110195]
                        dark:text-white
                      "
                    >

                      <FileText
                        className="
                          w-4
                          h-4
                          text-[#110195]
                          dark:text-[#FC9905]
                        "
                      />

                      Additional Details

                    </label>

                    <p
                      className="
                        text-[11px]
                        text-gray-500
                        dark:text-gray-400
                      "
                    >
                      Add degrees, certifications, schools or other relevant information.
                    </p>

                    <textarea
                      id="additional_details"
                      name="additional_details"
                      rows={4}
                      value={
                        formData.additional_details || ''
                      }
                      onChange={handleChange}
                      placeholder="Enter additional details..."
                      className="
                        pointer-events-auto
                        relative
                        z-10
                        w-full
                        px-4
                        py-3
                        rounded-lg
                        border
                        border-gray-300
                        dark:border-gray-700
                        bg-white
                        dark:bg-[#0B0F19]
                        text-gray-900
                        dark:text-white
                        placeholder:text-gray-400
                        dark:placeholder:text-gray-600
                        outline-none
                        resize-none
                        cursor-text
                        transition-all
                        focus:border-[#110195]
                        focus:ring-2
                        focus:ring-[#110195]/20
                        hover:border-[#FC9905]
                      "
                    />

                  </div>

                </div>

              </section>


              {/* ==================================================
                  EXPERIENCE & SKILLS
              =================================================== */}

              <section>

                <SectionHeader
                  icon={Briefcase}
                  title="Experience & Skills"
                  description="Professional experience and skill levels."
                />

                <div
                  className="
                    grid
                    grid-cols-1
                    sm:grid-cols-2
                    gap-x-5
                    gap-y-5
                    mt-6
                  "
                >

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="has_customer_service_experience"
                      className="
                        flex
                        items-center
                        gap-3
                        p-4
                        rounded-lg
                        border
                        border-[#110195]/15
                        dark:border-gray-800
                        bg-[#110195]/[0.03]
                        dark:bg-[#0B0F19]
                        cursor-pointer
                      "
                    >

                      <input
                        type="checkbox"
                        id="has_customer_service_experience"
                        name="has_customer_service_experience"
                        checked={
                          formData.has_customer_service_experience || false
                        }
                        onChange={handleChange}
                        className="
                          w-5
                          h-5
                          rounded
                          border-gray-300
                          text-[#FC9905]
                          focus:ring-[#110195]
                          cursor-pointer
                        "
                      />

                      <div className="flex items-center gap-2">
                        <CheckCircle2
                          className="w-4 h-4 text-[#FC9905]"
                          strokeWidth={2}
                        />

                        <div>
                          <span
                            className="
                              block
                              text-sm
                              font-semibold
                              text-[#110195]
                              dark:text-gray-200
                            "
                          >
                            Customer Service Experience
                          </span>

                          <span
                            className="
                              block
                              text-[11px]
                              text-gray-500
                              dark:text-gray-400
                            "
                          >
                            Check if the employee has prior customer service experience.
                          </span>
                        </div>
                      </div>
                    </label>
                  </div>

                  <SelectField
                    label="English Level"
                    name="english_level"
                    icon={Languages}
                    value={formData.english_level}
                    onChange={handleChange}
                  >
                    <option value="" disabled hidden>Select level</option>
                    <option value="Elementary">Elementary</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                    <option value="TOEFL">TOEFL</option>
                  </SelectField>

                  <SelectField
                    label="Computer Level"
                    name="computer_level"
                    icon={Briefcase}
                    value={formData.computer_level}
                    onChange={handleChange}
                  >
                    <option value="" disabled hidden>Select level</option>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </SelectField>

                </div>

              </section>


              {/* ==================================================
                  PERSONAL STATEMENT (DO YOU HAVE ANYTHING PERSONAL TO SAY ABOUT YOURSELF ?)
              =================================================== */}
              <section>
                <SectionHeader
                  icon={MessageSquare}
                  title="Personal Statement"
                  description="Do you have anything personal to say about yourself ?"
                />

                <div className="mt-6">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="employee-personal_information"
                      className="flex items-center gap-2 text-sm font-semibold text-[#110195] dark:text-white select-none"
                    >
                      <MessageSquare className="w-4 h-4 text-[#110195] dark:text-[#FC9905]" strokeWidth={2} />
                      <span>Do you have anything personal to say about yourself ?</span>
                    </label>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Personal thoughts, qualities, motivations or notes from the employee.
                    </p>
                    <textarea
                      id="employee-personal_information"
                      name="personal_information"
                      rows={3}
                      value={formData.personal_information || ''}
                      onChange={handleChange}
                      placeholder="Enter personal statement or thoughts from the employee..."
                      className="pointer-events-auto relative z-10 w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0B0F19] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-600 outline-none resize-none cursor-text transition-all focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 hover:border-[#FC9905]"
                    />
                  </div>
                </div>
              </section>

              {/* ==================================================
                  PROJECT ASSIGNMENTS
              =================================================== */}
              <section>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#110195]/15 dark:border-gray-800">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 shrink-0 rounded-lg bg-[#110195] flex items-center justify-center">
                        <Building2 className="w-5 h-5 text-white" strokeWidth={2} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#110195] dark:text-white">
                          Project Assignments / Projets Assignés
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Gérez et modifiez directement les affectations de projet pour cet employé.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsAddProjectModalOpen(true)}
                      className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FC9905] hover:bg-[#e68a00] text-white text-xs font-bold shadow-md transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                      title="Lier à un projet existant ou créer un nouveau projet"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Project</span>
                    </button>
                  </div>

                  <div className="mt-6 space-y-4">
                    {projectSuccessMsg && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{projectSuccessMsg}</span>
                      </div>
                    )}

                    {loadingProjects ? (
                      <div className="p-6 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#FC9905]" />
                        <span>Chargement des projets de l'employé...</span>
                      </div>
                    ) : projects.length === 0 ? (
                      <div className="p-6 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 text-center text-xs text-gray-500 bg-gray-50/50 dark:bg-gray-800/30">
                        <Briefcase className="w-6 h-6 mx-auto mb-1 text-gray-400" />
                        <p>Aucun projet n'est actuellement assigné à cet employé.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {projects.map((proj, idx) => (
                          <div
                            key={proj.id || idx}
                            className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-800/40 space-y-3 transition-all"
                          >
                            <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 pb-2">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-md bg-[#110195] text-white flex items-center justify-center text-xs font-bold">
                                  {idx + 1}
                                </div>
                                <span className="text-sm font-bold text-gray-900 dark:text-white">
                                  {proj.project_name || 'Nouveau Projet'}
                                </span>
                                {proj.company_name && (
                                  <span className="text-xs text-gray-500">
                                    • {proj.company_name}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveIndividualProject(proj)}
                                  className="px-2.5 py-1 rounded-md bg-[#110195] hover:bg-[#0d017a] text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                                  title="Enregistrer ce projet immédiatement"
                                >
                                  <Save className="w-3 h-3" />
                                  <span>Enregistrer</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProject(proj.id)}
                                  className="p-1 rounded text-gray-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                  title="Supprimer ce projet"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                  Nom du Projet
                                </label>
                                <input
                                  type="text"
                                  value={proj.project_name || ''}
                                  onChange={(e) =>
                                    handleUpdateProjectField(proj.id, 'project_name', e.target.value)
                                  }
                                  className="w-full h-9 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                  Entreprise / Client
                                </label>
                                <input
                                  type="text"
                                  value={proj.company_name || ''}
                                  onChange={(e) =>
                                    handleUpdateProjectField(proj.id, 'company_name', e.target.value)
                                  }
                                  className="w-full h-9 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                  Rôle sur le Projet
                                </label>
                                <input
                                  type="text"
                                  value={proj.role_on_project || ''}
                                  onChange={(e) =>
                                    handleUpdateProjectField(proj.id, 'role_on_project', e.target.value)
                                  }
                                  className="w-full h-9 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                  Statut
                                </label>
                                <select
                                  value={proj.status || 'active'}
                                  onChange={(e) =>
                                    handleUpdateProjectField(proj.id, 'status', e.target.value)
                                  }
                                  className="w-full h-9 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195] cursor-pointer"
                                >
                                  <option value="active">Active</option>
                                  <option value="inactive">Inactive</option>
                                  <option value="completed">Completed</option>
                                  <option value="on_hold">On Hold</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                  Date de Début
                                </label>
                                <input
                                  type="date"
                                  value={proj.start_date ? proj.start_date.substring(0, 10) : ''}
                                  onChange={(e) =>
                                    handleUpdateProjectField(proj.id, 'start_date', e.target.value)
                                  }
                                  className="w-full h-9 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                  Date de Fin
                                </label>
                                <input
                                  type="date"
                                  value={proj.end_date ? proj.end_date.substring(0, 10) : ''}
                                  onChange={(e) =>
                                    handleUpdateProjectField(proj.id, 'end_date', e.target.value || null)
                                  }
                                  className="w-full h-9 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                  Horaires / Schedule
                                </label>
                                <input
                                  type="text"
                                  value={proj.schedule || ''}
                                  onChange={(e) =>
                                    handleUpdateProjectField(proj.id, 'schedule', e.target.value)
                                  }
                                  placeholder="ex: Lun-Ven 08:00 - 17:00"
                                  className="w-full h-9 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                {/* ==================================================
                    DOCUMENTS & PIÈCES JUSTIFICATIVES
                =================================================== */}
                <section>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-gray-100 dark:border-gray-800">
                    <SectionHeader
                      icon={FolderKanban}
                      title="Documents & Pièces Justificatives"
                      description="Gérez les contrats, pièces d'identité, CV, certificats et pièces jointes."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!initialData?.id) {
                          setDocumentErrorMsg("Veuillez d'abord enregistrer l'employé pour pouvoir lui associer des documents.");
                          return;
                        }
                        setNewDocFile(null);
                        setNewDocName('');
                        setNewDocType('Contrat de travail');
                        setNewDocIssueDate('');
                        setNewDocExpiryDate('');
                        setNewDocNotes('');
                        setDocumentErrorMsg(null);
                        setIsAddDocModalOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-[#110195] hover:bg-[#0d0175] dark:bg-[#FC9905] dark:hover:bg-[#e08804] dark:text-gray-900 rounded-lg shadow-sm transition-all whitespace-nowrap self-start sm:self-auto cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ajouter un document</span>
                    </button>
                  </div>

                  <div className="mt-6 space-y-4">
                    {documentSuccessMsg && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>{documentSuccessMsg}</span>
                      </div>
                    )}

                    {documentErrorMsg && (
                      <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                        <span>{documentErrorMsg}</span>
                      </div>
                    )}

                    {loadingDocuments ? (
                      <div className="p-6 text-center text-sm text-gray-500 flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#FC9905]" />
                        <span>Chargement des documents de l'employé...</span>
                      </div>
                    ) : documents.length === 0 ? (
                      <div className="p-8 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 text-center text-xs text-gray-500 bg-gray-50/50 dark:bg-gray-800/30 flex flex-col items-center justify-center space-y-2">
                        <FolderKanban className="w-8 h-8 text-gray-400 dark:text-gray-500" />
                        <p className="font-semibold text-gray-700 dark:text-gray-300 text-sm">
                          Aucun document associé pour le moment
                        </p>
                        <p className="text-gray-500 dark:text-gray-400 max-w-sm">
                          {initialData?.id
                            ? "Ajoutez des contrats, pièces d'identité, CV, certificats ou justificatifs pour ce collaborateur."
                            : "Enregistrez d'abord l'employé pour pouvoir lui associer et gérer des documents."}
                        </p>
                        {initialData?.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setNewDocFile(null);
                              setNewDocName('');
                              setNewDocType('Contrat de travail');
                              setNewDocIssueDate('');
                              setNewDocExpiryDate('');
                              setNewDocNotes('');
                              setDocumentErrorMsg(null);
                              setIsAddDocModalOpen(true);
                            }}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#110195] dark:text-[#FC9905] bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm transition-all"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Ajouter un premier document</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {documents.map((doc) => {
                          const docUrl = doc.file_url || doc.document_url;
                          const isImg = docUrl && /\.(jpe?g|png|webp|gif)($|\?)/i.test(docUrl);
                          const isPdf = (docUrl && /\.pdf($|\?)/i.test(docUrl)) || (doc.file_type && /pdf/i.test(doc.file_type));
                          
                          const formatBytes = (bytes?: number) => {
                            if (!bytes) return null;
                            if (bytes < 1024) return `${bytes} o`;
                            if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
                            return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
                          };

                          return (
                            <div
                              key={doc.id}
                              className="group p-3.5 rounded-xl border border-gray-200 dark:border-gray-700/80 bg-white dark:bg-gray-800/60 hover:border-[#110195]/40 dark:hover:border-[#FC9905]/40 hover:shadow-md transition-all flex flex-col justify-between"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <div
                                      onClick={() => handleViewDoc(doc)}
                                      className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 cursor-pointer overflow-hidden border ${
                                        isImg
                                          ? 'border-blue-200 bg-blue-50 dark:bg-blue-950/40 dark:border-blue-800'
                                          : isPdf
                                          ? 'border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-800 text-red-600'
                                          : 'border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 text-amber-600'
                                      }`}
                                      title="Cliquer pour afficher"
                                    >
                                      {isImg && docUrl ? (
                                        <img
                                          src={docUrl}
                                          alt={doc.document_name}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : isPdf ? (
                                        <FileCheck className="w-5 h-5 text-red-600 dark:text-red-400" />
                                      ) : (
                                        <FileText className="w-5 h-5 text-[#110195] dark:text-[#FC9905]" />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <h4
                                        className="text-xs font-semibold text-gray-900 dark:text-white truncate cursor-pointer hover:text-[#110195] dark:hover:text-[#FC9905]"
                                        title={doc.document_name}
                                        onClick={() => handleViewDoc(doc)}
                                      >
                                        {doc.document_name}
                                      </h4>
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                        <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#110195] dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                          {doc.document_type || 'Document'}
                                        </span>
                                        {formatBytes(doc.file_size) && (
                                          <span className="text-[10px] text-gray-500 dark:text-gray-400">
                                            • {formatBytes(doc.file_size)}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Verification status if any */}
                                  {doc.verification_status && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider flex-shrink-0 ${
                                        doc.verification_status === 'verified'
                                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                          : doc.verification_status === 'rejected'
                                          ? 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                      }`}
                                    >
                                      {doc.verification_status}
                                    </span>
                                  )}
                                </div>

                                {/* Dates & details */}
                                {(doc.issue_date || doc.expiry_date || doc.notes) && (
                                  <div className="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700/60 text-[11px] text-gray-600 dark:text-gray-400 space-y-1">
                                    {(doc.issue_date || doc.expiry_date) && (
                                      <div className="flex items-center gap-2 text-[10px]">
                                        {doc.issue_date && (
                                          <span>Émis le: {doc.issue_date}</span>
                                        )}
                                        {doc.issue_date && doc.expiry_date && <span>|</span>}
                                        {doc.expiry_date && (
                                          <span
                                            className={
                                              new Date(doc.expiry_date) < new Date()
                                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                                : ''
                                            }
                                          >
                                            Expire le: {doc.expiry_date}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {doc.notes && (
                                      <p className="line-clamp-2 italic text-gray-500 dark:text-gray-400 text-[10px]">
                                        "{doc.notes}"
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Card Action Buttons */}
                              <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-end gap-1">
                                {docUrl && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleViewDoc(doc)}
                                      title="Visualiser le document"
                                      className="p-1.5 rounded-lg text-gray-600 hover:text-[#110195] hover:bg-gray-100 dark:text-gray-400 dark:hover:text-[#FC9905] dark:hover:bg-gray-700 transition-colors cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadDoc(doc)}
                                      title="Télécharger le document"
                                      className="p-1.5 rounded-lg text-gray-600 hover:text-[#110195] hover:bg-gray-100 dark:text-gray-400 dark:hover:text-[#FC9905] dark:hover:bg-gray-700 transition-colors cursor-pointer"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDoc(doc);
                                    setEditDocName(doc.document_name);
                                    setEditDocType(doc.document_type || 'Contrat de travail');
                                    setEditDocIssueDate(doc.issue_date || '');
                                    setEditDocExpiryDate(doc.expiry_date || '');
                                    setEditDocNotes(doc.notes || '');
                                    setEditDocFile(null);
                                    setDocumentErrorMsg(null);
                                  }}
                                  title="Modifier le document"
                                  className="p-1.5 rounded-lg text-gray-600 hover:text-amber-600 hover:bg-amber-50 dark:text-gray-400 dark:hover:text-amber-400 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeletingDoc(doc);
                                  }}
                                  title="Supprimer le document"
                                  className="p-1.5 rounded-lg text-gray-600 hover:text-red-600 hover:bg-red-50 dark:text-gray-400 dark:hover:text-red-400 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>

              {/* ==================================================
                  INTERNAL NOTES
              =================================================== */}

              <section>

                <SectionHeader
                  icon={FileText}
                  title="Internal Notes"
                  description="Administrative notes for this employee."
                />

                <div className="mt-6">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="notes"
                      className="
                        flex
                        items-center
                        gap-2
                        text-sm
                        font-semibold
                        text-[#110195]
                        dark:text-white
                      "
                    >
                      <FileText
                        className="
                          w-4
                          h-4
                          text-[#110195]
                          dark:text-[#FC9905]
                        "
                      />
                      Notes
                    </label>

                    <p
                      className="
                        text-[11px]
                        text-gray-500
                        dark:text-gray-400
                      "
                    >
                      Any additional internal notes or comments.
                    </p>

                    <textarea
                      id="notes"
                      name="notes"
                      rows={4}
                      value={
                        formData.notes || ''
                      }
                      onChange={handleChange}
                      placeholder="Enter internal notes..."
                      className="
                        pointer-events-auto
                        relative
                        z-10
                        w-full
                        px-4
                        py-3
                        rounded-lg
                        border
                        border-gray-300
                        dark:border-gray-700
                        bg-white
                        dark:bg-[#0B0F19]
                        text-gray-900
                        dark:text-white
                        placeholder:text-gray-400
                        dark:placeholder:text-gray-600
                        outline-none
                        resize-none
                        cursor-text
                        transition-all
                        focus:border-[#110195]
                        focus:ring-2
                        focus:ring-[#110195]/20
                        hover:border-[#FC9905]
                      "
                    />
                  </div>
                </div>

              </section>

            </div>

          </div>


          {/* ====================================================
              FOOTER
          ===================================================== */}

          <div
            className="
              relative
              z-20
              shrink-0
              border-t
              border-[#110195]/15
              dark:border-gray-800
              bg-white
              dark:bg-[#111827]
              px-6
              sm:px-8
              py-4
            "
          >

            <div
              className="
                max-w-4xl
                mx-auto
                flex
                items-center
                justify-between
                gap-4
              "
            >

              <div
                className="
                  hidden
                  sm:flex
                  items-center
                  gap-2
                  text-xs
                  text-[#110195]
                  dark:text-gray-400
                "
              >

                <FileText className="w-4 h-4" />

                <span>
                  Review the information before saving.
                </span>

              </div>


              <div className="
                flex
                items-center
                gap-3
                ml-auto
              ">

                {/* CANCEL */}

                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="
                    h-11
                    px-6
                    rounded-lg
                    border
                    border-[#110195]/30
                    text-[#110195]
                    dark:text-gray-200
                    font-semibold
                    bg-white
                    dark:bg-[#1E293B]
                    hover:bg-[#110195]/5
                    transition-all
                    disabled:opacity-50
                    disabled:cursor-not-allowed
                  "
                >
                  Cancel
                </button>


                {/* SAVE */}

                <button
                  type="submit"
                  disabled={loading}
                  className="
                    h-11
                    px-7
                    rounded-lg
                    bg-[#FC9905]
                    hover:bg-[#e88900]
                    text-white
                    font-bold
                    flex
                    items-center
                    justify-center
                    gap-2
                    shadow-sm
                    transition-all
                    disabled:opacity-50
                    disabled:cursor-not-allowed
                  "
                >

                  {loading ? (
                    <>
                      <Loader2
                        className="w-5 h-5 animate-spin"
                      />

                      <span>
                        Saving...
                      </span>
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5" />

                      <span>
                        Save Employee
                      </span>
                    </>
                  )}

                </button>

              </div>

            </div>

          </div>

        </form>

      </div>

      {/* Photo Lightbox Modal (Photo 1 & Photo 2) */}
      <PhotoLightboxModal
        isOpen={isPhotoLightboxOpen}
        onClose={() => {
          setIsPhotoLightboxOpen(false);
          setLightboxImageUrl(null);
        }}
        imageUrl={lightboxImageUrl || photoPreview}
        title={lightboxTitle || `${formData.first_name || ''} ${formData.last_name || ''} - Photo`}
        downloadFileName={lightboxFileName || `Photo_${formData.first_name || 'employee'}_${formData.last_name || ''}.jpg`}
      />

      {/* ID Photo Lightbox Modal */}
      <PhotoLightboxModal
        isOpen={isIdLightboxOpen}
        onClose={() => setIsIdLightboxOpen(false)}
        imageUrl={idPhotoUrl}
        title={`${formData.first_name || ''} ${formData.last_name || ''} - Pièce d'Identité / National ID`}
        downloadFileName={`ID_${formData.first_name || 'employee'}_${formData.last_name || ''}.jpg`}
      />

      {/* Add Project Modal */}
      {isAddProjectModalOpen && (
        <AddProjectModal
          isOpen={isAddProjectModalOpen}
          onClose={() => setIsAddProjectModalOpen(false)}
          onSuccess={() => {
            setIsAddProjectModalOpen(false);
            setProjectsRefreshKey((prev) => prev + 1);
            setProjectSuccessMsg('Projet associé avec succès !');
            setTimeout(() => setProjectSuccessMsg(null), 4000);
          }}
          employeeId={initialData?.id || undefined}
          employeeName={
            formData.first_name || formData.last_name
              ? `${formData.first_name || ''} ${formData.last_name || ''}`.trim()
              : initialData
              ? `${initialData.first_name || ''} ${initialData.last_name || ''}`.trim()
              : undefined
          }
        />
      )}

      {/* Modal Ajouter un Document */}
      {isAddDocModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-lg w-full shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]">
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#110195]/10 dark:bg-[#FC9905]/10 text-[#110195] dark:text-[#FC9905] flex items-center justify-center">
                    <FolderKanban className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      Ajouter un document
                    </h3>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Téléversez un document pour {formData.first_name || 'cet employé'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddDocModalOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleAddDocument} className="p-4 space-y-4 overflow-y-auto">
                {documentErrorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{documentErrorMsg}</span>
                  </div>
                )}

                {/* File picker */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Fichier <span className="text-red-500">*</span>
                  </label>
                  <div className="relative border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-4 hover:border-[#110195] dark:hover:border-[#FC9905] transition-colors text-center cursor-pointer bg-gray-50/50 dark:bg-gray-800/30">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setNewDocFile(file);
                          if (!newDocName) {
                            const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
                            setNewDocName(nameWithoutExt);
                          }
                        }
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <Upload className="w-6 h-6 mx-auto mb-1 text-gray-400 dark:text-gray-500" />
                    {newDocFile ? (
                      <div>
                        <p className="text-xs font-semibold text-[#110195] dark:text-[#FC9905] truncate max-w-xs mx-auto">
                          {newDocFile.name}
                        </p>
                        <p className="text-[10px] text-gray-500">
                          {Math.round(newDocFile.size / 1024)} Ko
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                          Glissez un fichier ou cliquez pour sélectionner
                        </p>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          PDF, JPG, PNG, WEBP, DOCX (Max 25 Mo)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Document Name */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Nom du document <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newDocName}
                    onChange={(e) => setNewDocName(e.target.value)}
                    placeholder="Ex: Contrat de travail signé, CIN Recto-Verso..."
                    required
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195] focus:ring-1 focus:ring-[#110195]"
                  />
                </div>

                {/* Document Type */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Type de document
                  </label>
                  <select
                    value={newDocType}
                    onChange={(e) => setNewDocType(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                  >
                    <option value="Contrat de travail">Contrat de travail</option>
                    <option value="Pièce d'identité (CIN / Passeport)">Pièce d'identité (CIN / Passeport / Permis)</option>
                    <option value="Curriculum Vitae (CV)">Curriculum Vitae (CV)</option>
                    <option value="Diplôme / Certificat">Diplôme / Certificat</option>
                    <option value="Attestation d'emploi">Attestation d'emploi</option>
                    <option value="Fiche de paie">Fiche de paie</option>
                    <option value="Justificatif de domicile">Justificatif de domicile</option>
                    <option value="Dossier médical">Dossier médical</option>
                    <option value="Autre document">Autre document</option>
                  </select>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Date d'émission
                    </label>
                    <input
                      type="date"
                      value={newDocIssueDate}
                      onChange={(e) => setNewDocIssueDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Date d'expiration
                    </label>
                    <input
                      type="date"
                      value={newDocExpiryDate}
                      onChange={(e) => setNewDocExpiryDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Notes / Observations
                  </label>
                  <textarea
                    rows={2}
                    value={newDocNotes}
                    onChange={(e) => setNewDocNotes(e.target.value)}
                    placeholder="Remarques éventuelles sur ce document..."
                    className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195] resize-none"
                  />
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => setIsAddDocModalOpen(false)}
                    disabled={uploadingDoc}
                    className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingDoc || !newDocFile || !newDocName.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#110195] hover:bg-[#0d0175] dark:bg-[#FC9905] dark:hover:bg-[#e08804] dark:text-gray-900 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {uploadingDoc ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Téléversement...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Téléverser & Enregistrer</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Modal Modifier le Document */}
      {editingDoc &&
        createPortal(
          <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-lg w-full shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[90vh]">
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                    <Edit2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      Modifier le document
                    </h3>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Mettre à jour les informations du document
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleSaveDocEdit} className="p-4 space-y-4 overflow-y-auto">
                {documentErrorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{documentErrorMsg}</span>
                  </div>
                )}

                {/* Document Name */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Nom du document <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editDocName}
                    onChange={(e) => setEditDocName(e.target.value)}
                    required
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                  />
                </div>

                {/* Document Type */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Type de document
                  </label>
                  <select
                    value={editDocType}
                    onChange={(e) => setEditDocType(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                  >
                    <option value="Contrat de travail">Contrat de travail</option>
                    <option value="Pièce d'identité (CIN / Passeport)">Pièce d'identité (CIN / Passeport / Permis)</option>
                    <option value="Curriculum Vitae (CV)">Curriculum Vitae (CV)</option>
                    <option value="Diplôme / Certificat">Diplôme / Certificat</option>
                    <option value="Attestation d'emploi">Attestation d'emploi</option>
                    <option value="Fiche de paie">Fiche de paie</option>
                    <option value="Justificatif de domicile">Justificatif de domicile</option>
                    <option value="Dossier médical">Dossier médical</option>
                    <option value="Autre document">Autre document</option>
                  </select>
                </div>

                {/* Optional Replacement File */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Remplacer le fichier (Optionnel)
                  </label>
                  <div className="relative border border-gray-300 dark:border-gray-700 rounded-lg p-2.5 bg-gray-50/50 dark:bg-gray-800/30">
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setEditDocFile(file);
                      }}
                      className="block w-full text-xs text-gray-500 file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#110195]/10 file:text-[#110195] hover:file:bg-[#110195]/20 cursor-pointer"
                    />
                    <p className="text-[10px] text-gray-400 mt-1">
                      Laissez vide pour conserver le fichier actuel.
                    </p>
                  </div>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Date d'émission
                    </label>
                    <input
                      type="date"
                      value={editDocIssueDate}
                      onChange={(e) => setEditDocIssueDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Date d'expiration
                    </label>
                    <input
                      type="date"
                      value={editDocExpiryDate}
                      onChange={(e) => setEditDocExpiryDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195]"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Notes / Observations
                  </label>
                  <textarea
                    rows={2}
                    value={editDocNotes}
                    onChange={(e) => setEditDocNotes(e.target.value)}
                    placeholder="Remarques éventuelles sur ce document..."
                    className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#110195] resize-none"
                  />
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => setEditingDoc(null)}
                    disabled={savingDocEdit}
                    className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={savingDocEdit || !editDocName.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#110195] hover:bg-[#0d0175] dark:bg-[#FC9905] dark:hover:bg-[#e08804] dark:text-gray-900 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingDocEdit ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Enregistrement...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>Enregistrer les modifications</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Modal Confirmation de Suppression de Document */}
      {deletingDoc &&
        createPortal(
          <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-gray-200 dark:border-gray-700 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Supprimer ce document ?
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Êtes-vous sûr de vouloir supprimer définitivement le document{' '}
                  <span className="font-semibold text-gray-700 dark:text-gray-300">
                    "{deletingDoc.document_name}"
                  </span>{' '}
                  ? Cette action est irréversible.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingDoc(null)}
                  disabled={deletingDocLoading}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteDoc}
                  disabled={deletingDocLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {deletingDocLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Suppression...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

    </div>,
    document.body
  );
}
