import React, { useState, useEffect } from 'react';

interface AttendanceCellProps {
  time: string | null;
  targetTime: string | null;
  type: 'IN' | 'OUT';
  isWorkingDay: boolean;
  isCorrection?: boolean;
  heureDebut?: string | null;
  heureFin?: string | null;
  clockOutTime?: string | null;
  dateStr?: string;
}

export default function AttendanceCell({ 
  time, 
  targetTime, 
  type, 
  isWorkingDay, 
  isCorrection = false,
  heureDebut,
  heureFin,
  clockOutTime,
  dateStr
}: AttendanceCellProps) {
  // Timer for real-time dynamic check
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // Check every 15 seconds so late indicator updates dynamically without page refresh
    const timer = setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Helper to convert HH:MM to minutes
  const toMinutes = (timeStr: string): number => {
    if (!timeStr) return 0;
    const clean = timeStr.length >= 5 ? timeStr.substring(0, 5) : timeStr;
    const parts = clean.split(':').map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  // 1. Day Off (non-working day for agent)
  if (!isWorkingDay) {
    return (
      <div 
        className="h-10 sm:h-11 w-full flex items-center justify-center p-1 bg-gray-200/70 dark:bg-gray-800/90 text-gray-500 dark:text-gray-400 border border-gray-300/60 dark:border-gray-700 rounded-lg text-xs font-extrabold tracking-wider uppercase select-none shadow-xs"
        title="Day Off (Non-working day)"
      >
        OFF
      </div>
    );
  }

  // Check if dateStr is today (strictly current day)
  const isDateToday = (() => {
    if (!dateStr) return false;
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const todayStr = `${y}-${m}-${d}`;
    return dateStr === todayStr;
  })();

  // 2. Missing clock-in / clock-out / target time
  if (!time || !targetTime) {
    const scheduledStart = heureDebut || targetTime || '08:00';
    const scheduledStartMin = toMinutes(scheduledStart);
    const currentNowMin = now.getHours() * 60 + now.getMinutes();

    // Check if agent is late today for IN (strictly current day, working day, hasn't clocked in yet, and current time > scheduled start)
    const isLateToday = type === 'IN' && isWorkingDay && !time && isDateToday && (currentNowMin > scheduledStartMin);

    if (isLateToday) {
      return (
        <div 
          className="h-10 sm:h-11 w-full flex items-center justify-center p-1 bg-red-500/20 dark:bg-red-500/30 text-red-600 dark:text-red-400 border border-dashed border-red-300 dark:border-red-800/80 rounded-lg text-sm font-bold transition-all"
          title={`En retard : prise de poste prévue à ${scheduledStart.substring(0, 5)}`}
        >
          —
        </div>
      );
    }

    return (
      <div 
        className="h-10 sm:h-11 w-full flex items-center justify-center p-1 bg-gray-50/60 dark:bg-gray-900/40 text-gray-400 dark:text-gray-500 border border-dashed border-gray-200 dark:border-gray-800 rounded-lg text-sm font-bold"
        title="No clock-in record"
      >
        —
      </div>
    );
  }

  // Format HH:MM
  const cleanTime = time.length >= 5 ? time.substring(0, 5) : time;
  const actual = toMinutes(cleanTime);
  const expected = toMinutes(targetTime);

  let isGreen = false;
  let isRed = false;
  if (type === 'IN') {
    isGreen = actual <= expected; // On time or early
    isRed = actual > expected;    // Late
  } else {
    isGreen = actual >= expected; // Left on time or later
    isRed = actual < expected;    // Left early
  }

  return (
    <div
      className={`h-10 sm:h-11 w-full flex items-center justify-center p-1.5 border-2 rounded-lg text-xs sm:text-sm font-black font-mono tracking-tight transition-all shadow-xs relative ${
        isCorrection
          ? 'bg-amber-100/90 text-amber-950 dark:bg-amber-950/60 dark:text-amber-200 border-amber-400 dark:border-amber-500 ring-2 ring-amber-300/60 dark:ring-amber-500/40'
          : isGreen
          ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300 border-emerald-500/40'
          : isRed
          ? 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/25 dark:text-rose-300 border-rose-500/40'
          : 'bg-white/5 text-gray-500 border-gray-300 dark:border-gray-700'
      }`}
    >
      <span>{cleanTime}</span>
      {isCorrection && (
        <span 
          className="absolute -top-2 -right-1 px-1.5 py-0.2 bg-amber-400 dark:bg-amber-500 text-amber-950 text-[9px] font-black rounded-md border border-amber-300 dark:border-amber-400 shadow-xs uppercase tracking-tighter"
          title="Approved correction (Yellow Highlight)"
        >
          CORR
        </span>
      )}
    </div>
  );
}
