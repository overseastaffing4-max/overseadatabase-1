import React from 'react';
import { Agent } from '../../services/agentService';
import { DayAttendance } from '../../types/attendance';
import AttendanceCell from './AttendanceCell';
import { ViewingAttendanceCellModal } from './AttendanceCellModal';
import { scheduleHistoryService } from '../../services/scheduleHistoryService';

export interface AttendanceRowProps {
  agent: Agent;
  weekDates: Date[];
  days: Record<string, DayAttendance>;
  searchQuery: string;
  rowIdx: number;
  selectedCell: { rowIdx: number; colIdx: number } | null;
  onCellClick: (rowIdx: number, colIdx: number, modalInfo: ViewingAttendanceCellModal) => void;
  onCellDoubleClick: (rowIdx: number, colIdx: number, modalInfo: ViewingAttendanceCellModal) => void;
}

const DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAYS_FR = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const DAYS_EN_LOWER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

export const formatDateToYYYYMMDD = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const isWeek36OrLater = (date: Date): boolean => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  const year = d.getUTCFullYear();
  
  if (year > 2026) return true;
  if (year === 2026 && weekNo >= 36) return true;
  return false;
};

export const isDateInFuture = (date?: Date | null): boolean => {
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return target.getTime() > today.getTime();
};

export const isDateStrictlyPast = (date?: Date | null): boolean => {
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return target.getTime() < today.getTime();
};

const HighlightMatch = ({ text, query }: { text: string | null | undefined; query: string }) => {
  const displayVal = text && String(text).trim().length > 0 ? String(text) : 'N/A';
  if (!query || !query.trim()) return <>{displayVal}</>;
  const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = displayVal.split(new RegExp(`(${escapeRegExp(query.trim())})`, 'gi'));
  return (
    <>
      {parts.map((part, index) =>
        (part || '').toLowerCase() === (query || '').trim().toLowerCase() ? (
          <mark key={index} className="search-highlight-match bg-yellow-300 dark:bg-yellow-500/80 text-gray-900 dark:text-white rounded-sm px-0.5 transition-all duration-200 inline-block font-semibold">
            {part}
          </mark>
        ) : part
      )}
    </>
  );
};

