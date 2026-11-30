import React, { useState, useEffect, useRef } from 'react';
import AttendanceRow from './AttendanceRow';
import { AttendanceData } from '../../types/attendance';
import AttendanceCellModal, { ViewingAttendanceCellModal } from './AttendanceCellModal';
import DaySummaryModal from './DaySummaryModal';
import { scheduleHistoryService } from '../../services/scheduleHistoryService';

interface AttendanceTableProps {
  attendanceData: AttendanceData[];
  weekDates: Date[];
  searchQuery: string;
}

const DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAYS_EN_LOWER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAYS_FR_LOWER = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

const formatDateToYYYYMMDD = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const isDateInFuture = (date?: Date | null): boolean => {
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return target.getTime() > today.getTime();
};

export default function AttendanceTable({ attendanceData, weekDates, searchQuery }: AttendanceTableProps) {
  const [selectedCell, setSelectedCell] = useState<{ rowIdx: number; colIdx: number } | null>(null);
  const [selectedDayHeaderIdx, setSelectedDayHeaderIdx] = useState<number | null>(null);
  const [viewingCellModal, setViewingCellModal] = useState<ViewingAttendanceCellModal | null>(null);
  const [viewingDaySummaryModal, setViewingDaySummaryModal] = useState<{
    date: Date;
    dateStr: string;
    dayName: string;
  } | null>(null);

  const tableContainerRef = useRef<HTMLDivElement>(null);

  const getCellModalInfo = (rowIdx: number, colIdx: number): ViewingAttendanceCellModal | null => {
    const rowData = attendanceData[rowIdx];
    if (!rowData) return null;

    const agent = rowData.agent;

    if (colIdx === 0) {
      return {
        agent,
        rowIdx,
        colIdx: 0,
        colType: 'agent'
      };
    }

    if (colIdx === 1) {
      return {
        agent,
        rowIdx,
        colIdx: 1,
        colType: 'role'
      };
    }

    // Days IN/OUT: colIdx from 2 to 15
    if (colIdx >= 2 && colIdx <= 15) {
      const dayIndex = Math.floor((colIdx - 2) / 2);
      if (dayIndex < 0 || dayIndex >= weekDates.length) return null;

      const date = weekDates[dayIndex];
      const isOut = (colIdx - 2) % 2 === 1;
      const colType: 'in' | 'out' = isOut ? 'out' : 'in';
      const dateStr = formatDateToYYYYMMDD(date);
      const dayData = rowData.days?.[dateStr];
      const dayName = DAYS_EN[dayIndex];

      // Determine working day using historical schedule
      let isWorkingDay = true;
      if (dayData?.isWorkingDay !== undefined) {
        isWorkingDay = dayData.isWorkingDay;
      } else {
        const eff = scheduleHistoryService.getEffectiveSchedule(agent, dateStr);
        const jsDay = date.getDay();
        const dIdx = jsDay === 0 ? 6 : jsDay - 1;
        const dNameFr = DAYS_FR_LOWER[dIdx];
        const dNameEn = DAYS_EN_LOWER[dIdx];
        if (!eff.jours_travailles || eff.jours_travailles.length === 0) {
          isWorkingDay = jsDay >= 1 && jsDay <= 5;
        } else {
          isWorkingDay = eff.jours_travailles.map(j => j.toLowerCase().trim()).some(d => d === dNameFr || d === dNameEn);
        }
      }

      return {
        agent,
        rowIdx,
        colIdx,
        colType,
        date,
        dateStr,
        dayName,
        dayData,
        isWorkingDay
      };
    }

    // Column 16: Total Hours
    if (colIdx === 16) {
      let totalMinutes = 0;
      weekDates.forEach(date => {
        const dateStr = formatDateToYYYYMMDD(date);
        const dayData = rowData.days?.[dateStr];
        if (dayData?.clockInTime && dayData?.clockOutTime) {
          const toMinutes = (timeStr: string): number => {
            const clean = timeStr.length >= 5 ? timeStr.substring(0, 5) : timeStr;
            const parts = clean.split(':').map(Number);
            return (parts[0] || 0) * 60 + (parts[1] || 0);
          };
          const inMin = toMinutes(dayData.clockInTime);
          let outMin = toMinutes(dayData.clockOutTime);
          if (outMin < inMin) outMin += 24 * 60;
          const diff = outMin - inMin;
          if (diff > 0) totalMinutes += diff;
        }
      });
      const totalHoursFormatted = totalMinutes > 0
        ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60 > 0 ? `${(totalMinutes % 60).toString().padStart(2, '0')}m` : '00m'}`
        : '0h 00m';

      return {
        agent,
        rowIdx,
        colIdx: 16,
        colType: 'total_hours',
        totalHoursFormatted,
        totalMinutes
      };
    }

    return null;
  };

  const handleCellClick = (rowIdx: number, colIdx: number, modalInfo: ViewingAttendanceCellModal) => {
    setSelectedDayHeaderIdx(null);
    // If the cell is already selected, clicking it again opens the modal
    if (selectedCell?.rowIdx === rowIdx && selectedCell?.colIdx === colIdx) {
      setViewingCellModal(modalInfo);
    } else {
      setSelectedCell({ rowIdx, colIdx });
    }
  };

  const handleCellDoubleClick = (rowIdx: number, colIdx: number, modalInfo: ViewingAttendanceCellModal) => {
    setSelectedDayHeaderIdx(null);
    setSelectedCell({ rowIdx, colIdx });
    setViewingCellModal(modalInfo);
  };

  // Day Column Header Click Handler (1st click selects header, 2nd click opens Day Summary Modal)
  const handleDayHeaderClick = (idx: number) => {
    const date = weekDates[idx];
    if (!date || isDateInFuture(date)) return;
    const dateStr = formatDateToYYYYMMDD(date);
    const dayName = DAYS_EN[idx];

    if (selectedDayHeaderIdx === idx) {
      // Already selected -> Open modal
      setViewingDaySummaryModal({
        date,
        dateStr,
        dayName
      });
    } else {
      setSelectedDayHeaderIdx(idx);
      setSelectedCell(null);
    }
  };

  const handleDayHeaderDoubleClick = (idx: number) => {
    const date = weekDates[idx];
    if (!date || isDateInFuture(date)) return;
    const dateStr = formatDateToYYYYMMDD(date);
    const dayName = DAYS_EN[idx];

    setSelectedDayHeaderIdx(idx);
    setSelectedCell(null);
    setViewingDaySummaryModal({
      date,
      dateStr,
      dayName
    });
  };

  // Keyboard Navigation between cells & Enter/Space to open modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName?.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }

      if (viewingCellModal || viewingDaySummaryModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setViewingCellModal(null);
          setViewingDaySummaryModal(null);
        }
        return;
      }

      // If a day header is selected
      if (selectedDayHeaderIdx !== null) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const date = weekDates[selectedDayHeaderIdx];
          if (date && !isDateInFuture(date)) {
            setViewingDaySummaryModal({
              date,
              dateStr: formatDateToYYYYMMDD(date),
              dayName: DAYS_EN[selectedDayHeaderIdx]
            });
          }
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setSelectedDayHeaderIdx(Math.max(0, selectedDayHeaderIdx - 1));
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setSelectedDayHeaderIdx(Math.min(weekDates.length - 1, selectedDayHeaderIdx + 1));
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const col = 2 + selectedDayHeaderIdx * 2;
          setSelectedDayHeaderIdx(null);
          setSelectedCell({ rowIdx: 0, colIdx: col });
          return;
        }
        if (e.key === 'Escape') {
          setSelectedDayHeaderIdx(null);
          return;
        }
      }

      if (!selectedCell) return;

      const { rowIdx, colIdx } = selectedCell;
      const maxRows = attendanceData.length;
      const maxCols = 2 + (7 * 2) + 1; // 17 columns: 0 to 16

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (rowIdx === 0 && colIdx >= 2 && colIdx <= 15) {
          const dayIdx = Math.floor((colIdx - 2) / 2);
          setSelectedCell(null);
          setSelectedDayHeaderIdx(dayIdx);
        } else {
          setSelectedCell({ rowIdx: Math.max(0, rowIdx - 1), colIdx });
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCell({ rowIdx: Math.min(maxRows - 1, rowIdx + 1), colIdx });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedCell({ rowIdx, colIdx: Math.max(0, colIdx - 1) });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedCell({ rowIdx, colIdx: Math.min(maxCols - 1, colIdx + 1) });
      } else if (e.key === 'Tab') {
        e.preventDefault();
        if (e.shiftKey) {
          if (colIdx > 0) {
            setSelectedCell({ rowIdx, colIdx: colIdx - 1 });
          } else if (rowIdx > 0) {
            setSelectedCell({ rowIdx: rowIdx - 1, colIdx: maxCols - 1 });
          }
        } else {
          if (colIdx < maxCols - 1) {
            setSelectedCell({ rowIdx, colIdx: colIdx + 1 });
          } else if (rowIdx < maxRows - 1) {
            setSelectedCell({ rowIdx: rowIdx + 1, colIdx: 0 });
          }
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const info = getCellModalInfo(rowIdx, colIdx);
        if (info) {
          setViewingCellModal(info);
        }
      } else if (e.key === 'Escape') {
        setSelectedCell(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCell, selectedDayHeaderIdx, viewingCellModal, viewingDaySummaryModal, attendanceData, weekDates]);

  // Scroll to selected cell
  useEffect(() => {
    if (!selectedCell) return;
    const cellId = `cell-${selectedCell.rowIdx}-${selectedCell.colIdx}`;
    const el = document.getElementById(cellId);
    const container = tableContainerRef.current || document.getElementById('table-scroll-container');
    
    if (el && container) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      
      if (selectedCell.colIdx > 0) {
        const containerRect = container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const stickyWidth = 240; // Agent sticky col width
        
        if (elRect.left < containerRect.left + stickyWidth) {
          container.scrollBy({ left: elRect.left - (containerRect.left + stickyWidth) - 20, behavior: 'smooth' });
        } else if (elRect.right > containerRect.right) {
          container.scrollBy({ left: elRect.right - containerRect.right + 20, behavior: 'smooth' });
        }
      }
    }
  }, [selectedCell]);

  return (
    <div className="bg-white dark:bg-[#1E293B] rounded-2xl shadow-md border border-gray-200 dark:border-gray-800 overflow-hidden relative">
      <div 
        id="table-scroll-container" 
        ref={tableContainerRef} 
        tabIndex={0}
        className="overflow-auto max-h-[75vh] focus:outline-none relative isolate"
      >
        <table className="w-full text-sm text-left whitespace-nowrap border-separate border-spacing-0">
          <thead className="bg-gray-100 dark:bg-[#0B0F19] text-gray-800 dark:text-gray-200 select-none">
            {/* Header Row 1 */}
            <tr>
              {/* Agent Sticky Header (Pinned Top-Left) */}
              <th 
                rowSpan={2} 
                className="py-3.5 px-4 font-black tracking-wider uppercase text-xs border-b-2 border-b-gray-300 dark:border-b-gray-700 border-r-2 border-r-gray-300 dark:border-r-gray-700 sticky left-0 top-0 z-50 bg-gray-100 dark:bg-[#0B0F19] shadow-[2px_0_0_0_rgba(209,213,219,1)] dark:shadow-[2px_0_0_0_rgba(55,65,81,1)] min-w-[240px] w-[240px] max-w-[240px] align-middle"
              >
                Agent Name
              </th>

              {/* Role Header (Sticky Top) */}
              <th 
                rowSpan={2} 
                className="py-3.5 px-4 font-black tracking-wider uppercase text-xs border-b-2 border-b-gray-300 dark:border-b-gray-700 border-r-2 border-r-gray-300 dark:border-r-gray-700 sticky top-0 z-40 bg-gray-100 dark:bg-[#0B0F19] min-w-[120px] w-[120px] max-w-[120px] align-middle"
              >
                Role
              </th>

              {/* 7 Day Headers (Sticky Top) */}
              {DAYS_EN.map((day, idx) => {
                const isSelectedDay = selectedDayHeaderIdx === idx;
                const isToday = weekDates[idx]?.toDateString() === new Date().toDateString();
                const isFuture = isDateInFuture(weekDates[idx]);

                let headerClass = "h-[52px] px-2 text-center font-extrabold tracking-wide uppercase text-xs border-b border-gray-200 dark:border-gray-800 border-r-2 border-r-gray-300 dark:border-r-gray-700 sticky top-0 min-w-[176px] max-w-[176px] w-[176px] transition-all duration-150 select-none ";

                if (isToday) {
                  headerClass += isSelectedDay
                    ? "z-40 bg-white dark:bg-[#1E293B] ring-2 ring-inset ring-blue-500 shadow-[0_6px_20px_rgba(0,0,0,0.15),_0_0_0_1px_rgba(0,0,0,0.06)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.5),_0_0_0_1px_rgba(255,255,255,0.08)] text-gray-900 dark:text-white cursor-pointer "
                    : "z-40 bg-white dark:bg-[#1E293B] shadow-[0_6px_20px_rgba(0,0,0,0.15),_0_0_0_1px_rgba(0,0,0,0.06)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.5),_0_0_0_1px_rgba(255,255,255,0.08)] text-gray-900 dark:text-white cursor-pointer hover:bg-gray-50/90 dark:hover:bg-[#243147] ";
                } else if (isSelectedDay) {
                  headerClass += "z-40 bg-blue-100 dark:bg-blue-900/60 ring-2 ring-inset ring-blue-500 text-blue-900 dark:text-blue-100 cursor-pointer ";
                } else if (isFuture) {
                  headerClass += "z-30 bg-gray-100/60 dark:bg-[#0B0F19]/80 text-gray-400 dark:text-gray-500 cursor-not-allowed opacity-75 ";
                } else {
                  headerClass += "z-30 bg-gray-50 dark:bg-[#0F1626] hover:bg-blue-50/70 dark:hover:bg-[#192339] text-gray-800 dark:text-gray-200 cursor-pointer ";
                }

                return (
                  <th 
                    key={idx} 
                    colSpan={2} 
                    onClick={isFuture ? undefined : () => handleDayHeaderClick(idx)}
                    onDoubleClick={isFuture ? undefined : () => handleDayHeaderDoubleClick(idx)}
                    className={headerClass}
                    title={
                      isFuture
                        ? `${day} • Future Date (Summary unavailable)`
                        : isToday
                        ? `${day} • Today • Click for Daily Summary`
                        : `${day} • Click to select, click again (or double-click) for Daily Summary`
                    }
                  >
                    <div className="flex flex-col items-center justify-center gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-black tracking-wider ${isSelectedDay ? 'text-[#110195] dark:text-blue-300' : isFuture ? 'text-gray-400 dark:text-gray-500' : 'text-gray-900 dark:text-white'}`}>
                          {day}
                        </span>
                        {isToday && (
                          <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 tracking-tighter" title="Today">
                            (Today)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[11px] font-semibold ${isFuture ? 'text-gray-400 dark:text-gray-500' : 'text-gray-500 dark:text-gray-400'}`}>
                          {weekDates[idx]?.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}
                        </span>
                        {!isFuture && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-gray-200/70 dark:bg-gray-800 text-gray-600 dark:text-gray-400 font-mono">
                            Summary
                          </span>
                        )}
                      </div>
                    </div>
                  </th>
                );
              })}

              {/* Total Hours Header (Sticky Top) */}
              <th 
                rowSpan={2} 
                className="py-3.5 px-4 text-center font-black tracking-wider uppercase text-xs border-b-2 border-b-gray-300 dark:border-b-gray-700 border-l-2 border-l-gray-300 dark:border-l-gray-700 sticky top-0 z-40 bg-gray-100 dark:bg-[#0B0F19] min-w-[130px] max-w-[130px] w-[130px] align-middle"
              >
                Total Hours
              </th>
            </tr>

            {/* Header Row 2: IN / OUT Sub-headers (Sticky below Row 1) */}
            <tr>
              {DAYS_EN.map((_, idx) => {
                const isToday = weekDates[idx]?.toDateString() === new Date().toDateString();
                const isFuture = isDateInFuture(weekDates[idx]);

                return (
                  <React.Fragment key={`sub-${idx}`}>
                    <th className={`h-[34px] py-1.5 px-2 text-center font-extrabold text-xs border-b-2 border-b-gray-300 dark:border-b-gray-700 border-l border-gray-200 dark:border-gray-800 sticky top-[52px] w-[88px] min-w-[88px] max-w-[88px] align-middle ${
                      isToday
                        ? 'z-40 bg-white dark:bg-[#1E293B] shadow-[-4px_6px_14px_rgba(0,0,0,0.08)] dark:shadow-[-4px_6px_14px_rgba(0,0,0,0.4)] border-l-2 border-l-gray-300 dark:border-l-gray-600 text-gray-900 dark:text-white'
                        : isFuture
                        ? 'z-30 bg-gray-100/60 dark:bg-[#0B0F19]/80 text-gray-400 dark:text-gray-500'
                        : 'z-30 bg-gray-100 dark:bg-[#131B2E] text-gray-700 dark:text-gray-300'
                    }`}>
                      IN
                    </th>
                    <th className={`h-[34px] py-1.5 px-2 text-center font-extrabold text-xs border-b-2 border-b-gray-300 dark:border-b-gray-700 border-l border-gray-200 dark:border-gray-800 border-r-2 border-r-gray-300 dark:border-r-gray-700 sticky top-[52px] w-[88px] min-w-[88px] max-w-[88px] align-middle ${
                      isToday
                        ? 'z-40 bg-white dark:bg-[#1E293B] shadow-[4px_6px_14px_rgba(0,0,0,0.08)] dark:shadow-[4px_6px_14px_rgba(0,0,0,0.4)] border-r-2 border-r-gray-300 dark:border-r-gray-600 text-gray-900 dark:text-white'
                        : isFuture
                        ? 'z-30 bg-gray-100/60 dark:bg-[#0B0F19]/80 text-gray-400 dark:text-gray-500'
                        : 'z-30 bg-gray-100 dark:bg-[#131B2E] text-gray-700 dark:text-gray-300'
                    }`}>
                      OUT
                    </th>
                  </React.Fragment>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
            {attendanceData.map((data, rowIdx) => (
              <AttendanceRow
                key={data.agent.id}
                agent={data.agent}
                weekDates={weekDates}
                days={data.days}
                searchQuery={searchQuery}
                rowIdx={rowIdx}
                selectedCell={selectedCell}
                onCellClick={handleCellClick}
                onCellDoubleClick={handleCellDoubleClick}
              />
            ))}
            {attendanceData.length === 0 && (
              <tr>
                <td colSpan={17} className="py-16 text-center text-gray-500 dark:text-gray-400 font-medium">
                  No agents found matching the current search criteria or filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Individual Cell Details Modal */}
      <AttendanceCellModal
        modalData={viewingCellModal}
        onClose={() => setViewingCellModal(null)}
      />

      {/* Day Column Summary Modal */}
      <DaySummaryModal
        isOpen={viewingDaySummaryModal !== null}
        onClose={() => setViewingDaySummaryModal(null)}
        date={viewingDaySummaryModal?.date || null}
        dateStr={viewingDaySummaryModal?.dateStr || ''}
        dayName={viewingDaySummaryModal?.dayName || ''}
        attendanceData={attendanceData}
      />
    </div>
  );
}
