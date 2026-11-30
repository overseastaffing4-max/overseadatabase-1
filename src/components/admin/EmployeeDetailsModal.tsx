
import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  Download,
  Briefcase,
  GraduationCap,
  AlertCircle,
  HeartPulse,
  FileText,
  User,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Languages,
  ShieldCheck,
  CircleCheck,
  CircleX,
  ExternalLink,
  Eye,
  Loader2,
  ZoomIn,
  MessageSquare,
  Camera,
  AlertTriangle,
  LogOut,
} from 'lucide-react';
import jsPDF from 'jspdf';
import domtoimage from 'dom-to-image-more';

import {
  UserInformation,
  UserProject,
  UserDocument
} from '../../types/userInformation';

import { projectsService, ProjectFromTable } from '../../services/projectsService';
import { userDocumentService } from '../../services/userDocumentService';
import { getRoleBadge } from '../../utils/roleBadge';
import { DownloadPdfModal } from './DownloadPdfModal';
import { ProjectDetailsModal } from './ProjectDetailsModal';
import PhotoLightboxModal from './PhotoLightboxModal';
import { getCroppedPortraitBlob } from '../../utils/photoCrop';
import { formatDateForDisplay } from '../../utils/security';

interface EmployeeDetailsModalProps {
  user: UserInformation;
  onClose: () => void;
}