const AttendanceRow: React.FC<AttendanceRowProps> = ({
  agent,
  weekDates,
  days,
  searchQuery,
  rowIdx,
  selectedCell,
  onCellClick,
  onCellDoubleClick
}) => {
  const isSelected = (colIdx: number) => selectedCell?.rowIdx === rowIdx && selectedCell?.colIdx === colIdx;

  // Determine whether this agent works on this day (using historical schedule)
  const isWorkingDay = (date: Date): boolean => {
    const dateStr = formatDateToYYYYMMDD(date);
    const eff = scheduleHistoryService.getEffectiveSchedule(agent, dateStr);
    const jsDay = date.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    const dayIndex = jsDay === 0 ? 6 : jsDay - 1;
    const dayNameFr = DAYS_FR[dayIndex];
    const dayNameEn = DAYS_EN_LOWER[dayIndex];

    if (!eff.jours_travailles || eff.jours_travailles.length === 0) {
      return jsDay >= 1 && jsDay <= 5;
    }
    const agentDays = eff.jours_travailles.map(j => j.toLowerCase().trim());
    return agentDays.includes(dayNameFr) || agentDays.includes(dayNameEn);
  };

  // Calculate total worked hours for the week
  const toMinutes = (timeStr: string): number => {
    if (!timeStr) return 0;
    const clean = timeStr.length >= 5 ? timeStr.substring(0, 5) : timeStr;
    const parts = clean.split(':').map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  let totalMinutes = 0;
  weekDates.forEach(date => {
    const dateStr = formatDateToYYYYMMDD(date);
    const dayData = days?.[dateStr];
    if (dayData?.clockInTime && dayData?.clockOutTime) {
      const inMin = toMinutes(dayData.clockInTime);
      let outMin = toMinutes(dayData.clockOutTime);
      if (outMin < inMin) {
        outMin += 24 * 60;
      }
      const diff = outMin - inMin;
      if (diff > 0) {
        totalMinutes += diff;
      }
    }
  });

  const totalHoursFormatted = totalMinutes > 0
    ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60 > 0 ? `${(totalMinutes % 60).toString().padStart(2, '0')}m` : '00m'}`
    : '0h 00m';

  return (
    <tr className="border-b border-gray-200 dark:border-gray-800 hover:bg-blue-50/30 dark:hover:bg-white/[0.03] transition-colors group">
      {/* Column 0: Agent Info */}
      <td 
        id={`cell-${rowIdx}-0`}
        className={`py-3.5 px-4 align-middle cursor-pointer border-r-2 border-r-gray-300 dark:border-r-gray-700 transition-colors sticky left-0 z-20 shadow-[2px_0_0_0_rgba(209,213,219,1)] dark:shadow-[2px_0_0_0_rgba(55,65,81,1)] min-w-[240px] w-[240px] max-w-[240px] ${
          isSelected(0) 
            ? 'ring-2 ring-inset ring-blue-500 bg-blue-50 dark:bg-[#1e2f4d]' 
            : 'bg-white dark:bg-[#1E293B] group-hover:bg-slate-100 dark:group-hover:bg-[#283548]'
        }`}
        onClick={() => onCellClick(rowIdx, 0, {
          agent,
          rowIdx,
          colIdx: 0,
          colType: 'agent'
        })}
        onDoubleClick={() => onCellDoubleClick(rowIdx, 0, {
          agent,
          rowIdx,
          colIdx: 0,
          colType: 'agent'
        })}
        title="Click to select • Double-click for details"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#110195] to-[#2A17B8] text-white text-xs font-black flex items-center justify-center shrink-0 shadow-xs">
            {agent.prenom?.[0]?.toUpperCase() || ''}{agent.nom?.[0]?.toUpperCase() || ''}
          </div>
          <div className="flex flex-col truncate">
            <span className="font-bold text-gray-900 dark:text-white truncate text-xs sm:text-sm">
              <HighlightMatch text={`${agent.prenom} ${agent.nom}`} query={searchQuery} />
            </span>
            <span className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
              <HighlightMatch text={agent.email} query={searchQuery} />
            </span>
          </div>
        </div>
      </td>

      {/* Column 1: Role */}
      <td 
        id={`cell-${rowIdx}-1`}
        className={`py-3.5 px-4 align-middle text-xs font-semibold cursor-pointer transition-colors border-r-2 border-r-gray-300 dark:border-r-gray-700 min-w-[120px] w-[120px] max-w-[120px] truncate ${
          isSelected(1) ? 'ring-2 ring-inset ring-blue-500 bg-blue-50 dark:bg-blue-900/30' : ''
        }`}
        onClick={() => onCellClick(rowIdx, 1, {
          agent,
          rowIdx,
          colIdx: 1,
          colType: 'role'
        })}
        onDoubleClick={() => onCellDoubleClick(rowIdx, 1, {
          agent,
          rowIdx,
          colIdx: 1,
          colType: 'role'
        })}
        title="Click to select • Double-click for details"
      >
        {(() => {
          const isStaff = agent.role?.toLowerCase() === 'manager' || agent.role?.toLowerCase() === 'staff';
          const displayRole = isStaff ? 'Staff' : (agent.role || 'Agent');
          return (
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold capitalize border ${
              isStaff
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-700'
            }`}>
              {displayRole}
            </span>
          );
        })()}
      </td>

      {/* Columns 2 to 15: Day columns (IN and OUT per day) */}
      {weekDates.map((date, index) => {
        const dateStr = formatDateToYYYYMMDD(date);
        const dayData = days?.[dateStr];
        const eff = scheduleHistoryService.getEffectiveSchedule(agent, dateStr);
        const working = dayData !== undefined ? dayData.isWorkingDay : isWorkingDay(date);
        const targetStart = dayData?.targetStart || eff.heure_debut || agent.heure_debut || '08:00';
        const targetEnd = dayData?.targetEnd || eff.heure_fin || agent.heure_fin || '17:00';
        const dayName = DAYS_EN[index];
        const isToday = date.toDateString() === new Date().toDateString();
        
        // baseColIdx : 0=Agent, 1=Role, then per day: IN = 2+index*2, OUT = 3+index*2
        const inColIdx = 2 + (index * 2);
        const outColIdx = inColIdx + 1;

        const inModalInfo: ViewingAttendanceCellModal = {
          agent,
          rowIdx,
          colIdx: inColIdx,
          colType: 'in',
          date,
          dateStr,
          dayName,
          dayData,
          isWorkingDay: working
        };

        const outModalInfo: ViewingAttendanceCellModal = {
          agent,
          rowIdx,
          colIdx: outColIdx,
          colType: 'out',
          date,
          dateStr,
          dayName,
          dayData,
          isWorkingDay: working
        };

        // Calculate expected duration in minutes (heure_fin - heure_debut)
        const scheduledStartMin = toMinutes(targetStart);
        let scheduledEndMin = toMinutes(targetEnd);
        if (scheduledEndMin < scheduledStartMin) {
          scheduledEndMin += 24 * 60; // night shift across midnight
        }
        const scheduledDurationMin = scheduledEndMin - scheduledStartMin;

        // Check if current time has passed scheduled clock-out time today
        const now = new Date();
        const currentNowMin = now.getHours() * 60 + now.getMinutes();
        const isPastScheduledOutToday = isToday && (
          toMinutes(targetEnd) >= toMinutes(targetStart)
            ? currentNowMin >= toMinutes(targetEnd)
            : false
        );

        const hasClockInAndOut = Boolean(dayData?.clockInTime && dayData?.clockOutTime);
        let durationFormatted = '';
        let isDurationSufficient = false;

        if (hasClockInAndOut) {
          const inMin = toMinutes(dayData.clockInTime!);
          let outMin = toMinutes(dayData.clockOutTime!);
          if (outMin < inMin) outMin += 24 * 60;
          const diff = outMin - inMin;
          const hrs = Math.floor(diff / 60);
          const mins = diff % 60;
          durationFormatted = `${hrs}h${mins > 0 ? String(mins).padStart(2, '0') : ''}`;
          // 🟢 Vert si durée réelle >= durée prévue, 🔴 Rouge si inférieure
          isDurationSufficient = diff >= scheduledDurationMin;
        }

        // If it's a day off / non-working day, display ONE single centered OFF cell spanning both IN & OUT columns
        if (!working) {
          return (
            <td 
              key={dateStr}
              id={`cell-${rowIdx}-${inColIdx}`}
              colSpan={2}
              className={`p-2 align-middle border-l border-gray-200 dark:border-gray-800 border-r-2 border-r-gray-300 dark:border-r-gray-700 w-[176px] min-w-[176px] max-w-[176px] cursor-pointer transition-all bg-gray-50/80 dark:bg-gray-900/50 text-center select-none ${
                isToday
                  ? 'relative z-10 shadow-[-4px_0_12px_rgba(0,0,0,0.08),_4px_0_12px_rgba(0,0,0,0.08)] dark:shadow-[-4px_0_12px_rgba(0,0,0,0.35),_4px_0_12px_rgba(0,0,0,0.35)] border-l-2 border-l-gray-300 dark:border-l-gray-600'
                  : ''
              } ${
                isSelected(inColIdx) || isSelected(outColIdx) 
                  ? 'ring-2 ring-inset ring-blue-500 bg-blue-50 dark:bg-blue-950/60' 
                  : ''
              }`}
              onClick={() => onCellClick(rowIdx, inColIdx, inModalInfo)}
              onDoubleClick={() => onCellDoubleClick(rowIdx, inColIdx, inModalInfo)}
              title={`${dayName} - Day Off (Non-working day) • Click for details`}
            >
              <div className="h-10 sm:h-11 w-full flex items-center justify-center p-1 bg-gray-100 dark:bg-gray-800/80 text-gray-400 dark:text-gray-400 border border-gray-200 dark:border-gray-700/80 rounded-xl text-xs font-black tracking-widest uppercase shadow-xs">
                OFF
              </div>
            </td>
          );
        }

        // If it's a working day, from Week 36 onwards, either strictly in the past OR today after scheduled clock-out time,
        // and neither clock-in nor clock-out occurred: display ONE single centered ABSENT cell spanning both IN & OUT columns in BLUE
        const isAbsent = working && isWeek36OrLater(date) && (isDateStrictlyPast(date) || isPastScheduledOutToday) && !dayData?.clockInTime && !dayData?.clockOutTime;
        if (isAbsent) {
          const absentModalInfo: ViewingAttendanceCellModal = {
            ...inModalInfo,
            isAbsent: true,
            absenceReason: isPastScheduledOutToday
              ? `Heure de fin de poste (${targetEnd.substring(0, 5)}) dépassée aujourd'hui sans aucun pointage`
              : 'Aucun pointage enregistré pour cette journée'
          };

          return (
            <td 
              key={dateStr}
              id={`cell-${rowIdx}-${inColIdx}`}
              colSpan={2}
              className={`p-2 align-middle border-l border-gray-200 dark:border-gray-800 border-r-2 border-r-gray-300 dark:border-r-gray-700 w-[176px] min-w-[176px] max-w-[176px] cursor-pointer transition-all bg-blue-50/20 dark:bg-blue-950/20 text-center select-none ${
                isToday
                  ? 'relative z-10 shadow-[-4px_0_12px_rgba(0,0,0,0.08),_4px_0_12px_rgba(0,0,0,0.08)] dark:shadow-[-4px_0_12px_rgba(0,0,0,0.35),_4px_0_12px_rgba(0,0,0,0.35)] border-l-2 border-l-gray-300 dark:border-l-gray-600'
                  : ''
              } ${
                isSelected(inColIdx) || isSelected(outColIdx) 
                  ? 'ring-2 ring-inset ring-blue-500 bg-blue-50 dark:bg-blue-950/60' 
                  : ''
              }`}
              onClick={() => onCellClick(rowIdx, inColIdx, absentModalInfo)}
              onDoubleClick={() => onCellDoubleClick(rowIdx, inColIdx, absentModalInfo)}
              title={
                isPastScheduledOutToday
                  ? `${dayName} - Absent (Heure de fin ${targetEnd.substring(0, 5)} dépassée sans pointage) • Cliquer pour détails`
                  : `${dayName} - Absent (Aucun pointage) • Cliquer pour détails`
              }
            >
              <div className="h-10 sm:h-11 w-full flex items-center justify-center p-1 bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 rounded-xl text-xs font-black tracking-widest uppercase shadow-xs">
                ABSENT
              </div>
            </td>
          );
        }

        return (
          <React.Fragment key={dateStr}>
            {/* IN Column */}
            <td 
              id={`cell-${rowIdx}-${inColIdx}`}
              className={`p-2 align-middle w-[88px] min-w-[88px] max-w-[88px] cursor-pointer transition-all ${
                isToday
                  ? 'relative z-10 shadow-[-4px_0_12px_rgba(0,0,0,0.08)] dark:shadow-[-4px_0_12px_rgba(0,0,0,0.35)] border-l-2 border-l-gray-300 dark:border-l-gray-600'
                  : 'border-l border-gray-200 dark:border-gray-800'
              } ${
                isSelected(inColIdx) ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/60 dark:bg-blue-900/25' : ''
              }`}
              onClick={() => onCellClick(rowIdx, inColIdx, inModalInfo)}
              onDoubleClick={() => onCellDoubleClick(rowIdx, inColIdx, inModalInfo)}
              title={`${dayName} - Check-In (IN) • Click for details`}
            >
              <AttendanceCell
                time={dayData?.clockInTime || null}
                targetTime={targetStart}
                type="IN"
                isWorkingDay={working}
                isCorrection={dayData?.isCorrectionIn || false}
                heureDebut={targetStart}
                heureFin={targetEnd}
                clockOutTime={dayData?.clockOutTime || null}
                dateStr={dateStr}
              />
            </td>

            {/* OUT Column with strong right divider border */}
            <td 
              id={`cell-${rowIdx}-${outColIdx}`}
              className={`relative p-2 align-middle border-l border-gray-200 dark:border-gray-800 w-[88px] min-w-[88px] max-w-[88px] cursor-pointer transition-all ${
                isToday
                  ? 'z-10 shadow-[4px_0_12px_rgba(0,0,0,0.08)] dark:shadow-[4px_0_12px_rgba(0,0,0,0.35)] border-r-2 border-r-gray-300 dark:border-r-gray-600'
                  : 'border-r-2 border-r-gray-300 dark:border-r-gray-700'
              } ${
                isSelected(outColIdx) ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/60 dark:bg-blue-900/25' : ''
              }`}
              onClick={() => onCellClick(rowIdx, outColIdx, outModalInfo)}
              onDoubleClick={() => onCellDoubleClick(rowIdx, outColIdx, outModalInfo)}
              title={`${dayName} - Check-Out (OUT) • Click for details`}
            >
              <AttendanceCell
                time={dayData?.clockOutTime || null}
                targetTime={targetEnd}
                type="OUT"
                isWorkingDay={working}
                isCorrection={dayData?.isCorrectionOut || false}
                heureDebut={targetStart}
                heureFin={targetEnd}
                clockOutTime={dayData?.clockOutTime || null}
                dateStr={dateStr}
              />
              
              {/* Duration badge positioned in the middle between IN and OUT */}
              {hasClockInAndOut && (
                <div 
                  className={`absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 z-20 px-1.5 py-0.5 bg-gray-900 dark:bg-black text-[10px] font-extrabold rounded shadow-md border border-gray-700 dark:border-gray-600 whitespace-nowrap ${
                    isDurationSufficient ? 'text-emerald-400 dark:text-emerald-300' : 'text-red-500 dark:text-red-400'
                  }`}
                  title={`Durée effectuée : ${durationFormatted} (Prévue : ${Math.floor(scheduledDurationMin / 60)}h${scheduledDurationMin % 60 > 0 ? String(scheduledDurationMin % 60).padStart(2, '0') : ''})`}
                >
                  {durationFormatted}
                </div>
              )}
            </td>
          </React.Fragment>
        );
      })}

      {/* Column 16: Total Hours */}
      <td
        id={`cell-${rowIdx}-16`}
        className={`p-2.5 align-middle text-center border-l-2 border-l-gray-300 dark:border-l-gray-700 min-w-[130px] w-[130px] max-w-[130px] cursor-pointer transition-all bg-gray-50/30 dark:bg-gray-900/20 ${
          isSelected(16) ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/80 dark:bg-blue-900/30' : ''
        }`}
        onClick={() => onCellClick(rowIdx, 16, {
          agent,
          rowIdx,
          colIdx: 16,
          colType: 'total_hours',
          totalHoursFormatted,
          totalMinutes
        })}
        onDoubleClick={() => onCellDoubleClick(rowIdx, 16, {
          agent,
          rowIdx,
          colIdx: 16,
          colType: 'total_hours',
          totalHoursFormatted,
          totalMinutes
        })}
        title={`Total Work Hours: ${totalHoursFormatted} • Double-click for details`}
      >
        <span className={`inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold font-mono tracking-tight shadow-xs ${
          totalMinutes > 0
            ? 'bg-blue-100/80 text-[#110195] dark:bg-blue-950/80 dark:text-blue-200 border border-blue-200 dark:border-blue-800'
            : 'bg-gray-100 text-gray-400 dark:bg-gray-800/80 dark:text-gray-500 border border-gray-200 dark:border-gray-700'
        }`}>
          {totalHoursFormatted}
        </span>
      </td>
    </tr>
  );
};

export default AttendanceRow;

