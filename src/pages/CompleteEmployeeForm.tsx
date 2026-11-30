// src/pages/CompleteEmployeeForm.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import {
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  HeartPulse,
  Briefcase,
  GraduationCap,
  ShieldCheck,
  ShieldAlert,
  Save,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Languages,
  IdCard,
  UserCheck,
  Heart,
  Droplet,
  Lock,
  FileText,
  Camera,
  UploadCloud,
  X,
  Image as ImageIcon,
  Check,
  ZoomIn,
  MessageSquare,
  Eye,
  Trash2,
  Upload,
} from 'lucide-react';
import { UserInformation } from '../types/userInformation';
import { userInformationService } from '../services/userInformationService';
import { formLinkService } from '../services/formLinkService';
import { registerHistoryService } from '../services/registerHistoryService';
import { documentService } from '../services/documentService';
import { userDocumentService } from '../services/userDocumentService';
import { getRoleBadge } from '../utils/roleBadge';
import PhotoLightboxModal from '../components/admin/PhotoLightboxModal';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../components/common/LanguageToggle';

export const getReligionOptions = (lang: string) => [
  { value: 'Christianity', label: lang === 'FR' ? 'Christianisme' : 'Christianity' },
  { value: 'Catholicism', label: lang === 'FR' ? 'Catholicisme' : 'Catholicism' },
  { value: 'Protestantism', label: lang === 'FR' ? 'Protestantisme' : 'Protestantism' },
  { value: 'Evangelical', label: lang === 'FR' ? 'Évangélique' : 'Evangelical' },
  { value: 'Baptist', label: lang === 'FR' ? 'Baptiste' : 'Baptist' },
  { value: 'Adventist', label: lang === 'FR' ? 'Adventiste' : 'Adventist' },
  { value: 'Jehovah’s Witnesses', label: lang === 'FR' ? 'Témoins de Jéhovah' : "Jehovah's Witnesses" },
  { value: 'Islam', label: lang === 'FR' ? 'Islam' : 'Islam' },
  { value: 'Judaism', label: lang === 'FR' ? 'Judaïsme' : 'Judaism' },
  { value: 'Vodou', label: lang === 'FR' ? 'Vaudou' : 'Vodou' },
  { value: 'Agnostic', label: lang === 'FR' ? 'Agnostique' : 'Agnostic' },
  { value: 'Atheist', label: lang === 'FR' ? 'Athée' : 'Atheist' },
  { value: 'Other', label: lang === 'FR' ? 'Autre...' : 'Other...' },
];

export const getLanguageOptions = (lang: string) => [
  { id: 'Spanish', label: lang === 'FR' ? 'Espagnol' : 'Spanish' },
  { id: 'English', label: lang === 'FR' ? 'Anglais' : 'English' },
  { id: 'French', label: lang === 'FR' ? 'Français' : 'French' },
  { id: 'Creole', label: lang === 'FR' ? 'Créole' : 'Creole' },
  { id: 'Other', label: lang === 'FR' ? 'Autre' : 'Other' },
];

export const getGenderOptions = (lang: string) => [
  { value: 'Male', label: lang === 'FR' ? 'Homme' : 'Male' },
  { value: 'Female', label: lang === 'FR' ? 'Femme' : 'Female' },
  { value: 'Other', label: lang === 'FR' ? 'Autre' : 'Other' },
];

export const getMaritalStatusOptions = (lang: string) => [
  { value: 'Single', label: lang === 'FR' ? 'Célibataire' : 'Single' },
  { value: 'In a Relationship', label: lang === 'FR' ? 'En couple' : 'In a Relationship' },
  { value: 'Married', label: lang === 'FR' ? 'Marié(e)' : 'Married' },
  { value: 'Divorced', label: lang === 'FR' ? 'Divorcé(e)' : 'Divorced' },
  { value: 'Widowed', label: lang === 'FR' ? 'Veuf / Veuve' : 'Widowed' },
];

export const getAcademicTrainingOptions = (lang: string) => [
  { value: 'Technical School', label: lang === 'FR' ? 'École technique' : 'Technical School' },
  { value: 'Bacc', label: lang === 'FR' ? 'Diplôme Secondaire / Bacc' : 'High School Diploma (Bacc)' },
  { value: 'Professional', label: lang === 'FR' ? 'Formation Professionnelle' : 'Professional Training' },
  { value: 'University', label: lang === 'FR' ? 'Université / Enseignement Supérieur' : 'University / Higher Education' },
];

export const getEnglishLevelOptions = (lang: string) => [
  { value: 'Elementary', label: lang === 'FR' ? 'Élémentaire / Débutant' : 'Elementary / Beginner' },
  { value: 'Intermediate', label: lang === 'FR' ? 'Intermédiaire' : 'Intermediate' },
  { value: 'Advanced', label: lang === 'FR' ? 'Avancé' : 'Advanced' },
  { value: 'TOEFL', label: lang === 'FR' ? 'Certifié TOEFL' : 'TOEFL Certified' },
];

export const getComputerLevelOptions = (lang: string) => [
  { value: 'Beginner', label: lang === 'FR' ? 'Débutant' : 'Beginner' },
  { value: 'Intermediate', label: lang === 'FR' ? 'Intermédiaire' : 'Intermediate' },
  { value: 'Advanced', label: lang === 'FR' ? 'Avancé' : 'Advanced' },
];

export const getYesNoOptions = (lang: string) => [
  { value: 'yes', label: lang === 'FR' ? 'Oui' : 'Yes' },
  { value: 'no', label: lang === 'FR' ? 'Non' : 'No' },
];

interface FormFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: 'text' | 'email' | 'tel' | 'date' | 'textarea' | 'select';
  options?: { value: string; label: string }[];
  placeholder?: string;
  icon?: React.ReactNode;
  required?: boolean;
  className?: string;
  rows?: number;
  highlightedField: string | null;
  onPencilClick: (id: string) => void;
  error?: string;
  lang?: string;
  headerAction?: React.ReactNode;
  inputRightElement?: React.ReactNode;
  childrenBelow?: React.ReactNode;
}

