import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Briefcase,
  Building2,
  User,
  Calendar,
  Clock,
  Globe,
  Laptop,
  MessageSquare,
  Printer,
  Download,
  Edit2,
  CircleCheck,
  CircleX,
  Users,
  Sun,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Project } from '../../services/projectService';
import { UserInformation, UserProject } from '../../types/userInformation';
import {
  getProjectStatus,
  getProjectStatusLabel,
  extractReplacementList,
  getCurrentAgent,
  getScheduleType,
  getActiveSchedule,
} from '../../utils/projectStatus';
import { useLanguage } from '../../LanguageContext';

interface ProjectDetailsModalProps {
  project: Project | UserProject | null;
  onClose: () => void;
  onEdit?: (project: Project) => void;
  isOpen?: boolean;
  employee?: UserInformation;
  onOpenEmployee?: (employeeId: string) => void;
  resolveEmployeeId?: (projectId: string, name: string, preferredRole?: 'agent' | 'replacement') => string | undefined;
}

const BLUE = '#110195';
const ORANGE = '#FC9905';

export function ProjectDetailsModal({
  project,
  onClose,
  onEdit,
  isOpen = true,
  employee,
  onOpenEmployee,
  resolveEmployeeId,
}: ProjectDetailsModalProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  useEffect(() => {
    if (!project || !isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [project, isOpen, onClose]);

  if (!project || !isOpen) return null;

  const rawProj = project as any;
  const normalizedProject: Project = {
    id: rawProj.id || '',
    companyName: rawProj.companyName || rawProj.company_name || rawProj.project_name || '',
    clientAccount: rawProj.clientAccount || rawProj.client_account || rawProj.username || rawProj.user_name_on_project || rawProj.user_name || '',
    clientRole: rawProj.clientRole || rawProj.role_on_project || '',
    agentName:
      rawProj.agentName ||
      rawProj.agent_name ||
      (employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : ''),
    scheduleType: rawProj.scheduleType || rawProj.schedule_type || 'Production',
    productionSchedule: rawProj.productionSchedule || rawProj.production_schedule || rawProj.schedule || '',
    trainingSchedule: rawProj.trainingSchedule || rawProj.training_schedule || '',
    workSchedule: rawProj.workSchedule || rawProj.work_schedule || rawProj.schedule || '',
    dayOff: rawProj.dayOff || rawProj.day_off || '',
    weeklyHours:
      rawProj.weeklyHours !== undefined && rawProj.weeklyHours !== null
        ? String(rawProj.weeklyHours)
        : rawProj.weekly_hours !== undefined && rawProj.weekly_hours !== null
        ? String(rawProj.weekly_hours)
        : '',
    employmentType: rawProj.employmentType || rawProj.employment_type || rawProj.contract_type || '',
    employmentStatus: rawProj.employmentStatus || rawProj.employment_status || rawProj.status || 'Active',
    startDate: rawProj.startDate || rawProj.start_date || '',
    endDate: rawProj.endDate || rawProj.end_date || '',
    idCreatedBy: rawProj.idCreatedBy || rawProj.id_created_by || rawProj.created_by || '',
    trainingDuration: rawProj.trainingDuration || rawProj.training_duration || '',
    isReplacement: rawProj.isReplacement || rawProj.is_replacement || 'No',
    replacementName: rawProj.replacementName || rawProj.replacement_name || '',
    remplacantName: rawProj.remplacantName || rawProj.remplacant_name || '',
    replacementNames: rawProj.replacementNames || rawProj.replacement_names || [],
    languages: Array.isArray(rawProj.languages) ? rawProj.languages : [],
    shiftType: rawProj.shiftType || rawProj.shift_type || '',
    comments: rawProj.comments || rawProj.notes || rawProj.client_feedback || '',
    equipmentProvided: rawProj.equipmentProvided || rawProj.equipment_provided || 'N/A',
    equipmentStatus: rawProj.equipmentStatus || rawProj.equipment_status || 'N/A',
    equipmentCondition: rawProj.equipmentCondition || rawProj.equipment_condition || 'N/A',
    isActive:
      typeof rawProj.isActive === 'boolean'
        ? rawProj.isActive
        : rawProj.status
        ? String(rawProj.status).toLowerCase() === 'active'
        : true,
  };

  const status = getProjectStatus(normalizedProject);
  const statusLabel = getProjectStatusLabel(status, isFr);
  const currentAgent = getCurrentAgent(normalizedProject) || normalizedProject.agentName || 'N/A';
  const scheduleType = getScheduleType(normalizedProject);
  const activeSchedule = getActiveSchedule(normalizedProject);
  const replacementList = extractReplacementList(normalizedProject);
  const isReplacement =
    normalizedProject.isReplacement === 'Yes' ||
    normalizedProject.isReplacement === 'Oui' ||
    replacementList.length > 0;

  const dayOffFormatted = Array.isArray(normalizedProject.dayOff)
    ? normalizedProject.dayOff.join(', ')
    : normalizedProject.dayOff || 'N/A';

  const languagesFormatted =
    Array.isArray(normalizedProject.languages) && normalizedProject.languages.length > 0
      ? normalizedProject.languages.join(', ')
      : 'N/A';

  const displayValue = (value?: string | number | null, fallback = 'N/A') => {
    if (value === undefined || value === null || String(value).trim() === '') {
      return fallback;
    }
    return String(value);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadProjectPdf = async () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    let headerImgData: string | null = null;
    try {
      headerImgData = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0);
              resolve(canvas.toDataURL('image/png'));
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = '/header.png';
      });
    } catch {
      headerImgData = null;
    }

    let headerRatio = 109 / 806;
    if (headerImgData) {
      try {
        const props = doc.getImageProperties(headerImgData);
        if (props && props.width > 0 && props.height > 0) {
          headerRatio = props.height / props.width;
        }
      } catch {
        // default ratio
      }
    }

    const marginX = 14;
    const topY = 6;
    const bannerWidth = pageWidth - marginX * 2;
    const bannerHeight = bannerWidth * headerRatio;

    const drawHeader = (): number => {
      if (headerImgData) {
        doc.addImage(headerImgData, 'PNG', marginX, topY, bannerWidth, bannerHeight);
        const barY = topY + bannerHeight + 1.2;
        const blueW = bannerWidth * 0.65;
        doc.setFillColor(17, 1, 149);
        doc.rect(marginX, barY, blueW, 1.2, 'F');
        doc.setFillColor(252, 153, 5);
        doc.rect(marginX + blueW, barY, bannerWidth - blueW, 1.2, 'F');
        return barY + 1.2;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(17, 1, 149);
      doc.text('OVERSEA STAFFING SOLUTIONS', marginX, 15);
      return 22;
    };

    const bannerBottom = drawHeader();
    let currentY = bannerBottom + 7;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(17, 1, 149);
    doc.text(
      isFr ? 'FICHE DE PROJET & ASSIGNATION' : 'PROJECT & ASSIGNMENT RECORD',
      marginX,
      currentY
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(
      `${isFr ? 'Généré le' : 'Generated'}: ${new Date().toLocaleDateString()}`,
      pageWidth - marginX,
      currentY,
      { align: 'right' }
    );

    currentY += 6;

    const sections = [
      {
        title: isFr ? '1. Informations Générales & Entreprise' : '1. Company & Assignment Overview',
        rows: [
          [isFr ? 'Statut du Projet' : 'Project Status', statusLabel],
          [isFr ? 'Entreprise (Company)' : 'Company Name', displayValue(normalizedProject.companyName)],
          [isFr ? 'Compte / Username' : 'Username / Client Account', displayValue(normalizedProject.clientAccount)],
          [isFr ? 'Rôle (Role)' : 'Client Role', displayValue(normalizedProject.clientRole)],
          [isFr ? 'Agent Actuel' : 'Current Agent', displayValue(currentAgent)],
          [isFr ? 'Agent Initial' : 'Original Agent', displayValue(normalizedProject.agentName)],
          [isFr ? 'Remplacement' : 'Is Replacement', isReplacement ? (isFr ? 'Oui' : 'Yes') : (isFr ? 'Non' : 'No')],
          [
            isFr ? 'Agent(s) de Remplacement' : 'Replacement Agent(s)',
            replacementList.length > 0 ? replacementList.join(', ') : 'N/A',
          ],
          [isFr ? 'Langues' : 'Languages', languagesFormatted],
        ],
      },
      {
        title: isFr ? '2. Horaire & Organisation du Travail' : '2. Schedule & Working Hours',
        rows: [
          [
            isFr ? 'Type d’horaire actif' : 'Active Schedule Type',
            scheduleType === 'Training' ? (isFr ? 'Formation (Training)' : 'Training') : 'Production',
          ],
          [isFr ? 'Horaire Actif' : 'Active Schedule', displayValue(activeSchedule)],
          [isFr ? 'Horaire de Production' : 'Production Schedule', displayValue(normalizedProject.productionSchedule)],
          [isFr ? 'Horaire de Formation' : 'Training Schedule', displayValue(normalizedProject.trainingSchedule)],
          [isFr ? 'Durée de Formation' : 'Training Duration', displayValue(normalizedProject.trainingDuration)],
          [isFr ? 'Quart de Travail (Shift)' : 'Shift Type', displayValue(normalizedProject.shiftType)],
          [isFr ? 'Jours de Repos (Day Off)' : 'Day Off', dayOffFormatted],
          [isFr ? 'Heures / Semaine' : 'Weekly Hours', displayValue(normalizedProject.weeklyHours)],
        ],
      },
      {
        title: isFr ? '3. Contrat, Dates & Équipement' : '3. Employment, Dates & Equipment',
        rows: [
          [isFr ? 'Type d’emploi' : 'Employment Type', displayValue(normalizedProject.employmentType)],
          [isFr ? 'Statut d’emploi' : 'Employment Status', displayValue(normalizedProject.employmentStatus)],
          [isFr ? 'Date de Début' : 'Start Date', displayValue(normalizedProject.startDate)],
          [isFr ? 'Date de Fin' : 'End Date', displayValue(normalizedProject.endDate)],
          [isFr ? 'Équipement Fourni' : 'Equipment Provided', displayValue(normalizedProject.equipmentProvided)],
          [isFr ? 'Statut Équipement' : 'Equipment Status', displayValue(normalizedProject.equipmentStatus)],
          [isFr ? 'État Équipement' : 'Equipment Condition', displayValue(normalizedProject.equipmentCondition)],
          [isFr ? 'Créé par (ID)' : 'ID Created By', displayValue(normalizedProject.idCreatedBy)],
          [isFr ? 'Commentaires' : 'Comments', displayValue(normalizedProject.comments)],
        ],
      },
    ];

    sections.forEach((sec) => {
      autoTable(doc, {
        startY: currentY,
        head: [[sec.title, '']],
        body: sec.rows,
        theme: 'striped',
        margin: { top: Math.ceil(bannerBottom + 6), left: marginX, right: marginX, bottom: 15 },
        headStyles: {
          fillColor: [17, 1, 149],
          textColor: [255, 255, 255],
          fontSize: 9,
          fontStyle: 'bold',
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [51, 65, 85],
        },
        columnStyles: {
          0: { cellWidth: 65, fontStyle: 'bold' },
          1: { cellWidth: 'auto' },
        },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) {
            drawHeader();
          }
        },
      });
      // @ts-expect-error - jspdf-autotable extension
      currentY = doc.lastAutoTable.finalY + 6;
    });

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text(
        `Oversea Staffing Solutions — Page ${i} / ${totalPages}`,
        pageWidth / 2,
        pageHeight - 7,
        { align: 'center' }
      );
    }

    const safeCompany = (normalizedProject.companyName || 'Project').replace(/[^a-zA-Z0-9]/g, '_');
    const safeAgent = (currentAgent || 'Agent').replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Projet_${safeCompany}_${safeAgent}.pdf`);
  };

  const SectionHeader = ({
    icon,
    title,
    description,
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

        <p className="text-xs text-gray-500">{description}</p>
      </div>
    </div>
  );

  const statusBadgeStyle =
    status === 'Active'
      ? {
          borderColor: '#10b981',
          backgroundColor: '#ecfdf5',
          color: '#047857',
        }
      : status === 'Upcoming'
      ? {
          borderColor: '#eab308',
          backgroundColor: '#fefce8',
          color: '#854d0e',
        }
      : {
          borderColor: '#ef4444',
          backgroundColor: '#fef2f2',
          color: '#b91c1c',
        };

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
              <Briefcase className="h-4 w-4" />
            </div>

            <div>
              <p
                className="text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: BLUE }}
              >
                {isFr ? 'Fiche Projet' : 'Project Record'}
              </p>

              <p className="mt-0.5 text-sm font-medium text-gray-900">
                {displayValue(normalizedProject.companyName)} — {displayValue(currentAgent)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(normalizedProject);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold transition-all hover:bg-gray-50 text-[#110195] cursor-pointer"
                style={{ borderColor: `${BLUE}45` }}
                title={isFr ? 'Modifier ce projet' : 'Edit project'}
              >
                <Edit2 className="h-4 w-4 text-[#FC9905]" />
                <span className="hidden sm:inline">
                  {isFr ? 'Modifier' : 'Edit'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadProjectPdf}
              className="inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold transition-all hover:bg-gray-50 text-[#110195] cursor-pointer"
              style={{ borderColor: `${BLUE}45` }}
              title={isFr ? 'Télécharger PDF' : 'Download PDF'}
            >
              <Download className="h-4 w-4 text-[#FC9905]" />
              <span className="hidden sm:inline">
                {isFr ? 'Télécharger PDF' : 'Download PDF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-3 text-sm font-semibold transition-all hover:bg-gray-50 cursor-pointer"
              style={{
                borderColor: `${BLUE}45`,
                color: BLUE,
              }}
              title={isFr ? 'Imprimer' : 'Print'}
            >
              <Printer className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border bg-white transition-all hover:bg-gray-100 cursor-pointer"
              style={{
                borderColor: `${BLUE}45`,
                color: BLUE,
              }}
              title={isFr ? 'Fermer' : 'Close'}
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
          id="project-print-content"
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
                  {isFr
                    ? 'Fiche de Projet & Assignation'
                    : 'Project & Assignment Record'}
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                  {isFr ? 'Généré le' : 'Generated'}: {new Date().toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {normalizedProject.employmentType && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-bold uppercase tracking-wider"
                    style={{
                      borderColor: `${BLUE}40`,
                      backgroundColor: `${BLUE}08`,
                      color: BLUE,
                    }}
                  >
                    <Briefcase className="h-3.5 w-3.5 text-[#FC9905]" />
                    {normalizedProject.employmentType}
                  </span>
                )}

                <span
                  className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-bold uppercase tracking-wider"
                  style={statusBadgeStyle}
                >
                  {status === 'Active' ? (
                    <CircleCheck className="h-4 w-4 text-emerald-600" />
                  ) : status === 'Upcoming' ? (
                    <CircleCheck className="h-4 w-4 text-yellow-600" />
                  ) : (
                    <CircleX className="h-4 w-4 text-red-600" />
                  )}
                  Status: {statusLabel}
                </span>
              </div>
            </div>
          </div>

          {/* =======================================================
              PROJECT SUMMARY BANNER (LIKE EMPLOYEE PROFILE)
          ======================================================== */}
          <section
            className="mb-10 overflow-hidden border bg-white"
            style={{ borderColor: `${BLUE}30` }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr]">
              {/* Left Emblem Column */}
              <div
                className="flex flex-col items-center justify-center gap-3 border-b p-6 lg:border-b-0 lg:border-r text-center"
                style={{
                  backgroundColor: `${BLUE}06`,
                  borderColor: `${BLUE}20`,
                }}
              >
                <div
                  className="flex h-24 w-24 items-center justify-center rounded-2xl border-2 bg-white shadow-sm"
                  style={{ borderColor: ORANGE }}
                >
                  <Building2 className="h-12 w-12" style={{ color: BLUE }} />
                </div>
                <div>
                  <span
                    className="block text-[10px] font-bold uppercase tracking-widest"
                    style={{ color: ORANGE }}
                  >
                    {isFr ? 'Statut Contrat' : 'Employment Status'}
                  </span>
                  <span className="mt-0.5 inline-block text-xs font-extrabold uppercase text-gray-800">
                    {displayValue(normalizedProject.employmentStatus)}
                  </span>
                </div>
              </div>

              {/* Right Main Identity Details */}
              <div className="p-6">
                <div
                  className="mb-5 border-b pb-4"
                  style={{ borderColor: `${BLUE}18` }}
                >
                  <span
                    className="text-[11px] font-bold uppercase tracking-widest"
                    style={{ color: ORANGE }}
                  >
                    {isFr ? 'Entreprise Cliente' : 'Client Company'}
                  </span>
                  <h2
                    className="font-serif text-2xl font-bold"
                    style={{ color: BLUE }}
                  >
                    {displayValue(normalizedProject.companyName)}
                  </h2>

                  <p className="mt-1 text-sm text-gray-600">
                    {isFr ? 'Compte / Username :' : 'Client Account / Username:'}{' '}
                    <span className="font-semibold text-gray-900">
                      {displayValue(normalizedProject.clientAccount)}
                    </span>
                    {normalizedProject.clientRole ? (
                      <>
                        {' '}
                        • {isFr ? 'Rôle :' : 'Role:'}{' '}
                        <span className="font-semibold text-gray-900">
                          {normalizedProject.clientRole}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>

                {/* Key Info Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="flex gap-3">
                    <User
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: BLUE }}
                    />
                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        {isFr ? 'Agent Assigné' : 'Assigned Agent'}
                      </span>
                      {(() => {
                        const resolvedId =
                          onOpenEmployee && currentAgent && currentAgent !== 'N/A'
                            ? (resolveEmployeeId
                                ? resolveEmployeeId(
                                    normalizedProject.id,
                                    currentAgent,
                                    replacementList.length > 0 ? 'replacement' : 'agent'
                                  )
                                : rawProj.agent_id || rawProj.agentId)
                            : undefined;
                        if (resolvedId && onOpenEmployee) {
                          return (
                            <button
                              type="button"
                              onClick={() => onOpenEmployee(resolvedId)}
                              className="break-words text-left text-sm font-bold text-[#110195] hover:text-[#FC9905] hover:underline cursor-pointer"
                              title={isFr ? 'Voir la fiche employé' : 'View employee profile'}
                            >
                              {displayValue(currentAgent)}
                            </button>
                          );
                        }
                        return (
                          <span className="break-words text-sm font-bold text-gray-900">
                            {displayValue(currentAgent)}
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Clock
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: ORANGE }}
                    />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        {isFr ? 'Horaire Actif' : 'Active Schedule'}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {activeSchedule
                          ? `[${
                              scheduleType === 'Training'
                                ? isFr
                                  ? 'Formation'
                                  : 'Training'
                                : 'Production'
                            }] ${activeSchedule}`
                          : 'N/A'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Calendar
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: BLUE }}
                    />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        {isFr ? 'Jours de Repos' : 'Day Off'}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {dayOffFormatted}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Sun
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: ORANGE }}
                    />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        {isFr ? 'Quart de Travail' : 'Shift Type'}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {displayValue(normalizedProject.shiftType)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Globe
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: BLUE }}
                    />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        {isFr ? 'Langues' : 'Languages'}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {languagesFormatted}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Users
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: ORANGE }}
                    />
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                        {isFr ? 'Remplacement' : 'Replacement'}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {isReplacement ? (
                          replacementList.length > 0 ? (
                            <>
                              {isFr ? 'Oui' : 'Yes'} (
                              {replacementList.map((rep, rIdx) => {
                                const repId =
                                  onOpenEmployee && resolveEmployeeId
                                    ? resolveEmployeeId(normalizedProject.id, rep, 'replacement')
                                    : undefined;
                                return (
                                  <React.Fragment key={rIdx}>
                                    {rIdx > 0 && ', '}
                                    {repId && onOpenEmployee ? (
                                      <button
                                        type="button"
                                        onClick={() => onOpenEmployee(repId)}
                                        className="font-semibold text-[#110195] hover:text-[#FC9905] hover:underline cursor-pointer"
                                        title={isFr ? 'Voir la fiche employé' : 'View employee profile'}
                                      >
                                        {rep}
                                      </button>
                                    ) : (
                                      <span>{rep}</span>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                              )
                            </>
                          ) : isFr ? (
                            'Oui'
                          ) : (
                            'Yes'
                          )
                        ) : isFr ? (
                          'Non'
                        ) : (
                          'No'
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* =======================================================
              SECTION 1: SCHEDULE & WORKING HOURS
          ======================================================== */}
          <section className="mb-8">
            <SectionHeader
              icon={<Clock className="h-4 w-4" />}
              title={
                isFr
                  ? 'Horaire & Organisation du Travail'
                  : 'Schedule & Working Hours'
              }
              description={
                isFr
                  ? 'Détails des plannings de production, formation et heures hebdomadaires'
                  : 'Production schedule, training schedule, shift and weekly hours'
              }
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
                  {isFr ? 'Type d’Horaire Actif' : 'Active Schedule Mode'}
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {scheduleType === 'Training'
                    ? isFr
                      ? 'Formation (Training)'
                      : 'Training'
                    : 'Production'}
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
                  {isFr ? 'Heures par Semaine' : 'Weekly Hours'}
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {displayValue(normalizedProject.weeklyHours)}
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
                  {isFr ? 'Horaire de Production' : 'Production Schedule'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(
                    normalizedProject.productionSchedule ||
                      (scheduleType === 'Production' ? normalizedProject.workSchedule : '')
                  )}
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
                  {isFr ? 'Horaire de Formation' : 'Training Schedule'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(
                    normalizedProject.trainingSchedule ||
                      (scheduleType === 'Training' ? normalizedProject.workSchedule : '')
                  )}
                </span>
              </div>

              <div
                className="border-b p-4 sm:border-b-0 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isFr ? 'Jours de Repos (Day Off)' : 'Day Off'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {dayOffFormatted}
                </span>
              </div>

              <div className="p-4">
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isFr ? 'Durée de Formation' : 'Training Duration'}
                </span>
                <div className="flex items-center gap-2">
                  <GraduationCap
                    className="h-4 w-4 shrink-0"
                    style={{ color: BLUE }}
                  />
                  <span className="text-sm font-medium text-gray-900">
                    {displayValue(normalizedProject.trainingDuration)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* =======================================================
              SECTION 2: EMPLOYMENT, TIMELINE & REPLACEMENT
          ======================================================== */}
          <section className="mb-8">
            <SectionHeader
              icon={<Calendar className="h-4 w-4" />}
              title={
                isFr
                  ? 'Contrat, Période & Assignation'
                  : 'Employment, Timeline & Assignment'
              }
              description={
                isFr
                  ? 'Dates de début et de fin, statut d’emploi et historique de remplacement'
                  : 'Start and end dates, contract type, and replacement details'
              }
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
                  {isFr ? 'Date de Début (Start Date)' : 'Start Date'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(normalizedProject.startDate)}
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
                  {isFr ? 'Date de Fin (End Date)' : 'End Date'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(normalizedProject.endDate)}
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
                  {isFr ? 'Type de Contrat' : 'Employment Type'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(normalizedProject.employmentType)}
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
                  {isFr ? 'Statut d’Emploi' : 'Employment Status'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(normalizedProject.employmentStatus)}
                </span>
              </div>

              <div
                className="border-b p-4 sm:border-b-0 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isFr ? 'Agent Initial vs Remplaçant(s)' : 'Original Agent & Replacement Chain'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {(() => {
                    const initId =
                      onOpenEmployee && normalizedProject.agentName
                        ? (resolveEmployeeId
                            ? resolveEmployeeId(normalizedProject.id, normalizedProject.agentName, 'agent')
                            : rawProj.agent_id || rawProj.agentId)
                        : undefined;
                    return initId && onOpenEmployee ? (
                      <button
                        type="button"
                        onClick={() => onOpenEmployee(initId)}
                        className="font-semibold text-[#110195] hover:text-[#FC9905] hover:underline cursor-pointer"
                        title={isFr ? 'Voir la fiche employé' : 'View employee profile'}
                      >
                        {displayValue(normalizedProject.agentName)}
                      </button>
                    ) : (
                      displayValue(normalizedProject.agentName)
                    );
                  })()}
                  {replacementList.map((rep, rIdx) => {
                    const repId =
                      onOpenEmployee && resolveEmployeeId
                        ? resolveEmployeeId(normalizedProject.id, rep, 'replacement')
                        : undefined;
                    return (
                      <React.Fragment key={rIdx}>
                        {' → '}
                        {repId && onOpenEmployee ? (
                          <button
                            type="button"
                            onClick={() => onOpenEmployee(repId)}
                            className="font-semibold text-[#110195] hover:text-[#FC9905] hover:underline cursor-pointer"
                            title={isFr ? 'Voir la fiche employé' : 'View employee profile'}
                          >
                            {rep}
                          </button>
                        ) : (
                          <span>{rep}</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </span>
              </div>

              <div className="p-4">
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isFr ? 'Créé par (ID Created By)' : 'ID Created By'}
                </span>
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0"
                    style={{ color: BLUE }}
                  />
                  <span className="text-sm font-medium text-gray-900">
                    {displayValue(normalizedProject.idCreatedBy)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* =======================================================
              SECTION 3: EQUIPMENT & LOGISTICS
          ======================================================== */}
          <section className="mb-8">
            <SectionHeader
              icon={<Laptop className="h-4 w-4" />}
              title={
                isFr ? 'Équipement & Matériel' : 'Equipment & Logistics'
              }
              description={
                isFr
                  ? 'Attribution, statut et état du matériel informatique'
                  : 'Hardware provision, status and condition'
              }
            />

            <div
              className="grid grid-cols-1 border sm:grid-cols-3"
              style={{ borderColor: `${BLUE}25` }}
            >
              <div
                className="border-b p-4 sm:border-b-0 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isFr ? 'Équipement Fourni' : 'Equipment Provided'}
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {displayValue(normalizedProject.equipmentProvided)}
                </span>
              </div>

              <div
                className="border-b p-4 sm:border-b-0 sm:border-r"
                style={{ borderColor: `${BLUE}18` }}
              >
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isFr ? 'Statut de l’Équipement' : 'Equipment Status'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(normalizedProject.equipmentStatus)}
                </span>
              </div>

              <div className="p-4">
                <span
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: ORANGE }}
                >
                  {isFr ? 'État de l’Équipement' : 'Equipment Condition'}
                </span>
                <span className="text-sm font-medium text-gray-900">
                  {displayValue(normalizedProject.equipmentCondition)}
                </span>
              </div>
            </div>
          </section>

          {/* =======================================================
              SECTION 4: COMMENTS & NOTES
          ======================================================== */}
          <section className="mb-4">
            <SectionHeader
              icon={<MessageSquare className="h-4 w-4" />}
              title={
                isFr
                  ? 'Commentaires & Observations'
                  : 'Comments & Notes'
              }
              description={
                isFr
                  ? 'Notes opérationnelles et remarques liées au projet'
                  : 'Operational notes and project remarks'
              }
            />

            <div
              className="border p-5 bg-gray-50/60"
              style={{ borderColor: `${BLUE}25` }}
            >
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
                {normalizedProject.comments && normalizedProject.comments.trim().length > 0
                  ? normalizedProject.comments
                  : isFr
                  ? 'Aucun commentaire enregistré pour ce projet.'
                  : 'No comments recorded for this project.'}
              </p>
            </div>
          </section>
        </div>

        {/* =========================================================
            FOOTER BAR
        ========================================================== */}
        <div
          className="sticky bottom-0 z-20 flex items-center justify-end gap-3 border-t bg-gray-50 px-6 py-4 print:hidden"
          style={{ borderColor: `${BLUE}20` }}
        >
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(normalizedProject);
              }}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 cursor-pointer"
              style={{ backgroundColor: ORANGE }}
            >
              <Edit2 className="h-4 w-4" />
              <span>{isFr ? 'Modifier le projet' : 'Edit Project'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 cursor-pointer"
            style={{ backgroundColor: BLUE }}
          >
            {isFr ? 'Fermer le dossier' : 'Close Record'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default ProjectDetailsModal;
