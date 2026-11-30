// src/components/assessment/AssessmentTimer.tsx
import React, { useState, useEffect } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

interface AssessmentTimerProps {
  endsAt: string;           // ISO timestamp from DB
  onTimeUp: () => void;
  partLabel: string;        // "Grammar", "Reading", etc.
}

export default function AssessmentTimer({ endsAt, onTimeUp, partLabel }: AssessmentTimerProps) {
  const [remaining, setRemaining] = useState<number>(0);
  const firedRef = React.useRef(false);
  const onTimeUpRef = React.useRef(onTimeUp);
  onTimeUpRef.current = onTimeUp;

  useEffect(() => {
    firedRef.current = false;
    const compute = () => {
      const target = new Date(endsAt).getTime();
      if (!Number.isFinite(target)) return 0;
      const diff = target - Date.now();
      return Math.max(0, Math.floor(diff / 1000));
    };
    const initial = compute();
    setRemaining(initial);
    if (initial <= 0 && !firedRef.current) {
      firedRef.current = true;
      onTimeUpRef.current();
      return;
    }
    const interval = setInterval(() => {
      const r = compute();
      setRemaining(r);
      if (r <= 0 && !firedRef.current) {
        firedRef.current = true;
        clearInterval(interval);
        onTimeUpRef.current();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const isCritical = remaining <= 60 && remaining > 0;
  const isTimeUp = remaining === 0;

  return (
    <div className={`sticky top-0 z-20 flex items-center justify-between gap-3 px-5 py-3 border-b-2 transition-colors ${
      isTimeUp
        ? 'bg-rose-50 border-rose-500'
        : isCritical
        ? 'bg-amber-50 border-[#FC9905] animate-pulse'
        : 'bg-white border-[#110195]'
    }`}>
      <div className="flex items-center gap-2">
        {isCritical ? (
          <AlertTriangle className="w-5 h-5 text-[#FC9905]" />
        ) : (
          <Clock className="w-5 h-5 text-[#110195]" />
        )}
        <span className="text-xs font-bold uppercase tracking-wider text-gray-600">
          {partLabel}
        </span>
      </div>
      <div className={`font-mono text-2xl font-black tabular-nums ${
        isTimeUp ? 'text-rose-600' : isCritical ? 'text-[#FC9905]' : 'text-[#110195]'
      }`}>
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </div>
    </div>
  );
}
