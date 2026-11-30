import React, { useRef } from 'react';
import { Search, Plus, Settings, X, ChevronUp, ChevronDown, Filter, Download, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../LanguageContext';

interface RegisterSearchBarProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  statusFilter: string;
  setStatusFilter: (val: string) => void;
  birthMonthFilter: string;
  setBirthMonthFilter: (val: string) => void;
  onAdd: () => void;
  onDownload: () => void;
  matchStats: { current: number; total: number };
  navigateMatch: (direction: 'next' | 'prev') => void;
}

export default function RegisterSearchBar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  birthMonthFilter,
  setBirthMonthFilter,
  onAdd,
  onDownload,
  matchStats,
  navigateMatch
}: RegisterSearchBarProps) {
  const { language } = useLanguage();
  const isFr = language === 'FR';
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
      <Link 
        to="/admin/register/settings" 
        className="flex items-center gap-2 bg-[#FC9905] text-white px-5 py-3 rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm shrink-0"
      >
        <Settings className="w-5 h-5" />
        <span>Settings</span>
      </Link>

      <div className="relative flex-1 min-w-[240px] max-w-md">
        <Search className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder="Search employees by name, email, phone..."
          className="w-full pl-10 pr-32 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm"
        />
        {searchQuery && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md border border-gray-200 dark:border-gray-700">
              {matchStats.total > 0 ? `${matchStats.current || 1}/${matchStats.total}` : '0 résultat'}
            </span>
            {matchStats.total > 0 && (
              <div className="flex flex-col border-l border-gray-200 dark:border-gray-700 pl-1">
                <button
                  type="button"
                  onClick={() => navigateMatch('prev')}
                  className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400 cursor-pointer"
                  title="Précédent"
                >
                  <ChevronUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateMatch('next')}
                  className="hover:text-gray-900 dark:hover:text-white p-0.5 leading-none transition-colors text-gray-400 cursor-pointer"
                  title="Suivant"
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
              title="Effacer la recherche instantanément"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* STATUS FILTER DROPDOWN */}
      <div className="relative shrink-0">
        <div className="absolute left-3 top-3.5 pointer-events-none text-gray-400">
          <Filter className="w-4 h-4 text-[#FC9905]" />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label={isFr ? "Filtrer par statut" : "Filter by status"}
          className="pl-9 pr-8 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white font-semibold text-sm focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm appearance-none cursor-pointer"
        >
          <option value="All">{isFr ? "Tous les statuts" : "All Statuses"}</option>
          <option value="Active">{isFr ? "Actif" : "Active"}</option>
          <option value="Candidate">{isFr ? "Candidat" : "Candidate"}</option>
          <option value="Selected">{isFr ? "Sélectionné" : "Selected"}</option>
          <option value="Inactive">{isFr ? "Inactif" : "Inactive"}</option>
          <option value="Fired">{isFr ? "Licencié" : "Fired"}</option>
          <option value="not_eligible_to_rehire">{isFr ? "Non réembauchable" : "Not Eligible to Rehire"}</option>
          <option value="demissionne">{isFr ? "Démissionnaire" : "Demissionné"}</option>
        </select>
        <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-4 pointer-events-none" />
      </div>

      {/* BIRTH MONTH FILTER DROPDOWN */}
      <div className="relative shrink-0 flex items-center">
        <div className="relative">
          <div className="absolute left-3 top-3.5 pointer-events-none text-gray-400">
            <Calendar className="w-4 h-4 text-[#FC9905]" />
          </div>
          <select
            value={birthMonthFilter}
            onChange={(e) => setBirthMonthFilter(e.target.value)}
            aria-label={isFr ? "Filtrer par mois de naissance" : "Filter by birth month"}
            className={`pl-9 pr-8 py-3 border rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white font-semibold text-sm focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm appearance-none cursor-pointer transition-colors ${
              birthMonthFilter !== 'All'
                ? 'border-[#FC9905] dark:border-[#FC9905] ring-1 ring-[#FC9905]/40 text-[#FC9905] dark:text-[#FC9905]'
                : 'border-gray-200 dark:border-gray-700'
            }`}
          >
            <option value="All">{isFr ? "Mois de naissance (Tous)" : "Birth Month (All)"}</option>
            <option value="1">{isFr ? "01 - Janvier" : "01 - January"}</option>
            <option value="2">{isFr ? "02 - Février" : "02 - February"}</option>
            <option value="3">{isFr ? "03 - Mars" : "03 - March"}</option>
            <option value="4">{isFr ? "04 - Avril" : "04 - April"}</option>
            <option value="5">{isFr ? "05 - Mai" : "05 - May"}</option>
            <option value="6">{isFr ? "06 - Juin" : "06 - June"}</option>
            <option value="7">{isFr ? "07 - Juillet" : "07 - July"}</option>
            <option value="8">{isFr ? "08 - Août" : "08 - August"}</option>
            <option value="9">{isFr ? "09 - Septembre" : "09 - September"}</option>
            <option value="10">{isFr ? "10 - Octobre" : "10 - October"}</option>
            <option value="11">{isFr ? "11 - Novembre" : "11 - November"}</option>
            <option value="12">{isFr ? "12 - Décembre" : "12 - December"}</option>
          </select>
          <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-4 pointer-events-none" />
        </div>
        {birthMonthFilter !== 'All' && (
          <button
            type="button"
            onClick={() => setBirthMonthFilter('All')}
            className="ml-1 p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors cursor-pointer"
            title={isFr ? "Réinitialiser le filtre du mois de naissance" : "Reset birth month filter"}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* DOWNLOAD PDF BUTTON */}
      <button
        type="button"
        onClick={onDownload}
        className="p-3 bg-[#110195] hover:bg-[#0d017a] text-white rounded-xl shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer shrink-0 flex items-center justify-center"
        title="Download PDF"
      >
        <Download className="w-5 h-5 text-white" />
      </button>
    </div>
  );
}