function EditableField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  options = [],
  placeholder = '',
  icon,
  required = false,
  className = '',
  rows = 3,
  highlightedField,
  onPencilClick,
  error,
  lang = 'EN',
  headerAction,
  inputRightElement,
  childrenBelow,
}: FormFieldProps) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>(null);
  const isHighlighted = highlightedField === id;

  const handlePencil = () => {
    onPencilClick(id);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const defaultPlaceholder = placeholder || (lang === 'FR' ? 'Non renseigné...' : 'Not specified...');
  const defaultSelectPlaceholder = placeholder || (lang === 'FR' ? 'Sélectionner...' : 'Select...');

  return (
    <div className={`group relative flex flex-col ${className}`}>
      {/* Label & Header Actions */}
      <div className="flex items-center justify-between mb-1.5 gap-2">
        <label
          htmlFor={id}
          className="block text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5 truncate"
        >
          {icon && <span className="text-[#110195]">{icon}</span>}
          <span className="truncate">{label}</span>
          {required && <span className="text-rose-500 font-black">*</span>}
        </label>

        <div className="flex items-center gap-1.5 shrink-0">
          {headerAction}
          <button
            type="button"
            onClick={handlePencil}
            className={`p-1 rounded-md text-xs transition-all flex items-center gap-1 cursor-pointer ${
              isHighlighted
                ? 'bg-[#FC9905] text-white shadow-xs scale-105'
                : 'text-gray-400 hover:text-[#110195] hover:bg-gray-100'
            }`}
            title={lang === 'FR' ? 'Modifier ce champ' : 'Edit this field'}
          >
            <Pencil className="w-3 h-3" />
            <span className="text-[10px] font-semibold hidden sm:inline">
              {lang === 'FR' ? 'Modifier' : 'Edit'}
            </span>
          </button>
        </div>
      </div>

      {/* Input Element */}
      <div className="relative">
        {type === 'textarea' ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            id={id}
            name={id}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={defaultPlaceholder}
            className={`w-full px-3.5 py-2.5 rounded-lg border text-sm transition-all outline-none bg-white text-gray-900 placeholder-gray-400 ${
              error
                ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/10'
                : isHighlighted
                ? 'border-[#FC9905] ring-2 ring-[#FC9905]/30 shadow-xs'
                : 'border-gray-300 focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20'
            }`}
          />
        ) : type === 'select' ? (
          (() => {
            const cleanVal = (value || '').trim();
            const isPlaceholder = !cleanVal || [
              'sélectionner',
              'selectionner',
              'select',
              '-- sélectionner --',
              '-- selectionner --',
              'select status',
              'select gender',
              'select training',
              'select level',
              'choisir',
              'non renseigné',
              'non renseigne',
              'not specified',
            ].includes(cleanVal.toLowerCase());

            const matchedOption = options.find(
              (o) => o.value.toLowerCase() === cleanVal.toLowerCase()
            );

            const selectValue = matchedOption ? matchedOption.value : isPlaceholder ? '' : cleanVal;

            return (
              <select
                ref={inputRef as React.RefObject<HTMLSelectElement>}
                id={id}
                name={id}
                value={selectValue}
                onChange={(e) => {
                  const raw = e.target.value;
                  const isBlankPlaceholder = !raw || [
                    'sélectionner',
                    'selectionner',
                    'select',
                    'choisir',
                    'select status',
                    'select gender',
                    'select training',
                    'select level',
                    'select marital status',
                    'select role',
                    '-- sélectionner --',
                    '-- selectionner --',
                    'non renseigné',
                    'non renseigne',
                    'not specified'
                  ].includes(raw.trim().toLowerCase());

                  if (isBlankPlaceholder) {
                    onChange('');
                  } else {
                    onChange(raw);
                  }
                }}
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm transition-all outline-none bg-white text-gray-900 cursor-pointer ${
                  error
                    ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/10'
                    : isHighlighted
                    ? 'border-[#FC9905] ring-2 ring-[#FC9905]/30 shadow-xs'
                    : 'border-gray-300 focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20'
                }`}
              >
                <option value="" disabled hidden>
                  {defaultSelectPlaceholder}
                </option>
                {!isPlaceholder && !matchedOption && (
                  <option value={cleanVal}>{cleanVal}</option>
                )}
                {options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            );
          })()
        ) : (
          <div className="relative flex items-center">
            <input
              ref={inputRef as React.RefObject<HTMLInputElement>}
              id={id}
              name={id}
              type={type}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={defaultPlaceholder}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm transition-all outline-none bg-white text-gray-900 placeholder-gray-400 ${
                inputRightElement ? 'pr-11' : ''
              } ${
                error
                  ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/10'
                  : isHighlighted
                  ? 'border-[#FC9905] ring-2 ring-[#FC9905]/30 shadow-xs'
                  : 'border-gray-300 focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20'
              }`}
            />
            {inputRightElement && (
              <div className="absolute right-2 flex items-center z-10">
                {inputRightElement}
              </div>
            )}
          </div>
        )}
      </div>

      {childrenBelow}

      {error && (
        <p className="mt-1 text-xs text-rose-600 font-medium flex items-center gap-1 animate-in fade-in">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export default function CompleteEmployeeForm() {
  const { employeeParam } = useParams<{ employeeParam: string }>();
  const { language } = useLanguage();
  const isFR = language === 'FR';

  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<UserInformation | null>(null);
  const [isLinkBlocked, setIsLinkBlocked] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [highlightedField, setHighlightedField] = useState<string | null>(null);

  // Form Fields State
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [initialFormData, setInitialFormData] = useState<Record<string, string>>({});
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isPhotoLightboxOpen, setIsPhotoLightboxOpen] = useState(false);

  // Dynamic Sub-state for Religion, Languages & Professional Experience
  const [selectedReligion, setSelectedReligion] = useState<string>('');
  const [customReligion, setCustomReligion] = useState<string>('');
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [otherLanguage, setOtherLanguage] = useState<string>('');
  const [hasProfessionalExperience, setHasProfessionalExperience] = useState<'yes' | 'no'>('yes');

  // Submission state
  const [saving, setSaving] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // National ID Document State
  const idFileInputRef = useRef<HTMLInputElement>(null);
  const [isIdLightboxOpen, setIsIdLightboxOpen] = useState(false);
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [idPhotoPreview, setIdPhotoPreview] = useState<string | null>(null);
  const [uploadingIdCard, setUploadingIdCard] = useState(false);
  const [existingIdDoc, setExistingIdDoc] = useState<any | null>(null);

  const BLUE = '#110195';
  const ORANGE = '#FC9905';

  const religionOptions = getReligionOptions(language);
  const languageOptions = getLanguageOptions(language);
  const genderOptions = getGenderOptions(language);
  const maritalStatusOptions = getMaritalStatusOptions(language);
  const academicTrainingOptions = getAcademicTrainingOptions(language);
  const englishLevelOptions = getEnglishLevelOptions(language);
  const computerLevelOptions = getComputerLevelOptions(language);
  const yesNoOptions = getYesNoOptions(language);

  useEffect(() => {
    const fetchEmployee = async () => {
      setLoading(true);
      setNotFound(false);
      setIsLinkBlocked(false);

      if (!employeeParam) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      try {
        const found = await userInformationService.getEmployeeByIdentifier(employeeParam);
        if (!found) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        setEmployee(found);

        // Verify link activation status directly against Supabase link table
        const isActivated = await formLinkService.verifyLinkActivated(found.id);
        if (!isActivated) {
          setIsLinkBlocked(true);
        }

        // Initialize form fields with DB values (empty string if null/undefined)
        const initial: Record<string, string> = {
          // Identity
          first_name: found.first_name || '',
          last_name: found.last_name || '',
          preferred_name: found.preferred_name || '',
          date_of_birth: found.date_of_birth || '',
          gender: found.gender || '',
          blood_type: found.blood_type || '',
          national_id: found.national_id || '',
          id_url: found.id_url || '',
          date_joined_company: found.date_joined_company || (found as any).joined_company_date || '',
          joined_company_date: found.date_joined_company || (found as any).joined_company_date || '',
          marital_status: found.marital_status || '',
          religion: found.religion || '',
          spoken_languages: found.spoken_languages || found.languages || '',

          // Contact & Location
          phone_primary: found.phone_primary || '',
          phone_secondary: found.phone_secondary || '',
          email: found.email || '',
          address_1: found.address_1 || '',
          address_2: found.address_2 || '',
          city: found.city || '',
          country: found.country || '',

          // Emergency Contact
          emergency_contact_name: found.emergency_contact_name || '',
          emergency_contact_phone: found.emergency_contact_phone || '',
          emergency_contact_relationship: found.emergency_contact_relationship || '',
          emergency_contact_2_name: found.emergency_contact_2_name || '',
          emergency_contact_2_phone: found.emergency_contact_2_phone || '',
          emergency_contact_2_relationship: found.emergency_contact_2_relationship || '',

          // References & Experience
          personal_reference_name: found.personal_reference_name || '',
          personal_reference_phone: found.personal_reference_phone || '',
          work_reference_name: found.work_reference_name || '',
          work_reference_phone: found.work_reference_phone || '',
          has_customer_service_experience:
            found.has_customer_service_experience === true
              ? 'yes'
              : found.has_customer_service_experience === false
              ? 'no'
              : String(found.has_customer_service_experience || ''),

          // Education & Skills
          academic_training: Array.isArray(found.academic_training)
            ? (found.academic_training[0] || '')
            : found.academic_training || '',
          education_field: found.education_field || '',
          education_graduated: found.education_graduated ? 'yes' : 'no',
          english_level: Array.isArray(found.english_level)
            ? (found.english_level[0] || '')
            : found.english_level || '',
          computer_level: Array.isArray(found.computer_level)
            ? (found.computer_level[0] || '')
            : found.computer_level || '',
          additional_details: found.additional_details || found.notes || '',
          personal_information: found.personal_information || '',

          // Medical & Health (reunited from /formmedical)
          chronic_illness: found.chronic_illness || found.medical_conditions || '',
          allergies: found.allergies || '',
          smell_intolerance: found.smell_intolerance || '',
          under_medication: found.under_medication || found.medications || '',
          medical_notes: found.medical_notes || '',
          photo_url: found.photo_url || '',
        };

        // Initialize Religion Select / Other Input
        const rawRel = (found.religion || '').trim();
        const matchedRel = religionOptions.find(
          (r) => r.value.toLowerCase() === rawRel.toLowerCase() && r.value !== 'Other'
        );
        if (matchedRel) {
          setSelectedReligion(matchedRel.value);
          setCustomReligion('');
        } else if (rawRel && !['other', 'autre'].includes(rawRel.toLowerCase())) {
          // Check if matches french version or english version
          const knownRel = ['Christianity', 'Catholicism', 'Protestantism', 'Evangelical', 'Baptist', 'Adventist', "Jehovah’s Witnesses", 'Islam', 'Judaism', 'Vodou', 'Agnostic', 'Atheist'];
          const foundKnown = knownRel.find(k => k.toLowerCase() === rawRel.toLowerCase());
          if (foundKnown) {
            setSelectedReligion(foundKnown);
            setCustomReligion('');
          } else {
            setSelectedReligion('Other');
            setCustomReligion(rawRel);
          }
        } else if (rawRel) {
          setSelectedReligion('Other');
          setCustomReligion(rawRel);
        } else {
          setSelectedReligion('');
          setCustomReligion('');
        }

        // Initialize Spoken Languages Pastilles (Chips)
        const rawLang = (found.spoken_languages || found.languages || '').trim();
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

        // Initialize Professional Experience Choice
        const hasRefData = Boolean(
          (found.work_reference_name && found.work_reference_name.toLowerCase() !== 'none') ||
          (found.personal_reference_name && found.personal_reference_name.toLowerCase() !== 'none') ||
          (found.work_reference_phone && found.work_reference_phone.toLowerCase() !== 'none') ||
          (found.personal_reference_phone && found.personal_reference_phone.toLowerCase() !== 'none') ||
          found.has_customer_service_experience === true
        );
        const isExplicitNone = Boolean(
          (found.work_reference_name?.toLowerCase() === 'none' || found.personal_reference_name?.toLowerCase() === 'none') &&
          !hasRefData
        );
        if (isExplicitNone) {
          setHasProfessionalExperience('no');
        } else {
          setHasProfessionalExperience('yes');
        }

        setFormData(initial);
        setInitialFormData(initial);

        if (found.photo_url) {
          setPhotoPreview(found.photo_url);
        }

        // Initialize ID card photo from found.id_url (or user_documents fallback)
        if (found.id_url) {
          setIdPhotoPreview(found.id_url);
        } else {
          try {
            const docs = await documentService.getDocumentsByUserId(found.id);
            const idDoc = docs.find((d) =>
              (d.document_type && /id|cin|nif|pièce|identit/i.test(d.document_type)) ||
              (d.document_name && /id|cin|nif|pièce|identit/i.test(d.document_name))
            );
            if (idDoc) {
              setExistingIdDoc(idDoc);
              const rawUrl = idDoc.file_url || (idDoc as any).document_url;
              if (rawUrl) {
                const dlUrl = await userDocumentService.getDownloadUrl(rawUrl);
                setIdPhotoPreview(dlUrl || rawUrl);
              }
            }
          } catch (err) {
            console.warn('Erreur vérification documents ID:', err);
          }
        }
      } catch (err) {
        console.error('Erreur chargement employé:', err);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployee();
  }, [employeeParam]);

  // National ID file select handler (PNG and JPG/JPEG format restriction)
  const handleIdFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = file.name.toLowerCase();
    const fileType = file.type.toLowerCase();

    const isPng = fileType === 'image/png' || fileName.endsWith('.png');
    const isJpg =
      fileType === 'image/jpeg' ||
      fileType === 'image/jpg' ||
      fileName.endsWith('.jpg') ||
      fileName.endsWith('.jpeg');

    if (!isPng && !isJpg) {
      const errorMsg = isFR
        ? "Format non autorisé. Veuillez sélectionner un fichier image au format PNG ou JPG/JPEG uniquement."
        : "Unsupported file format. Please select a PNG or JPG/JPEG image file only.";
      alert(errorMsg);
      setErrorMessage(errorMsg);
      if (e.target) e.target.value = '';
      return;
    }

    setErrorMessage(null);
    const previewUrl = URL.createObjectURL(file);
    handleIdPhotoCapture(file, previewUrl);
  };

  // National ID Camera Capture Handler
  const handleIdPhotoCapture = async (file: File, previewUrl: string) => {
    setIdCardFile(file);
    setIdPhotoPreview(previewUrl);

    if (employee?.id) {
      setUploadingIdCard(true);
      try {
        const empName = `${formData.last_name || employee.last_name || ''}_${formData.first_name || employee.first_name || ''}`;

        // 1. Upload to user-documents storage bucket under 'id/' folder & store URL in id_url
        const publicUrl = await userInformationService.uploadIdCard(employee.id, file, empName);
        setFormData((prev) => ({ ...prev, id_url: publicUrl }));
        setIdPhotoPreview(publicUrl);

        // 2. Also register in user_documents table so it appears in the documents list
        try {
          const docRecord = await documentService.addDocument(employee.id, {
            document_type: isFR ? "Pièce d'identité (NIF/CIN)" : 'National ID / CIN',
            document_name: file.name,
            file_url: publicUrl,
            file_type: file.type,
            file_size: file.size,
            is_verified: true,
            notes: 'Stored in user-documents under id/ folder',
          });
          setExistingIdDoc(docRecord);
        } catch (docErr) {
          console.warn('Could not register document in user_documents:', docErr);
        }

        setSuccessToast(
          isFR
            ? "Photo de la pièce d'identité enregistrée sous le dossier ID !"
            : 'ID card photo saved successfully in user-documents under ID folder!'
        );
        setTimeout(() => setSuccessToast(null), 3500);
      } catch (err: any) {
        console.error('Erreur sauvegarde photo pièce:', err);
        setErrorMessage(
          err.message ||
            (isFR
              ? "Erreur lors de l'enregistrement de la pièce d'identité."
              : 'Error saving ID card photo.')
        );
      } finally {
        setUploadingIdCard(false);
      }
    }
  };

  // Remove National ID Photo Handler
  const handleRemoveIdPhoto = async () => {
    if (employee?.id) {
      try {
        await userInformationService.updateUser(employee.id, { id_url: null });
        if (existingIdDoc) {
          await documentService.deleteDocument(
            existingIdDoc.id,
            existingIdDoc.file_url || (existingIdDoc as any).document_url
          );
        }
      } catch (e) {
        console.warn('Could not delete document from database:', e);
      }
    }
    setIdCardFile(null);
    setIdPhotoPreview(null);
    setExistingIdDoc(null);
    setFormData((prev) => ({ ...prev, id_url: '' }));
  };

  const handlePencilClick = (fieldId: string) => {
    setHighlightedField(fieldId);
  };

  const handleFieldChange = (fieldId: string, val: string) => {
    setFormData((prev) => ({ ...prev, [fieldId]: val }));
    if (formErrors[fieldId]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  // Religion change handler
  const handleReligionChange = (val: string) => {
    setSelectedReligion(val);
    if (val === 'Other' || val === 'Autre') {
      handleFieldChange('religion', customReligion.trim() || 'Other');
    } else {
      handleFieldChange('religion', val);
    }
  };

  const handleCustomReligionChange = (val: string) => {
    setCustomReligion(val);
    handleFieldChange('religion', val.trim() || 'Other');
  };

  // Languages chips toggle handler
  const toggleLanguagePill = (langId: string) => {
    let updated: string[];
    if (selectedLanguages.includes(langId)) {
      updated = selectedLanguages.filter((l) => l !== langId);
    } else {
      updated = [...selectedLanguages, langId];
    }
    setSelectedLanguages(updated);

    const parts = updated.filter((l) => l !== 'Other');
    if (updated.includes('Other') && otherLanguage.trim()) {
      parts.push(`Other (${otherLanguage.trim()})`);
    } else if (updated.includes('Other')) {
      parts.push('Other');
    }

    const joined = parts.join(', ');
    handleFieldChange('spoken_languages', joined);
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
    handleFieldChange('spoken_languages', joined);
  };

  // Professional Experience toggle handler
  const handleProfessionalExperienceToggle = (val: 'yes' | 'no') => {
    setHasProfessionalExperience(val);
    if (val === 'no') {
      setFormData((prev) => ({
        ...prev,
        personal_reference_name: 'None',
        personal_reference_phone: 'None',
        work_reference_name: 'None',
        work_reference_phone: 'None',
        has_customer_service_experience: 'no',
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        personal_reference_name:
          prev.personal_reference_name === 'None' ? '' : prev.personal_reference_name,
        personal_reference_phone:
          prev.personal_reference_phone === 'None' ? '' : prev.personal_reference_phone,
        work_reference_name:
          prev.work_reference_name === 'None' ? '' : prev.work_reference_name,
        work_reference_phone:
          prev.work_reference_phone === 'None' ? '' : prev.work_reference_phone,
      }));
    }
  };

  // Photo file selection & validation
  const handlePhotoSelect = (file: File) => {
    setPhotoError(null);

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      setPhotoError(isFR ? 'Format de photo invalide. Veuillez sélectionner une image PNG ou JPG.' : 'Invalid photo format. Please upload a PNG or JPG file.');
      return;
    }

    const maxSize = 50 * 1024 * 1024; // 50 MB
    if (file.size > maxSize) {
      setPhotoError(isFR ? 'La photo dépasse la limite maximale de 50 Mo.' : 'Photo file size exceeds the 50 MB limit.');
      return;
    }

    setPhotoFile(file);
    const previewUrl = URL.createObjectURL(file);
    setPhotoPreview(previewUrl);

    if (formErrors.photo) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next.photo;
        return next;
      });
    }
  };

  // Form Reset
  const handleReset = () => {
    setFormData(initialFormData);
    setPhotoFile(null);
    setPhotoPreview(initialFormData.photo_url || null);
    setPhotoError(null);
    setFormErrors({});
    setErrorMessage(null);

    // Reset Religion
    const rawRel = (initialFormData.religion || '').trim();
    const matchedRel = religionOptions.find(
      (r) => r.value.toLowerCase() === rawRel.toLowerCase() && r.value !== 'Other'
    );
    if (matchedRel) {
      setSelectedReligion(matchedRel.value);
      setCustomReligion('');
    } else if (rawRel) {
      setSelectedReligion('Other');
      setCustomReligion(rawRel);
    } else {
      setSelectedReligion('');
      setCustomReligion('');
    }

    // Reset Languages
    const rawLang = (initialFormData.spoken_languages || '').trim();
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

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Form Save
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;

    const errors: Record<string, string> = {};

    // 1. Photo validation
    const hasPhoto = Boolean(photoFile || photoPreview || formData.photo_url);
    if (!hasPhoto) {
      setPhotoError(isFR ? "La photo d'identité est obligatoire (PNG ou JPG, max 50 Mo)." : "Identity profile photo is required (PNG or JPG, max 50 MB).");
      errors.photo = isFR ? "La photo d'identité est obligatoire." : "Profile photo is required.";
    }

    // 2. Personal info, NIF, Marital Status, Gender, DOB, Blood Type
    if (!formData.first_name?.trim()) errors.first_name = isFR ? 'Le prénom est obligatoire.' : 'First name is required.';
    if (!formData.last_name?.trim()) errors.last_name = isFR ? 'Le nom de famille est obligatoire.' : 'Last name is required.';
    if (!formData.national_id?.trim()) errors.national_id = isFR ? 'Le numéro NIF / CIN / National ID est obligatoire.' : 'National ID / NIF / CIN is required.';
    if (!formData.date_of_birth?.trim()) errors.date_of_birth = isFR ? 'La date de naissance est obligatoire.' : 'Date of birth is required.';
    if (!formData.gender?.trim()) errors.gender = isFR ? 'Le sexe (Gender) est obligatoire.' : 'Gender is required.';
    if (!formData.marital_status?.trim()) errors.marital_status = isFR ? "L'état civil est obligatoire." : 'Marital status is required.';
    if (!formData.blood_type?.trim()) errors.blood_type = isFR ? 'Le groupe sanguin est obligatoire.' : 'Blood group is required.';

    // 3. Contact & Location
    if (!formData.phone_primary?.trim()) errors.phone_primary = isFR ? 'Le téléphone principal est obligatoire.' : 'Primary phone number is required.';
    if (!formData.email?.trim()) errors.email = isFR ? "L'adresse email est obligatoire." : 'Email address is required.';
    if (!formData.address_1?.trim()) errors.address_1 = isFR ? "L'adresse résidentielle est obligatoire." : 'Street address 1 is required.';
    if (!formData.city?.trim()) errors.city = isFR ? 'La ville (City) est obligatoire.' : 'City is required.';

    // 4. Contact d'Urgence 1 (Nom, Téléphone)
    if (!formData.emergency_contact_name?.trim()) {
      errors.emergency_contact_name = isFR ? "Le nom du contact d'urgence 1 est obligatoire." : 'Emergency contact 1 name is required.';
    }
    if (!formData.emergency_contact_phone?.trim()) {
      errors.emergency_contact_phone = isFR ? "Le numéro de téléphone du contact d'urgence 1 est obligatoire." : 'Emergency contact 1 phone number is required.';
    }

    // 5. Contact d'Urgence 2 (Nom, Téléphone, Relation)
    if (!formData.emergency_contact_2_name?.trim()) {
      errors.emergency_contact_2_name = isFR ? "Le nom du contact d'urgence 2 est obligatoire." : 'Emergency contact 2 name is required.';
    }
    if (!formData.emergency_contact_2_phone?.trim()) {
      errors.emergency_contact_2_phone = isFR ? "Le téléphone du contact d'urgence 2 est obligatoire." : 'Emergency contact 2 phone number is required.';
    }
    if (!formData.emergency_contact_2_relationship?.trim()) {
      errors.emergency_contact_2_relationship = isFR ? "Le lien de parenté du contact d'urgence 2 est obligatoire." : 'Emergency contact 2 relationship is required.';
    }

    // 6. Section 6: Dossier Médical & Santé (TOUS LES CHAMPS OBLIGATOIRES)
    if (!formData.chronic_illness?.trim()) {
      errors.chronic_illness = isFR ? 'Champ médical obligatoire (mentionnez "Aucune" si vous n\'en avez pas).' : 'Required medical field (state "None" if not applicable).';
    }
    if (!formData.allergies?.trim()) {
      errors.allergies = isFR ? 'Les allergies sont obligatoires (mentionnez "Aucune" si vous n\'en avez pas).' : 'Known allergies are required (state "None" if not applicable).';
    }
    if (!formData.smell_intolerance?.trim()) {
      errors.smell_intolerance = isFR ? "L'intolérance aux odeurs est obligatoire (mentionnez \"Aucune\" si vous n'en avez pas)." : 'Smell intolerance is required (state "None" if not applicable).';
    }
    if (!formData.under_medication?.trim()) {
      errors.under_medication = isFR ? 'Les médicaments en cours sont obligatoires (mentionnez "Aucun" si vous n\'en prenez pas).' : 'Current medications are required (state "None" if not applicable).';
    }
    if (!formData.medical_notes?.trim()) {
      errors.medical_notes = isFR ? 'Les observations médicales sont obligatoires (indiquez "R.A.S" ou vos remarques).' : 'Medical notes are required (state "N/A" or your remarks).';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setErrorMessage(isFR ? 'Veuillez remplir tous les champs obligatoires marqués d\'un astérisque rouge (*) avant de sauvegarder.' : 'Please complete all required fields marked with a red asterisk (*) before saving.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setFormErrors({});

    try {
      let photoUrl = formData.photo_url || employee.photo_url || null;

      // If a new photo file was chosen, upload to user-documents bucket
      if (photoFile) {
        setUploadingPhoto(true);
        const empName = `${formData.last_name || employee.last_name || ''}_${formData.first_name || employee.first_name || ''}`.trim();
        photoUrl = await userInformationService.uploadPhoto(employee.id, photoFile, empName);
      }

      // If a pending ID card file was chosen but not uploaded yet, upload now to user-documents/id/
      let finalIdUrl = formData.id_url || employee.id_url || null;
      if (idCardFile && (!finalIdUrl || finalIdUrl.startsWith('blob:'))) {
        try {
          const empName = `${formData.last_name || employee.last_name || ''}_${formData.first_name || employee.first_name || ''}`.trim();
          finalIdUrl = await userInformationService.uploadIdCard(employee.id, idCardFile, empName);
        } catch (e) {
          console.warn('Deferred ID card upload error in handleSave:', e);
        }
      }

      // 1. Prepare Core User Updates
      const coreUpdates: Partial<UserInformation> = {
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        preferred_name: formData.preferred_name.trim() || null,
        date_of_birth: formData.date_of_birth || null,
        gender: formData.gender || null,
        blood_type: formData.blood_type || null,
        national_id: formData.national_id.trim() || null,
        id_url: finalIdUrl,
        date_joined_company: formData.date_joined_company || formData.joined_company_date || null,
        joined_company_date: formData.date_joined_company || formData.joined_company_date || null,
        marital_status: formData.marital_status || null,
        religion: formData.religion.trim() || null,
        spoken_languages: formData.spoken_languages.trim() || null,
        languages: formData.spoken_languages.trim() || null,
        photo_url: photoUrl,

        phone_primary: formData.phone_primary.trim() || null,
        phone_secondary: formData.phone_secondary.trim() || null,
        email: formData.email.trim(),
        address_1: formData.address_1.trim() || null,
        address_2: formData.address_2.trim() || null,
        city: formData.city.trim() || null,
        country: formData.country.trim() || null,

        emergency_contact_name: formData.emergency_contact_name?.trim() || null,
        emergency_contact_phone: formData.emergency_contact_phone?.trim() || null,
        emergency_contact_relationship: formData.emergency_contact_relationship?.trim() || null,

        emergency_contact_2_name: formData.emergency_contact_2_name?.trim() || null,
        emergency_contact_2_phone: formData.emergency_contact_2_phone?.trim() || null,
        emergency_contact_2_relationship: formData.emergency_contact_2_relationship?.trim() || null,

        personal_reference_name:
          hasProfessionalExperience === 'no'
            ? 'None'
            : formData.personal_reference_name?.trim() || null,
        personal_reference_phone:
          hasProfessionalExperience === 'no'
            ? 'None'
            : formData.personal_reference_phone?.trim() || null,
        work_reference_name:
          hasProfessionalExperience === 'no'
            ? 'None'
            : formData.work_reference_name?.trim() || null,
        work_reference_phone:
          hasProfessionalExperience === 'no'
            ? 'None'
            : formData.work_reference_phone?.trim() || null,
        has_customer_service_experience:
          hasProfessionalExperience === 'no'
            ? false
            : formData.has_customer_service_experience === 'yes'
            ? true
            : formData.has_customer_service_experience === 'no'
            ? false
            : null,

        academic_training: formData.academic_training.trim() || null,
        education_field: formData.education_field.trim() || null,
        education_graduated: formData.education_graduated === 'yes',
        english_level: formData.english_level.trim() || null,
        computer_level: formData.computer_level.trim() || null,
        additional_details: formData.additional_details?.trim() || null,
        personal_information: formData.personal_information?.trim() || null,

        // Medical fields in user_information
        chronic_illness: formData.chronic_illness?.trim() || null,
        allergies: formData.allergies?.trim() || null,
        smell_intolerance: formData.smell_intolerance?.trim() || null,
        under_medication: formData.under_medication?.trim() || null,
        notes: formData.medical_notes?.trim() || null,
      };

      // 2. Execute update in Supabase
      const updated = await userInformationService.updateUser(employee.id, coreUpdates);
      setEmployee(updated);
      setInitialFormData(formData);

      // 3. Log the update action
      try {
        await registerHistoryService.logAction({
          action_type: 'COMPLETE_FORM_UPDATED',
          action_description: `Mise à jour du dossier complet par le formulaire dédié pour ${updated.first_name} ${updated.last_name}`,
          employee_id: updated.id,
          employee_name: `${updated.first_name} ${updated.last_name}`.trim(),
          employee_email: updated.email,
        });
      } catch {}

      setSuccessToast(isFR ? 'Toutes les modifications ont été enregistrées avec succès dans la base de données !' : 'All modifications have been successfully saved in the database!');
      window.scrollTo({ top: 120, behavior: 'smooth' });
      setTimeout(() => {
        setSuccessToast(null);
      }, 4000);
    } catch (err: any) {
      console.error('Erreur sauvegarde formulaire complet:', err);
      setErrorMessage(
        err.message || (isFR ? 'Une erreur est survenue lors de l’enregistrement des données.' : 'An error occurred while saving the employee record.')
      );
    } finally {
      setSaving(false);
    }
  };

  // 1. Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-[#f3f4f8] flex flex-col items-center justify-center p-4">
        <div className="p-8 bg-white rounded-2xl shadow-xl border border-gray-200 flex flex-col items-center max-w-sm w-full text-center">
          <Loader2 className="w-10 h-10 animate-spin text-[#110195] mb-3" />
          <h2 className="text-base font-bold text-gray-900 font-serif">
            {isFR ? 'Chargement du dossier employé...' : 'Loading employee record...'}
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            {isFR ? 'Récupération des données dans la base sécurisée' : 'Retrieving secured database records'}
          </p>
        </div>
      </div>
    );
  }

  // 2. Not Found State
  if (notFound || !employee) {
    return (
      <div className="min-h-screen bg-[#f3f4f8] py-10 px-4">
        <div className="mx-auto w-full max-w-[800px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
          {/* Header */}
          <div className="relative bg-white">
            <img
              src="/header.png"
              alt="Oversea ClockIn Application Header"
              className="block h-auto w-full object-cover"
            />
            <div className="flex h-1.5 w-full">
              <div className="w-[65%] bg-[#110195]" />
              <div className="flex-1 bg-[#FC9905]" />
            </div>
          </div>

          <div className="p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-[#FC9905] mx-auto flex items-center justify-center mb-4 border border-amber-200">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-serif font-black text-[#110195]">
              {isFR ? 'Dossier Employé Introuvable' : 'Employee Record Not Found'}
            </h1>
            <p className="text-sm text-gray-600 mt-2 max-w-md mx-auto">
              {isFR
                ? <>Le paramètre <code className="font-mono bg-gray-100 px-2 py-0.5 rounded text-[#110195] font-bold">{employeeParam}</code> ne correspond à aucun employé enregistré.</>
                : <>The identifier <code className="font-mono bg-gray-100 px-2 py-0.5 rounded text-[#110195] font-bold">{employeeParam}</code> does not match any registered employee file.</>}
            </p>
            <p className="text-xs text-gray-400 mt-2">
              {isFR
                ? <>Vérifiez le lien fourni (format: <code>/completeform/nom=prenom</code>) ou contactez votre administrateur.</>
                : <>Please verify the link format (e.g. <code>/completeform/lastname=firstname</code>) or contact your administrator.</>}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3. Link Disabled State
  if (isLinkBlocked) {
    return (
      <div className="min-h-screen bg-[#f3f4f8] py-10 px-4">
        <div className="mx-auto w-full max-w-[800px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
          {/* Header */}
          <div className="relative bg-white">
            <img
              src="/header.png"
              alt="Oversea ClockIn Application Header"
              className="block h-auto w-full object-cover"
            />
            <div className="flex h-1.5 w-full">
              <div className="w-[65%] bg-[#110195]" />
              <div className="flex-1 bg-[#FC9905]" />
            </div>
          </div>

          <div className="p-8 sm:p-10 text-center">
            <div className="w-16 h-16 rounded-3xl bg-rose-50 border border-rose-200 text-rose-600 mx-auto flex items-center justify-center mb-4 shadow-sm">
              <Lock className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-serif font-black text-[#110195]">
              {isFR ? 'Accès au Formulaire Désactivé' : 'Form Access Disabled'}
            </h1>
            <div className="inline-block mt-3 px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-bold">
              {isFR ? 'Employé :' : 'Employee:'} {employee.first_name} {employee.last_name}
            </div>
            <p className="text-sm text-gray-600 mt-4 max-w-lg mx-auto leading-relaxed">
              {isFR
                ? <>Le lien de modification pour <strong>{employee.first_name} {employee.last_name}</strong> a été temporairement désactivé par la direction. Vous ne pouvez pas accéder à ce formulaire pour le moment.</>
                : <>The form link for <strong>{employee.first_name} {employee.last_name}</strong> has been temporarily closed by administration. You cannot access or edit this record currently.</>}
            </p>
            <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs max-w-md mx-auto flex items-center gap-2.5 text-left">
              <AlertCircle className="w-5 h-5 text-[#FC9905] shrink-0" />
              <span>
                {isFR
                  ? "Si vous devez mettre à jour vos informations, veuillez vous rapprocher de l'administrateur RH."
                  : 'If you need to update your personnel records, please contact your HR administrator.'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. Active Form State
  return (
    <div className="min-h-screen bg-[#f3f4f8] py-6 px-3 sm:px-6 lg:py-10 font-sans text-gray-800">
      {/* Toast Success Message */}
      {successToast && (
        <div className="fixed top-6 right-6 z-50 bg-[#110195] text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-bold border border-white/20 animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-5 h-5 text-[#FC9905]" />
          <span>{successToast}</span>
        </div>
      )}

      {/* ============================================================
          MAIN PAPER CONTAINER
      ============================================================ */}
      <div className="mx-auto w-full max-w-[1000px] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-[0_15px_50px_rgba(17,1,149,0.10)]">
        {/* ==========================================================
            HEADER BANNER
        =========================================================== */}
        <div className="relative bg-white">
          <img
            src="/header.png"
            alt="Oversea ClockIn Application Header"
            className="block h-auto w-full object-cover"
          />
          {/* Brand accent line */}
          <div className="flex h-1.5 w-full">
            <div className="w-[65%] bg-[#110195]" />
            <div className="flex-1 bg-[#FC9905]" />
          </div>
        </div>

        {/* ==========================================================
            FORM INTRODUCTION & EMPLOYEE SUMMARY CARD
        =========================================================== */}
        <div className="border-b border-gray-200 bg-gradient-to-b from-white to-gray-50/60 px-5 py-7 sm:px-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FC9905]">
                <span>{isFR ? "Fiche d'employé" : "Employee Profile Record"}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#110195] mt-1 tracking-tight">
                {employee.first_name} {employee.last_name}
              </h1>
              <p className="text-xs text-gray-500 mt-1 max-w-xl">
                {isFR
                  ? "Consultez, modifiez ou complétez vos informations. Tous les champs affichent vos données actuelles. Cliquez sur le bouton crayon ou directement dans les champs pour effectuer des modifications."
                  : "View, update, and complete your employee profile information. All fields show your currently stored details. Click the pencil icon or directly inside any field to make edits."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <LanguageToggle variant="pill" />
              {getRoleBadge(employee.role)}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {isFR ? 'Lien Actif' : 'Active Link'}
              </span>
              <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-gray-100 text-gray-600 border border-gray-200">
                ID: {employee.id.slice(0, 8)}
              </span>
            </div>
          </div>

          {errorMessage && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* ==========================================================
            FORM BODY
        =========================================================== */}
        <form onSubmit={handleSave} className="p-5 sm:p-10 space-y-10">
          {/* --------------------------------------------------------
              SECTION 1: PERSONAL DETAILS
          --------------------------------------------------------- */}
          <section className="space-y-5">
            <div className="border-b-2 border-[#110195] pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center shadow-xs">
                  <User className="w-4 h-4 text-[#FC9905]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-black uppercase text-[#110195] tracking-tight">
                    {isFR ? '1. Informations Personnelles' : '1. Personal Information'}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {isFR ? 'Identité, état civil et informations légales' : 'Identity, civil status and legal details'}
                  </p>
                </div>
              </div>
            </div>

            {/* Photo Avatar & Upload to bucket user-documents */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row items-center gap-5 ${
              formErrors.photo || photoError
                ? 'bg-rose-50/40 border-rose-300 dark:border-rose-700 ring-2 ring-rose-500/20'
                : 'bg-gray-50/80 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700'
            }`}>
              <div className="relative group shrink-0">
                {photoPreview ? (
                  <div
                    onClick={() => setIsPhotoLightboxOpen(true)}
                    className="w-24 h-24 sm:w-28 sm:h-28 relative rounded-2xl overflow-hidden border-2 border-[#FC9905] shadow-md bg-white cursor-pointer group/photo"
                    title={isFR ? 'Cliquer pour agrandir et télécharger la photo' : 'Click to enlarge and view photo'}
                  >
                    <img
                      src={photoPreview}
                      alt="Employee Avatar"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover/photo:scale-105"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/photo:opacity-100 transition-opacity flex flex-col items-center justify-center text-white p-1 text-center pointer-events-none">
                      <ZoomIn className="w-5 h-5 text-[#FC9905] mb-0.5" />
                      <span className="text-[9px] font-bold uppercase tracking-wider">
                        {isFR ? 'Agrandir' : 'Enlarge'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#110195]/10 text-[#110195] border-2 border-dashed border-[#110195]/30 flex flex-col items-center justify-center font-black text-2xl">
                    {formData.first_name?.[0]?.toUpperCase() || 'E'}
                    {formData.last_name?.[0]?.toUpperCase() || 'M'}
                  </div>
                )}

                <label
                  className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-[#110195] hover:bg-[#FC9905] text-white shadow-md cursor-pointer transition-all hover:scale-105"
                  title={isFR ? 'Changer la photo (PNG/JPG max 50 Mo)' : 'Upload photo (PNG/JPG max 50 MB)'}
                >
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/png, image/jpeg, .png, .jpg, .jpeg"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePhotoSelect(f);
                    }}
                  />
                </label>
              </div>

              <div className="flex-1 text-center sm:text-left space-y-1">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1">
                    <span>{isFR ? 'Photo de Profil' : 'Profile Photo'}</span>
                    <span className="text-rose-500 font-black">*</span>
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                    * {isFR ? 'Obligatoire' : 'Required'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#110195] border border-blue-200">
                    PNG / JPG • Max 50 MB
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  {photoFile
                    ? (isFR ? `Nouvelle photo prête : ${photoFile.name} (${(photoFile.size / (1024 * 1024)).toFixed(2)} Mo)` : `New photo ready: ${photoFile.name} (${(photoFile.size / (1024 * 1024)).toFixed(2)} MB)`)
                    : formData.photo_url
                    ? (isFR ? 'Photo enregistrée dans la base de données' : 'Photo saved in database')
                    : (isFR ? 'Aucune photo enregistrée pour cet employé.' : 'No photo uploaded for this employee yet.')}
                </p>

                {(formErrors.photo || photoError) && (
                  <p className="text-xs font-semibold text-rose-600 flex items-center gap-1 animate-in fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                    <span>{formErrors.photo || photoError}</span>
                  </p>
                )}

                <div className="pt-1.5 flex items-center justify-center sm:justify-start gap-2">
                  <label className="px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 shadow-2xs">
                    <UploadCloud className="w-3.5 h-3.5 text-[#FC9905]" />
                    <span>
                      {photoPreview
                        ? (isFR ? 'Remplacer la photo' : 'Replace photo')
                        : (isFR ? 'Ajouter une photo' : 'Add a photo')}
                    </span>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, .png, .jpg, .jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePhotoSelect(f);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <EditableField
                id="first_name"
                label={isFR ? 'Prénom' : 'First Name'}
                placeholder={isFR ? 'ex: Jean' : 'e.g. John'}
                value={formData.first_name || ''}
                onChange={(val) => handleFieldChange('first_name', val)}
                required
                error={formErrors.first_name}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="last_name"
                label={isFR ? 'Nom de Famille' : 'Last Name'}
                placeholder={isFR ? 'ex: Dupont' : 'e.g. Doe'}
                value={formData.last_name || ''}
                onChange={(val) => handleFieldChange('last_name', val)}
                required
                error={formErrors.last_name}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="preferred_name"
                label={isFR ? "Nom d'usage / Alias" : 'Preferred Name / Alias'}
                placeholder={isFR ? 'ex: JD' : 'e.g. Johnny'}
                value={formData.preferred_name || ''}
                onChange={(val) => handleFieldChange('preferred_name', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="date_of_birth"
                label={isFR ? 'Date de Naissance' : 'Date of Birth'}
                type="date"
                value={formData.date_of_birth || ''}
                onChange={(val) => handleFieldChange('date_of_birth', val)}
                required
                error={formErrors.date_of_birth}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="gender"
                label={isFR ? 'Sexe' : 'Gender'}
                type="select"
                placeholder={isFR ? 'Sélectionner le sexe...' : 'Select gender...'}
                options={genderOptions}
                value={formData.gender || ''}
                onChange={(val) => handleFieldChange('gender', val)}
                required
                error={formErrors.gender}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="blood_type"
                label={isFR ? 'Groupe Sanguin' : 'Blood Group'}
                type="select"
                placeholder={isFR ? 'Sélectionner le groupe...' : 'Select blood group...'}
                options={[
                  { value: 'A+', label: 'A+' },
                  { value: 'A-', label: 'A-' },
                  { value: 'B+', label: 'B+' },
                  { value: 'B-', label: 'B-' },
                  { value: 'AB+', label: 'AB+' },
                  { value: 'AB-', label: 'AB-' },
                  { value: 'O+', label: 'O+' },
                  { value: 'O-', label: 'O-' },
                ]}
                value={formData.blood_type || ''}
                onChange={(val) => handleFieldChange('blood_type', val)}
                required
                error={formErrors.blood_type}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="national_id"
                label={isFR ? 'Numéro NIF / CIN / National ID' : 'National ID / NIF / CIN'}
                placeholder={isFR ? 'ex: 001-234-567-8' : 'e.g. 001-234-567-8'}
                value={formData.national_id || ''}
                onChange={(val) => handleFieldChange('national_id', val)}
                required
                error={formErrors.national_id}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="marital_status"
                label={isFR ? 'État Civil' : 'Marital Status'}
                type="select"
                placeholder={isFR ? 'Sélectionner un statut...' : 'Select marital status...'}
                options={maritalStatusOptions}
                value={formData.marital_status || ''}
                onChange={(val) => handleFieldChange('marital_status', val)}
                required
                error={formErrors.marital_status}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="date_joined_company"
                label={isFR ? "Date d'intégration / d'embauche" : 'Joined Company Date'}
                type="date"
                value={formData.date_joined_company || formData.joined_company_date || ''}
                onChange={(val) => {
                  handleFieldChange('date_joined_company', val);
                  handleFieldChange('joined_company_date', val);
                }}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <div className="space-y-1.5">
                <EditableField
                  id="religion"
                  label={isFR ? 'Religion' : 'Religion'}
                  type="select"
                  placeholder={isFR ? 'Sélectionner une religion...' : 'Select religion...'}
                  options={religionOptions}
                  value={selectedReligion}
                  onChange={handleReligionChange}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                {(selectedReligion === 'Other' || selectedReligion === 'Autre') && (
                  <div className="pt-1 animate-in fade-in duration-150">
                    <input
                      type="text"
                      placeholder={isFR ? 'Précisez votre religion (ex: Église méthodiste, etc.)...' : 'Specify your religion (e.g. Methodist, etc.)...'}
                      value={customReligion}
                      onChange={(e) => handleCustomReligionChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border text-sm transition-all outline-none border-gray-300 focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400"
                    />
                  </div>
                )}
              </div>

              {/* Langues Parlées sous forme de Pastilles (Chips) */}
              <div className="sm:col-span-2 md:col-span-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-[#110195]" />
                    <span>{isFR ? 'Langues Parlées' : 'Spoken Languages'}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handlePencilClick('spoken_languages')}
                    className="p-1 rounded-md text-xs text-gray-400 hover:text-[#110195] transition-all flex items-center gap-1 cursor-pointer"
                    title={isFR ? 'Modifier les langues' : 'Edit languages'}
                  >
                    <Pencil className="w-3 h-3" />
                    <span className="text-[10px] font-semibold hidden sm:inline">
                      {isFR ? 'Modifier' : 'Edit'}
                    </span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {languageOptions.map((langOpt) => {
                    const isSelected = selectedLanguages.includes(langOpt.id);
                    return (
                      <button
                        key={langOpt.id}
                        type="button"
                        onClick={() => toggleLanguagePill(langOpt.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                          isSelected
                            ? 'bg-[#110195] text-white border-[#110195] shadow-xs scale-102'
                            : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-[#110195] hover:bg-gray-50'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black ${
                            isSelected ? 'bg-[#FC9905] text-white' : 'bg-gray-100 text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                        <span>{langOpt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedLanguages.includes('Other') && (
                  <div className="pt-1 animate-in fade-in duration-150">
                    <input
                      type="text"
                      placeholder={isFR ? 'Précisez la ou les autres langues parlées...' : 'Specify other spoken language(s)...'}
                      value={otherLanguage}
                      onChange={(e) => handleOtherLanguageChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border text-sm transition-all outline-none border-gray-300 focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400"
                    />
                  </div>
                )}
              </div>

              {/* SECTION DÉDIÉE SUR UNE LIGNE SEULE : TÉLÉVERSEMENT PIÈCE D'IDENTITÉ (PNG / JPG) SOUS LANGUES PARLÉES */}
              <div className="sm:col-span-2 md:col-span-3 w-full mt-3">
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-blue-50/70 via-white to-amber-50/50 dark:from-gray-800 dark:via-gray-800/90 dark:to-gray-800 border-2 border-blue-200/80 dark:border-gray-700 shadow-xs">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[#110195] text-[#FC9905] flex items-center justify-center font-bold shadow-2xs shrink-0">
                        <FileText className="w-4 h-4 text-[#FC9905]" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-[#110195] dark:text-white flex items-center gap-2 flex-wrap">
                          <span>{isFR ? "Photo de la Pièce d'Identité (NIF / CIN / Passeport)" : "National ID / CIN Card Photo"}</span>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#FC9905]/20 text-[#FC9905]">
                            PNG / JPG
                          </span>
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {isFR ? "Téléversez une photo de votre pièce d'identité (format PNG ou JPG/JPEG uniquement)." : "Upload a photo of your ID card (PNG or JPG/JPEG format only)."}
                        </p>
                      </div>
                    </div>
                  </div>

                  <input
                    ref={idFileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/jpg"
                    onChange={handleIdFileSelect}
                    className="hidden"
                  />

                  {idPhotoPreview ? (
                    <div className="p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-200">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          onClick={() => setIsIdLightboxOpen(true)}
                          className="relative w-16 h-12 rounded-lg overflow-hidden border-2 border-[#FC9905] shadow-xs bg-white shrink-0 cursor-pointer group"
                          title={isFR ? "Agrandir la photo de la pièce" : "Enlarge ID photo"}
                        >
                          <img
                            src={idPhotoPreview}
                            alt="National ID Preview"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-200"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Eye className="w-4 h-4 text-[#FC9905]" />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-gray-900 dark:text-white truncate">
                              {idCardFile?.name || (isFR ? "Pièce d'identité numérisée" : "ID card photo attached")}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-300">
                              ✓ {isFR ? "Fichier attaché" : "Attached"}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {uploadingIdCard
                              ? (isFR ? "Téléversement en cours..." : "Uploading...")
                              : (isFR ? "Format valide (PNG/JPG) rattaché aux documents de l'employé" : "Valid PNG/JPG document saved")}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => setIsIdLightboxOpen(true)}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-gray-800 text-xs font-bold text-[#110195] dark:text-blue-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 flex items-center gap-1 cursor-pointer transition-colors"
                          title={isFR ? "Agrandir la photo" : "View photo"}
                        >
                          <Eye className="w-3.5 h-3.5 text-[#FC9905]" />
                          <span>{isFR ? "Agrandir" : "View"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => idFileInputRef.current?.click()}
                          disabled={uploadingIdCard}
                          className="px-2.5 py-1.5 rounded-lg bg-[#110195] hover:bg-[#1E1B4B] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
                          title={isFR ? "Choisir une autre photo PNG/JPG" : "Choose another PNG/JPG photo"}
                        >
                          <Upload className="w-3.5 h-3.5 text-[#FC9905]" />
                          <span>{isFR ? "Changer" : "Replace"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveIdPhoto}
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 border border-rose-200 dark:border-rose-900 cursor-pointer transition-colors"
                          title={isFR ? "Supprimer la photo" : "Delete photo"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => idFileInputRef.current?.click()}
                      className="border-2 border-dashed border-blue-300 dark:border-gray-600 hover:border-[#110195] dark:hover:border-[#FC9905] rounded-xl p-5 bg-white/80 dark:bg-gray-800/60 hover:bg-blue-50/40 dark:hover:bg-gray-800/90 transition-all cursor-pointer flex flex-col items-center justify-center text-center group"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-gray-700 text-[#110195] dark:text-[#FC9905] flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
                        <Upload className="w-6 h-6 text-[#FC9905]" />
                      </div>
                      <span className="text-sm font-bold text-[#110195] dark:text-white mb-0.5">
                        {isFR ? "Cliquer pour choisir la photo de votre pièce d'identité" : "Click to select your ID card photo"}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                        {isFR ? "Formats autorisés : PNG, JPG, JPEG uniquement (max 10 Mo)" : "Allowed formats: PNG, JPG, JPEG only (max 10 MB)"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          idFileInputRef.current?.click();
                        }}
                        disabled={uploadingIdCard}
                        className="px-4 py-2 rounded-xl bg-[#110195] hover:bg-[#1E1B4B] text-white text-xs font-bold shadow-md flex items-center gap-2 cursor-pointer transition-all"
                      >
                        {uploadingIdCard ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#FC9905]" />
                        ) : (
                          <Upload className="w-4 h-4 text-[#FC9905]" />
                        )}
                        <span>{isFR ? "Choisir une photo (PNG / JPG)" : "Select Photo (PNG / JPG)"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* --------------------------------------------------------
              SECTION 2: CONTACT & LOCATION
          --------------------------------------------------------- */}
          <section className="space-y-5">
            <div className="border-b-2 border-[#110195] pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center shadow-xs">
                  <Phone className="w-4 h-4 text-[#FC9905]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-black uppercase text-[#110195] tracking-tight">
                    {isFR ? '2. Coordonnées & Adresse' : '2. Contact & Address Details'}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {isFR ? 'Moyens de contact directs et adresse résidentielle' : 'Direct contact information and residential address'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <EditableField
                id="phone_primary"
                label={isFR ? 'Téléphone Principal' : 'Primary Phone'}
                type="tel"
                placeholder={isFR ? 'ex: +509 3123 4567' : 'e.g. +1 (555) 012-3456'}
                value={formData.phone_primary || ''}
                onChange={(val) => handleFieldChange('phone_primary', val)}
                required
                error={formErrors.phone_primary}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="phone_secondary"
                label={isFR ? 'Téléphone Secondaire' : 'Secondary Phone'}
                type="tel"
                placeholder={isFR ? 'ex: +509 3789 0123' : 'e.g. +1 (555) 987-6543'}
                value={formData.phone_secondary || ''}
                onChange={(val) => handleFieldChange('phone_secondary', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="email"
                label={isFR ? 'Adresse Email' : 'Email Address'}
                type="email"
                placeholder={isFR ? 'ex: nom@domaine.com' : 'e.g. name@domain.com'}
                value={formData.email || ''}
                onChange={(val) => handleFieldChange('email', val)}
                required
                error={formErrors.email}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="address_1"
                label={isFR ? 'Adresse Rue (Ligne 1)' : 'Street Address (Line 1)'}
                placeholder={isFR ? 'ex: 12, Rue des Palmiers' : 'e.g. 123 Main Street, Apt 4B'}
                value={formData.address_1 || ''}
                onChange={(val) => handleFieldChange('address_1', val)}
                required
                error={formErrors.address_1}
                className="sm:col-span-2"
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="address_2"
                label={isFR ? "Complément d'Adresse (Ligne 2)" : 'Address Line 2 (Unit/Apt)'}
                placeholder={isFR ? 'ex: Appartement 3B, Étage 2' : 'e.g. Suite 500, Building B'}
                value={formData.address_2 || ''}
                onChange={(val) => handleFieldChange('address_2', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="city"
                label={isFR ? 'Ville' : 'City'}
                placeholder={isFR ? 'ex: Port-au-Prince' : 'e.g. New York'}
                value={formData.city || ''}
                onChange={(val) => handleFieldChange('city', val)}
                required
                error={formErrors.city}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="country"
                label={isFR ? 'Pays' : 'Country'}
                placeholder={isFR ? 'ex: Haïti' : 'e.g. United States'}
                value={formData.country || ''}
                onChange={(val) => handleFieldChange('country', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
            </div>
          </section>

          {/* --------------------------------------------------------
              SECTION 3: EMERGENCY CONTACT
          --------------------------------------------------------- */}
          <section className="space-y-5">
            <div className="border-b-2 border-[#110195] pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center shadow-xs">
                  <ShieldAlert className="w-4 h-4 text-[#FC9905]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-black uppercase text-[#110195] tracking-tight">
                    {isFR ? "3. Contacts d'Urgence" : '3. Emergency Contacts'}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {isFR ? 'Personnes à joindre en priorité en cas de besoin' : 'Primary and secondary contacts to reach in case of emergency'}
                  </p>
                </div>
              </div>
            </div>

            {/* Contact d'urgence 1 (Principal) */}
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#110195]"></span>
                {isFR ? "Contact d'urgence 1 (Principal)" : 'Emergency Contact 1 (Primary)'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <EditableField
                  id="emergency_contact_name"
                  label={isFR ? "Nom du Contact d'Urgence 1" : 'Emergency Contact 1 - Name'}
                  placeholder={isFR ? 'ex: Nom complet du premier contact' : 'e.g. Full name of primary contact'}
                  value={formData.emergency_contact_name || ''}
                  onChange={(val) => handleFieldChange('emergency_contact_name', val)}
                  required
                  error={formErrors.emergency_contact_name}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="emergency_contact_phone"
                  label={isFR ? "Téléphone d'Urgence 1" : 'Emergency Contact 1 - Phone'}
                  type="tel"
                  placeholder={isFR ? 'ex: +509 3123 4567' : 'e.g. +1 (555) 012-3456'}
                  value={formData.emergency_contact_phone || ''}
                  onChange={(val) => handleFieldChange('emergency_contact_phone', val)}
                  required
                  error={formErrors.emergency_contact_phone}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="emergency_contact_relationship"
                  label={isFR ? "Lien de Parenté 1" : 'Relationship 1'}
                  value={formData.emergency_contact_relationship || ''}
                  onChange={(val) => handleFieldChange('emergency_contact_relationship', val)}
                  placeholder={isFR ? 'ex: Conjoint(e), Parent, Ami...' : 'e.g. Spouse, Parent, Friend...'}
                  error={formErrors.emergency_contact_relationship}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
              </div>
            </div>

            {/* Contact d'urgence 2 (Secondaire) */}
            <div className="space-y-2 pt-3 border-t border-gray-100 dark:border-gray-800">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#FC9905]"></span>
                {isFR ? "Contact d'urgence 2 (Secondaire)" : 'Emergency Contact 2 (Secondary)'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <EditableField
                  id="emergency_contact_2_name"
                  label={isFR ? "Nom du Contact d'Urgence 2" : 'Emergency Contact 2 - Name'}
                  value={formData.emergency_contact_2_name || ''}
                  onChange={(val) => handleFieldChange('emergency_contact_2_name', val)}
                  required
                  error={formErrors.emergency_contact_2_name}
                  placeholder={isFR ? 'ex: Nom complet du deuxième contact' : 'e.g. Full name of secondary contact'}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="emergency_contact_2_phone"
                  label={isFR ? "Téléphone d'Urgence 2" : 'Emergency Contact 2 - Phone'}
                  type="tel"
                  value={formData.emergency_contact_2_phone || ''}
                  onChange={(val) => handleFieldChange('emergency_contact_2_phone', val)}
                  required
                  error={formErrors.emergency_contact_2_phone}
                  placeholder={isFR ? 'ex: +509 3123 4567' : 'e.g. +1 (555) 012-3456'}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="emergency_contact_2_relationship"
                  label={isFR ? "Lien de Parenté 2" : 'Relationship 2'}
                  value={formData.emergency_contact_2_relationship || ''}
                  onChange={(val) => handleFieldChange('emergency_contact_2_relationship', val)}
                  required
                  error={formErrors.emergency_contact_2_relationship}
                  placeholder={isFR ? 'ex: Frère, Sœur, Ami, Collègue...' : 'e.g. Brother, Sister, Friend, Colleague...'}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
              </div>
            </div>
          </section>

          {/* --------------------------------------------------------
              SECTION 4: REFERENCES & EXPERIENCE
          --------------------------------------------------------- */}
          <section className="space-y-5">
            <div className="border-b-2 border-[#110195] pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center shadow-xs">
                  <Briefcase className="w-4 h-4 text-[#FC9905]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-black uppercase text-[#110195] tracking-tight">
                    {isFR ? '4. Références Professionnelles' : '4. Professional & Personal References'}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {isFR ? 'Références professionnelles et antécédents professionnels' : 'Professional references and previous work background'}
                  </p>
                </div>
              </div>
            </div>

            {/* Question: Avez-vous une expérience professionnelle ? */}
            <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="block text-sm font-bold text-gray-900 dark:text-white">
                    {isFR ? 'Avez-vous une expérience professionnelle ?' : 'Do you have professional work experience?'}
                  </span>
                  <p className="text-xs text-gray-500">
                    {isFR
                      ? 'Indiquez si vous avez une expérience de travail préalable ou des références professionnelles.'
                      : 'Indicate whether you have prior work experience or professional references.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleProfessionalExperienceToggle('yes')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                      hasProfessionalExperience === 'yes'
                        ? 'bg-[#110195] text-white border-[#110195] shadow-xs'
                        : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-[#110195]'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 ${hasProfessionalExperience === 'yes' ? 'opacity-100' : 'opacity-0'}`} />
                    <span>{isFR ? 'Oui' : 'Yes'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleProfessionalExperienceToggle('no')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                      hasProfessionalExperience === 'no'
                        ? 'bg-[#FC9905] text-white border-[#FC9905] shadow-xs'
                        : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-[#FC9905]'
                    }`}
                  >
                    <X className={`w-3.5 h-3.5 ${hasProfessionalExperience === 'no' ? 'opacity-100' : 'opacity-0'}`} />
                    <span>{isFR ? 'Non' : 'No'}</span>
                  </button>
                </div>
              </div>
            </div>

            {hasProfessionalExperience === 'yes' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <EditableField
                  id="personal_reference_name"
                  label={isFR ? 'Référence Personnelle - Nom' : 'Personal Reference - Name'}
                  placeholder={isFR ? 'ex: Nom de votre référence personnelle' : 'e.g. Personal reference name'}
                  value={formData.personal_reference_name || ''}
                  onChange={(val) => handleFieldChange('personal_reference_name', val)}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="personal_reference_phone"
                  label={isFR ? 'Référence Personnelle - Téléphone' : 'Personal Reference - Phone'}
                  type="tel"
                  placeholder={isFR ? 'ex: +509 3123 4567' : 'e.g. +1 (555) 012-3456'}
                  value={formData.personal_reference_phone || ''}
                  onChange={(val) => handleFieldChange('personal_reference_phone', val)}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="has_customer_service_experience"
                  label={isFR ? 'Expérience en Service Client' : 'Customer Service Experience'}
                  type="select"
                  placeholder={isFR ? 'Sélectionner...' : 'Select...'}
                  options={yesNoOptions}
                  value={formData.has_customer_service_experience || ''}
                  onChange={(val) => handleFieldChange('has_customer_service_experience', val)}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="work_reference_name"
                  label={isFR ? 'Référence Professionnelle - Nom' : 'Work Reference - Name'}
                  placeholder={isFR ? 'ex: Nom de votre ancien superviseur' : 'e.g. Previous supervisor name'}
                  value={formData.work_reference_name || ''}
                  onChange={(val) => handleFieldChange('work_reference_name', val)}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
                <EditableField
                  id="work_reference_phone"
                  label={isFR ? 'Référence Professionnelle - Téléphone' : 'Work Reference - Phone'}
                  type="tel"
                  placeholder={isFR ? 'ex: +509 3123 4567' : 'e.g. +1 (555) 012-3456'}
                  value={formData.work_reference_phone || ''}
                  onChange={(val) => handleFieldChange('work_reference_phone', val)}
                  highlightedField={highlightedField}
                  onPencilClick={handlePencilClick}
                  lang={language}
                />
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2">
                <Check className="w-4 h-4 text-[#FC9905] shrink-0" />
                <span>
                  {isFR
                    ? <>Vous avez indiqué n'avoir aucune expérience professionnelle. Les références seront automatiquement enregistrées comme <strong>« None »</strong> dans votre dossier.</>
                    : <>You indicated having no prior professional experience. References will automatically be saved as <strong>"None"</strong> in your employee dossier.</>}
                </span>
              </div>
            )}
          </section>

          {/* --------------------------------------------------------
              SECTION 5: EDUCATION & SKILLS
          --------------------------------------------------------- */}
          <section className="space-y-5">
            <div className="border-b-2 border-[#110195] pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center shadow-xs">
                  <GraduationCap className="w-4 h-4 text-[#FC9905]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-black uppercase text-[#110195] tracking-tight">
                    {isFR ? '5. Éducation & Compétences' : '5. Education & Skills'}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {isFR ? 'Diplômes obtenus, domaine et compétences techniques' : 'Academic qualifications, degree status, and technical competencies'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <EditableField
                id="academic_training"
                label={isFR ? 'Formation Académique' : 'Academic Training'}
                type="select"
                placeholder={isFR ? 'Sélectionner la formation...' : 'Select training...'}
                options={academicTrainingOptions}
                value={formData.academic_training || ''}
                onChange={(val) => handleFieldChange('academic_training', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="education_field"
                label={isFR ? "Domaine d'études" : 'Field of Study'}
                value={formData.education_field || ''}
                onChange={(val) => handleFieldChange('education_field', val)}
                placeholder={isFR ? 'ex: Informatique, Gestion, Marketing...' : 'e.g. Computer Science, Business, Marketing...'}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="education_graduated"
                label={isFR ? 'Diplômé(e) ?' : 'Graduated?'}
                type="select"
                placeholder={isFR ? 'Sélectionner...' : 'Select...'}
                options={yesNoOptions}
                value={formData.education_graduated || ''}
                onChange={(val) => handleFieldChange('education_graduated', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="english_level"
                label={isFR ? "Niveau d'anglais" : 'English Proficiency Level'}
                type="select"
                placeholder={isFR ? "Sélectionner le niveau d'anglais..." : 'Select English level...'}
                options={englishLevelOptions}
                value={formData.english_level || ''}
                onChange={(val) => handleFieldChange('english_level', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="computer_level"
                label={isFR ? 'Niveau Informatique' : 'Computer Literacy Level'}
                type="select"
                placeholder={isFR ? 'Sélectionner le niveau informatique...' : 'Select computer level...'}
                options={computerLevelOptions}
                value={formData.computer_level || ''}
                onChange={(val) => handleFieldChange('computer_level', val)}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="additional_details"
                label={isFR ? 'Détails Additionnels / Remarques' : 'Additional Notes & Details'}
                placeholder={isFR ? 'Notes ou précisions complémentaires...' : 'Additional notes or remarks...'}
                type="textarea"
                rows={2}
                value={formData.additional_details || ''}
                onChange={(val) => handleFieldChange('additional_details', val)}
                className="sm:col-span-2 md:col-span-3"
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
            </div>
          </section>

          {/* --------------------------------------------------------
              SECTION 6: MEDICAL & HEALTH (REUNITED FROM /formmedical)
          --------------------------------------------------------- */}
          <section className="space-y-5 rounded-2xl bg-amber-500/[0.03] border border-[#FC9905]/20 p-5 sm:p-6">
            <div className="border-b-2 border-[#FC9905] pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FC9905] text-white flex items-center justify-center shadow-xs">
                  <HeartPulse className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-black uppercase text-[#110195] tracking-tight flex items-center gap-2">
                    <span>{isFR ? '6. Dossier Médical & Santé' : '6. Medical & Health Record'}</span>
                    <span className="text-[10px] font-sans font-extrabold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                      * {isFR ? 'Tous les champs obligatoires' : 'All fields required'}
                    </span>
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {isFR ? 'Informations de santé issues du formulaire médical (mentionnez "Aucune" ou "R.A.S" si néant)' : 'Health details from medical questionnaire (state "None" or "N/A" if not applicable)'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <EditableField
                id="chronic_illness"
                label={isFR ? 'Maladies ou Conditions Chroniques' : 'Chronic Illnesses or Medical Conditions'}
                value={formData.chronic_illness || ''}
                onChange={(val) => handleFieldChange('chronic_illness', val)}
                required
                error={formErrors.chronic_illness}
                placeholder={isFR ? 'ex: Asthme, Diabète, Aucune...' : 'e.g. Asthma, Diabetes, None...'}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="allergies"
                label={isFR ? 'Allergies Connues' : 'Known Allergies'}
                value={formData.allergies || ''}
                onChange={(val) => handleFieldChange('allergies', val)}
                required
                error={formErrors.allergies}
                placeholder={isFR ? 'ex: Pénicilline, Arachides, Aucune...' : 'e.g. Penicillin, Peanuts, None...'}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="smell_intolerance"
                label={isFR ? 'Intolérance aux Odeurs & Produits Chimiques' : 'Smell & Chemical Intolerance'}
                value={formData.smell_intolerance || ''}
                onChange={(val) => handleFieldChange('smell_intolerance', val)}
                required
                error={formErrors.smell_intolerance}
                placeholder={isFR ? 'ex: Parfums forts, solvants, Aucune...' : 'e.g. Strong perfumes, solvents, None...'}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="under_medication"
                label={isFR ? 'Médicaments / Traitements en cours' : 'Current Medications & Treatments'}
                value={formData.under_medication || ''}
                onChange={(val) => handleFieldChange('under_medication', val)}
                required
                error={formErrors.under_medication}
                placeholder={isFR ? 'ex: Traitement quotidien, Aucun...' : 'e.g. Daily prescription, None...'}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
              <EditableField
                id="medical_notes"
                label={isFR ? 'Observations & Notes Médicales' : 'Medical Notes & Emergency Details'}
                type="textarea"
                rows={2}
                value={formData.medical_notes || ''}
                onChange={(val) => handleFieldChange('medical_notes', val)}
                required
                error={formErrors.medical_notes}
                placeholder={isFR ? 'Informations médicales complémentaires utiles en cas de secours (ou "R.A.S")...' : 'Emergency health remarks or N/A...'}
                className="sm:col-span-2"
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
            </div>
          </section>

          {/* --------------------------------------------------------
              SECTION 7: PERSONAL STATEMENT / INFORMATIONS PERSONNELLES
          --------------------------------------------------------- */}
          <section className="space-y-5 rounded-2xl bg-indigo-500/[0.03] border border-[#110195]/20 p-5 sm:p-6">
            <div className="border-b-2 border-[#110195] pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#110195] text-white flex items-center justify-center shadow-xs">
                  <MessageSquare className="w-4 h-4 text-[#FC9905]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-black uppercase text-[#110195] tracking-tight">
                    {isFR ? '7. Informations Personnelles Complémentaires' : '7. Additional Personal Information (Personal Statement)'}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {isFR ? "Précisions libres ou informations personnelles à porter à l'attention de l'entreprise" : 'Personal remarks, qualities, or open notes for the company'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <EditableField
                id="personal_information"
                label={isFR ? "Avez-vous quelque chose de personnel à dire sur vous-même ?" : "Do you have anything personal to say about yourself ?"}
                type="textarea"
                rows={4}
                value={formData.personal_information || ''}
                onChange={(val) => handleFieldChange('personal_information', val)}
                placeholder={isFR ? "Avez-vous quelque chose de personnel à ajouter sur vous-même ? (Qualités, motivations, particularités ou remarques libres)..." : "Is there anything personal you would like to share about yourself? (Strengths, motivations, circumstances or open remarks)..."}
                highlightedField={highlightedField}
                onPencilClick={handlePencilClick}
                lang={language}
              />
            </div>
          </section>

          {/* ========================================================
              BOTTOM ACTION BAR
          ========================================================= */}
          <div className="pt-6 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="w-full sm:w-auto px-5 py-3 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4 text-gray-500" />
              <span>{isFR ? "Rétablir les valeurs d'origine" : "Restore Initial Values"}</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#FC9905] hover:bg-[#e08804] text-white font-bold text-sm shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2.5 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>{isFR ? 'Enregistrement dans la base de données...' : 'Saving to secure database...'}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 text-white" />
                  <span>{isFR ? 'Enregistrer toutes les modifications' : 'Save All Changes'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Photo Lightbox Modal (Profile Avatar) */}
      <PhotoLightboxModal
        isOpen={isPhotoLightboxOpen}
        onClose={() => setIsPhotoLightboxOpen(false)}
        imageUrl={photoPreview}
        title={`${formData.first_name || ''} ${formData.last_name || ''} - Photo`}
        downloadFileName={`Photo_${formData.first_name || 'employe'}_${formData.last_name || ''}.jpg`}
      />

      {/* ID Card Photo Lightbox Modal */}
      <PhotoLightboxModal
        isOpen={isIdLightboxOpen}
        onClose={() => setIsIdLightboxOpen(false)}
        imageUrl={idPhotoPreview}
        title={
          isFR
            ? `Pièce d’identité - ${formData.first_name || ''} ${formData.last_name || ''}`
            : `National ID / CIN - ${formData.first_name || ''} ${formData.last_name || ''}`
        }
        downloadFileName={`ID_Card_${formData.first_name || 'employe'}_${formData.last_name || ''}.jpg`}
      />
    </div>
  );
}
