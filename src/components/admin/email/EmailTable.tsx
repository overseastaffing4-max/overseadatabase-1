// src/components/admin/email/EmailTable.tsx
import React, { useState } from 'react';
import { Eye, ArrowUpDown, Mail, Building2, User, Calendar } from 'lucide-react';
import { EmailRecord } from '../../../services/emailService';
import { formatTimestampLocal } from '../../../utils/dateUtils';

interface EmailTableProps {
  emails: EmailRecord[];
  onView: (email: EmailRecord) => void;
  searchQuery: string;
}

type SortField = 'nom' | 'organisation' | 'email' | 'created_at';

const HighlightMatch = ({ text, query }: { text: string | null; query: string }) => {
  if (!text) return <>—</>;
  if (!query || !query.trim()) return <>{text}</>;

  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escape(query.trim())})`, 'gi'));

  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.trim().toLowerCase() ? (
          <mark key={i} className="bg-yellow-300 dark:bg-yellow-500/80 text-gray-900 dark:text-white rounded-sm px-0.5 font-semibold">
            {part}
          </mark>
        ) : part
      )}
    </>
  );
};

export function EmailTable({ emails, onView, searchQuery }: EmailTableProps) {
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sortedEmails = [...emails].sort((a, b) => {
    let valA = '', valB = '';
    switch (sortField) {
      case 'nom': valA = (a.nom || '').toLowerCase(); valB = (b.nom || '').toLowerCase(); break;
      case 'organisation': valA = (a.organisation || '').toLowerCase(); valB = (b.organisation || '').toLowerCase(); break;
      case 'email': valA = (a.email || '').toLowerCase(); valB = (b.email || '').toLowerCase(); break;
      case 'created_at': valA = a.created_at; valB = b.created_at; break;
    }
    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(sortedEmails.length / itemsPerPage) || 1;
  const paginated = sortedEmails.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const SortHeader = ({ field, label }: { field: SortField; label: string }) => (
    <th
      onClick={() => handleSort(field)}
      className="sticky top-0 z-20 cursor-pointer border-r border-gray-300 bg-gray-100 px-4 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-600 hover:bg-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
    >
      <div className="flex items-center gap-2">
        <span>{label}</span>
        <ArrowUpDown className={`h-3.5 w-3.5 shrink-0 ${sortField === field ? 'text-[#FC9905]' : 'text-gray-400'}`} />
      </div>
    </th>
  );

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-gray-300 bg-white shadow-xl dark:border-gray-700 dark:bg-[#1E293B]">
      <div className="max-h-[calc(100vh-300px)] overflow-auto">
        <table className="min-w-[1000px] w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-gray-300 dark:border-gray-700">
              <th className="sticky top-0 z-20 w-16 border-r border-gray-300 bg-gray-100 px-4 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                #
              </th>
              <SortHeader field="nom" label="Nom" />
              <SortHeader field="organisation" label="Organisation" />
              <SortHeader field="email" label="Email" />
              <th className="sticky top-0 z-20 border-r border-gray-300 bg-gray-100 px-4 py-4 text-left text-xs font-bold uppercase tracking-wider text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                Message
              </th>
              <SortHeader field="created_at" label="Date" />
              <th className="sticky right-0 top-0 z-30 min-w-[100px] border-l-2 border-gray-300 bg-gray-100 px-4 py-4 text-right text-xs font-bold uppercase tracking-wider text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-500">
                  Aucun email trouvé.
                </td>
              </tr>
            ) : (
              paginated.map((em, idx) => (
                <tr key={em.id} className="border-b border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-slate-800/50">
                  <td className="whitespace-nowrap border-r border-gray-200 px-4 py-4 text-sm text-gray-500 dark:border-gray-700">
                    {(currentPage - 1) * itemsPerPage + idx + 1}
                  </td>

                  {/* Nom */}
                  <td className="min-w-[150px] border-r border-gray-200 px-4 py-4 text-sm font-bold text-gray-900 dark:border-gray-700 dark:text-white">
                    <HighlightMatch text={em.nom} query={searchQuery} />
                  </td>

                  {/* Organisation */}
                  <td className="min-w-[180px] border-r border-gray-200 px-4 py-4 text-sm text-gray-900 dark:border-gray-700 dark:text-white">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#FC9905] shrink-0" />
                      <HighlightMatch text={em.organisation} query={searchQuery} />
                    </div>
                  </td>

                  {/* Email */}
                  <td className="min-w-[200px] border-r border-gray-200 px-4 py-4 text-sm text-blue-600 dark:border-gray-700 dark:text-blue-400">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <HighlightMatch text={em.email} query={searchQuery} />
                    </div>
                  </td>

                  {/* Message (tronqué) */}
                  <td className="min-w-[250px] max-w-xs border-r border-gray-200 px-4 py-4 text-sm text-gray-600 dark:border-gray-700 dark:text-gray-300">
                    <div className="truncate" title={em.message || ''}>
                      {em.message || '—'}
                    </div>
                  </td>

                  {/* Created At */}
                  <td className="min-w-[150px] whitespace-nowrap border-r border-gray-200 px-4 py-4 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      {formatTimestampLocal(em.created_at)}
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="sticky right-0 z-10 whitespace-nowrap border-l-2 border-gray-300 bg-white px-4 py-4 text-right dark:border-gray-700 dark:bg-[#1E293B]">
                    <button
                      type="button"
                      onClick={() => onView(em)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-400 cursor-pointer"
                      title="Voir détails"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col gap-4 border-t border-gray-300 bg-gray-50 px-6 py-4 lg:flex-row lg:items-center lg:justify-between dark:border-gray-700 dark:bg-gray-900/30">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-sm text-gray-500">
            {sortedEmails.length === 0
              ? '0 entrée'
              : `${(currentPage - 1) * itemsPerPage + 1} à ${Math.min(currentPage * itemsPerPage, sortedEmails.length)} sur ${sortedEmails.length} entrées`}
          </span>
          <select
            value={itemsPerPage}
            onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 cursor-pointer"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 cursor-pointer"
          >
            Précédent
          </button>
          <div className="flex gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).slice(0, 5).map(page => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-medium cursor-pointer ${
                  currentPage === page ? 'bg-[#FC9905] text-white' : 'text-gray-600 hover:bg-gray-200'
                }`}
              >
                {page}
              </button>
            ))}
          </div>
          <button
            onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 cursor-pointer"
          >
            Suivant
          </button>
        </div>
      </div>
    </div>
  );
}
