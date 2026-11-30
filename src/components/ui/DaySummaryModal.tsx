import React, { useState, useMemo } from 'react';
import { 
  X, 
  Calendar, 
  Users, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  AlertTriangle, 
  Coffee, 
  Copy, 
  Check, 
  Search,
  ArrowUpDown,
  Sparkles
} from 'lucide-react';
import { AttendanceData } from '../../types/attendance';
import { scheduleHistoryService } from '../../services/scheduleHistoryService';

export interface DaySummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  date: Date | null;
  dateStr: string;
  dayName: string;
  attendanceData: AttendanceData[];
}

const DAYS_FR_LOWER = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const DAYS_EN_LOWER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export default function DaySummaryModal({
  isOpen,
  onClose,
  date,
  dateStr,
  dayName,
  attendanceData
}: DaySummaryModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'present' | 'on_time' | 'late' | 'absent' | 'off'>('all');
  const [copied, setCopied] = useState(false);

  // Close on Escape
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const toMinutes = (timeStr: string | null | undefined): number => {
    if (!timeStr) return 0;
    const clean = timeStr.length >= 5 ? timeStr.substring(0, 5) : timeStr;
    const parts = clean.split(':').map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  const formattedFullDate = useMemo(() => {
    if (!date) return dateStr || '';
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }, [date, dateStr]);

  // Compute stats and per-agent records for this specific day
  const { records, stats } = useMemo(() => {
    if (!date || !attendanceData) {
      return {
        records: [],
        stats: {
          totalAgents: 0,
          totalScheduled: 0,
          totalPresent: 0,
          totalOnTime: 0,
          totalLate: 0,
          totalAbsent: 0,
          totalOff: 0,
          totalMinutes: 0,
          totalHoursFormatted: '0h 00m',
          avgLateMinutes: 0
        }
      };
    }

    const jsDay = date.getDay();
    const dIdx = jsDay === 0 ? 6 : jsDay - 1;
    const dNameFr = DAYS_FR_LOWER[dIdx];
    const dNameEn = DAYS_EN_LOWER[dIdx];

    let totalScheduled = 0;
    let totalPresent = 0;
    let totalOnTime = 0;
    let totalLate = 0;
    let totalAbsent = 0;
    let totalOff = 0;
    let totalMinutes = 0;
    let accumulatedLateMinutes = 0;

    const list = attendanceData.map(item => {
      const agent = item.agent;
      const dayData = item.days?.[dateStr];
      const eff = scheduleHistoryService.getEffectiveSchedule(agent, dateStr);

      // Is it a working day for this agent on this specific date?
      const isWorkingDay = dayData?.isWorkingDay !== undefined
        ? dayData.isWorkingDay
        : ((!eff.jours_travailles || eff.jours_travailles.length === 0)
          ? (jsDay >= 1 && jsDay <= 5)
          : eff.jours_travailles.map(j => j.toLowerCase().trim()).some(d => d === dNameFr || d === dNameEn));

      const clockIn = dayData?.clockInTime ? dayData.clockInTime.substring(0, 5) : null;
      const clockOut = dayData?.clockOutTime ? dayData.clockOutTime.substring(0, 5) : null;
      const targetStart = dayData?.targetStart || eff.heure_debut || agent.heure_debut?.substring(0, 5) || '08:00';
      const targetEnd = dayData?.targetEnd || eff.heure_fin || agent.heure_fin?.substring(0, 5) || '17:00';

      const isPresent = !!clockIn;
      const isAbsent = isWorkingDay && !clockIn;
      const isOff = !isWorkingDay;

      let isOnTime = false;
      let isLate = false;
      let lateMinutes = 0;

      if (isWorkingDay) {
        totalScheduled++;
        if (isPresent) {
          totalPresent++;
          const actualInMin = toMinutes(clockIn);
          const targetInMin = toMinutes(targetStart);
          if (actualInMin <= targetInMin) {
            isOnTime = true;
            totalOnTime++;
          } else {
            isLate = true;
            totalLate++;
            lateMinutes = actualInMin - targetInMin;
            accumulatedLateMinutes += lateMinutes;
          }
        } else {
          totalAbsent++;
        }
      } else {
        totalOff++;
      }

      // Calculate work hours
      let minutesWorked = 0;
      let hoursWorkedFormatted = '—';
      if (clockIn && clockOut) {
        const inMin = toMinutes(clockIn);
        let outMin = toMinutes(clockOut);
        if (outMin < inMin) outMin += 24 * 60;
        const diff = outMin - inMin;
        if (diff > 0) {
          minutesWorked = diff;
          totalMinutes += diff;
          const h = Math.floor(diff / 60);
          const m = diff % 60;
          hoursWorkedFormatted = `${h}h ${m > 0 ? `${m.toString().padStart(2, '0')}m` : '00m'}`;
        }
      } else if (clockIn && !clockOut) {
        hoursWorkedFormatted = 'In Progress';
      }

      return {
        agent,
        isWorkingDay,
        clockIn,
        clockOut,
        targetStart,
        targetEnd,
        isPresent,
        isAbsent,
        isOff,
        isOnTime,
        isLate,
        lateMinutes,
        minutesWorked,
        hoursWorkedFormatted,
        isCorrectionIn: !!dayData?.isCorrectionIn,
        isCorrectionOut: !!dayData?.isCorrectionOut
      };
    });

    const totalHoursFormatted = totalMinutes > 0
      ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60 > 0 ? `${(totalMinutes % 60).toString().padStart(2, '0')}m` : '00m'}`
      : '0h 00m';

    const avgLateMinutes = totalLate > 0 ? Math.round(accumulatedLateMinutes / totalLate) : 0;

    return {
      records: list,
      stats: {
        totalAgents: attendanceData.length,
        totalScheduled,
        totalPresent,
        totalOnTime,
        totalLate,
        totalAbsent,
        totalOff,
        totalMinutes,
        totalHoursFormatted,
        avgLateMinutes
      }
    };
  }, [date, dateStr, attendanceData]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesSearch = searchQuery.trim() === '' || 
        `${r.agent.prenom} ${r.agent.nom}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.agent.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.agent.role || '').toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (filterStatus === 'present') return r.isPresent;
      if (filterStatus === 'on_time') return r.isOnTime;
      if (filterStatus === 'late') return r.isLate;
      if (filterStatus === 'absent') return r.isAbsent;
      if (filterStatus === 'off') return r.isOff;

      return true;
    });
  }, [records, searchQuery, filterStatus]);

  const handleCopySummary = () => {
    const text = [
      `📊 DAILY ATTENDANCE SUMMARY`,
      `📅 Date: ${formattedFullDate}`,
      `---------------------------------`,
      `• Scheduled Agents: ${stats.totalScheduled} / ${stats.totalAgents}`,
      `• Present: ${stats.totalPresent} (${stats.totalScheduled > 0 ? Math.round((stats.totalPresent / stats.totalScheduled) * 100) : 0}%)`,
      `• On-Time: ${stats.totalOnTime}`,
      `• Late: ${stats.totalLate} (Avg: +${stats.avgLateMinutes} min)`,
      `• Absent: ${stats.totalAbsent}`,
      `• Day Off: ${stats.totalOff}`,
      `• Total Work Hours: ${stats.totalHoursFormatted}`,
      `---------------------------------`
    ].join('\n');

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between bg-gray-50/80 dark:bg-[#151D2A] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white flex items-center justify-center shadow-md">
              <Calendar className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-gray-900 dark:text-white text-base sm:text-lg">
                  Daily Attendance Summary
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-100 text-[#110195] dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800 uppercase tracking-wider">
                  {dayName}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                {formattedFullDate}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopySummary}
              className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs"
              title="Copy day summary to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-gray-500" />
                  <span>Copy Summary</span>
                </>
              )}
            </button>

            <button 
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Top Key Metrics Cards */}
        <div className="p-5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/40 dark:bg-[#111827] shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* Scheduled */}
            <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Scheduled</span>
                <Users className="w-4 h-4 text-blue-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-gray-900 dark:text-white font-mono">{stats.totalScheduled}</span>
                <span className="text-[11px] text-gray-400 font-semibold">/ {stats.totalAgents}</span>
              </div>
            </div>

            {/* Present */}
            <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Present</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{stats.totalPresent}</span>
                <span className="text-[11px] text-emerald-600/80 font-bold">
                  {stats.totalScheduled > 0 ? `${Math.round((stats.totalPresent / stats.totalScheduled) * 100)}%` : '0%'}
                </span>
              </div>
            </div>

            {/* On Time */}
            <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-blue-200 dark:border-blue-900/50 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">On Time</span>
                <Check className="w-4 h-4 text-blue-500" />
              </div>
              <div className="mt-2">
                <span className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">{stats.totalOnTime}</span>
              </div>
            </div>

            {/* Late */}
            <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-rose-200 dark:border-rose-900/50 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">Late</span>
                <AlertCircle className="w-4 h-4 text-rose-500" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono">{stats.totalLate}</span>
                {stats.avgLateMinutes > 0 && (
                  <span className="text-[10px] text-rose-500 font-bold">avg +{stats.avgLateMinutes}m</span>
                )}
              </div>
            </div>

            {/* Absent */}
            <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Absent</span>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2">
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">{stats.totalAbsent}</span>
              </div>
            </div>

            {/* Total Work Hours */}
            <div className="bg-white dark:bg-[#1E293B] p-3 rounded-xl border border-purple-200 dark:border-purple-900/50 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400">Total Hours</span>
                <Clock className="w-4 h-4 text-purple-500" />
              </div>
              <div className="mt-2">
                <span className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400 font-mono tracking-tight">
                  {stats.totalHoursFormatted}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="px-6 py-3 border-b border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-[#1E293B] shrink-0">
          {/* Status Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filterStatus === 'all'
                  ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900 shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              All ({records.length})
            </button>
            <button
              onClick={() => setFilterStatus('present')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filterStatus === 'present'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300'
              }`}
            >
              Present ({stats.totalPresent})
            </button>
            <button
              onClick={() => setFilterStatus('late')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filterStatus === 'late'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              Late ({stats.totalLate})
            </button>
            <button
              onClick={() => setFilterStatus('absent')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filterStatus === 'absent'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
            >
              Absent ({stats.totalAbsent})
            </button>
            <button
              onClick={() => setFilterStatus('off')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filterStatus === 'off'
                  ? 'bg-gray-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              Off ({stats.totalOff})
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search agent name, email..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-bold"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Detailed Table View */}
        <div className="overflow-auto flex-1 min-h-[300px] max-h-[50vh]">
          <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
            <thead className="bg-gray-100 dark:bg-[#111827] text-gray-700 dark:text-gray-300 sticky top-0 z-10 border-b border-gray-200 dark:border-gray-800 font-extrabold uppercase tracking-wider select-none">
              <tr>
                <th className="py-3 px-4">Agent</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Shift Schedule</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Check-In (IN)</th>
                <th className="py-3 px-3">Check-Out (OUT)</th>
                <th className="py-3 px-4 text-right">Work Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60 font-medium">
              {filteredRecords.map((rec) => (
                <tr key={rec.agent.id} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02] transition-colors">
                  {/* Agent */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {rec.agent.prenom?.[0]?.toUpperCase() || ''}{rec.agent.nom?.[0]?.toUpperCase() || ''}
                      </div>
                      <div>
                        <div className="font-bold text-gray-900 dark:text-white">
                          {rec.agent.prenom} {rec.agent.nom}
                        </div>
                        <div className="text-[10px] text-gray-400 truncate max-w-[180px]">
                          {rec.agent.email}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Role */}
                  <td className="py-3 px-3">
                    {(() => {
                      const isStaff = rec.agent.role?.toLowerCase() === 'manager' || rec.agent.role?.toLowerCase() === 'staff';
                      const displayRole = isStaff ? 'Staff' : (rec.agent.role || 'Agent');
                      return (
                        <span className={`capitalize px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          isStaff
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                        }`}>
                          {displayRole}
                        </span>
                      );
                    })()}
                  </td>

                  {/* Schedule */}
                  <td className="py-3 px-3 font-mono text-gray-600 dark:text-gray-400">
                    {rec.isWorkingDay ? (
                      <span>{rec.targetStart} – {rec.targetEnd}</span>
                    ) : (
                      <span className="text-gray-400 italic">Day Off</span>
                    )}
                  </td>

                  {/* Status Badge */}
                  <td className="py-3 px-3">
                    {rec.isOff ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
                        <Coffee className="w-3 h-3" />
                        Day Off
                      </span>
                    ) : rec.isAbsent ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <AlertTriangle className="w-3 h-3" />
                        Absent
                      </span>
                    ) : rec.isLate ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        <AlertCircle className="w-3 h-3" />
                        Late (+{rec.lateMinutes}m)
                      </span>
                    ) : rec.isOnTime ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3 h-3" />
                        On Time
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>

                  {/* Clock In */}
                  <td className="py-3 px-3 font-mono font-bold">
                    {rec.clockIn ? (
                      <div className="flex items-center gap-1.5">
                        <span className={rec.isCorrectionIn ? 'text-amber-800 dark:text-amber-300 font-extrabold' : rec.isLate ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                          {rec.clockIn}
                        </span>
                        {rec.isCorrectionIn && (
                          <span 
                            className="px-1.5 py-0.2 text-[9px] font-black uppercase rounded bg-amber-400 dark:bg-amber-500 text-amber-950 border border-amber-300 dark:border-amber-400 shadow-xs" 
                            title="Approved correction"
                          >
                            CORR
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>

                  {/* Clock Out */}
                  <td className="py-3 px-3 font-mono font-bold text-gray-700 dark:text-gray-300">
                    {rec.clockOut ? (
                      <div className="flex items-center gap-1.5">
                        <span className={rec.isCorrectionOut ? 'text-amber-800 dark:text-amber-300 font-extrabold' : ''}>
                          {rec.clockOut}
                        </span>
                        {rec.isCorrectionOut && (
                          <span 
                            className="px-1.5 py-0.2 text-[9px] font-black uppercase rounded bg-amber-400 dark:bg-amber-500 text-amber-950 border border-amber-300 dark:border-amber-400 shadow-xs" 
                            title="Approved correction"
                          >
                            CORR
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400">{rec.isPresent ? 'In Progress' : '—'}</span>
                    )}
                  </td>

                  {/* Work Hours */}
                  <td className="py-3 px-4 text-right font-mono font-bold">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      rec.minutesWorked > 0
                        ? 'bg-blue-50 text-[#110195] dark:bg-blue-950/60 dark:text-blue-300 font-extrabold'
                        : 'text-gray-400 font-normal'
                    }`}>
                      {rec.hoursWorkedFormatted}
                    </span>
                  </td>
                </tr>
              ))}

              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No agents matching the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-[#151D2A] flex items-center justify-between shrink-0">
          <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
            Showing <strong>{filteredRecords.length}</strong> of <strong>{records.length}</strong> agents
          </span>

          <button
            onClick={onClose}
            className="px-5 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 rounded-xl text-xs font-bold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
