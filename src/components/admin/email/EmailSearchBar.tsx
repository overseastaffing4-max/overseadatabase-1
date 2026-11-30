// src/components/admin/email/EmailSearchBar.tsx
import React, { useRef } from 'react';
import {
  Search, Plus, Settings, X, ChevronUp, ChevronDown,
  Filter, Download, RotateCcw,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface EmailSearchBarProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  dateFilter: string;
  setDateFilter: (val: string) => void;
  onAdd: () => void;
  onDownload: () => void;
  onReset: () => void;
  matchStats: { current: number; total: number };
  navigateMatch: (direction: 'next' | 'prev') => void;
}

export function EmailSearchBar({
  searchQuery, setSearchQuery,
  dateFilter, setDateFilter,
  onAdd, onDownload, onReset,
  matchStats, navigateMatch,
}: EmailSearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClear = () => {
    setSearchQuery('');
    if (inputRef.current) inputRef.current.focus();
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Settings */}
      <Link
        to="/email/setting"
        className="flex items-center gap-2 bg-[#FC9905] text-white px-5 py-3 rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm shrink-0"
      >
        <Settings className="w-5 h-5" />
        <span>Settings</span>
      </Link>

      {/* Search Input */}
      <div className="relative flex-1 min-w-[240px] max-w-md">
        <Search className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Rechercher par nom, organisation, email..."
          className="w-full pl-10 pr-32 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm"
        />
        {searchQuery && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <span className="text-xs font-bold text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-md border border-gray-200 dark:border-gray-700">
              {matchStats.total > 0 ? `${matchStats.current || 1}/${matchStats.total}` : '0'}
            </span>
            {matchStats.total > 0 && (
              <div className="flex flex-col border-l border-gray-200 pl-1">
                <button
                  type="button"
                  onClick={() => navigateMatch('prev')}
                  className="hover:text-gray-900 p-0.5 text-gray-400 cursor-pointer"
                >
                  <ChevronUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateMatch('next')}
                  className="hover:text-gray-900 p-0.5 text-gray-400 cursor-pointer"
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleClear}
              className="p-1 hover:bg-gray-200 rounded-full text-gray-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Date Filter */}
      <div className="relative shrink-0">
        <Filter className="w-4 h-4 text-[#FC9905] absolute left-3 top-3.5 pointer-events-none" />
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="pl-9 pr-3 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white font-semibold text-sm focus:ring-2 focus:ring-[#FC9905] outline-none shadow-sm cursor-pointer"
        />
      </div>

      {/* Reset */}
      <button
        type="button"
        onClick={onReset}
        className="p-3 bg-red-50 text-red-600 border border-red-200 rounded-xl hover:bg-red-100 transition-all cursor-pointer shrink-0"
        title="Reset Filters"
      >
        <RotateCcw className="w-5 h-5" />
      </button>

      {/* Download */}
      <button
        type="button"
        onClick={onDownload}
        className="p-3 bg-[#110195] hover:bg-[#0d017a] text-white rounded-xl shadow-sm transition-all cursor-pointer shrink-0"
        title="Download PDF"
      >
        <Download className="w-5 h-5" />
      </button>

      {/* Add */}
      <button
        type="button"
        onClick={onAdd}
        className="flex items-center gap-2 bg-[#FC9905] text-white px-5 py-3 rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm shrink-0"
      >
        <Plus className="w-5 h-5" />
        <span>Add Email</span>
      </button>
    </div>
  );
}