export default function EmployeeDetailsModal({
  user,
  onClose
}: EmployeeDetailsModalProps) {
  const [projects, setProjects] = useState<ProjectFromTable[]>([]);
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDownloadPdfModalOpen, setIsDownloadPdfModalOpen] = useState(false);
  const [lang, setLang] = useState<'EN' | 'FR'>('EN'); // Default to English as base language
  const isEn = lang === 'EN';
  const [isPhotoLightboxOpen, setIsPhotoLightboxOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxTitle, setLightboxTitle] = useState<string>('');
  const [lightboxFileName, setLightboxFileName] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<{ name: string; url: string; isImage: boolean; isPdf: boolean } | null>(null);

  const [isPhotoDownloadModalOpen, setIsPhotoDownloadModalOpen] = useState(false);
  const [downloadingPhotoKey, setDownloadingPhotoKey] = useState<string | null>(null);

  const hasPhoto1 = Boolean(user.photo_url?.trim());
  const hasPhoto2 = Boolean(user.photo_2_url?.trim());
  const hasBothPhotos = hasPhoto1 && hasPhoto2;
  const hasAnyPhoto = hasPhoto1 || hasPhoto2;

  const handleDownloadSinglePhoto = async (photoUrl: string, fileName: string, key = 'photo') => {
    setDownloadingPhotoKey(key);
    try {
      // Crop to shoulder-level 4:5 portrait matching the modal display so the photo is never deformed
      const croppedBlob = await getCroppedPortraitBlob(photoUrl, 0.8, 800, 1000);
      if (croppedBlob) {
        const blobUrl = window.URL.createObjectURL(croppedBlob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(blobUrl);
      } else {
        const res = await fetch(photoUrl);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.URL.revokeObjectURL(blobUrl);
        } else {
          const link = document.createElement('a');
          link.href = photoUrl;
          link.target = '_blank';
          link.download = fileName;
          link.click();
        }
      }
    } catch {
      const link = document.createElement('a');
      link.href = photoUrl;
      link.target = '_blank';
      link.download = fileName;
      link.click();
    } finally {
      setDownloadingPhotoKey(null);
    }
  };

  const handleDownloadPhotoClick = () => {
    if (hasBothPhotos) {
      // If both photos exist, open choice modal
      setIsPhotoDownloadModalOpen(true);
    } else if (hasPhoto1 && user.photo_url) {
      // If only Photo 1 exists, directly download without showing option
      handleDownloadSinglePhoto(
        user.photo_url,
        `Photo1_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
        'photo1'
      );
    } else if (hasPhoto2 && user.photo_2_url) {
      // If only Photo 2 exists, directly download without showing option
      handleDownloadSinglePhoto(
        user.photo_2_url,
        `Photo2_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
        'photo2'
      );
    }
  };

  const openPhotoLightbox = (url: string, title: string, fileName: string) => {
    setLightboxImage(url);
    setLightboxTitle(title);
    setLightboxFileName(fileName);
    setIsPhotoLightboxOpen(true);
  };
  const [docActionLoadingId, setDocActionLoadingId] = useState<string | null>(null);
  const [selectedProjectForDetail, setSelectedProjectForDetail] = useState<ProjectFromTable | null>(null);

  // Brand colors
  const BLUE = '#110195';
  const ORANGE = '#FC9905';

  // Helper to determine if a project is active
  const isProjectActive = (proj: ProjectFromTable): boolean => {
    // Active si employment_status === 'Active' et (pas de end_date OU end_date >= today)
    if (proj.employment_status && proj.employment_status.toLowerCase() !== 'active') {
      return false;
    }
    if (proj.is_active === false) return false;
    if (proj.end_date) {
      const endTime = new Date(proj.end_date).getTime();
      if (!isNaN(endTime) && endTime < new Date().setHours(0, 0, 0, 0)) {
        return false;
      }
    }
    return true;
  };

  // Helper to calculate project timestamp for recency sorting (most recent to oldest)
  const getProjectTimestamp = (proj: ProjectFromTable): number => {
    if (proj.start_date) {
      const t = new Date(proj.start_date).getTime();
      if (!isNaN(t)) return t;
    }
    if (proj.created_at) {
      const t = new Date(proj.created_at).getTime();
      if (!isNaN(t)) return t;
    }
    if (proj.end_date) {
      const t = new Date(proj.end_date).getTime();
      if (!isNaN(t)) return t;
    }
    return 0;
  };

  // Sorted projects: Active project on top, then others in order from most recent to oldest
  const sortedProjects = useMemo(() => {
    return [...projects].sort((a, b) => {
      const aActive = isProjectActive(a);
      const bActive = isProjectActive(b);

      // Active project must be on top of the others
      if (aActive && !bActive) return -1;
      if (!aActive && bActive) return 1;

      // Both active or both inactive: sort from most recent to oldest (descending date)
      const timeA = getProjectTimestamp(a);
      const timeB = getProjectTimestamp(b);

      return timeB - timeA;
    });
  }, [projects]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);

      try {
        const [fetchedProjects, fetchedDocs] = await Promise.all([
          projectsService.getProjectsByUserId(user.id),
          userDocumentService.getDocumentsByUserId(user.id)
        ]);

        setProjects(fetchedProjects);
        setDocuments(fetchedDocs);
      } catch (err) {
        console.error('Error fetching related data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [onClose]);

  const handleOpenDownloadModal = () => {
    setIsDownloadPdfModalOpen(true);
  };

  const handlePrint = () => {
    window.print();
  };

  const getDocResolvedUrl = async (doc: UserDocument): Promise<string> => {
    const docPathOrUrl = doc.file_url || doc.document_url || '';
    if (!docPathOrUrl) return '';

    if (docPathOrUrl.startsWith('http://') || docPathOrUrl.startsWith('https://')) {
      return docPathOrUrl;
    }

    return await userDocumentService.getDownloadUrl(docPathOrUrl);
  };

  const handleViewDoc = async (doc: UserDocument) => {
    setDocActionLoadingId(`view-${doc.id}`);
    try {
      const url = await getDocResolvedUrl(doc);
      if (!url) {
        alert('URL du document introuvable');
        return;
      }

      const lowerName = (doc.document_name || '').toLowerCase();
      const isImg = lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png') || lowerName.endsWith('.webp');
      const isPdf = lowerName.endsWith('.pdf');

      // If it's an image or PDF, open the rich in-modal preview
      if (isImg || isPdf) {
        setPreviewDoc({
          name: doc.document_name,
          url,
          isImage: isImg,
          isPdf,
        });
      } else {
        // Otherwise open directly in new tab
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (e: any) {
      console.error('Erreur ouverture document:', e);
      alert('Impossible d’ouvrir le document');
    } finally {
      setDocActionLoadingId(null);
    }
  };

  const handleDownloadDoc = async (doc: UserDocument) => {
    setDocActionLoadingId(`download-${doc.id}`);
    try {
      const url = await getDocResolvedUrl(doc);
      if (!url) {
        alert('URL du document introuvable');
        return;
      }

      // Try fetching blob to force standard browser file download with custom filename
      try {
        const res = await fetch(url);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = doc.document_name || 'document';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.URL.revokeObjectURL(blobUrl);
          return;
        }
      } catch {
        // Fallback if cross-origin fetch is blocked
      }

      // Fallback: create temporary download anchor or open in new tab
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.download = doc.document_name || 'document';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error('Erreur téléchargement document:', e);
      alert('Impossible de télécharger le document');
    } finally {
      setDocActionLoadingId(null);
    }
  };

  const formatDate = (date?: string | null) => {
    return formatDateForDisplay(date, isEn ? 'en-US' : 'fr-FR', 'N/A');
  };

  const displayValue = (
    value?: string | number | null,
    fallback = 'N/A'
  ) => {
    if (value === undefined || value === null || value === '') {
      return fallback;
    }

    return value;
  };

  const SectionHeader = ({
    icon,
    title,
    description
  }: {
    icon: React.ReactNode;
    title: string;
    description: string;
  }) => (
    <div
      className="mb-5 flex items-center gap-3 border-b-2 pb-3"
      style={{ borderColor: BLUE }}
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-md text-white shadow-sm"
        style={{ backgroundColor: BLUE }}
      >
        {icon}
      </div>

      <div>
        <h3
          className="font-serif text-xl font-bold uppercase tracking-tight"
          style={{ color: BLUE }}
        >
          {title}
        </h3>

        <p className="text-xs text-gray-500">
          {description}
        </p>
      </div>
    </div>
  );

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden bg-black/65 backdrop-blur-sm print:bg-white print:p-0 print:overflow-visible animate-in fade-in duration-200">
      <div 
        className="fixed inset-0 print:hidden cursor-pointer" 
        onClick={onClose}
      />

      <div 
        className="relative z-10 my-auto flex max-h-[92vh] w-full max-w-5xl flex-col overflow-y-auto overscroll-contain bg-white rounded-3xl shadow-2xl print:my-0 print:h-auto print:max-h-none print:w-full print:max-w-none print:overflow-visible print:shadow-none animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >

        {/* =========================================================
            TOP ACTION BAR
        ========================================================== */}

        <div
          className="sticky top-0 z-30 flex shrink-0 items-center justify-between border-b bg-white px-5 py-4 print:hidden"
          style={{ borderColor: `${BLUE}25` }}
        >

          <div className="flex items-center gap-3">

            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: BLUE }}
            >
              <User className="h-4 w-4" />
            </div>

            <div>
              <p
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: BLUE }}
              >
                {isEn ? 'Employee Record' : 'Fiche Employé'}
              </p>

              <p className="mt-0.5 text-sm font-medium text-gray-900">
                {user.first_name} {user.last_name}
              </p>
            </div>

          </div>

          <div className="flex items-center gap-2">

            {/* Language Toggle: English (base) <-> Français */}
            <div className="flex items-center rounded-xl bg-gray-100 dark:bg-gray-800 p-1 border border-gray-200 dark:border-gray-700 shadow-2xs mr-1">
              <button
                type="button"
                onClick={() => setLang('EN')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  lang === 'EN'
                    ? 'bg-[#110195] text-white shadow-xs'
                    : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                }`}
                title="Switch to English (Default)"
              >
                <span>EN</span>
                {lang === 'EN' && <span className="text-[9px] text-[#FC9905] font-black uppercase tracking-tight">Base</span>}
              </button>
              <button
                type="button"
                onClick={() => setLang('FR')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  lang === 'FR'
                    ? 'bg-[#110195] text-white shadow-xs'
                    : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                }`}
                title="Passer en Français"
              >
                <span>FR</span>
              </button>
            </div>

            {hasAnyPhoto && (
              <button
                type="button"
                onClick={handleDownloadPhotoClick}
                disabled={Boolean(downloadingPhotoKey)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold transition-all hover:bg-gray-50 text-[#110195] cursor-pointer"
                style={{
                  borderColor: `${BLUE}45`,
                }}
                title={hasBothPhotos ? (isEn ? 'Download photos' : 'Télécharger les photos') : (isEn ? 'Download photo' : 'Télécharger la photo')}
              >
                {downloadingPhotoKey ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#FC9905]" />
                ) : (
                  <Camera className="h-4 w-4 text-[#FC9905]" />
                )}
                <span className="hidden sm:inline">
                  {hasBothPhotos ? (isEn ? 'Download Photos' : 'Télécharger Photos') : (isEn ? 'Download Photo' : 'Télécharger Photo')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenDownloadModal}
              className="inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold transition-all hover:bg-gray-50 text-[#110195] cursor-pointer"
              style={{
                borderColor: `${BLUE}45`,
              }}
              title={isEn ? 'Download PDF' : 'Télécharger PDF'}
            >
              <Download className="h-4 w-4 text-[#FC9905]" />
              <span className="hidden sm:inline">
                {isEn ? 'Download PDF' : 'Télécharger PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold transition-all hover:bg-gray-50 cursor-pointer"
              style={{
                borderColor: `${BLUE}45`,
                color: BLUE
              }}
              title={isEn ? 'Print' : 'Imprimer'}
            >
              <Printer className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border bg-white transition-all hover:bg-gray-100 cursor-pointer"
              style={{
                borderColor: `${BLUE}45`,
                color: BLUE
              }}
              title={isEn ? 'Close' : 'Fermer'}
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

          </div>
        </div>

        {/* =========================================================
            DOCUMENT CONTENT
        ========================================================== */}

        <div 
          id="employee-print-content"
          className="bg-white px-6 py-8 font-sans leading-relaxed text-gray-900 sm:px-10 lg:px-14 lg:py-10 print:p-0"
        >

          {/* =======================================================
              DOCUMENT HEADER
          ======================================================== */}

          <div
            className="mb-8 border-b-2 pb-6"
            style={{ borderColor: BLUE }}
          >

            <div className="w-full mb-6">
              <img 
                src="/header.png" 
                alt="Oversea Staffing Solution Header" 
                className="w-full h-auto object-contain"
              />
            </div>

            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">

              <div>

                <h1
                  className="font-serif text-2xl font-black uppercase tracking-tight sm:text-3xl"
                  style={{ color: BLUE }}
                >
                  {isEn ? 'Employee Information Record' : 'Fiche d’Information de l’Employé'}
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                  {isEn ? 'Generated:' : 'Généré le :'} {new Date().toLocaleDateString(isEn ? 'en-US' : 'fr-FR')}
                </p>

              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-gray-500 font-medium">{isEn ? 'Role:' : 'Rôle :'}</span>
                  {getRoleBadge(user.role)}
                </div>

                <span
                  className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-bold uppercase tracking-wider"
                  style={
                    user.status === 'active'
                      ? {
                          borderColor: '#10b981',
                          backgroundColor: '#ecfdf5',
                          color: '#047857'
                        }
                      : user.status === 'selected'
                      ? {
                          borderColor: '#3b82f6',
                          backgroundColor: '#eff6ff',
                          color: '#1d4ed8'
                        }
                      : user.status === 'candidate'
                      ? {
                          borderColor: '#eab308',
                          backgroundColor: '#fefce8',
                          color: '#854d0e'
                        }
                      : user.status === 'not_eligible_to_rehire'
                      ? {
                          borderColor: '#9ca3af',
                          backgroundColor: '#f3f4f6',
                          color: '#374151'
                        }
                      : user.status === 'demissionne'
                      ? {
                          borderColor: '#f97316',
                          backgroundColor: '#fff7ed',
                          color: '#c2410c'
                        }
                      : {
                          borderColor: '#ef4444',
                          backgroundColor: '#fef2f2',
                          color: '#b91c1c'
                        }
                  }
                >

                  {user.status === 'active' ? (
                    <CircleCheck
                      className="h-4 w-4 text-emerald-600"
                    />
                  ) : user.status === 'selected' ? (
                    <CircleCheck
                      className="h-4 w-4 text-blue-600"
                    />
                  ) : user.status === 'candidate' ? (
                    <CircleCheck
                      className="h-4 w-4 text-yellow-600"
                    />
                  ) : user.status === 'not_eligible_to_rehire' ? (
                    <AlertTriangle className="h-4 w-4 text-gray-600" />
                  ) : user.status === 'demissionne' ? (
                    <LogOut className="h-4 w-4 text-orange-600" />
                  ) : (
                    <CircleX className="h-4 w-4 text-red-600" />
                  )}

                  {isEn ? 'Status:' : 'Statut :'} {user.status}

                </span>

              </div>

            </div>

          </div>

          {/* =======================================================
              EMPLOYEE PROFILE
          ======================================================== */}

          <section
            className="mb-10 overflow-hidden border bg-white"
            style={{ borderColor: `${BLUE}30` }}
          >

            <div className={`grid grid-cols-1 ${user.photo_2_url ? 'lg:grid-cols-[300px_1fr]' : 'lg:grid-cols-[180px_1fr]'}`}>

              {/* Photos (Photo 1 & Photo 2 if available) */}

              <div
                className="flex flex-wrap items-center justify-center gap-3 border-b p-5 lg:border-b-0 lg:border-r"
                style={{
                  backgroundColor: `${BLUE}06`,
                  borderColor: `${BLUE}20`
                }}
              >

                {/* Photo 1 */}
                <div className="flex flex-col items-center">
                  <div
                    onClick={() => {
                      if (user.photo_url) {
                        openPhotoLightbox(
                          user.photo_url,
                          `${user.first_name || ''} ${user.last_name || ''} - Photo 1 (Profil)`,
                          `Photo1_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`
                        );
                      }
                    }}
                    className={`h-40 w-32 overflow-hidden border-2 bg-white p-1 shadow-sm relative group rounded-lg ${
                      user.photo_url ? 'cursor-pointer hover:shadow-md transition-all' : ''
                    }`}
                    style={{ borderColor: ORANGE }}
                    title={user.photo_url ? 'Cliquer pour agrandir et télécharger la photo 1' : undefined}
                  >
                    {user.photo_url ? (
                      <>
                        <img
                          src={user.photo_url}
                          alt={`${user.first_name} ${user.last_name} - Photo 1`}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white p-1 text-center">
                          <ZoomIn className="w-5 h-5 mb-0.5 text-[#FC9905]" />
                          <span className="text-[9px] font-bold uppercase tracking-wider">Photo 1</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gray-50 text-center">
                        <User
                          className="mb-1.5 h-8 w-8"
                          style={{ color: `${BLUE}35` }}
                        />
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                          No Photo 1
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] font-bold uppercase text-[#110195] mt-1 tracking-wider">Photo 1</span>
                </div>

                {/* Photo 2 (Secondary photo) */}
                {user.photo_2_url && (
                  <div className="flex flex-col items-center">
                    <div
                      onClick={() => {
                        if (user.photo_2_url) {
                          openPhotoLightbox(
                            user.photo_2_url,
                            `${user.first_name || ''} ${user.last_name || ''} - Photo 2 (Deuxième)`,
                            `Photo2_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`
                          );
                        }
                      }}
                      className="h-40 w-32 overflow-hidden border-2 bg-white p-1 shadow-sm relative group rounded-lg cursor-pointer hover:shadow-md transition-all border-[#110195]/40"
                      title="Cliquer pour agrandir et télécharger la photo 2"
                    >
                      <img
                        src={user.photo_2_url}
                        alt={`${user.first_name} ${user.last_name} - Photo 2`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white p-1 text-center">
                        <ZoomIn className="w-5 h-5 mb-0.5 text-[#FC9905]" />
                        <span className="text-[9px] font-bold uppercase tracking-wider">Photo 2</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-[#FC9905] mt-1 tracking-wider">Photo 2</span>
                  </div>
                )}

              </div>

              {/* Main employee information */}

              <div className="p-6">

                <div
                  className="mb-6 border-b pb-5"
                  style={{ borderColor: `${BLUE}18` }}
                >

                  <p
                    className="mb-1 text-xs font-bold uppercase tracking-[0.16em]"
                    style={{ color: ORANGE }}
                  >
                    Employee Name
                  </p>

                  <h2
                    className="font-serif text-3xl font-bold sm:text-4xl"
                    style={{ color: BLUE }}
                  >
                    {user.first_name} {user.last_name}
                  </h2>

                  <p className="mt-1 text-sm italic text-gray-500">
                    Preferred Name:{' '}
                    <span className="font-medium text-gray-700">
                      {displayValue(user.preferred_name)}
                    </span>
                  </p>

                </div>

                <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">

                  <div className="flex gap-3">
                    <Mail
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: BLUE }}
                    />

                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Email Address
                      </span>

                      <span className="break-all text-sm font-medium text-gray-900">
                        {displayValue(user.email)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Phone
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: BLUE }}
                    />

                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Phone Number
                      </span>

                      <span className="text-sm font-medium text-gray-900">
                        {displayValue(user.phone_primary)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Calendar
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: ORANGE }}
                    />

                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Date of Birth
                      </span>

                      <span className="text-sm font-medium text-gray-900">
                        {formatDate(user.date_of_birth)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <User
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: ORANGE }}
                    />

                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Gender
                      </span>

                      <span className="text-sm font-medium text-gray-900">
                        {displayValue(user.gender)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: BLUE }}
                    />

                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        Role
                      </span>

                      <div className="mt-1">
                        {getRoleBadge(user.role)}
                      </div>
                    </div>
                  </div>

                </div>

              </div>

            </div>

          </section>

          {/* =======================================================
              PERSONAL INFORMATION
          ======================================================== */}

          <section className="mb-8">

            <SectionHeader
              icon={<User className="h-4 w-4" />}
              title={isEn ? "Personal Information" : "Informations Personnelles"}
              description={isEn ? "Personal and contact details" : "Coordonnées et état civil"}
            />

            <div
              className="grid grid-cols-1 border sm:grid-cols-2"
              style={{ borderColor: `${BLUE}25` }}
            >

              <div
                className="border-b p-4 sm:col-span-2 flex items-center justify-between"
                style={{ borderColor: `${BLUE}18` }}
              >
                <div>
                  <span
                    className="block text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: ORANGE }}
                  >
                    Rôle
                  </span>
                  <p className="text-xs text-gray-500">
                    Statut fonctionnel dans le système (Staff ou Agent)
                  </p>
                </div>
                <div>
                  {getRoleBadge(user.role)}
                </div>
              </div>

              <div
                className="border-b p-4 sm:col-span-2"
                style={{ borderColor: `${BLUE}18` }}
              >

                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Address
                </span>

                <div className="flex items-start gap-2">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: BLUE }}
                  />

                  <span className="text-sm font-medium text-gray-900">
                    {displayValue(
                      `${user.address_1 || ''}${
                        user.address_2
                          ? `, ${user.address_2}`
                          : ''
                      }`,
                      'N/A'
                    )}
                  </span>
                </div>

              </div>

              <div
                className="border-b p-4 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  City
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.city)}
                </span>
              </div>

              <div
                className="border-b p-4"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Country
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.country)}
                </span>
              </div>
              
              <div
                className="border-b p-4 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <div className="flex gap-2">
                  <Phone
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: BLUE }}
                  />
                  <div>
                    <span
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: ORANGE }}
                    >
                      Phone Secondary
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {displayValue(user.phone_secondary)}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="border-b p-4"
                style={{ borderColor: `${BLUE}18` }}
              >
                <div className="flex gap-2">
                  <User
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: BLUE }}
                  />
                  <div>
                    <span
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: ORANGE }}
                    >
                      Marital Status
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {displayValue(user.marital_status)}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="border-b p-4 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <div className="flex gap-2">
                  <Languages
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: BLUE }}
                  />
                  <div>
                    <span
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: ORANGE }}
                    >
                      Languages
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {displayValue(user.spoken_languages)}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="border-b p-4"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Religion
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.religion)}
                </span>
              </div>
              
              <div
                className="border-b p-4 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <div className="flex gap-2">
                  <FileText
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: BLUE }}
                  />
                  <div>
                    <span
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: ORANGE }}
                    >
                      National ID / NIF-CIN
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-gray-900">
                        {displayValue(user.national_id)}
                      </span>
                      {(() => {
                        const idDoc = documents.find(
                          (d) =>
                            (d.document_type && /id|cin|nif|pièce|identit/i.test(d.document_type)) ||
                            (d.document_name && /id|cin|nif|pièce|identit/i.test(d.document_name))
                        );
                        const idPhotoUrl = user.id_url || idDoc?.file_url;
                        if (!idPhotoUrl && !idDoc) return null;
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (user.id_url) {
                                openPhotoLightbox(
                                  user.id_url,
                                  `National ID / CIN - ${user.first_name || ''} ${user.last_name || ''}`,
                                  `ID_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`
                                );
                              } else if (idDoc) {
                                handleViewDoc(idDoc);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#110195]/10 text-[#110195] hover:bg-[#110195] hover:text-white border border-[#110195]/20 transition-all cursor-pointer shadow-2xs group"
                            title="Voir la photo de la pièce d'identité"
                          >
                            <Camera className="w-3 h-3 text-[#FC9905] group-hover:text-white transition-colors" />
                            <span>Photo ID</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-b sm:border-b-0 p-4">
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Joined Company
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {formatDate(user.date_joined_company)}
                </span>
              </div>

            </div>

          </section>

          {/* =======================================================
              MEDICAL INFORMATION
          ======================================================== */}

          <section className="mb-8">

            <SectionHeader
              icon={<HeartPulse className="h-4 w-4" />}
              title={isEn ? "Medical Information" : "Informations Médicales"}
              description={isEn ? "Health-related employee information" : "Dossier santé et conditions médicales"}
            />

            <div
              className="grid grid-cols-1 border sm:grid-cols-2"
              style={{ borderColor: `${BLUE}25` }}
            >

              <div
                className="border-b p-4 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Blood Type
                </span>

                <span
                  className="text-sm font-bold"
                  style={{ color: BLUE }}
                >
                  {displayValue(user.blood_type)}
                </span>
              </div>

              <div
                className="border-b p-4"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Chronic Illness
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.chronic_illness, 'None')}
                </span>
              </div>

              <div
                className="border-b p-4 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Allergies
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.allergies, 'None')}
                </span>
              </div>

              <div
                className="border-b p-4"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Smell Intolerance
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.smell_intolerance, 'None')}
                </span>
              </div>

              <div className="p-4 sm:col-span-2">
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  Under Medication
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.under_medication, 'No')}
                </span>
              </div>

            </div>

          </section>

          {/* =======================================================
              PERSONAL STATEMENT (DO YOU HAVE ANYTHING PERSONAL TO SAY ABOUT YOURSELF ?)
          ======================================================== */}
          {user.personal_information && (
            <section className="mb-8 overflow-hidden border bg-white" style={{ borderColor: `${BLUE}25` }}>
              <SectionHeader
                icon={<MessageSquare className="h-4 w-4" />}
                title={isEn ? "Personal Statement" : "Déclaration Personnelle"}
                description={isEn ? "Do you have anything personal to say about yourself ?" : "Avez-vous quelque chose de personnel à dire sur vous-même ?"}
              />
              <div className="p-5 bg-indigo-50/20">
                <span
                  className="mb-2 block text-xs font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isEn ? "Do you have anything personal to say about yourself ?" : "Avez-vous quelque chose de personnel à dire sur vous-même ?"}
                </span>
                <p className="text-sm font-medium leading-relaxed text-gray-900 whitespace-pre-wrap">
                  {user.personal_information}
                </p>
              </div>
            </section>
          )}

          {/* =======================================================
              EMERGENCY CONTACT
          ======================================================== */}

          <section className="mb-8 overflow-hidden border border-red-200 bg-white">

            <div className="border-b border-red-200 bg-red-50 px-5 py-4">

              <div className="flex items-center gap-3">

                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-red-700 text-white">
                  <AlertCircle className="h-4 w-4" />
                </div>

                <div>
                  <h3 className="font-serif text-xl font-bold uppercase tracking-tight text-red-800">
                    {isEn ? "Emergency Contact" : "Contact d’Urgence"}
                  </h3>

                  <p className="text-xs text-red-600">
                    {isEn ? "Contact information for emergencies" : "Coordonnées en cas d’urgence"}
                  </p>
                </div>

              </div>

            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3">

              <div className="border-b border-red-100 p-4 sm:border-b-0 sm:border-r">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Name
                </span>

                <span className="text-sm font-bold text-gray-900">
                  {displayValue(user.emergency_contact_name)}
                </span>
              </div>

              <div className="border-b border-red-100 p-4 sm:border-b-0 sm:border-r">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Phone
                </span>

                <span className="text-sm font-bold text-gray-900">
                  {displayValue(user.emergency_contact_phone)}
                </span>
              </div>

              <div className="p-4">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Relationship
                </span>

                <span className="text-sm font-bold text-gray-900">
                  {displayValue(
                    user.emergency_contact_relationship
                  )}
                </span>
              </div>

            </div>

          </section>
          
          {/* =======================================================
              REFERENCES
          ======================================================== */}
          
          <section className="mb-8 overflow-hidden border bg-white" style={{ borderColor: `${BLUE}25` }}>
            <div className="border-b px-5 py-4" style={{ borderColor: `${BLUE}20`, backgroundColor: `${BLUE}05` }}>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md text-white" style={{ backgroundColor: BLUE }}>
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold uppercase tracking-tight" style={{ color: BLUE }}>
                    {isEn ? "References" : "Références"}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {isEn ? "Personal and work references" : "Références personnelles et professionnelles"}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="border-b p-4 sm:border-b-0 sm:border-r" style={{ borderColor: `${BLUE}18` }}>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider" style={{ color: ORANGE }}>
                  {isEn ? "Personal Reference" : "Référence Personnelle"}
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-gray-900">
                    <span className="text-gray-500">{isEn ? "Name: " : "Nom : "}</span>
                    {displayValue(user.personal_reference_name)}
                  </p>
                  <p className="text-sm font-medium text-gray-900">
                    <span className="text-gray-500">{isEn ? "Phone: " : "Tél : "}</span>
                    {displayValue(user.personal_reference_phone)}
                  </p>
                </div>
              </div>
              
              <div className="p-4">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider" style={{ color: ORANGE }}>
                  {isEn ? "Work Reference" : "Référence Professionnelle"}
                </span>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-gray-900">
                    <span className="text-gray-500">{isEn ? "Name: " : "Nom : "}</span>
                    {displayValue(user.work_reference_name)}
                  </p>
                  <p className="text-sm font-medium text-gray-900">
                    <span className="text-gray-500">{isEn ? "Phone: " : "Tél : "}</span>
                    {displayValue(user.work_reference_phone)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* =======================================================
              EDUCATION
          ======================================================== */}

          <section className="mb-8">

            <SectionHeader
              icon={<GraduationCap className="h-4 w-4" />}
              title={isEn ? "Education" : "Formation & Éducation"}
              description={isEn ? "Educational background and degrees" : "Parcours académique et diplômes"}
            />

            <div
              className="grid grid-cols-1 border sm:grid-cols-2"
              style={{ borderColor: `${BLUE}25` }}
            >

              <div
                className="border-b p-4 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isEn ? "Graduated" : "Diplômé"}
                </span>

                <div className="flex items-center gap-2">
                  {user.education_graduated ? (
                    <CircleCheck
                      className="h-4 w-4"
                      style={{ color: ORANGE }}
                    />
                  ) : (
                    <CircleX className="h-4 w-4 text-gray-400" />
                  )}

                  <span className="text-sm font-medium text-gray-900">
                    {user.education_graduated ? (isEn ? 'Yes' : 'Oui') : (isEn ? 'No' : 'Non')}
                  </span>
                </div>
              </div>

              <div
                className="border-b p-4"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isEn ? "Field of Study" : "Domaine / Filière"}
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(user.education_field)}
                </span>
              </div>
              
              <div
                className="border-b p-4 sm:col-span-2"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isEn ? "Academic Level / Training" : "Formation Académique"}
                </span>

                <span className="text-sm font-medium text-gray-900">
                  {displayValue(
                    Array.isArray(user.academic_training) 
                      ? user.academic_training.join(', ') 
                      : user.academic_training
                  )}
                </span>
              </div>

              <div className="p-4 sm:col-span-2">
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isEn ? "Additional Details" : "Détails Supplémentaires"}
                </span>

                <span className="block whitespace-pre-wrap text-sm font-medium leading-6 text-gray-900">
                  {displayValue(user.additional_details)}
                </span>
              </div>

            </div>

          </section>
          
          {/* =======================================================
              EXPERIENCE & SKILLS
          ======================================================== */}

          <section className="mb-8">
            <SectionHeader
              icon={<Briefcase className="h-4 w-4" />}
              title={isEn ? "Experience & Skills" : "Expérience & Compétences"}
              description={isEn ? "Professional experience and skill levels" : "Expérience professionnelle et compétences"}
            />
            
            <div className="grid grid-cols-1 border sm:grid-cols-3" style={{ borderColor: `${BLUE}25` }}>
              {/* Customer Service Experience */}
              <div className="border-b p-4 sm:border-b-0 sm:border-r" style={{ borderColor: `${BLUE}18` }}>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider" style={{ color: ORANGE }}>
                  {isEn ? "Customer Service Experience" : "Expérience Service Client"}
                </span>
                <div className="flex items-center gap-2">
                  {user.has_customer_service_experience ? (
                    <>
                      <CircleCheck className="h-4 w-4" style={{ color: ORANGE }} />
                      <span className="text-sm font-medium text-gray-900">{isEn ? 'Yes' : 'Oui'}</span>
                    </>
                  ) : (
                    <>
                      <CircleX className="h-4 w-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">{isEn ? 'No' : 'Non'}</span>
                    </>
                  )}
                </div>
              </div>
              
              {/* English Level */}
              <div className="border-b p-4 sm:border-b-0 sm:border-r" style={{ borderColor: `${BLUE}18` }}>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider" style={{ color: ORANGE }}>
                  {isEn ? "English Level" : "Niveau d’anglais"}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(
                    Array.isArray(user.english_level) 
                      ? user.english_level.join(', ') 
                      : user.english_level
                  )}
                </span>
              </div>
              
              {/* Computer Level */}
              <div className="p-4">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider" style={{ color: ORANGE }}>
                  {isEn ? "Computer Level" : "Compétences Informatiques"}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(
                    Array.isArray(user.computer_level) 
                      ? user.computer_level.join(', ') 
                      : user.computer_level
                  )}
                </span>
              </div>
            </div>
          </section>

          {/* =======================================================
              PROJECTS
          ======================================================== */}

          <section className="mb-8">

            <div
              className="mb-5 flex items-center justify-between border-b-2 pb-3"
              style={{ borderColor: BLUE }}
            >

              <div className="flex items-center gap-3">

                <div
                  className="flex h-9 w-9 items-center justify-center rounded-md text-white"
                  style={{ backgroundColor: BLUE }}
                >
                  <Briefcase className="h-4 w-4" />
                </div>

                <div>
                  <h3
                    className="font-serif text-xl font-bold uppercase tracking-tight"
                    style={{ color: BLUE }}
                  >
                    {isEn ? "Projects" : "Projets & Missions"}
                  </h3>

                  <p className="text-xs text-gray-500">
                    {isEn ? "Current and previous assignments" : "Missions et projets assignés"}
                  </p>
                </div>

              </div>

              <span
                className="rounded-md border px-3 py-1.5 text-xs font-bold"
                style={{
                  borderColor: `${ORANGE}70`,
                  backgroundColor: `${ORANGE}10`,
                  color: BLUE
                }}
              >
                {sortedProjects.length}{' '}
                {sortedProjects.length === 1
                  ? (isEn ? 'Project' : 'Projet')
                  : (isEn ? 'Projects' : 'Projets')}
              </span>

            </div>

            {loading ? (
              <div
                className="border p-5 text-sm text-gray-500"
                style={{
                  borderColor: `${BLUE}20`,
                  backgroundColor: `${BLUE}04`
                }}
              >
                {isEn ? 'Loading projects...' : 'Chargement des projets...'}
              </div>
            ) : sortedProjects.length === 0 ? (
              <div
                className="border p-5 text-sm text-gray-500"
                style={{
                  borderColor: `${BLUE}20`,
                  backgroundColor: `${BLUE}04`
                }}
              >
                {isEn ? 'No projects assigned.' : 'Aucun projet assigné.'}
              </div>
            ) : (
              <div className="space-y-3">

                {sortedProjects.map((proj) => {
                  const isActive = isProjectActive(proj);
                  const isReplacement = proj.user_role_in_project === 'replacement';

                  return (
                    <div
                      key={proj.id}
                      className={`border bg-white p-4 transition-all hover:shadow-sm rounded-xl ${
                        isActive ? 'border-[#FC9905] ring-2 ring-[#FC9905]/20 shadow-xs' : 'hover:border-blue-200'
                      }`}
                      style={{ borderColor: isActive ? ORANGE : `${BLUE}22` }}
                    >
                      {/* EN-TÊTE : Company + Status + Role */}
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                            style={{ backgroundColor: isActive ? `${ORANGE}18` : `${BLUE}0A` }}
                          >
                            {isActive ? (
                              <CircleCheck className="h-4 w-4" style={{ color: ORANGE }} />
                            ) : (
                              <CircleX className="h-4 w-4 text-gray-400" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-semibold text-base truncate" style={{ color: BLUE }}>
                                {proj.company_name || 'N/A'}
                              </h4>
                              {isActive && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-[#FC9905] border border-amber-200">
                                  ★ {isEn ? 'Current' : 'Actuel'}
                                </span>
                              )}
                              {proj.schedule_type && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">
                                  {proj.schedule_type}
                                </span>
                              )}
                              {isReplacement && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                  🔄 {isEn ? 'Replacement' : 'Remplaçant'}
                                </span>
                              )}
                            </div>

                            <p className="mt-1 text-sm text-gray-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                              {proj.client_account && (
                                <span>
                                  {isEn ? 'Client Account: ' : 'Compte Client : '}
                                  <span className="font-medium text-gray-900">{proj.client_account}</span>
                                </span>
                              )}
                              {proj.employment_type && (
                                <span className="text-xs text-gray-500">
                                  {proj.employment_type}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 print:hidden">
                          <button
                            type="button"
                            onClick={() => setSelectedProjectForDetail(proj)}
                            className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all hover:bg-amber-50 hover:border-[#FC9905] active:scale-95 cursor-pointer"
                            style={{ borderColor: `${BLUE}40`, color: BLUE }}
                            title={isEn ? 'View project details' : 'Voir tous les détails du projet'}
                          >
                            <Eye className="h-3.5 w-3.5" style={{ color: ORANGE }} />
                            <span>{isEn ? 'Details' : 'Détails'}</span>
                          </button>

                          <span
                            className="inline-flex w-fit items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold"
                            style={
                              isActive
                                ? { borderColor: `${ORANGE}70`, backgroundColor: `${ORANGE}10`, color: BLUE }
                                : { borderColor: '#d1d5db', backgroundColor: '#f9fafb', color: '#6b7280' }
                            }
                          >
                            {isActive ? (
                              <><CircleCheck className="h-3.5 w-3.5" style={{ color: ORANGE }} />Active</>
                            ) : (
                              <><CircleX className="h-3.5 w-3.5 text-gray-400" />{proj.employment_status || 'Inactive'}</>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* LIGNE 2 : Schedules + Dates */}
                      <div className="mt-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-3 text-xs text-gray-500" style={{ borderColor: `${BLUE}12` }}>
                        <span>
                          {isEn ? 'Start: ' : 'Début : '}
                          <strong className="font-semibold text-gray-800">
                            {proj.start_date ? new Date(proj.start_date).toLocaleDateString(isEn ? 'en-US' : 'fr-FR') : 'N/A'}
                          </strong>
                        </span>
                        <span>
                          {isEn ? 'End: ' : 'Fin : '}
                          <strong className="font-semibold text-gray-800">
                            {proj.end_date
                              ? new Date(proj.end_date).toLocaleDateString(isEn ? 'en-US' : 'fr-FR')
                              : (isActive ? (isEn ? 'In progress' : 'En cours') : 'N/A')}
                          </strong>
                        </span>
                        {proj.weekly_hours && (
                          <span>
                            {isEn ? 'Weekly Hours: ' : 'Volume : '}
                            <strong className="font-semibold text-gray-800">{proj.weekly_hours}</strong>
                          </span>
                        )}
                        {proj.shift_type && (
                          <span>
                            {isEn ? 'Shift: ' : 'Shift : '}
                            <strong className="font-semibold text-gray-800">{proj.shift_type}</strong>
                          </span>
                        )}
                      </div>

                      {/* LIGNE 3 : Work schedule */}
                      {proj.work_schedule && (
                        <div className="mt-2 text-xs text-gray-600">
                          <span className="text-gray-500">{isEn ? 'Schedule: ' : 'Horaire : '}</span>
                          <span className="font-medium">{proj.work_schedule}</span>
                        </div>
                      )}

                      {/* LIGNE 4 : Replacement names */}
                      {proj.replacement_names && proj.replacement_names.length > 0 && (
                        <div className="mt-2 text-xs text-gray-600">
                          <span className="text-gray-500">{isEn ? 'Replacements: ' : 'Remplaçants : '}</span>
                          <span className="font-medium">{proj.replacement_names.join(', ')}</span>
                        </div>
                      )}

                      {/* LIGNE 5 : Equipment + Languages */}
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
                        {proj.equipment_provided === 'Yes' && (
                          <span>
                            🖥️ {isEn ? 'Equipment' : 'Équipement'} : <strong className="font-semibold">{proj.equipment_status || 'Provided'}</strong>
                          </span>
                        )}
                        {proj.languages && proj.languages.length > 0 && (
                          <span>
                            🌐 <strong className="font-semibold">{proj.languages.join(', ')}</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

              </div>
            )}

          </section>

          {/* =======================================================
              DOCUMENTS
          ======================================================== */}

          <section className="mb-8">

            <div
              className="mb-5 flex items-center justify-between border-b-2 pb-3"
              style={{ borderColor: BLUE }}
            >

              <div className="flex items-center gap-3">

                <div
                  className="flex h-9 w-9 items-center justify-center rounded-md text-white"
                  style={{ backgroundColor: BLUE }}
                >
                  <FileText className="h-4 w-4" />
                </div>

                <div>
                  <h3
                    className="font-serif text-xl font-bold uppercase tracking-tight"
                    style={{ color: BLUE }}
                  >
                    {isEn ? "Documents" : "Pièces & Documents"}
                  </h3>

                  <p className="text-xs text-gray-500">
                    {isEn ? "Employee documents and files" : "Pièces justificatives et documents"}
                  </p>
                </div>

              </div>

              <span
                className="rounded-md border px-3 py-1.5 text-xs font-bold"
                style={{
                  borderColor: `${ORANGE}70`,
                  backgroundColor: `${ORANGE}10`,
                  color: BLUE
                }}
              >
                {documents.length}{' '}
                {documents.length === 1
                  ? (isEn ? 'Document' : 'Document')
                  : (isEn ? 'Documents' : 'Documents')}
              </span>

            </div>

            {loading ? (
              <div
                className="border p-5 text-sm text-gray-500"
                style={{
                  borderColor: `${BLUE}20`,
                  backgroundColor: `${BLUE}04`
                }}
              >
                {isEn ? "Loading documents..." : "Chargement des documents..."}
              </div>
            ) : documents.length === 0 ? (
              <div
                className="border p-5 text-sm text-gray-500"
                style={{
                  borderColor: `${BLUE}20`,
                  backgroundColor: `${BLUE}04`
                }}
              >
                {isEn ? "No documents uploaded." : "Aucun document numérisé."}
              </div>
            ) : (
              <div
                className="divide-y border"
                style={{ borderColor: `${BLUE}20` }}
              >

                {documents.map((doc) => (

                  <div
                    key={doc.id}
                    className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                  >

                    <div className="flex min-w-0 items-center gap-3">

                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md"
                        style={{
                          backgroundColor: `${BLUE}0A`
                        }}
                      >
                        <FileText
                          className="h-4 w-4"
                          style={{ color: BLUE }}
                        />
                      </div>

                      <div className="min-w-0">

                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-gray-900">
                            {doc.document_name}
                          </p>
                          {doc.document_type && (
                            <span className="shrink-0 px-2 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-[#110195] border border-blue-100">
                              {doc.document_type}
                            </span>
                          )}
                          {doc.is_verified && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3 text-emerald-600" />
                              Vérifié
                            </span>
                          )}
                        </div>

                        <p className="mt-0.5 text-xs text-gray-500 flex items-center gap-2">
                          <span>
                            {doc.file_size ? `${(doc.file_size / (1024 * 1024)).toFixed(2)} MB` : 'Document employé'}
                          </span>
                          {doc.created_at && (
                            <>
                              <span>•</span>
                              <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                            </>
                          )}
                        </p>

                      </div>

                    </div>

                    <div className="flex shrink-0 items-center gap-2 print:hidden">

                      {/* Regarder / Visualiser */}
                      <button
                        type="button"
                        onClick={() => handleViewDoc(doc)}
                        disabled={docActionLoadingId === `view-${doc.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold shadow-sm transition-all hover:bg-blue-50 active:scale-95 disabled:opacity-50 cursor-pointer"
                        style={{
                          borderColor: `${BLUE}40`,
                          color: BLUE
                        }}
                        title={isEn ? "View document" : "Regarder le document"}
                      >
                        {docActionLoadingId === `view-${doc.id}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        <span>{isEn ? 'View' : 'Regarder'}</span>
                      </button>

                      {/* Télécharger */}
                      <button
                        type="button"
                        onClick={() => handleDownloadDoc(doc)}
                        disabled={docActionLoadingId === `download-${doc.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold shadow-sm transition-all hover:bg-amber-50 active:scale-95 disabled:opacity-50 cursor-pointer"
                        style={{
                          borderColor: `${ORANGE}60`,
                          color: '#b45309'
                        }}
                        title={isEn ? "Download document" : "Télécharger le document"}
                      >
                        {docActionLoadingId === `download-${doc.id}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        <span>{isEn ? 'Download' : 'Télécharger'}</span>
                      </button>

                      {/* Ouvrir dans un nouvel onglet */}
                      <button
                        type="button"
                        onClick={async () => {
                          const u = await getDocResolvedUrl(doc);
                          if (u) window.open(u, '_blank', 'noopener,noreferrer');
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border bg-white text-gray-500 shadow-sm transition-all hover:bg-gray-100 hover:text-gray-900 active:scale-95 cursor-pointer"
                        title={isEn ? "Open in new tab" : "Ouvrir dans un nouvel onglet"}
                        aria-label={isEn ? "Open in new tab" : "Ouvrir dans un nouvel onglet"}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>

                    </div>

                  </div>

                ))}

              </div>
            )}

          </section>
          
          {/* =======================================================
              NOTES
          ======================================================== */}
          
          {user.notes && (
            <section className="mb-8">
              <SectionHeader
                icon={<FileText className="h-4 w-4" />}
                title={isEn ? "Internal Notes" : "Notes Internes"}
                description={isEn ? "Administrative notes for this employee" : "Observations RH confidentielles"}
              />
              
              <div 
                className="border p-5 rounded-md"
                style={{ borderColor: `${BLUE}20`, backgroundColor: `${BLUE}03` }}
              >
                <span className="block whitespace-pre-wrap text-sm italic font-medium leading-6 text-gray-700">
                  {user.notes || (isEn ? 'No internal notes recorded for this employee.' : 'Aucune note interne enregistrée pour cet agent.')}
                </span>
              </div>
            </section>
          )}

          {/* =======================================================
              FOOTER
          ======================================================== */}

          <div
            className="mt-10 border-t-2 pt-5"
            style={{ borderColor: BLUE }}
          >

            <div className="flex flex-col gap-3 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between">

              <div className="flex items-center gap-2">

                <ShieldCheck
                  className="h-4 w-4"
                  style={{ color: BLUE }}
                />

                <span>
                  Confidential Employee Record
                </span>

              </div>

              <div className="flex items-center gap-2">

                <span>
                  Oversea Staffing Solution
                </span>

                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: ORANGE }}
                />

                <span>
                  Human Resources
                </span>

              </div>

            </div>

          </div>

        </div>

      </div>

      {/* =======================================================
          DOCUMENT PREVIEW LIGHTBOX MODAL
      ======================================================== */}
      {previewDoc && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 print:hidden">
          <div className="flex flex-col bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-4xl h-[85vh] overflow-hidden border border-gray-200 dark:border-gray-800 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/60">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#110195]/10 text-[#110195] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                    {previewDoc.name}
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    Aperçu du document
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  download={previewDoc.name}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#FC9905] hover:bg-[#e68a00] transition-colors shadow-sm cursor-pointer"
                  title="Télécharger"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger</span>
                </a>
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                  title="Ouvrir dans un nouvel onglet"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                  title="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content Preview */}
            <div className="flex-1 bg-gray-100 dark:bg-gray-950 p-2 overflow-auto flex items-center justify-center">
              {previewDoc.isImage ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.name}
                  className="max-h-full max-w-full object-contain rounded shadow-md"
                />
              ) : previewDoc.isPdf ? (
                <iframe
                  src={`${previewDoc.url}#toolbar=1&navpanes=0`}
                  title={previewDoc.name}
                  className="w-full h-full rounded border-0 bg-white"
                />
              ) : (
                <div className="text-center p-8 bg-white dark:bg-gray-900 rounded-xl shadow-sm max-w-md">
                  <FileText className="w-12 h-12 text-[#110195] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
                    {previewDoc.name}
                  </p>
                  <p className="text-xs text-gray-500 mb-4">
                    Ce type de document ne peut pas être prévisualisé directement dans le navigateur.
                  </p>
                  <a
                    href={previewDoc.url}
                    download={previewDoc.name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#FC9905] hover:bg-[#e68a00] transition-colors shadow"
                  >
                    <Download className="w-4 h-4" />
                    Télécharger pour le lire
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Download PDF Section Selection Modal */}
      {isDownloadPdfModalOpen && (
        <DownloadPdfModal
          isOpen={isDownloadPdfModalOpen}
          onClose={() => setIsDownloadPdfModalOpen(false)}
          user={user}
          prefetchedDocuments={documents}
          prefetchedProjects={sortedProjects}
          defaultLanguage={lang}
        />
      )}

      {/* Project Details Modal */}
      {selectedProjectForDetail && (
        <ProjectDetailsModal
          isOpen={Boolean(selectedProjectForDetail)}
          onClose={() => setSelectedProjectForDetail(null)}
          project={selectedProjectForDetail}
          employee={user}
        />
      )}

      {/* Photo Lightbox Modal */}
      <PhotoLightboxModal
        isOpen={isPhotoLightboxOpen}
        onClose={() => setIsPhotoLightboxOpen(false)}
        imageUrl={lightboxImage || user.photo_url}
        title={lightboxTitle || `${user.first_name || ''} ${user.last_name || ''} - Photo`}
        downloadFileName={lightboxFileName || `Photo_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`}
      />

      {/* Choice Modal for Downloading Photos (shown ONLY when both Photo 1 and Photo 2 exist) */}
      {isPhotoDownloadModalOpen && hasBothPhotos && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 animate-in zoom-in-95 duration-150 space-y-5">
            <div className="flex items-center justify-between border-b pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#110195]/10 flex items-center justify-center text-[#110195]">
                  <Camera className="w-5 h-5 text-[#FC9905]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#110195]">Télécharger Photo</h3>
                  <p className="text-xs text-gray-500">Choisissez la photo à télécharger</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPhotoDownloadModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Photo 1 option */}
              <button
                type="button"
                onClick={async () => {
                  if (user.photo_url) {
                    await handleDownloadSinglePhoto(
                      user.photo_url,
                      `Photo1_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
                      'photo1'
                    );
                    setIsPhotoDownloadModalOpen(false);
                  }
                }}
                className="w-full p-3.5 rounded-2xl border border-gray-200 hover:border-[#110195] hover:bg-blue-50/50 transition-all flex items-center gap-3.5 text-left group cursor-pointer"
              >
                <img
                  src={user.photo_url!}
                  alt="Photo 1"
                  className="w-12 h-12 rounded-xl object-cover border border-gray-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 group-hover:text-[#110195]">
                    Photo Principale (Photo 1)
                  </p>
                  <p className="text-xs text-gray-500">Photo de profil / portrait officiel</p>
                </div>
                <Download className="w-4 h-4 text-[#FC9905] shrink-0" />
              </button>

              {/* Photo 2 option */}
              <button
                type="button"
                onClick={async () => {
                  if (user.photo_2_url) {
                    await handleDownloadSinglePhoto(
                      user.photo_2_url,
                      `Photo2_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
                      'photo2'
                    );
                    setIsPhotoDownloadModalOpen(false);
                  }
                }}
                className="w-full p-3.5 rounded-2xl border border-gray-200 hover:border-[#FC9905] hover:bg-amber-50/50 transition-all flex items-center gap-3.5 text-left group cursor-pointer"
              >
                <img
                  src={user.photo_2_url!}
                  alt="Photo 2"
                  className="w-12 h-12 rounded-xl object-cover border border-gray-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 group-hover:text-[#FC9905]">
                    Deuxième Photo (Photo 2)
                  </p>
                  <p className="text-xs text-gray-500">Photo complémentaire / secondaire</p>
                </div>
                <Download className="w-4 h-4 text-[#FC9905] shrink-0" />
              </button>
            </div>

            <div className="pt-2 flex gap-2.5">
              <button
                type="button"
                onClick={() => setIsPhotoDownloadModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (user.photo_url) {
                    await handleDownloadSinglePhoto(
                      user.photo_url,
                      `Photo1_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
                      'photo1'
                    );
                  }
                  if (user.photo_2_url) {
                    setTimeout(async () => {
                      await handleDownloadSinglePhoto(
                        user.photo_2_url!,
                        `Photo2_${user.first_name || 'employe'}_${user.last_name || ''}.jpg`,
                        'photo2'
                      );
                    }, 400);
                  }
                  setIsPhotoDownloadModalOpen(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#110195] hover:bg-indigo-900 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#FC9905]" />
                <span>Télécharger les 2</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>,
    document.body
  );
}
