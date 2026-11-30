// src/components/admin/settings/assessment/SessionDetailsModal.tsx
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Award, Clock, AlertTriangle, Loader2 } from 'lucide-react';
import { assessmentService } from '../../../../services/assessmentService';
import {
  AssessmentSessionWithEmployee,
  AssessmentAttempt,
  AssessmentViolation,
  ASSESSMENT_CONFIG,
  getCandidateDisplayName,
  getCandidateDisplayEmail,
  getCandidateDisplayPhone,
} from '../../../../types/assessment';

interface Props {
  session: AssessmentSessionWithEmployee;
  isFr: boolean;
  onClose: () => void;
}

export function SessionDetailsModal({ session, isFr, onClose }: Props) {
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [violations, setViolations] = useState<AssessmentViolation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [a, v] = await Promise.all([
          assessmentService.getAttemptsBySession(session.id),
          assessmentService.getViolationsBySession(session.id),
        ]);
        setAttempts(a);
        setViolations(v);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [session.id]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = 'unset';
    };
  }, [onClose]);

  const pct = session.max_total > 0 ? Math.round((session.score_total / session.max_total) * 100) : 0;
  const isPassed = pct >= ASSESSMENT_CONFIG.passThresholdPercent;
  const empName = getCandidateDisplayName(session);
  const empEmail = getCandidateDisplayEmail(session);
  const empPhone = getCandidateDisplayPhone(session);

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className={`shrink-0 px-6 py-4 text-white flex items-center justify-between ${
          isPassed ? 'bg-gradient-to-r from-emerald-600 to-emerald-500' : 'bg-gradient-to-r from-amber-600 to-amber-500'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold">{empName}</h3>
              <p className="text-[11px] text-white/80 font-mono">{session.slug}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Candidate info card */}
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-2">
              {isFr ? 'Informations du candidat' : 'Candidate Information'}
            </h4>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">{isFr ? 'Nom :' : 'Name:'}</span>
                <span className="font-semibold text-gray-900 dark:text-white">{empName}</span>
              </div>
              {empEmail && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">Email:</span>
                  <span className="font-mono text-gray-900 dark:text-white">{empEmail}</span>
                </div>
              )}
              {empPhone && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{isFr ? 'Téléphone :' : 'Phone:'}</span>
                  <span className="font-mono text-gray-900 dark:text-white">{empPhone}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-blue-200/50">
                <span className="text-gray-500">Slug:</span>
                <code className="text-[10px] bg-white/60 dark:bg-gray-900/60 px-1.5 py-0.5 rounded font-mono">{session.slug}</code>
              </div>
            </div>
          </div>

          {/* Score global */}
          <div className={`p-5 rounded-2xl border-2 text-center ${
            isPassed ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
          }`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
              {isFr ? 'Score Global' : 'Overall Score'}
            </p>
            <p className={`text-5xl font-black mt-1 ${isPassed ? 'text-emerald-600' : 'text-amber-600'}`}>
              {session.score_total}/{session.max_total}
            </p>
            <p className={`text-sm font-bold mt-1 ${isPassed ? 'text-emerald-700' : 'text-amber-700'}`}>
              {pct}% — {isPassed ? (isFr ? 'RÉUSSI' : 'PASSED') : (isFr ? 'NON RÉUSSI' : 'NOT PASSED')}
            </p>
            <p className="text-[10px] text-gray-500 mt-2">
              {isFr ? 'Tentative' : 'Attempt'} #{session.attempt_number} • {isFr ? 'Seuil' : 'Threshold'}: {ASSESSMENT_CONFIG.passThresholdPercent}%
            </p>
          </div>

          {/* Détail par partie */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
              <p className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">Grammar</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                {session.score_grammar}/{session.max_grammar}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800">
              <p className="text-[10px] font-bold uppercase text-purple-600 dark:text-purple-400">Reading</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                {session.score_reading}/{session.max_reading}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <p className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">Typing</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                {session.score_typing}/{session.max_typing}
              </p>
            </div>
          </div>

          {/* Anti-triche */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              {isFr ? 'Anti-triche' : 'Anti-cheat'}
            </h4>
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 text-center">
                <p className="text-[10px] text-gray-500">{isFr ? 'Tab switches' : 'Tab switches'}</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white">{session.tab_switches}</p>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 text-center">
                <p className="text-[10px] text-gray-500">{isFr ? 'Refreshes' : 'Refreshes'}</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white">{session.refresh_count}</p>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 text-center">
                <p className="text-[10px] text-gray-500">DevTools</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white">{session.devtools_detected}</p>
              </div>
            </div>
          </div>

          {/* Historique tentatives */}
          {loading ? (
            <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-[#FC9905]" /></div>
          ) : attempts.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#FC9905]" />
                {isFr ? 'Tentatives précédentes' : 'Previous attempts'}
              </h4>
              <div className="space-y-1.5">
                {attempts.map((a) => (
                  <div key={a.id} className="p-3 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                      {isFr ? 'Tentative' : 'Attempt'} #{a.attempt_number}
                    </span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      {a.score_total}/{ASSESSMENT_CONFIG.maxScores.total}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#110195] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer"
          >
            {isFr ? 'Fermer' : 'Close'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
