import React, { useState, useEffect } from 'react';
import { Agent } from '../../services/agentService';
import { DayAttendance, CellCorrectionDetails } from '../../types/attendance';
import { scheduleHistoryService } from '../../services/scheduleHistoryService';
import { extractTime } from '../../services/pointageService';
import { supabase } from '../../lib/supabase';
import { 
  User, Shield, LogIn, LogOut, Clock, Calendar, 
  Copy, Check, X, CheckCircle2, AlertCircle, AlertTriangle, Info, Sparkles,
  RotateCw, Send
} from 'lucide-react';

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  } catch {
    return dateStr;
  }
}

export interface ViewingAttendanceCellModal {
  agent: Agent;
  rowIdx: number;
  colIdx: number;
  colType: 'agent' | 'role' | 'in' | 'out' | 'total_hours';
  date?: Date;
  dateStr?: string;
  dayName?: string;
  dayData?: DayAttendance;
  isWorkingDay?: boolean;
  totalHoursFormatted?: string;
  totalMinutes?: number;
  isAbsent?: boolean;
  absenceReason?: string;
}

interface AttendanceCellModalProps {
  modalData: ViewingAttendanceCellModal | null;
  onClose: () => void;
}

const toMinutes = (timeStr: string): number => {
  const clean = timeStr.length >= 5 ? timeStr.substring(0, 5) : timeStr;
  const parts = clean.split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
};

export default function AttendanceCellModal({ modalData, onClose }: AttendanceCellModalProps) {
  if (!modalData) return null;

  return <AttendanceCellModalContent modalData={modalData} onClose={onClose} />;
}

