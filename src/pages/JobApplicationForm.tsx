import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  IdCard,
  Laptop,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  UserRound,
  Users,
  BriefcaseBusiness,
  FileText,
  Loader2,
  AlertCircle,
  UploadCloud,
  Image as ImageIcon,
  X,
  Eye,
  Trash2,
  Upload,
  Languages,
  Check,
  Camera,
} from 'lucide-react';

import { JobApplicationData } from '../types/jobApplication';
import { submitApplication } from '../services/jobApplicationService';
import { userInformationService } from '../services/userInformationService';
import { useLanguage } from '../LanguageContext';
import LanguageToggle from '../components/common/LanguageToggle';
import PhotoLightboxModal from '../components/admin/PhotoLightboxModal';
import {
  getReligionOptions,
  getLanguageOptions,
  getMaritalStatusOptions,
  getAcademicTrainingOptions,
  getEnglishLevelOptions,
  getComputerLevelOptions,
} from './CompleteEmployeeForm';

import {
  sanitizeName,
  sanitizePhone,
  sanitizeNationalId,
  sanitizeEmail,
  sanitizeLocation,
  sanitizeInput,
  isValidEmail,
  isValidPhone,
  isValidNationalId,
  checkRateLimit,
} from '../utils/security';

import FormSection from '../components/form/FormSection';
import PaperInput from '../components/form/PaperInput';
import PaperRadio from '../components/form/PaperRadio';
import PaperSelect from '../components/form/PaperSelect';
import FormPinModal from '../components/ui/FormPinModal';

const INITIAL_STATE: JobApplicationData = {
  first_name: '',
  last_name: '',
  date_of_birth: '',
  gender: '',
  blood_type: '',
  national_id: '',
  phone_primary: '',
  phone_secondary: '',
  email: '',
  address_1: '',
  address_2: '',
  city: '',
  country: '',
  status: 'candidate',
  marital_status: '',
  religion: '',
  spoken_languages: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  emergency_contact_relationship: '',
  emergency_contact_2_name: '',
  emergency_contact_2_phone: '',
  emergency_contact_2_relationship: '',
  personal_reference_name: '',
  personal_reference_phone: '',
  academic_training: [],
  english_level: [],
  computer_level: [],
  has_customer_service_experience: '',
  work_reference_name: '',
  work_reference_phone: '',
  chronic_illness: '',
  allergies: '',
  smell_intolerance: '',
  under_medication: '',
  preferred_name: '',
  education_graduated: '',
  education_field: '',
  additional_details: '',
  photo_url: '',
  id_url: '',
};

