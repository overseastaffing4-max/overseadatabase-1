// src/components/admin/followup/FollowupTable.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Eye, ArrowUpDown, ClipboardList, Video, Mail, Pencil, Trash2,
} from 'lucide-react';
import { FollowupWithStats } from '../../../services/followupService';
import { FollowupItemsDetailsModal } from './FollowupItemsDetailsModal';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';
import { formatTimestampLocal } from '../../../utils/dateUtils';

export interface FollowupTableProps {
  followups: FollowupWithStats[];
  onView: (followup: FollowupWithStats) => void;
  searchQuery: string;
  onEdit?: (followup: FollowupWithStats) => void;
  onDeleteClick?: (followup: FollowupWithStats) => void;
  isPrincipal?: boolean;
  isAuthVerified?: boolean;
}

type SortField = 'status' | 'organization_name' | 'person_name' | 'user_name' | 'created_at';
type SortOrder = 'asc' | 'desc';

const HighlightMatch = ({ text, query }: { text: string | null | undefined; query: string }) => {
  const val = text !== null && text !== undefined ? String(text) : '';
  if (!val) return <>-</>;
  if (!query || !query.trim()) return <>{val}</>;

  const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = val.split(new RegExp(`(${escapeRegExp(query.trim())})`, 'gi'));

  return (
    <>
      {parts.map((part, i) =>
        (part || '').toLowerCase() === (query || '').trim().toLowerCase() ? (
          <mark
            key={i}
            className="search-highlight-match rounded-sm bg-yellow-300 px-0.5 text-gray-900 dark:bg-yellow-500/80 dark:text-white font-semibold transition-all duration-200 inline-block"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
};

const getStatusBadge = (status: string, t: (fr: string, en: string) => string) => {
  const config: Record<string, { label: string; className: string }> = {
    pending: {
      label: t('En attente', 'Pending'),
      className: 'bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 border-yellow-500/30',
    },
    in_progress: {
      label: t('En cours', 'In Progress'),
      className: 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30',
    },
    completed: {
      label: t('Complété', 'Completed'),
      className: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    },
    rejected: {
      label: t('Rejeté', 'Rejected'),
      className: 'bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30',
    },
    not_qualified: {
      label: t('Non Qualifié', 'Not Qualified'),
      className: 'bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30',
    },
  };

  const c = config[status] || {
    label: status || t('Inconnu', 'Unknown'),
    className: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700',
  };

  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${c.className}`}>
      {c.label}
    </span>
  );
};

export function FollowupTable({
  followups,
  onView,
  searchQuery,
  onEdit,
  onDeleteClick,
  isPrincipal,
  isAuthVerified,
}: FollowupTableProps) {
  const { t } = useFollowupLanguage();
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedItemsModal, setSelectedItemsModal] = useState<{
    followup: FollowupWithStats;
    tab: 'assessments' | 'interviews' | 'emails';
  } | null>(null);

  // Cell Selection & Keyboard Navigation
  const [activeCell, setActiveCell] = useState<{ row: number; col: number } | null>(null);
  const cellRefs = useRef<Record<string, HTMLTableCellElement | null>>({});
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const MAX_COLS = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  useEffect(() => {
    setActiveCell(null);
  }, [searchQuery, currentPage, itemsPerPage, sortField, sortOrder]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc'); // Default DESC for new column
    }
  };

  const getSortValue = (f: FollowupWithStats, field: SortField) => {
    switch (field) {
      case 'status': return (f.status || '').toLowerCase();
      case 'organization_name': return (f.organization_name || '').toLowerCase();
      case 'person_name': return (f.person_name || '').toLowerCase();
      case 'user_name': return (f.user_name || '').toLowerCase();
      case 'created_at': return f.created_at || '';
      default: return '';
    }
  };

  const sortedFollowups = [...followups].sort((a, b) => {
    const valA = getSortValue(a, sortField);
    const valB = getSortValue(b, sortField);
    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(sortedFollowups.length / itemsPerPage);
  const paginatedFollowups = sortedFollowups.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Handle cell action on Enter / Click
  const handleCellAction = (row: number, col: number) => {
    const target = paginatedFollowups[row];
    if (!target) return;
    if (col === 5) {
      setSelectedItemsModal({ followup: target, tab: 'assessments' });
    } else if (col === 6) {
      setSelectedItemsModal({ followup: target, tab: 'interviews' });
    } else if (col === 7) {
      setSelectedItemsModal({ followup: target, tab: 'emails' });
    } else if (col === 8) {
      if (isAuthVerified && onEdit) {
        onEdit(target);
      } else {
        onView(target);
      }
    } else {
      onView(target);
    }
  };

  const handleCellClick = (row: number, col: number) => {
    if (activeCell?.row === row && activeCell?.col === col) {
      // 2nd click on the same cell triggers action
      handleCellAction(row, col);
    } else {
      setActiveCell({ row, col });
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent | KeyboardEvent) => {
    const activeTag = document.activeElement?.tagName?.toLowerCase();
    if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
      return;
    }
    if (selectedItemsModal) return;

    if (!activeCell) return;

    let newRow = activeCell.row;
    let newCol = activeCell.col;
    const maxRows = paginatedFollowups.length;

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        newRow = Math.max(0, activeCell.row - 1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        newRow = Math.min(maxRows - 1, activeCell.row + 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        newCol = Math.max(0, activeCell.col - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        newCol = Math.min(MAX_COLS - 1, activeCell.col + 1);
        break;
      case 'Home':
        e.preventDefault();
        newCol = 0;
        break;
      case 'End':
        e.preventDefault();
        newCol = MAX_COLS - 1;
        break;
      case 'Tab':
        e.preventDefault();
        if (e.shiftKey) {
          if (activeCell.col > 0) {
            newCol = activeCell.col - 1;
          } else if (activeCell.row > 0) {
            newRow = activeCell.row - 1;
            newCol = MAX_COLS - 1;
          }
        } else {
          if (activeCell.col < MAX_COLS - 1) {
            newCol = activeCell.col + 1;
          } else if (activeCell.row < maxRows - 1) {
            newRow = activeCell.row + 1;
            newCol = 0;
          }
        }
        break;
      case 'Escape':
        setActiveCell(null);
        return;
      case 'Enter':
        e.preventDefault();
        handleCellAction(activeCell.row, activeCell.col);
        return;
      default:
        return;
    }

    setActiveCell({ row: newRow, col: newCol });
  };

  // Keep activeCell smoothly in view
  useEffect(() => {
    if (activeCell) {
      const key = `${activeCell.row}-${activeCell.col}`;
      const ref = cellRefs.current[key];
      ref?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeCell]);

  // Global window listener for arrow keys when activeCell is selected
  useEffect(() => {
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (activeCell) {
        handleKeyDown(e);
      }
    };
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [activeCell, paginatedFollowups, selectedItemsModal]);

  const isCellActive = (r: number, c: number) => activeCell?.row === r && activeCell?.col === c;
  const getCellSelectedClass = (r: number, c: number) =>
    isCellActive(r, c)
      ? 'ring-2 ring-[#FC9905] ring-inset bg-[#FC9905]/10 font-medium'
      : '';

  const SortHeader = ({ field, label }: { field: SortField; label: string }) => (
    <th
      onClick={() => handleSort(field)}
      className="sticky top-0 z-20 cursor-pointer border-r border-gray-300 bg-gray-100 px-4 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-600 transition-colors hover:bg-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800"
    >
      <div className="flex items-center gap-2">
        <span>{label}</span>
        <ArrowUpDown className={`h-3.5 w-3.5 shrink-0 ${sortField === field ? 'text-[#FC9905]' : 'text-gray-400'}`} />
      </div>
    </th>
  );

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="mt-6 overflow-hidden rounded-2xl border border-gray-300 bg-white shadow-xl dark:border-gray-700 dark:bg-[#1E293B] outline-none"
    >
      <div ref={tableContainerRef} className="max-h-[calc(100vh-300px)] overflow-auto">
        <table className="min-w-[1200px] w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-gray-300 dark:border-gray-700">
              <th className="sticky top-0 z-20 w-16 border-r border-gray-300 bg-gray-100 px-4 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                #
              </th>
              <SortHeader field="status" label={t('Statut', 'Status')} />
              <SortHeader field="organization_name" label={t('Organisation', 'Organization')} />
              <SortHeader field="person_name" label={t('Applicant', 'Applicant')} />
              <SortHeader field="user_name" label={t('Username', 'Username')} />

              <th className="sticky top-0 z-20 border-r border-gray-300 bg-gray-100 px-4 py-4 text-center text-xs font-bold uppercase tracking-wider text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                <div className="flex items-center justify-center gap-1.5">
                  <ClipboardList className="h-3.5 w-3.5 text-[#110195] dark:text-[#FC9905]" />
                  <span>{t('Assessments', 'Assessments')}</span>
                </div>
              </th>

              <th className="sticky top-0 z-20 border-r border-gray-300 bg-gray-100 px-4 py-4 text-center text-xs font-bold uppercase tracking-wider text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                <div className="flex items-center justify-center gap-1.5">
                  <Video className="h-3.5 w-3.5 text-[#110195] dark:text-[#FC9905]" />
                  <span>{t('Interviews', 'Interviews')}</span>
                </div>
              </th>

              <th className="sticky top-0 z-20 border-r border-gray-300 bg-gray-100 px-4 py-4 text-center text-xs font-bold uppercase tracking-wider text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                <div className="flex items-center justify-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#110195] dark:text-[#FC9905]" />
                  <span>{t('Emails', 'Emails')}</span>
                </div>
              </th>

              <SortHeader field="created_at" label={t('Date Création', 'Created')} />

              <th className="sticky right-0 top-0 z-30 min-w-[140px] border-l-2 border-gray-300 bg-gray-100 px-4 py-4 text-right text-xs font-bold uppercase tracking-wider text-gray-600 shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                {t('Actions', 'Actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {paginatedFollowups.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-12 text-center text-sm text-gray-500 dark:text-gray-400">
                  {t('Aucun follow-up trouvé.', 'No follow-ups found.')}
                </td>
              </tr>
            ) : (
              paginatedFollowups.map((f, idx) => (
                <tr
                  key={f.id}
                  className="border-b border-gray-200 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-slate-800/50"
                >
                  {/* Col 0: # */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-0`] = el; }}
                    tabIndex={-1}
                    onClick={() => handleCellClick(idx, 0)}
                    onDoubleClick={() => handleCellAction(idx, 0)}
                    className={`whitespace-nowrap border-r border-gray-200 px-4 py-4 text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400 cursor-pointer select-text transition-colors ${getCellSelectedClass(idx, 0)}`}
                    title="Click to select (Enter to view details)"
                  >
                    {(currentPage - 1) * itemsPerPage + idx + 1}
                  </td>

                  {/* Col 1: Status */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-1`] = el; }}
                    tabIndex={-1}
                    onClick={() => handleCellClick(idx, 1)}
                    onDoubleClick={() => handleCellAction(idx, 1)}
                    className={`min-w-[120px] whitespace-nowrap border-r border-gray-200 px-4 py-4 dark:border-gray-700 cursor-pointer select-text transition-colors ${getCellSelectedClass(idx, 1)}`}
                    title="Click to select (Enter to view details)"
                  >
                    {getStatusBadge(f.status, t)}
                  </td>

                  {/* Col 2: Organization */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-2`] = el; }}
                    tabIndex={-1}
                    onClick={() => handleCellClick(idx, 2)}
                    onDoubleClick={() => handleCellAction(idx, 2)}
                    className={`min-w-[200px] border-r border-gray-200 px-4 py-4 text-sm text-gray-900 dark:border-gray-700 dark:text-white cursor-pointer select-text transition-colors ${getCellSelectedClass(idx, 2)}`}
                    title="Click to select (Enter to view details)"
                  >
                    <div className="flex items-center gap-2">
                      <HighlightMatch text={f.organization_name || '-'} query={searchQuery} />
                      {f.delete_pending && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-300 dark:border-orange-800 animate-pulse">
                          {t('Suppression en attente', 'Pending deletion')}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Col 3: Applicant */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-3`] = el; }}
                    tabIndex={-1}
                    onClick={() => handleCellClick(idx, 3)}
                    onDoubleClick={() => handleCellAction(idx, 3)}
                    className={`min-w-[180px] border-r border-gray-200 px-4 py-4 text-sm font-bold text-gray-900 dark:border-gray-700 dark:text-white cursor-pointer select-text transition-colors ${getCellSelectedClass(idx, 3)}`}
                    title="Click to select (Enter to view details)"
                  >
                    <HighlightMatch text={f.person_name || '-'} query={searchQuery} />
                  </td>

                  {/* Col 4: Username */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-4`] = el; }}
                    tabIndex={-1}
                    onClick={() => handleCellClick(idx, 4)}
                    onDoubleClick={() => handleCellAction(idx, 4)}
                    className={`min-w-[150px] border-r border-gray-200 px-4 py-4 text-sm text-gray-600 dark:border-gray-700 dark:text-gray-300 cursor-pointer select-text transition-colors ${getCellSelectedClass(idx, 4)}`}
                    title="Click to select (Enter to view details)"
                  >
                    <HighlightMatch text={f.user_name || '-'} query={searchQuery} />
                  </td>

                  {/* Col 5: Assessments */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-5`] = el; }}
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(idx, 5);
                      setSelectedItemsModal({ followup: f, tab: 'assessments' });
                    }}
                    className={`min-w-[130px] whitespace-nowrap border-r border-gray-200 px-4 py-4 text-center dark:border-gray-700 cursor-pointer hover:bg-purple-50/50 dark:hover:bg-purple-950/20 transition-colors ${getCellSelectedClass(idx, 5)}`}
                    title="Click to view assessments details"
                  >
                    <div className="inline-flex flex-col items-center gap-0.5">
                      {/* Ratio principal */}
                      <div className="inline-flex items-center gap-1.5 font-bold text-sm">
                        <ClipboardList className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        <span className={
                          f.assessments_count === 0
                            ? 'text-gray-400'
                            : f.assessments_done === f.assessments_count
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : f.assessments_done === 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }>
                          {f.assessments_count === 0 ? '—' : `${f.assessments_done}/${f.assessments_count}`}
                        </span>
                      </div>
                      {/* Petits indicateurs optionnels */}
                      {(f.assessments_upcoming > 0 || f.assessments_not_completed > 0) && (
                        <div className="flex items-center gap-1 text-[10px] font-semibold">
                          {f.assessments_upcoming > 0 && (
                            <span className="text-orange-600 dark:text-orange-400">
                              {f.assessments_upcoming} up
                            </span>
                          )}
                          {f.assessments_not_completed > 0 && (
                            <span className="text-rose-600 dark:text-rose-400">
                              {f.assessments_not_completed} nc
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Col 6: Interviews */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-6`] = el; }}
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(idx, 6);
                      setSelectedItemsModal({ followup: f, tab: 'interviews' });
                    }}
                    className={`min-w-[130px] whitespace-nowrap border-r border-gray-200 px-4 py-4 text-center dark:border-gray-700 cursor-pointer hover:bg-orange-50/50 dark:hover:bg-orange-950/20 transition-colors ${getCellSelectedClass(idx, 6)}`}
                    title="Click to view interviews details"
                  >
                    <div className="inline-flex flex-col items-center gap-0.5">
                      {/* Ratio principal */}
                      <div className="inline-flex items-center gap-1.5 font-bold text-sm">
                        <Video className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                        <span className={
                          f.interviews_count === 0
                            ? 'text-gray-400'
                            : f.interviews_done === f.interviews_count
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : f.interviews_done === 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }>
                          {f.interviews_count === 0 ? '—' : `${f.interviews_done}/${f.interviews_count}`}
                        </span>
                      </div>
                      {/* Petits indicateurs optionnels */}
                      {(f.interviews_upcoming > 0 || f.interviews_not_completed > 0) && (
                        <div className="flex items-center gap-1 text-[10px] font-semibold">
                          {f.interviews_upcoming > 0 && (
                            <span className="text-orange-600 dark:text-orange-400">
                              {f.interviews_upcoming} up
                            </span>
                          )}
                          {f.interviews_not_completed > 0 && (
                            <span className="text-rose-600 dark:text-rose-400">
                              {f.interviews_not_completed} nc
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Col 7: Emails */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-7`] = el; }}
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(idx, 7);
                      setSelectedItemsModal({ followup: f, tab: 'emails' });
                    }}
                    className={`min-w-[130px] whitespace-nowrap border-r border-gray-200 px-4 py-4 text-center dark:border-gray-700 cursor-pointer hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors ${getCellSelectedClass(idx, 7)}`}
                    title="Click to view emails details"
                  >
                    <span className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400">
                      <Mail className="h-4 w-4" />
                      <span>{f.emails_count}</span>
                    </span>
                  </td>

                  {/* Col 8: Created */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-8`] = el; }}
                    tabIndex={-1}
                    onClick={() => handleCellClick(idx, 8)}
                    onDoubleClick={() => handleCellAction(idx, 8)}
                    className={`min-w-[130px] border-r border-gray-200 px-4 py-4 text-xs font-medium text-gray-600 dark:border-gray-700 dark:text-gray-300 cursor-pointer select-text transition-colors ${getCellSelectedClass(idx, 8)}`}
                    title="Click to select (Enter to view details)"
                  >
                    {f.created_at ? formatTimestampLocal(f.created_at) : 'N/A'}
                  </td>

                  {/* Col 9: Actions */}
                  <td
                    ref={(el) => { cellRefs.current[`${idx}-9`] = el; }}
                    tabIndex={-1}
                    onClick={() => handleCellClick(idx, 9)}
                    className={`sticky right-0 z-10 whitespace-nowrap border-l-2 border-gray-300 bg-white px-4 py-4 text-right shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)] dark:border-gray-700 dark:bg-[#1E293B] ${getCellSelectedClass(idx, 9)}`}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      {/* Eye (always visible) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onView(f);
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-400 cursor-pointer"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {/* Pencil (if auth) */}
                      {isAuthVerified && onEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(f);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100 transition-all dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-400 cursor-pointer"
                          title="Edit follow-up"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      {/* Trash2 (if auth) */}
                      {isAuthVerified && onDeleteClick && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteClick(f);
                          }}
                          className={`relative inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-all cursor-pointer ${
                            f.delete_pending
                              ? 'border-orange-300 bg-orange-50 text-orange-600 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-400'
                              : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400'
                          }`}
                          title={
                            f.delete_pending
                              ? 'Deletion pending approval'
                              : isPrincipal
                                ? 'Delete (direct)'
                                : 'Request deletion (requires approval)'
                          }
                        >
                          <Trash2 className="w-4 h-4" />
                          {f.delete_pending && (
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION FOOTER */}
      <div className="flex flex-col gap-4 border-t border-gray-300 bg-gray-50 px-6 py-4 dark:border-gray-700 dark:bg-gray-900/30 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {sortedFollowups.length === 0
              ? t('Affichage 0 à 0 sur 0 entrées', 'Showing 0 to 0 of 0 entries')
              : t(
                  `Affichage ${(currentPage - 1) * itemsPerPage + 1} à ${Math.min(currentPage * itemsPerPage, sortedFollowups.length)} sur ${sortedFollowups.length} entrées`,
                  `Showing ${(currentPage - 1) * itemsPerPage + 1} to ${Math.min(currentPage * itemsPerPage, sortedFollowups.length)} of ${sortedFollowups.length} entries`
                )}
          </span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-700 outline-none focus:ring-2 focus:ring-[#FC9905] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <option value={10}>10 {t('par page', 'per page')}</option>
            <option value={25}>25 {t('par page', 'per page')}</option>
            <option value={50}>50 {t('par page', 'per page')}</option>
            <option value={100}>100 {t('par page', 'per page')}</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800 cursor-pointer"
          >
            {t('Précédent', 'Previous')}
          </button>

          <div className="flex gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  currentPage === page
                    ? 'bg-[#FC9905] text-white'
                    : 'text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-800'
                }`}
              >
                {page}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800 cursor-pointer"
          >
            {t('Suivant', 'Next')}
          </button>
        </div>
      </div>

      {selectedItemsModal && (
        <FollowupItemsDetailsModal
          followup={selectedItemsModal.followup}
          initialTab={selectedItemsModal.tab}
          onClose={() => setSelectedItemsModal(null)}
        />
      )}
    </div>
  );
}

export default FollowupTable;