function AttendanceCellModalContent({ 
  modalData, 
  onClose 
}: { 
  modalData: ViewingAttendanceCellModal; 
  onClose: () => void; 
}) {
  const [copied, setCopied] = useState(false);
  const [asyncCorrDetails, setAsyncCorrDetails] = useState<CellCorrectionDetails | null>(null);

  const { agent, colType, date, dateStr, dayName, dayData, isWorkingDay } = modalData;

  const formattedFullDate = date
    ? date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    : dateStr || '';

  const isCorrIn = colType === 'in' && !!dayData?.isCorrectionIn;
  const isCorrOut = colType === 'out' && !!dayData?.isCorrectionOut;
  const isCorr = isCorrIn || isCorrOut;
  const initialCorrDetails = isCorrIn ? dayData?.correctionInDetails : isCorrOut ? dayData?.correctionOutDetails : undefined;

  useEffect(() => {
    let isMounted = true;
    if (isCorr && (!initialCorrDetails || !initialCorrDetails.created_at)) {
      const fetchCorr = async () => {
        try {
          const typeMatch = isCorrIn ? ['IN', 'ENTREE', 'DEBUT'] : ['OUT', 'DEPART'];
          const { data: corrs } = await supabase
            .from('corrections')
            .select('*')
            .eq('agent_id', agent.id)
            .eq('date', dateStr)
            .eq('statut', 'APPROUVEE')
            .order('created_at', { ascending: false });

          if (!isMounted || !corrs || corrs.length === 0) return;
          const found = corrs.find((c: any) => typeMatch.includes((c.type || '').toUpperCase())) || corrs[0];

          let origTime: string | null = null;
          if (found.heure_originale) {
            origTime = extractTime(found.heure_originale);
          } else {
            const commentMatch = (found.commentaire_manager || found.commentaire_admin || '')
              .match(/\[Heure originale:\s*([^\]]+)\]/);

            if (commentMatch && commentMatch[1]) {
              origTime = commentMatch[1].trim() === '—' ? null : commentMatch[1].trim();
            } else {
              const { data: pt } = await supabase
                .from('pointages')
                .select('clock_in_time, clock_out_time')
                .eq('agent_id', agent.id)
                .eq('date', dateStr)
                .maybeSingle();

              if (pt) {
                const raw = isCorrIn ? pt.clock_in_time : pt.clock_out_time;
                origTime = raw ? extractTime(raw) : null;
              }
            }
          }

          if (isMounted) {
            setAsyncCorrDetails({
              created_at: found.created_at,
              heure_originale: origTime,
              heure_souhaitee: found.heure_souhaitee,
              motif: found.motif || found.raison
            });
          }
        } catch (e) {
          console.warn('Async fetch correction error:', e);
        }
      };
      fetchCorr();
    } else {
      setAsyncCorrDetails(null);
    }
    return () => { isMounted = false; };
  }, [isCorr, isCorrIn, agent?.id, dateStr, initialCorrDetails]);

  const activeCorrDetails = initialCorrDetails || asyncCorrDetails;

  // Get Column Icon & Title in English
  const getHeaderInfo = () => {
    switch (colType) {
      case 'agent':
        return {
          icon: <User className="w-5 h-5" />,
          title: "Agent Information",
          subtitle: `${agent.prenom} ${agent.nom}`,
          badge: 'Agent Info'
        };
      case 'role':
        return {
          icon: <Shield className="w-5 h-5" />,
          title: "Agent Role",
          subtitle: `${agent.prenom} ${agent.nom}`,
          badge: 'Role'
        };
      case 'in':
        return {
          icon: <LogIn className="w-5 h-5" />,
          title: `Check-In Record (IN)`,
          subtitle: `${dayName || ''} ${date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''} • ${agent.prenom} ${agent.nom}`,
          badge: 'Check-In'
        };
      case 'out':
        return {
          icon: <LogOut className="w-5 h-5" />,
          title: `Check-Out Record (OUT)`,
          subtitle: `${dayName || ''} ${date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''} • ${agent.prenom} ${agent.nom}`,
          badge: 'Check-Out'
        };
      case 'total_hours':
        return {
          icon: <Clock className="w-5 h-5" />,
          title: `Total Work Hours`,
          subtitle: `Weekly • ${agent.prenom} ${agent.nom}`,
          badge: 'Total Hours'
        };
    }
  };

  const header = getHeaderInfo();

  const isStaff = agent.role?.toLowerCase() === 'manager' || agent.role?.toLowerCase() === 'staff';
  const agentRole = isStaff ? 'Staff' : (agent.role || 'Agent');

  const eff = dateStr ? scheduleHistoryService.getEffectiveSchedule(agent, dateStr) : {
    heure_debut: agent.heure_debut || '08:00',
    heure_fin: agent.heure_fin || '17:00',
    jours_travailles: agent.jours_travailles || []
  };

  const effectiveStart = dayData?.targetStart || eff.heure_debut?.substring(0, 5) || agent.heure_debut?.substring(0, 5) || '08:00';
  const effectiveEnd = dayData?.targetEnd || eff.heure_fin?.substring(0, 5) || agent.heure_fin?.substring(0, 5) || '17:00';

  // Compute Value for copy
  const getCopyValue = (): string => {
    switch (colType) {
      case 'agent':
        return `${agent.prenom} ${agent.nom} (${agent.email}) - Role: ${agentRole}`;
      case 'role':
        return agentRole;
      case 'total_hours':
        return `Total Hours: ${modalData.totalHoursFormatted || '0h 00m'}`;
      case 'in': {
        const time = dayData?.clockInTime;
        if (!isWorkingDay) return 'Day Off (Non-working day)';
        if (!time) return 'No check-in record';
        return `Check-In: ${time.substring(0, 5)} (Scheduled: ${effectiveStart})`;
      }
      case 'out': {
        const time = dayData?.clockOutTime;
        if (!isWorkingDay) return 'Day Off (Non-working day)';
        if (!time) return 'No check-out record';
        return `Check-Out: ${time.substring(0, 5)} (Scheduled: ${effectiveEnd})`;
      }
    }
  };

  const handleCopy = () => {
    const val = getCopyValue();
    navigator.clipboard.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div 
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl w-full max-w-lg border border-gray-100 dark:border-gray-800 p-6 relative overflow-hidden text-left">
        {/* Top Accent line */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#110195] to-[#FC9905]" />

        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 mb-4 pt-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-[#FC9905] shrink-0">
              {header.icon}
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <span>{header.title}</span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-medium truncate max-w-[280px]">
                {header.subtitle}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Cell Content Display Card */}
        <div className="bg-amber-50/50 dark:bg-[#0B0F19] rounded-xl p-4 border border-amber-200/80 dark:border-amber-900/40 my-3">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-800 dark:text-amber-300 mb-2">
            <span>Selected Cell Details:</span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-200/60 dark:bg-amber-950 text-amber-900 dark:text-amber-200 uppercase tracking-wider font-mono font-bold">
              {header.badge}
            </span>
          </div>

          <div className="py-2">
            {/* 1. AGENT */}
            {colType === 'agent' && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#110195] text-white font-bold flex items-center justify-center text-base shadow-sm">
                    {agent.prenom[0]?.toUpperCase()}{agent.nom[0]?.toUpperCase()}
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-gray-900 dark:text-white">
                      {agent.prenom} {agent.nom}
                    </h4>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {agent.email}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-amber-200/50 dark:border-gray-800 text-xs">
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Status</span>
                    <span className={`inline-flex items-center gap-1 font-bold ${agent.actif ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'}`}>
                      <span className={`w-2 h-2 rounded-full ${agent.actif ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                      {agent.actif ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-semibold">Scheduled Shift</span>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      {agent.heure_debut?.substring(0, 5) || '08:00'} — {agent.heure_fin?.substring(0, 5) || '17:00'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 2. ROLE */}
            {colType === 'role' && (() => {
              const isStaff = agentRole.toLowerCase() === 'staff' || agentRole.toLowerCase() === 'manager';
              return (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1.5 rounded-lg text-sm font-bold border capitalize ${
                      isStaff
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                    }`}>
                      {agentRole}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    This user is assigned the <strong className="capitalize">{agentRole}</strong> role in the contact center.
                  </p>
                </div>
              );
            })()}

            {/* 3. IN (Check-In) */}
            {colType === 'in' && (() => {
              const time = dayData?.clockInTime;
              const cleanTime = time && time.length >= 5 ? time.substring(0, 5) : null;
              const targetTime = effectiveStart;
              const isCorr = dayData?.isCorrectionIn;

              if (!isWorkingDay) {
                return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400 font-bold text-base">—</span>
                      <span className="px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                        Day Off
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      This day is not configured as a working day for {agent.prenom} {agent.nom}.
                    </p>
                  </div>
                );
              }

              if (modalData.isAbsent) {
                return (
                  <div className="space-y-2.5 p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      <span className="text-base font-bold text-blue-700 dark:text-blue-300">
                        Statut : ABSENT
                      </span>
                    </div>
                    <p className="text-xs text-blue-900/80 dark:text-blue-200/80 leading-relaxed">
                      {modalData.absenceReason || `L'agent n'a enregistré aucun pointage pour cette journée de travail (Prévu : ${effectiveStart || '08:00'} - ${effectiveEnd || '17:00'}).`}
                    </p>
                  </div>
                );
              }

              if (!cleanTime) {
                return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-amber-500" />
                      <span className="text-base font-bold text-amber-600 dark:text-amber-400">
                        No Check-In Recorded
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Target shift start: <strong className="text-gray-700 dark:text-gray-300">{targetTime}</strong>. No check-in punch was logged for this date.
                    </p>
                  </div>
                );
              }

              const actualMin = toMinutes(cleanTime);
              const expectedMin = toMinutes(targetTime);
              const diff = actualMin - expectedMin;
              const isOnTime = diff <= 0;

              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl font-extrabold text-gray-900 dark:text-white font-mono">
                        {cleanTime}
                      </span>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                        isOnTime 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' 
                          : 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border border-red-200 dark:border-red-800'
                      }`}>
                        {isOnTime ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{diff === 0 ? "On Time" : `Early (${Math.abs(diff)} min)`}</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                            <span>Late (+{diff} min)</span>
                          </>
                        )}
                      </span>
                    </div>
                    {isCorr && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        Corrected (Approved)
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
                    <div>Date: <strong className="text-gray-700 dark:text-gray-300">{formattedFullDate}</strong></div>
                    <div>Target start time: <strong className="text-gray-700 dark:text-gray-300">{targetTime}</strong></div>
                  </div>

                  {isCorr && (
                    <div className="mt-3 p-3 bg-amber-50/80 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/60 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-200">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>Détails de la demande de correction</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-white/90 dark:bg-gray-900/60 p-2 rounded-lg border border-amber-200/60 dark:border-amber-800/40">
                          <span className="text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400 block mb-0.5">
                            Heure originale
                          </span>
                          <strong className="text-sm font-mono text-gray-800 dark:text-gray-200">
                            {activeCorrDetails?.heure_originale || '—'}
                          </strong>
                        </div>
                        <div className="bg-white/90 dark:bg-gray-900/60 p-2 rounded-lg border border-amber-200/60 dark:border-amber-800/40">
                          <span className="text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400 block mb-0.5">
                            Heure de la demande
                          </span>
                          <strong className="text-xs font-mono text-gray-800 dark:text-gray-200 block truncate" title={activeCorrDetails?.created_at}>
                            {formatDateTime(activeCorrDetails?.created_at)}
                          </strong>
                        </div>
                      </div>
                      {activeCorrDetails?.motif && (
                        <div className="text-[11px] text-gray-600 dark:text-gray-400 bg-white/60 dark:bg-gray-900/40 p-2 rounded-lg border border-amber-100 dark:border-amber-900/40">
                          <strong className="text-gray-700 dark:text-gray-300">Raison :</strong> {activeCorrDetails.motif}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 4. OUT (Check-Out) */}
            {colType === 'out' && (() => {
              const time = dayData?.clockOutTime;
              const cleanTime = time && time.length >= 5 ? time.substring(0, 5) : null;
              const targetTime = effectiveEnd;
              const isCorr = dayData?.isCorrectionOut;

              if (!isWorkingDay) {
                return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400 font-bold text-base">—</span>
                      <span className="px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                        Day Off
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      This day is not configured as a working day for {agent.prenom} {agent.nom}.
                    </p>
                  </div>
                );
              }

              if (!cleanTime) {
                return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-5 h-5 text-gray-400" />
                      <span className="text-base font-bold text-gray-600 dark:text-gray-300">
                        Not Clocked Out / In Progress
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Target shift end: <strong className="text-gray-700 dark:text-gray-300">{targetTime}</strong>. No check-out punch has been completed yet.
                    </p>
                  </div>
                );
              }

              const actualMin = toMinutes(cleanTime);
              const expectedMin = toMinutes(targetTime);
              const diff = actualMin - expectedMin;
              const isComplete = diff >= 0;

              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl font-extrabold text-gray-900 dark:text-white font-mono">
                        {cleanTime}
                      </span>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                        isComplete 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' 
                          : 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border border-red-200 dark:border-red-800'
                      }`}>
                        {isComplete ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{diff === 0 ? "On Time" : `Late Departure (+${diff} min)`}</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                            <span>Early Departure (-{Math.abs(diff)} min)</span>
                          </>
                        )}
                      </span>
                    </div>
                    {isCorr && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        Corrected (Approved)
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
                    <div>Date: <strong className="text-gray-700 dark:text-gray-300">{formattedFullDate}</strong></div>
                    <div>Target end time: <strong className="text-gray-700 dark:text-gray-300">{targetTime}</strong></div>
                  </div>

                  {isCorr && (
                    <div className="mt-3 p-3 bg-amber-50/80 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800/60 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-200">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>Détails de la demande de correction</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-white/90 dark:bg-gray-900/60 p-2 rounded-lg border border-amber-200/60 dark:border-amber-800/40">
                          <span className="text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400 block mb-0.5">
                            Heure originale
                          </span>
                          <strong className="text-sm font-mono text-gray-800 dark:text-gray-200">
                            {activeCorrDetails?.heure_originale || '—'}
                          </strong>
                        </div>
                        <div className="bg-white/90 dark:bg-gray-900/60 p-2 rounded-lg border border-amber-200/60 dark:border-amber-800/40">
                          <span className="text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400 block mb-0.5">
                            Heure de la demande
                          </span>
                          <strong className="text-xs font-mono text-gray-800 dark:text-gray-200 block truncate" title={activeCorrDetails?.created_at}>
                            {formatDateTime(activeCorrDetails?.created_at)}
                          </strong>
                        </div>
                      </div>
                      {activeCorrDetails?.motif && (
                        <div className="text-[11px] text-gray-600 dark:text-gray-400 bg-white/60 dark:bg-gray-900/40 p-2 rounded-lg border border-amber-100 dark:border-amber-900/40">
                          <strong className="text-gray-700 dark:text-gray-300">Raison :</strong> {activeCorrDetails.motif}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 5. TOTAL HOURS */}
            {colType === 'total_hours' && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-extrabold text-blue-600 dark:text-blue-400 font-mono">
                    {modalData.totalHoursFormatted || '0h 00m'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    Weekly Total
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                  Total calculated effective work hours (Check-Out − Check-In) for <strong>{agent.prenom} {agent.nom}</strong> during the selected week.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Context Summary Footer Info */}
        <div className="bg-gray-50 dark:bg-gray-900/40 rounded-xl p-3 border border-gray-200 dark:border-gray-800 text-xs text-gray-600 dark:text-gray-400 grid grid-cols-2 gap-2 mb-4">
          <div>
            <span className="text-gray-400 block text-[10px] uppercase font-semibold">Agent</span>
            <span className="font-semibold text-gray-900 dark:text-white truncate block">
              {agent.prenom} {agent.nom}
            </span>
          </div>
          <div>
            <span className="text-gray-400 block text-[10px] uppercase font-semibold">Role</span>
            <span className="font-semibold text-gray-900 dark:text-white truncate block capitalize">
              {agentRole}
            </span>
          </div>
          <div>
            <span className="text-gray-400 block text-[10px] uppercase font-semibold">
              {dateStr ? 'Shift Target' : 'Schedule'}
            </span>
            <span className="truncate block font-mono">
              {effectiveStart} - {effectiveEnd}
            </span>
          </div>
          <div>
            <span className="text-gray-400 block text-[10px] uppercase font-semibold">Working Days</span>
            <span className="truncate block capitalize">
              {eff.jours_travailles && eff.jours_travailles.length > 0 
                ? eff.jours_travailles.join(', ') 
                : 'Mon, Tue, Wed, Thu, Fri'}
            </span>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-xl transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Value</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 rounded-xl text-sm font-semibold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

