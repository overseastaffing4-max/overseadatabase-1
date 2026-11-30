// src/components/admin/followup/FollowupSearchBar.tsx
import React, { useRef } from 'react';
import {
  Search, Settings, X, ChevronUp, ChevronDown, Filter,
  Download, RotateCcw, Plus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';

interface FollowupSearchBarProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  statusFilter: string;
  setStatusFilter: (val: string) => void;
  assessmentFilter: string;
  setAssessmentFilter: (val: string) => void;
  interviewFilter: string;
  setInterviewFilter: (val: string) => void;
  onAdd: () => void;
  onDownload: () => void;
  onReset: () => void;
  matchStats: { current: number; total: number };
  navigateMatch: (direction: 'next' | 'prev') => void;
  showAddButton?: boolean;
}

export function FollowupSearchBar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  assessmentFilter,
  setAssessmentFilter,
  interviewFilter,
  setInterviewFilter,
  onAdd,
  onDownload,
  onReset,
  matchStats,
  navigateMatch,
  showAddButton = true,
}: FollowupSearchBarProps) {
  const { t } = useFollowupLanguage();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      navigateMatch(e.key === 'ArrowDown' ? 'next' : 'prev');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      navigateMatch(e.shiftKey ? 'prev' : 'next');
    }
  };

  const handleClear = () => {
    setSearchQuery('');
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* SETTINGS BUTTON */}
      <Link
        to="/followup/setting"
        className="flex items-center gap-2 bg-[#FC9905] text-white px-5 py-3 rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm shrink-0"
      >
        <Settings className="w-5 h-5" />
        <span>{t('Paramètres', 'Settings')}</span>
      </Link>

      {/* ✅ BOUTON + NEW FOLLOW-UP (AFFICHE UNIQUEMENT SI SI AUTHENTIFIE) */}
      {showAddButton && (
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-2 bg-[#FC9905] text-[#110195] hover:text-white px-5 py-3 rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm shrink-0 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>{t('Nouveau Suivi', 'New Follow-up')}</span>
        </button>
      )}

      {/* SEARCH INPUT */}
      <div className="relative flex-1 min-w-[240px] max-w-md">
        <Search className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder={t('Rechercher par organisation, applicant, username...', 'Search by organization, name, username...')}
          className="w-full pl-10 pr-32 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm"
        />
        {searchQuery && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md border border-gray-200 dark:border-gray-700">
              {matchStats.total > 0 ? `${matchStats.current || 1}/${matchStats.total}` : t('0 résultat', '0 results')}
            </span>
            {matchStats.total > 0 && (
              <div className="flex flex-col border-l border-gray-200 dark:border-gray-700 pl-1">
                <button
                  type="button"
                  onClick={() => navigateMatch('prev')}
                  className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400 cursor-pointer"
                  title="Previous"
                >
                  <ChevronUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateMatch('next')}
                  className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400 cursor-pointer"
                  title="Next"
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>
            )}
            <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-0.5"></div>
            <button
              type="button"
              onClick={handleClear}
              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* STATUS FILTER */}
      <div className="relative shrink-0">
        <div className="absolute left-3 top-3.5 pointer-events-none text-gray-400">
          <Filter className="w-4 h-4 text-[#FC9905]" />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="pl-9 pr-8 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white font-semibold text-sm focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm appearance-none cursor-pointer"
        >
          <option value="all">{t('Tous statuts', 'All statuses')}</option>
          <option value="in_progress">{t('En cours', 'In Progress')}</option>
          <option value="completed">{t('Complété', 'Completed')}</option>
          <option value="rejected">{t('Rejeté', 'Rejected')}</option>
          <option value="not_qualified">{t('Non Qualifié', 'Not Qualified')}</option>
        </select>
        <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-4 pointer-events-none" />
      </div>

      {/* ASSESSMENT FILTER */}
      <div className="relative shrink-0">
        <select
          value={assessmentFilter}
          onChange={(e) => setAssessmentFilter(e.target.value)}
          className="pl-3 pr-8 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white font-semibold text-sm focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm appearance-none cursor-pointer"
        >
          <option value="all">{t('Tous assessments', 'All assessments')}</option>
          <option value="has_upcoming">{t('En attente', 'Upcoming')}</option>
          <option value="has_done">{t('Complété', 'Done')}</option>
          <option value="has_not_completed">{t('Non terminé', 'Not completed')}</option>
          <option value="none">{t('Aucun', 'None')}</option>
        </select>
        <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-4 pointer-events-none" />
      </div>

      {/* INTERVIEW FILTER */}
      <div className="relative shrink-0">
        <select
          value={interviewFilter}
          onChange={(e) => setInterviewFilter(e.target.value)}
          className="pl-3 pr-8 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white font-semibold text-sm focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm appearance-none cursor-pointer"
        >
          <option value="all">{t('Toutes interviews', 'All interviews')}</option>
          <option value="has_upcoming">{t('En attente', 'Upcoming')}</option>
          <option value="has_done">{t('Complété', 'Done')}</option>
          <option value="has_not_completed">{t('Non terminé', 'Not completed')}</option>
          <option value="none">{t('Aucune', 'None')}</option>
        </select>
        <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-4 pointer-events-none" />
      </div>

      {/* RESET BUTTON */}
      <button
        type="button"
        onClick={onReset}
        className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-all cursor-pointer shrink-0 flex items-center justify-center"
        title={t('Réinitialiser les filtres', 'Reset filters')}
      >
        <RotateCcw className="w-5 h-5" />
      </button>

      {/* DOWNLOAD BUTTON */}
      <button
        type="button"
        onClick={onDownload}
        className="p-3 bg-[#110195] hover:bg-[#0d017a] text-white rounded-xl shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer shrink-0 flex items-center justify-center"
        title={t('Télécharger PDF', 'Download PDF')}
      >
        <Download className="w-5 h-5 text-white" />
      </button>
    </div>
  );
}

export default FollowupSearchBar;