export default function JobApplicationForm() {
  const { language } = useLanguage();
  const isFR = language === 'FR';

  const [formData, setFormData] = useState<JobApplicationData>(INITIAL_STATE);

  // Identity Photo State (Portrait)
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Sub-states matching /completeform
  const [selectedReligion, setSelectedReligion] = useState<string>('');
  const [customReligion, setCustomReligion] = useState<string>('');
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [otherLanguage, setOtherLanguage] = useState<string>('');

  // National ID Document Upload (only PNG / JPG, no camera)
  const idFileInputRef = useRef<HTMLInputElement>(null);
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [idPhotoPreview, setIdPhotoPreview] = useState<string | null>(null);
  const [isIdLightboxOpen, setIsIdLightboxOpen] = useState(false);
  const [isUploadingIdCard, setIsUploadingIdCard] = useState(false);

  // Form submission state
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<JobApplicationData | null>(null);

  // Dropdown options
  const religionOptions = getReligionOptions(language);
  const languageOptions = getLanguageOptions(language);
  const maritalStatusOptions = getMaritalStatusOptions(language);
  const academicTrainingOptions = getAcademicTrainingOptions(language);
  const englishLevelOptions = getEnglishLevelOptions(language);
  const computerLevelOptions = getComputerLevelOptions(language);

  // Candidate Photo Validation
  const validateAndSetPhoto = (file: File): boolean => {
    const rawExt = file.name.split('.').pop()?.toLowerCase();
    const isAllowedExt = rawExt === 'png' || rawExt === 'jpg' || rawExt === 'jpeg';
    const isAllowedMime = file.type === 'image/png' || file.type === 'image/jpeg' || file.type === 'image/jpg';

    if (!isAllowedExt || (!isAllowedMime && file.type)) {
      setFieldErrors(prev => ({
        ...prev,
        photo: isFR
          ? 'Format non supporté. Seuls les fichiers PNG et JPG/JPEG sont acceptés.'
          : 'Unsupported format. Only PNG and JPG/JPEG files are accepted.'
      }));
      setPhotoFile(null);
      setPhotoPreview(null);
      return false;
    }

    const MAX_SIZE = 50 * 1024 * 1024; // 50 MB
    if (file.size > MAX_SIZE) {
      const currentSizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setFieldErrors(prev => ({
        ...prev,
        photo: isFR
          ? `Le fichier dépasse la taille maximale autorisée de 50 Mo (Taille actuelle : ${currentSizeMb} Mo).`
          : `File exceeds maximum allowed size of 50 MB (Current size: ${currentSizeMb} MB).`
      }));
      setPhotoFile(null);
      setPhotoPreview(null);
      return false;
    }

    setFieldErrors(prev => {
      const next = { ...prev };
      delete next.photo;
      return next;
    });
    setPhotoFile(file);
    const previewUrl = URL.createObjectURL(file);
    setPhotoPreview(previewUrl);
    return true;
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    validateAndSetPhoto(file);
  };

  const handlePhotoDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    validateAndSetPhoto(file);
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setFieldErrors(prev => ({
      ...prev,
      photo: isFR
        ? "La photo d'identité est obligatoire pour soumettre votre candidature (PNG ou JPG, max 50 Mo)."
        : 'Identity photo is required to submit your application (PNG or JPG, max 50 MB).'
    }));
  };

  // Generic Field Change
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));

    if (fieldErrors[name]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  // Religion Dropdown & Custom Religion
  const handleReligionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedReligion(val);
    if (val === 'Other') {
      setFormData(prev => ({ ...prev, religion: customReligion.trim() || 'Other' }));
    } else {
      setFormData(prev => ({ ...prev, religion: val }));
    }
    if (fieldErrors.religion) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next.religion;
        return next;
      });
    }
  };

  const handleCustomReligionChange = (text: string) => {
    setCustomReligion(text);
    setFormData(prev => ({ ...prev, religion: text.trim() || 'Other' }));
  };

  // Spoken Languages Interactive Badges
  const toggleLanguagePill = (langId: string) => {
    setSelectedLanguages(prev => {
      const next = prev.includes(langId) ? prev.filter(l => l !== langId) : [...prev, langId];
      const knownSelected = next.filter(l => l !== 'Other');
      const extras = next.includes('Other') && otherLanguage.trim()
        ? [`Other: ${otherLanguage.trim()}`]
        : next.includes('Other')
        ? ['Other']
        : [];
      const joined = [...knownSelected, ...extras].join(', ');
      setFormData(f => ({ ...f, spoken_languages: joined }));
      return next;
    });
  };

  const handleOtherLanguageChange = (text: string) => {
    setOtherLanguage(text);
    const knownSelected = selectedLanguages.filter(l => l !== 'Other');
    const extras = text.trim() ? [`Other: ${text.trim()}`] : ['Other'];
    const joined = [...knownSelected, ...extras].join(', ');
    setFormData(f => ({ ...f, spoken_languages: joined }));
  };

  // National ID Card File Selection (PNG / JPG only, no camera)
  const handleIdFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const rawExt = file.name.split('.').pop()?.toLowerCase();
    const isAllowedExt = rawExt === 'png' || rawExt === 'jpg' || rawExt === 'jpeg';
    const isAllowedMime = file.type === 'image/png' || file.type === 'image/jpeg' || file.type === 'image/jpg';

    if (!isAllowedExt || (!isAllowedMime && file.type)) {
      setFieldErrors(prev => ({
        ...prev,
        id_card: isFR
          ? 'Format non autorisé. Veuillez sélectionner un fichier image au format PNG ou JPG/JPEG uniquement.'
          : 'Unsupported file format. Please select a PNG or JPG/JPEG image file only.'
      }));
      if (e.target) e.target.value = '';
      return;
    }

    const MAX_SIZE = 50 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setFieldErrors(prev => ({
        ...prev,
        id_card: isFR
          ? 'Le fichier dépasse la taille maximale autorisée de 50 Mo.'
          : 'File exceeds maximum allowed size of 50 MB.'
      }));
      if (e.target) e.target.value = '';
      return;
    }

    setFieldErrors(prev => {
      const next = { ...prev };
      delete next.id_card;
      return next;
    });

    setIdCardFile(file);
    const previewUrl = URL.createObjectURL(file);
    setIdPhotoPreview(previewUrl);
  };

  const handleRemoveIdPhoto = () => {
    setIdCardFile(null);
    setIdPhotoPreview(null);
    if (idFileInputRef.current) idFileInputRef.current.value = '';
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Rate Limiting Protection against spam submissions
    const rateCheck = checkRateLimit('candidate_application_submission', 4000);
    if (!rateCheck.allowed) {
      setError(
        isFR
          ? `Veuillez patienter ${rateCheck.waitSeconds} secondes avant de soumettre à nouveau.`
          : `Please wait ${rateCheck.waitSeconds} seconds before submitting again.`
      );
      return;
    }

    const errors: Record<string, string> = {};

    // Mandatory Photo Upload Validation
    if (!photoFile) {
      errors.photo = isFR
        ? "La photo d'identité est obligatoire pour soumettre votre candidature (PNG ou JPG, max 50 Mo)."
        : "Identity photo is required to submit your application (PNG or JPG, max 50 MB).";
    }

    // Identity & Personal Info Validation
    const cleanFirstName = sanitizeName(formData.first_name);
    if (!cleanFirstName || cleanFirstName.length < 2) {
      errors.first_name = isFR
        ? 'Veuillez saisir un prénom valide (lettres uniquement, min 2 caractères).'
        : 'Please enter a valid first name (letters only, min 2 characters).';
    }

    const cleanLastName = sanitizeName(formData.last_name);
    if (!cleanLastName || cleanLastName.length < 2) {
      errors.last_name = isFR
        ? 'Veuillez saisir un nom de famille valide (lettres uniquement, min 2 caractères).'
        : 'Please enter a valid last name (letters only, min 2 characters).';
    }

    if (!formData.date_of_birth) {
      errors.date_of_birth = isFR ? 'La date de naissance est obligatoire.' : 'Date of birth is required.';
    } else {
      const birthDate = new Date(formData.date_of_birth);
      const today = new Date();
      const age = today.getFullYear() - birthDate.getFullYear();
      if (isNaN(birthDate.getTime()) || age < 16 || age > 100) {
        errors.date_of_birth = isFR
          ? 'Veuillez entrer une date de naissance valide (au moins 16 ans).'
          : 'Please enter a valid date of birth (applicant must be at least 16 years old).';
      }
    }

    if (!formData.gender) {
      errors.gender = isFR ? 'Veuillez sélectionner votre sexe.' : 'Please select your sex.';
    }

    if (!formData.blood_type) {
      errors.blood_type = isFR ? 'Veuillez sélectionner votre groupe sanguin.' : 'Please select your blood group/type.';
    }

    const cleanNationalId = sanitizeNationalId(formData.national_id);
    if (!cleanNationalId || !isValidNationalId(cleanNationalId)) {
      errors.national_id = isFR
        ? 'Veuillez entrer un NIF / CIN valide (au moins 5 chiffres, chiffres et tirets uniquement).'
        : 'Please enter a valid NIF / CIN (at least 5 digits, digits and hyphens only).';
    }

    const cleanPhone = sanitizePhone(formData.phone_primary);
    if (!cleanPhone || !isValidPhone(cleanPhone)) {
      errors.phone_primary = isFR
        ? 'Veuillez entrer un numéro de téléphone valide (au moins 7 chiffres).'
        : 'Please enter a valid phone number (at least 7 digits).';
    }

    const cleanEmail = sanitizeEmail(formData.email);
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      errors.email = isFR
        ? 'Veuillez entrer une adresse email valide (ex: candidat@example.com).'
        : 'Please enter a valid email address (e.g. candidate@example.com).';
    }

    // Address Validation
    const cleanAddress = sanitizeInput(formData.address_1, 250);
    if (!cleanAddress || cleanAddress.length < 5) {
      errors.address_1 = isFR
        ? 'Veuillez entrer votre adresse résidentielle (au moins 5 caractères).'
        : 'Please enter your street address (at least 5 characters).';
    }

    const cleanCity = sanitizeLocation(formData.city, 60);
    if (!cleanCity || cleanCity.length < 2) {
      errors.city = isFR ? 'Veuillez entrer un nom de ville valide.' : 'Please enter a valid city name.';
    }

    const cleanCountry = sanitizeLocation(formData.country, 60);
    if (!cleanCountry || cleanCountry.length < 2) {
      errors.country = isFR ? 'Veuillez entrer un nom de pays valide.' : 'Please enter a valid country name.';
    }

    // Emergency Contact 1 Validation (Mandatory)
    const cleanEmergencyName = sanitizeName(formData.emergency_contact_name);
    if (!cleanEmergencyName || cleanEmergencyName.length < 2) {
      errors.emergency_contact_name = isFR
        ? 'Le nom du premier contact d’urgence est obligatoire.'
        : 'Emergency contact 1 name is required.';
    }

    const cleanEmergencyPhone = sanitizePhone(formData.emergency_contact_phone);
    if (!cleanEmergencyPhone || !isValidPhone(cleanEmergencyPhone)) {
      errors.emergency_contact_phone = isFR
        ? 'Le téléphone du premier contact d’urgence est obligatoire (chiffres uniquement).'
        : 'Valid emergency contact 1 phone number is required (digits only).';
    }

    const cleanEmergencyRelationship = sanitizeName(formData.emergency_contact_relationship);
    if (!cleanEmergencyRelationship) {
      errors.emergency_contact_relationship = isFR
        ? 'Veuillez préciser le lien de parenté du premier contact d’urgence.'
        : 'Please specify your relationship to emergency contact 1.';
    }

    // Emergency Contact 2 Validation (Optional, but validate format if entered)
    const cleanEmergency2Name = formData.emergency_contact_2_name
      ? sanitizeName(formData.emergency_contact_2_name)
      : '';
    let cleanEmergency2Phone = '';
    if (formData.emergency_contact_2_phone && formData.emergency_contact_2_phone.trim()) {
      cleanEmergency2Phone = sanitizePhone(formData.emergency_contact_2_phone);
      if (!isValidPhone(cleanEmergency2Phone)) {
        errors.emergency_contact_2_phone = isFR
          ? 'Format du téléphone du contact d’urgence 2 invalide (chiffres uniquement).'
          : 'Emergency contact 2 phone format is invalid (digits only).';
      }
    }
    const cleanEmergency2Relationship = formData.emergency_contact_2_relationship
      ? sanitizeName(formData.emergency_contact_2_relationship)
      : '';

    // Optional Phone Fields Validation
    if (formData.phone_secondary && formData.phone_secondary.trim()) {
      const cleanPhoneSec = sanitizePhone(formData.phone_secondary);
      if (!isValidPhone(cleanPhoneSec)) {
        errors.phone_secondary = isFR
          ? 'Téléphone secondaire invalide.'
          : 'Secondary phone format is invalid.';
      }
    }

    if (formData.personal_reference_phone && formData.personal_reference_phone.trim()) {
      const cleanRefPhone = sanitizePhone(formData.personal_reference_phone);
      if (!isValidPhone(cleanRefPhone)) {
        errors.personal_reference_phone = isFR
          ? 'Téléphone de la référence personnelle invalide.'
          : 'Reference phone format is invalid.';
      }
    }

    if (formData.has_customer_service_experience === 'YES') {
      if (!formData.work_reference_name || formData.work_reference_name.trim().length < 2) {
        errors.work_reference_name = isFR
          ? 'Le nom de la référence professionnelle est requis pour l’expérience client.'
          : 'Work reference name is required for customer service experience.';
      }
      if (!formData.work_reference_phone || !isValidPhone(sanitizePhone(formData.work_reference_phone))) {
        errors.work_reference_phone = isFR
          ? 'Un téléphone valide de référence professionnelle est requis.'
          : 'Valid work reference phone number is required.';
      }
    }

    if (formData.education_graduated === 'Yes') {
      if (!formData.education_field || formData.education_field.trim().length < 2) {
        errors.education_field = isFR
          ? 'Veuillez préciser votre domaine d’études ou diplôme.'
          : 'Please specify your field of study or degree.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError(
        isFR
          ? 'Veuillez corriger les champs en surbrillance avant de soumettre.'
          : 'Please correct the highlighted fields before submitting your application.'
      );
      window.scrollTo({
        top: 150,
        behavior: 'smooth',
      });
      return;
    }

    // Deep Sanitization Pipeline of all input values
    const sanitizedPayload: JobApplicationData = {
      first_name: cleanFirstName,
      last_name: cleanLastName,
      preferred_name: sanitizeName(formData.preferred_name),
      date_of_birth: formData.date_of_birth,
      gender: formData.gender,
      blood_type: formData.blood_type,
      national_id: cleanNationalId,
      phone_primary: cleanPhone,
      phone_secondary: sanitizePhone(formData.phone_secondary),
      email: cleanEmail,
      address_1: cleanAddress,
      address_2: sanitizeInput(formData.address_2, 200),
      city: cleanCity,
      country: cleanCountry,
      status: 'candidate',
      marital_status: sanitizeInput(formData.marital_status, 40),
      religion: sanitizeName(formData.religion),
      spoken_languages: sanitizeInput(formData.spoken_languages, 150),
      emergency_contact_name: cleanEmergencyName,
      emergency_contact_phone: cleanEmergencyPhone,
      emergency_contact_relationship: cleanEmergencyRelationship,
      emergency_contact_2_name: cleanEmergency2Name,
      emergency_contact_2_phone: cleanEmergency2Phone,
      emergency_contact_2_relationship: cleanEmergency2Relationship,
      personal_reference_name: sanitizeName(formData.personal_reference_name),
      personal_reference_phone: sanitizePhone(formData.personal_reference_phone),
      academic_training: formData.academic_training.map(item => sanitizeInput(item, 50)),
      english_level: formData.english_level.map(item => sanitizeInput(item, 50)),
      computer_level: formData.computer_level.map(item => sanitizeInput(item, 50)),
      has_customer_service_experience: formData.has_customer_service_experience,
      work_reference_name: sanitizeName(formData.work_reference_name),
      work_reference_phone: sanitizePhone(formData.work_reference_phone),
      chronic_illness: sanitizeInput(formData.chronic_illness, 250),
      allergies: sanitizeInput(formData.allergies, 250),
      smell_intolerance: sanitizeInput(formData.smell_intolerance, 250),
      under_medication: sanitizeInput(formData.under_medication, 250),
      education_graduated: formData.education_graduated,
      education_field: sanitizeInput(formData.education_field, 150),
      additional_details: sanitizeInput(formData.additional_details, 1500),
    };

    setPendingPayload(sanitizedPayload);
    setError(null);
    setShowPinModal(true);
  };

  const handlePinSuccess = async (verifiedPin: string) => {
    setShowPinModal(false);
    if (!pendingPayload) return;

    setLoading(true);
    setIsUploadingPhoto(true);
    setError(null);
    setSuccess(false);

    try {
      // 1. Upload mandatory portrait photo into Supabase Storage bucket 'user-documents'
      let uploadedPhotoUrl = '';
      const candidateName = `${pendingPayload.last_name}_${pendingPayload.first_name}`.trim();
      const cleanCandidateId = `${candidateName}_${pendingPayload.national_id || Date.now()}`
        .replace(/[^a-zA-Z0-9_-]/g, '_');

      if (photoFile) {
        uploadedPhotoUrl = await userInformationService.uploadPhoto(cleanCandidateId, photoFile, candidateName);
      } else {
        throw new Error(
          isFR
            ? "La photo d'identité est obligatoire (PNG ou JPG, max 50 Mo)."
            : "Identity photo is required (PNG or JPG, max 50 MB)."
        );
      }

      setIsUploadingPhoto(false);

      // 2. Upload National ID Card photo if selected
      let uploadedIdUrl = '';
      if (idCardFile) {
        setIsUploadingIdCard(true);
        try {
          uploadedIdUrl = await userInformationService.uploadIdCard(cleanCandidateId, idCardFile, candidateName);
        } catch (idErr) {
          console.warn('ID card upload warning, continuing with payload:', idErr);
        } finally {
          setIsUploadingIdCard(false);
        }
      }

      // 3. Submit application with uploaded photos and verified PIN (always status: 'candidate')
      await submitApplication(
        {
          ...pendingPayload,
          status: 'candidate',
          photo_url: uploadedPhotoUrl,
          id_url: uploadedIdUrl || pendingPayload.id_url || null,
        },
        verifiedPin
      );

      setSuccess(true);
      setFormData(INITIAL_STATE);
      setPhotoFile(null);
      setPhotoPreview(null);
      setIdCardFile(null);
      setIdPhotoPreview(null);
      setSelectedReligion('');
      setCustomReligion('');
      setSelectedLanguages([]);
      setOtherLanguage('');
      setPendingPayload(null);
      setFieldErrors({});

      window.scrollTo({
        top: 0,
        behavior: 'smooth',
      });
    } catch (err: any) {
      setError(
        err.message ||
          (isFR
            ? 'Une erreur est survenue lors de la soumission de votre candidature.'
            : 'An error occurred while submitting your application.')
      );
    } finally {
      setLoading(false);
      setIsUploadingPhoto(false);
      setIsUploadingIdCard(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f3f4f8] py-6 px-3 sm:px-6 lg:py-10 font-sans text-gray-800">
      {/* ============================================================
          MAIN CONTAINER
      ============================================================ */}
      <div className="mx-auto w-full max-w-[1000px] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-[0_15px_50px_rgba(17,1,149,0.10)]">

        {/* HEADER BRAND IMAGE (REQUEST #3: header.png) */}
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

        {/* FORM TITLE & LANGUAGE TOGGLE */}
        <div className="border-b border-gray-200 bg-white px-5 py-6 sm:px-10">
          <div className="mx-auto max-w-4xl flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#110195] text-white shadow-sm">
                  <ClipboardList className="h-4 w-4" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#110195]">
                  {isFR ? 'Département Recrutement' : 'Recruitment Department'}
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">
                {isFR ? 'Formulaire de Recrutement' : 'Job Application Form'}
              </h1>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">
                {isFR
                  ? 'Veuillez renseigner toutes les informations demandées avec précision.'
                  : 'Please complete all required information accurately. This form will be reviewed by our recruitment team.'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <LanguageToggle variant="pill" />
              <div className="hidden sm:flex shrink-0 items-center gap-2 rounded-lg border border-[#110195]/15 bg-[#110195]/5 px-3 py-2">
                <FileText className="h-4 w-4 text-[#110195]" />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#110195]">
                    {isFR ? 'Candidature' : 'Application'}
                  </p>
                  <p className="text-xs font-semibold text-gray-700">
                    {isFR ? 'Dossier Candidat' : 'Candidate Record'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SUCCESS MESSAGE */}
        {success ? (
          <div className="px-5 py-20 sm:px-10">
            <div className="mx-auto max-w-lg rounded-2xl border border-green-200 bg-green-50 p-10 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="h-9 w-9 text-green-600" />
              </div>

              <h2 className="text-2xl font-bold text-[#110195]">
                {isFR ? 'Candidature Soumise avec Succès' : 'Application Submitted'}
              </h2>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                {isFR
                  ? 'Votre candidature a bien été enregistrée. Notre équipe de recrutement examinera votre dossier sous peu.'
                  : 'Your application has been submitted successfully. Our recruitment team will review your information.'}
              </p>

              <button
                type="button"
                onClick={() => setSuccess(false)}
                className="mt-7 inline-flex items-center justify-center gap-2 rounded-lg bg-[#FC9905] px-6 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#e68a00] hover:shadow-md cursor-pointer"
              >
                <span>{isFR ? 'Soumettre une autre candidature' : 'Submit Another Application'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-[#fafbfc] px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10"
          >
            {/* GENERAL ERROR BANNER */}
            {error && (
              <div className="mb-7 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700 animate-in fade-in">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="text-sm font-bold">
                    {isFR ? 'Impossible de soumettre la candidature' : 'Unable to submit application'}
                  </p>
                  <p className="mt-1 text-sm">{error}</p>
                </div>
              </div>
            )}

            {/* ======================================================
                SECTION 1 — PERSONAL INFORMATION & IDENTIFICATION
            ======================================================= */}
            <FormSection title={isFR ? "1. Informations Personnelles & Identification" : "1. Personal Information & Identification"}>
              <div className="space-y-8">

                {/* 1.1 Candidate Portrait Photo (Mandatory, PNG/JPG) */}
                <div
                  className={`rounded-2xl border-2 transition-all p-5 sm:p-6 ${
                    fieldErrors.photo
                      ? 'border-rose-400 bg-rose-50/30'
                      : photoPreview
                      ? 'border-[#FC9905]/80 bg-gradient-to-br from-amber-500/[0.04] to-[#110195]/[0.02]'
                      : 'border-dashed border-[#110195]/30 hover:border-[#FC9905] bg-gradient-to-br from-[#110195]/[0.02] to-amber-500/[0.04]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#110195] text-[#FC9905] flex items-center justify-center shadow-xs shrink-0">
                        <Camera className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                          <span>{isFR ? "Photo d'identité du candidat" : "Candidate Identity Photo"}</span>
                          <span className="text-rose-500 font-black text-sm">*</span>
                        </h4>
                        <p className="text-xs text-gray-500">
                          {isFR ? "Photo récente, nette et de face du candidat." : "Recent, clear headshot portrait of candidate."}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                        * {isFR ? 'Obligatoire' : 'Required'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#110195] border border-blue-200">
                        PNG / JPG
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        Max 50 Mo
                      </span>
                    </div>
                  </div>

                  {photoPreview && photoFile ? (
                    <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-white border border-gray-200 shadow-2xs">
                      <div className="relative group shrink-0">
                        <img
                          src={photoPreview}
                          alt="Candidate Preview"
                          className="w-28 h-28 sm:w-32 sm:h-32 object-cover rounded-2xl border-2 border-[#FC9905] shadow-md bg-gray-100"
                        />
                        <button
                          type="button"
                          onClick={handleRemovePhoto}
                          className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-110 cursor-pointer"
                          title={isFR ? "Supprimer la photo" : "Delete photo"}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-emerald-600">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{isFR ? "Photo sélectionnée et valide" : "Selected photo is valid"}</span>
                        </div>
                        <p className="font-mono text-xs text-gray-800 font-semibold truncate max-w-md">
                          {photoFile.name}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {isFR ? "Taille :" : "Size:"} {(photoFile.size / (1024 * 1024)).toFixed(2)} Mo / 50 Mo max
                        </p>

                        <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <label className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5">
                            <UploadCloud className="w-3.5 h-3.5 text-[#110195]" />
                            <span>{isFR ? "Changer de photo" : "Change photo"}</span>
                            <input
                              type="file"
                              accept="image/png, image/jpeg, .png, .jpg, .jpeg"
                              onChange={handlePhotoChange}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleRemovePhoto}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold cursor-pointer transition-colors"
                          >
                            {isFR ? "Supprimer" : "Remove"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handlePhotoDrop}
                        className={`relative flex flex-col items-center justify-center p-6 sm:p-8 rounded-xl border-2 border-dashed transition-all cursor-pointer text-center ${
                          fieldErrors.photo
                            ? 'border-rose-400 bg-rose-50/40'
                            : isDragging
                            ? 'border-[#FC9905] bg-amber-50/50 scale-[1.01]'
                            : 'border-gray-300 hover:border-[#110195] bg-white hover:bg-gray-50/70'
                        }`}
                      >
                        <input
                          type="file"
                          id="candidate_photo_input"
                          accept="image/png, image/jpeg, .png, .jpg, .jpeg"
                          onChange={handlePhotoChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />

                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#110195] to-blue-800 text-[#FC9905] flex items-center justify-center mb-3 shadow-md">
                          <UploadCloud className="w-6 h-6" />
                        </div>

                        <p className="text-xs sm:text-sm font-bold text-gray-900">
                          {isFR
                            ? "Cliquez pour choisir votre photo d'identité ou glissez-la ici"
                            : "Click to choose identity photo or drag and drop here"}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {isFR
                            ? "Seuls les fichiers PNG et JPG / JPEG sont acceptés (Taille max : 50 Mo)"
                            : "Only PNG and JPG / JPEG files accepted (Max size: 50 MB)"}
                        </p>
                      </div>

                      {fieldErrors.photo && (
                        <div className="mt-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                          <span>{fieldErrors.photo}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 1.2 Legal Identification Details */}
                <div>
                  <SectionHeading
                    icon={<IdCard className="h-4 w-4" />}
                    title={isFR ? "Identité Légale" : "Legal Identification"}
                    description={isFR ? "Renseignez vos identifiants légaux et informations personnelles." : "Enter your legal identification and basic personal information."}
                  />

                  <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
                    <PaperInput
                      label={isFR ? "Nom de famille" : "Last Name"}
                      name="last_name"
                      value={formData.last_name}
                      onChange={handleChange}
                      restriction="name"
                      maxLength={50}
                      placeholder="e.g. Jean-Baptiste"
                      error={fieldErrors.last_name}
                      required
                    />

                    <PaperInput
                      label={isFR ? "Prénom" : "First Name"}
                      name="first_name"
                      value={formData.first_name}
                      onChange={handleChange}
                      restriction="name"
                      maxLength={50}
                      placeholder="e.g. Pierre"
                      error={fieldErrors.first_name}
                      required
                    />

                    <PaperInput
                      label={isFR ? "Date de Naissance" : "Date of Birth"}
                      name="date_of_birth"
                      type="date"
                      value={formData.date_of_birth}
                      onChange={handleChange}
                      error={fieldErrors.date_of_birth}
                      required
                    />

                    <PaperRadio
                      label={isFR ? "Sexe" : "Sex"}
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      required
                      options={[
                        { label: isFR ? 'Homme' : 'Male', value: 'Male' },
                        { label: isFR ? 'Femme' : 'Female', value: 'Female' },
                        { label: isFR ? 'Autre' : 'Other', value: 'Other' },
                      ]}
                    />

                    <PaperSelect
                      label={isFR ? "Groupe Sanguin" : "Blood Group / Type"}
                      name="blood_type"
                      value={formData.blood_type}
                      onChange={handleChange}
                      required
                      placeholder={isFR ? "Sélectionner..." : "Select..."}
                      options={[
                        { label: 'A+', value: 'A+' },
                        { label: 'A-', value: 'A-' },
                        { label: 'B+', value: 'B+' },
                        { label: 'B-', value: 'B-' },
                        { label: 'AB+', value: 'AB+' },
                        { label: 'AB-', value: 'AB-' },
                        { label: 'O+', value: 'O+' },
                        { label: 'O-', value: 'O-' },
                      ]}
                    />

                    <PaperInput
                      label={isFR ? "NIF / CIN (Pièce d'Identité)" : "NIF / CIN (National ID)"}
                      name="national_id"
                      value={formData.national_id}
                      onChange={handleChange}
                      restriction="national_id"
                      maxLength={25}
                      placeholder="e.g. 001-234-567-8"
                      error={fieldErrors.national_id}
                      required
                    />

                    {/* MARITAL STATUS DROPDOWN (SIMILAR TO /completeform) */}
                    <PaperSelect
                      label={isFR ? "État Civil" : "Marital Status"}
                      name="marital_status"
                      value={formData.marital_status}
                      onChange={handleChange}
                      placeholder={isFR ? "Sélectionner un statut..." : "Select marital status..."}
                      options={maritalStatusOptions}
                    />

                    {/* RELIGION DROPDOWN & CUSTOM INPUT (SIMILAR TO /completeform) */}
                    <div className="space-y-1.5">
                      <PaperSelect
                        label={isFR ? "Religion" : "Religion"}
                        name="religion_select"
                        value={selectedReligion}
                        onChange={handleReligionChange}
                        placeholder={isFR ? "Sélectionner une religion..." : "Select religion..."}
                        options={religionOptions}
                      />
                      {(selectedReligion === 'Other' || selectedReligion === 'Autre') && (
                        <div className="pt-1 animate-in fade-in duration-150">
                          <input
                            type="text"
                            placeholder={
                              isFR
                                ? "Précisez votre religion (ex: Église méthodiste, etc.)..."
                                : "Specify your religion (e.g. Methodist, etc.)..."
                            }
                            value={customReligion}
                            onChange={(e) => handleCustomReligionChange(e.target.value)}
                            className="w-full bg-transparent border-0 border-b border-gray-300 px-0 py-2 text-sm text-gray-900 focus:ring-0 focus:outline-none focus:border-[#FC9905] focus:border-b-2 placeholder-gray-400 transition-colors"
                          />
                        </div>
                      )}
                    </div>

                    {/* SPOKEN LANGUAGES CHIPS (SIMILAR TO /completeform) */}
                    <div className="md:col-span-2 space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
                          <Languages className="w-4 h-4 text-[#110195]" />
                          <span>{isFR ? "Langues Parlées" : "Spoken Languages"}</span>
                        </label>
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
                                  : 'bg-white text-gray-700 border-gray-300 hover:border-[#110195] hover:bg-gray-50'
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
                            placeholder={
                              isFR
                                ? "Précisez la ou les autres langues parlées..."
                                : "Specify other spoken language(s)..."
                            }
                            value={otherLanguage}
                            onChange={(e) => handleOtherLanguageChange(e.target.value)}
                            className="w-full bg-transparent border-0 border-b border-gray-300 px-0 py-2 text-sm text-gray-900 focus:ring-0 focus:outline-none focus:border-[#FC9905] focus:border-b-2 placeholder-gray-400 transition-colors"
                          />
                        </div>
                      )}
                    </div>

                    {/* SECTION DÉDIÉE SUR UNE LIGNE SEULE : TÉLÉVERSEMENT PIÈCE D'IDENTITÉ (PNG / JPG) SOUS LANGUES PARLÉES */}
                    <div className="md:col-span-2 w-full mt-3">
                      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-blue-50/70 via-white to-amber-50/50 border-2 border-blue-200/80 shadow-xs">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-[#110195] text-[#FC9905] flex items-center justify-center font-bold shadow-2xs shrink-0">
                              <FileText className="w-4 h-4 text-[#FC9905]" />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-[#110195] flex items-center gap-2 flex-wrap">
                                <span>{isFR ? "Photo de la Pièce d'Identité (NIF / CIN / Passeport)" : "National ID / CIN Card Photo"}</span>
                                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#FC9905]/20 text-[#FC9905]">
                                  PNG / JPG
                                </span>
                              </h4>
                              <p className="text-xs text-gray-500">
                                {isFR
                                  ? "Téléversez une photo nette de votre pièce d'identité (format PNG ou JPG/JPEG uniquement)."
                                  : "Upload a clear photo of your ID card (PNG or JPG/JPEG format only)."}
                              </p>
                            </div>
                          </div>
                        </div>

                        <input
                          ref={idFileInputRef}
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, .png, .jpg, .jpeg"
                          onChange={handleIdFileSelect}
                          className="hidden"
                        />

                        {idPhotoPreview ? (
                          <div className="p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-200">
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
                                  <span className="text-xs font-bold text-gray-900 truncate">
                                    {idCardFile?.name || (isFR ? "Pièce d'identité numérisée" : "ID card photo attached")}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    ✓ {isFR ? "Fichier attaché" : "Attached"}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-500 mt-0.5">
                                  {isFR
                                    ? "Format valide (PNG/JPG) prêt pour l'enregistrement du dossier"
                                    : "Valid PNG/JPG file ready for submission"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => setIsIdLightboxOpen(true)}
                                className="px-2.5 py-1.5 rounded-lg bg-white text-xs font-bold text-[#110195] border border-gray-200 hover:bg-gray-50 flex items-center gap-1 cursor-pointer transition-colors"
                                title={isFR ? "Agrandir la photo" : "View photo"}
                              >
                                <Eye className="w-3.5 h-3.5 text-[#FC9905]" />
                                <span>{isFR ? "Agrandir" : "View"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => idFileInputRef.current?.click()}
                                disabled={isUploadingIdCard}
                                className="px-2.5 py-1.5 rounded-lg bg-[#110195] hover:bg-[#1E1B4B] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                                title={isFR ? "Choisir une autre photo PNG/JPG" : "Choose another PNG/JPG photo"}
                              >
                                <Upload className="w-3.5 h-3.5 text-[#FC9905]" />
                                <span>{isFR ? "Changer" : "Replace"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleRemoveIdPhoto}
                                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 cursor-pointer transition-colors"
                                title={isFR ? "Supprimer la photo" : "Delete photo"}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => idFileInputRef.current?.click()}
                            className="border-2 border-dashed border-blue-300 hover:border-[#110195] rounded-xl p-5 bg-white/80 hover:bg-blue-50/40 transition-all cursor-pointer flex flex-col items-center justify-center text-center group"
                          >
                            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#110195] flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
                              <Upload className="w-6 h-6 text-[#FC9905]" />
                            </div>
                            <span className="text-sm font-bold text-[#110195] mb-0.5">
                              {isFR ? "Cliquer pour choisir la photo de votre pièce d'identité" : "Click to select your ID card photo"}
                            </span>
                            <span className="text-xs text-gray-500 mb-3">
                              {isFR ? "Formats autorisés : PNG, JPG, JPEG uniquement (max 50 Mo)" : "Allowed formats: PNG, JPG, JPEG only (max 50 MB)"}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                idFileInputRef.current?.click();
                              }}
                              className="px-4 py-2 rounded-xl bg-[#110195] hover:bg-[#1E1B4B] text-white text-xs font-bold shadow-md flex items-center gap-2 cursor-pointer transition-all"
                            >
                              <Upload className="w-4 h-4 text-[#FC9905]" />
                              <span>{isFR ? "Choisir une photo (PNG / JPG)" : "Select Photo (PNG / JPG)"}</span>
                            </button>
                          </div>
                        )}

                        {fieldErrors.id_card && (
                          <p className="mt-2 text-xs text-rose-600 font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>{fieldErrors.id_card}</span>
                          </p>
                        )}
                      </div>
                    </div>

                  </div>
                </div>

              </div>
            </FormSection>

            {/* ======================================================
                SECTION 2 — CONTACT & RESIDENTIAL ADDRESS
            ======================================================= */}
            <FormSection title={isFR ? "2. Coordonnées & Adresse" : "2. Contact & Residential Address"}>
              <div className="space-y-8">
                <div>
                  <SectionHeading
                    icon={<Phone className="h-4 w-4" />}
                    title={isFR ? "Coordonnées Directes" : "Direct Contact Information"}
                    description={isFR ? "Téléphones et email pour vous contacter." : "Phone numbers and email address to reach you."}
                  />

                  <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-3">
                    <PaperInput
                      label={isFR ? "Téléphone Principal" : "Primary Phone Number"}
                      name="phone_primary"
                      value={formData.phone_primary}
                      onChange={handleChange}
                      restriction="phone"
                      type="tel"
                      maxLength={25}
                      placeholder="e.g. +509 3123-4567"
                      error={fieldErrors.phone_primary}
                      required
                    />

                    <PaperInput
                      label={isFR ? "Téléphone Secondaire (optionnel)" : "Secondary Phone (optional)"}
                      name="phone_secondary"
                      value={formData.phone_secondary || ''}
                      onChange={handleChange}
                      restriction="phone"
                      type="tel"
                      maxLength={25}
                      placeholder="e.g. +509 3789-0123"
                      error={fieldErrors.phone_secondary}
                    />

                    <PaperInput
                      label={isFR ? "Adresse Email" : "Email Address"}
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      restriction="email"
                      type="email"
                      maxLength={100}
                      placeholder="e.g. candidate@example.com"
                      error={fieldErrors.email}
                      required
                    />
                  </div>
                </div>

                <div>
                  <SectionHeading
                    icon={<MapPin className="h-4 w-4" />}
                    title={isFR ? "Adresse Résidentielle" : "Residential Address"}
                    description={isFR ? "Renseignez votre adresse de domicile actuelle." : "Provide your current residential address."}
                  />

                  <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <PaperInput
                        label={isFR ? "Adresse Principale" : "Current Address (Street / Line 1)"}
                        name="address_1"
                        value={formData.address_1}
                        onChange={handleChange}
                        restriction="text"
                        maxLength={250}
                        required
                        isTextArea
                        placeholder={isFR ? "Rue, numéro de porte, quartier..." : "Street address, apartment, suite, etc."}
                        error={fieldErrors.address_1}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <PaperInput
                        label={isFR ? "Adresse Ligne 2 (Appartement, étage...)" : "Address Line 2 (Apartment, suite, unit...)"}
                        name="address_2"
                        value={formData.address_2}
                        onChange={handleChange}
                        restriction="text"
                        maxLength={200}
                        placeholder={isFR ? "Optionnel : étage, bloc..." : "Optional apartment, building, floor..."}
                      />
                    </div>

                    <PaperInput
                      label={isFR ? "Ville" : "City"}
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      restriction="location"
                      maxLength={60}
                      placeholder="e.g. Port-au-Prince, Miami, etc."
                      error={fieldErrors.city}
                      required
                    />

                    <PaperInput
                      label={isFR ? "Pays" : "Country"}
                      name="country"
                      value={formData.country}
                      onChange={handleChange}
                      restriction="location"
                      maxLength={60}
                      placeholder="e.g. Haiti, United States, etc."
                      error={fieldErrors.country}
                      required
                    />
                  </div>
                </div>
              </div>
            </FormSection>

            {/* ======================================================
                SECTION 3 — 2 EMERGENCY CONTACTS (SIMILAR TO /completeform)
            ======================================================= */}
            <FormSection title={isFR ? "3. Contacts d'Urgence" : "3. Emergency Contacts"}>
              <div className="space-y-6">
                <SectionHeading
                  icon={<ShieldAlert className="h-4 w-4" />}
                  title={isFR ? "Personnes à contacter en cas d'urgence" : "Emergency Contact Information"}
                  description={
                    isFR
                      ? "Indiquez deux personnes de confiance à joindre en priorité en cas de besoin."
                      : "Please provide two trusted persons to reach in case of an emergency."
                  }
                  accent="orange"
                />

                {/* Contact d'urgence 1 (Principal) */}
                <div className="p-4 sm:p-5 rounded-xl border border-[#110195]/20 bg-blue-50/20 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#110195]" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#110195]">
                      {isFR ? "Contact d'Urgence 1 (Principal)" : "Emergency Contact 1 (Primary)"}
                    </h4>
                    <span className="text-rose-500 font-black text-xs">*</span>
                  </div>

                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
                    <PaperInput
                      label={isFR ? "Nom complet" : "Full Name"}
                      name="emergency_contact_name"
                      value={formData.emergency_contact_name}
                      onChange={handleChange}
                      restriction="name"
                      maxLength={60}
                      placeholder={isFR ? "Nom du premier contact" : "Full name of primary contact"}
                      error={fieldErrors.emergency_contact_name}
                      required
                    />

                    <PaperInput
                      label={isFR ? "Numéro de téléphone" : "Phone Number"}
                      name="emergency_contact_phone"
                      value={formData.emergency_contact_phone}
                      onChange={handleChange}
                      restriction="phone"
                      type="tel"
                      maxLength={25}
                      placeholder="e.g. +509 3789-0123"
                      error={fieldErrors.emergency_contact_phone}
                      required
                    />

                    <PaperInput
                      label={isFR ? "Lien de parenté" : "Relationship"}
                      name="emergency_contact_relationship"
                      value={formData.emergency_contact_relationship}
                      onChange={handleChange}
                      restriction="name"
                      maxLength={60}
                      placeholder={isFR ? "ex: Mère, Père, Époux(se)..." : "e.g. Mother, Father, Spouse..."}
                      error={fieldErrors.emergency_contact_relationship}
                      required
                    />
                  </div>
                </div>

                {/* Contact d'urgence 2 (Secondaire) */}
                <div className="p-4 sm:p-5 rounded-xl border border-[#FC9905]/30 bg-amber-50/20 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FC9905]" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#FC9905]">
                      {isFR ? "Contact d'Urgence 2 (Secondaire)" : "Emergency Contact 2 (Secondary)"}
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
                    <PaperInput
                      label={isFR ? "Nom complet" : "Full Name"}
                      name="emergency_contact_2_name"
                      value={formData.emergency_contact_2_name || ''}
                      onChange={handleChange}
                      restriction="name"
                      maxLength={60}
                      placeholder={isFR ? "Nom du deuxième contact" : "Full name of secondary contact"}
                      error={fieldErrors.emergency_contact_2_name}
                    />

                    <PaperInput
                      label={isFR ? "Numéro de téléphone" : "Phone Number"}
                      name="emergency_contact_2_phone"
                      value={formData.emergency_contact_2_phone || ''}
                      onChange={handleChange}
                      restriction="phone"
                      type="tel"
                      maxLength={25}
                      placeholder="e.g. +509 3123-4567"
                      error={fieldErrors.emergency_contact_2_phone}
                    />

                    <PaperInput
                      label={isFR ? "Lien de parenté" : "Relationship"}
                      name="emergency_contact_2_relationship"
                      value={formData.emergency_contact_2_relationship || ''}
                      onChange={handleChange}
                      restriction="name"
                      maxLength={60}
                      placeholder={isFR ? "ex: Frère, Sœur, Ami(e)..." : "e.g. Brother, Sister, Friend..."}
                      error={fieldErrors.emergency_contact_2_relationship}
                    />
                  </div>
                </div>
              </div>
            </FormSection>

            {/* ======================================================
                SECTION 4 — EDUCATION & SKILLS (DROPDOWNS FROM /completeform)
            ======================================================= */}
            <FormSection title={isFR ? "4. Éducation & Formation" : "4. Education & Training"}>
              <div className="space-y-8">
                <SectionHeading
                  icon={<GraduationCap className="h-4 w-4" />}
                  title={isFR ? "Formation Académique & Niveaux de Compétence" : "Academic Training & Proficiency Levels"}
                  description={
                    isFR
                      ? "Sélectionnez votre niveau d'études, d'anglais et d'informatique via les menus déroulants."
                      : "Select your educational level, English proficiency, and computer literacy from the dropdowns."
                  }
                />

                <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-3">
                  {/* Academic Training Dropdown */}
                  <PaperSelect
                    label={isFR ? "Formation Académique" : "Academic Training"}
                    name="academic_training"
                    value={formData.academic_training[0] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        academic_training: val ? [val] : []
                      }));
                    }}
                    placeholder={isFR ? "Sélectionner la formation..." : "Select training..."}
                    options={academicTrainingOptions}
                  />

                  {/* English Level Dropdown */}
                  <PaperSelect
                    label={isFR ? "Niveau d'Anglais" : "English Proficiency Level"}
                    name="english_level"
                    value={formData.english_level[0] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        english_level: val ? [val] : []
                      }));
                    }}
                    placeholder={isFR ? "Sélectionner le niveau d'anglais..." : "Select English level..."}
                    options={englishLevelOptions}
                  />

                  {/* Computer Literacy Level Dropdown */}
                  <PaperSelect
                    label={isFR ? "Niveau Informatique" : "Computer Literacy Level"}
                    name="computer_level"
                    value={formData.computer_level[0] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        computer_level: val ? [val] : []
                      }));
                    }}
                    placeholder={isFR ? "Sélectionner le niveau informatique..." : "Select computer level..."}
                    options={computerLevelOptions}
                  />
                </div>

                <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2 pt-2">
                  <PaperSelect
                    label={isFR ? "Diplômé(e) d'une université ou école technique ?" : "Did you graduate from any university or technical school?"}
                    name="education_graduated"
                    value={formData.education_graduated}
                    onChange={handleChange}
                    options={[
                      { label: isFR ? 'Oui' : 'Yes', value: 'Yes' },
                      { label: isFR ? 'Non' : 'No', value: 'No' },
                    ]}
                  />

                  {formData.education_graduated === 'Yes' && (
                    <PaperInput
                      label={isFR ? "Domaine d'études / Diplôme" : "Field of Study / Degree"}
                      name="education_field"
                      value={formData.education_field}
                      onChange={handleChange}
                      restriction="text"
                      maxLength={150}
                      placeholder={isFR ? "ex: Informatique, Gestion, Marketing..." : "e.g. Computer Science, Business Administration, etc."}
                      error={fieldErrors.education_field}
                      required={formData.education_graduated === 'Yes'}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2 pt-2">
                  <PaperInput
                    label={isFR ? "Prénom usuel (ou surnom)" : "Preferred Name (or Nickname)"}
                    name="preferred_name"
                    value={formData.preferred_name}
                    onChange={handleChange}
                    restriction="name"
                    maxLength={50}
                    placeholder="e.g. PJ, Alex, etc."
                  />
                </div>

                <div>
                  <PaperInput
                    label={isFR ? "Détails Additionnels ou Remarques" : "Additional Important Details or Notes"}
                    name="additional_details"
                    value={formData.additional_details}
                    onChange={handleChange}
                    restriction="text"
                    maxLength={1500}
                    placeholder={
                      isFR
                        ? "Certifications, compétences complémentaires, remarques..."
                        : "Any other certifications, achievements, or details..."
                    }
                    isTextArea
                  />
                </div>
              </div>
            </FormSection>

            {/* ======================================================
                SECTION 5 — CUSTOMER SERVICE & REFERENCES
            ======================================================= */}
            <FormSection title={isFR ? "5. Expérience & Références Professionnelles" : "5. Customer Service & References"}>
              <div className="space-y-6">
                <div className="rounded-xl border border-[#110195]/10 bg-[#110195]/[0.025] p-5">
                  <div className="mb-5 flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#110195] text-white">
                      <BriefcaseBusiness className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">
                        {isFR ? "Expérience en Service Client" : "Customer Service Experience"}
                      </h3>
                      <p className="mt-1 text-xs leading-5 text-gray-500">
                        {isFR
                          ? "Indiquez si vous avez une expérience préalable dans le service client ou centre d'appels."
                          : "Tell us whether you have previous customer service or call center experience."}
                      </p>
                    </div>
                  </div>

                  <PaperRadio
                    label={isFR ? "Avez-vous une expérience en service client ?" : "Do you have Customer Service Experience?"}
                    name="has_customer_service_experience"
                    value={formData.has_customer_service_experience}
                    onChange={handleChange}
                    required
                    options={[
                      { label: isFR ? 'OUI' : 'YES', value: 'YES' },
                      { label: isFR ? 'NON' : 'NO', value: 'NO' },
                    ]}
                  />
                </div>

                {formData.has_customer_service_experience === 'YES' && (
                  <div className="rounded-xl border border-[#FC9905]/30 bg-[#FC9905]/[0.04] p-5 animate-in fade-in">
                    <div className="mb-5 flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FC9905] text-white">
                        <Phone className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-gray-900">
                          {isFR ? "Référence Professionnelle (Superviseur)" : "Work Reference (Supervisor)"}
                        </h3>
                        <p className="mt-1 text-xs leading-5 text-gray-500">
                          {isFR
                            ? "Veuillez fournir le contact de votre ancien responsable ou superviseur."
                            : "Please provide a reference from your previous customer service experience."}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
                      <PaperInput
                        label={isFR ? "Nom de la référence professionnelle" : "Work Reference Name"}
                        name="work_reference_name"
                        value={formData.work_reference_name}
                        onChange={handleChange}
                        restriction="name"
                        maxLength={60}
                        placeholder={isFR ? "Nom du superviseur / entreprise" : "Full name of supervisor / company"}
                        error={fieldErrors.work_reference_name}
                        required
                      />

                      <PaperInput
                        label={isFR ? "Téléphone de la référence" : "Work Reference Phone"}
                        name="work_reference_phone"
                        value={formData.work_reference_phone}
                        onChange={handleChange}
                        restriction="phone"
                        type="tel"
                        maxLength={25}
                        placeholder="e.g. +509 3789-0123"
                        error={fieldErrors.work_reference_phone}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* Personal Reference */}
                <div className="pt-2">
                  <SectionHeading
                    icon={<Users className="h-4 w-4" />}
                    title={isFR ? "Référence Personnelle" : "Personal Reference"}
                    description={
                      isFR
                        ? "Indiquez une personne de référence qui peut attester de votre caractère."
                        : "Provide a personal reference who may be contacted if necessary."
                    }
                  />

                  <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
                    <PaperInput
                      label={isFR ? "Nom de la référence personnelle" : "Personal Reference Name"}
                      name="personal_reference_name"
                      value={formData.personal_reference_name}
                      onChange={handleChange}
                      restriction="name"
                      maxLength={60}
                      placeholder={isFR ? "Nom complet de votre référence" : "Full name of personal reference"}
                      error={fieldErrors.personal_reference_name}
                    />

                    <PaperInput
                      label={isFR ? "Téléphone de la référence" : "Personal Reference Phone"}
                      name="personal_reference_phone"
                      value={formData.personal_reference_phone}
                      onChange={handleChange}
                      restriction="phone"
                      type="tel"
                      maxLength={25}
                      placeholder="e.g. +509 3789-0123"
                      error={fieldErrors.personal_reference_phone}
                    />
                  </div>
                </div>
              </div>
            </FormSection>

            {/* ======================================================
                SUBMIT BAR
            ======================================================= */}
            <div className="mt-10 overflow-hidden rounded-2xl border border-[#110195]/15 bg-white shadow-sm">
              <div className="flex h-1.5 w-full">
                <div className="w-1/2 bg-[#110195]" />
                <div className="w-1/2 bg-[#FC9905]" />
              </div>

              <div className="p-5 sm:p-7">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#110195]/10 text-[#110195]">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">
                        {isFR ? "Confirmation & Soumission" : "Application Submission"}
                      </h3>
                      <p className="mt-1 max-w-xl text-xs leading-5 text-gray-500">
                        {isFR
                          ? "Veuillez vérifier l'exactitude de toutes les informations avant de valider votre candidature."
                          : "Please review your information before submitting this application. Required fields must be completed."}
                      </p>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FC9905] px-7 text-sm font-extrabold uppercase tracking-wide text-white shadow-md transition-all hover:bg-[#e68a00] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto cursor-pointer"
                  >
                    {isUploadingPhoto ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span>{isFR ? "Téléversement de la photo d'identité..." : "Uploading identity photo..."}</span>
                      </>
                    ) : isUploadingIdCard ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span>{isFR ? "Téléversement de la pièce d'identité..." : "Uploading ID card..."}</span>
                      </>
                    ) : loading ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span>{isFR ? "Enregistrement en cours..." : "Submitting..."}</span>
                      </>
                    ) : (
                      <>
                        <span>{isFR ? "Soumettre ma candidature" : "Submit Application"}</span>
                        <ChevronRight className="h-5 w-5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* FOOTER */}
            <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-gray-200 pt-5 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <ShieldAlert className="h-4 w-4 text-[#110195]" />
                <span>
                  {isFR
                    ? "Veuillez vous assurer que toutes les informations fournies sont exactes et vérifiables."
                    : "Please ensure that all information provided is accurate and verifiable."}
                </span>
              </div>
              <span className="text-xs font-semibold text-gray-400">
                Oversea Staffing Solution
              </span>
            </div>

          </form>
        )}
      </div>

      {/* Security PIN Modal before submission */}
      <FormPinModal
        isOpen={showPinModal}
        onClose={() => {
          setShowPinModal(false);
          setPendingPayload(null);
        }}
        onSuccess={handlePinSuccess}
        title={isFR ? "Confirmation de Sécurité" : "Security PIN Required"}
        description={
          isFR
            ? "Veuillez entrer le code PIN pour finaliser la soumission de votre candidature."
            : "Please enter the security PIN to confirm your application submission."
        }
      />

      {/* ID Card Image Lightbox Modal */}
      <PhotoLightboxModal
        isOpen={isIdLightboxOpen}
        onClose={() => setIsIdLightboxOpen(false)}
        imageUrl={idPhotoPreview}
        title={isFR ? "Photo de la pièce d'identité" : "ID Card Photo"}
        downloadFileName="id_card.jpg"
      />
    </div>
  );
}

/* ================================================================
   REUSABLE UI HELPERS
================================================================ */

interface SectionHeadingProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  accent?: 'blue' | 'orange';
}

function SectionHeading({
  icon,
  title,
  description,
  accent = 'blue',
}: SectionHeadingProps) {
  const isOrange = accent === 'orange';

  return (
    <div className="mb-5 flex items-start gap-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white shadow-sm ${
          isOrange ? 'bg-[#FC9905]' : 'bg-[#110195]'
        }`}
      >
        {icon}
      </div>

      <div className="min-w-0">
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
        <p className="mt-0.5 text-xs leading-5 text-gray-500">{description}</p>
      </div>
    </div>
  );
}
