import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, User, Check, ChevronDown, X, Plus } from 'lucide-react';
import { UserInformation } from '../types/userInformation';

const StatusBadge = ({ status }: { status?: string | null }) => {
  const normalized = String(status || '').toLowerCase().trim();

  if (!normalized) return null;

  const config: Record<string, { label: string; className: string; dotColor: string }> = {
    active: {
      label: 'Active',
      className: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
      dotColor: 'bg-emerald-500',
    },
    selected: {
      label: 'Selected',
      className: 'bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800',
      dotColor: 'bg-blue-500',
    },
    candidate: {
      label: 'Candidate',
      className: 'bg-yellow-100 dark:bg-yellow-950/50 text-yellow-700 dark:text-yellow-300 border-yellow-300 dark:border-yellow-800',
      dotColor: 'bg-yellow-500',
    },
    inactive: {
      label: 'Inactive',
      className: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-700',
      dotColor: 'bg-gray-400',
    },
    fired: {
      label: 'Fired',
      className: 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800',
      dotColor: 'bg-rose-500',
    },
    terminated: {
      label: 'Terminated',
      className: 'bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800',
      dotColor: 'bg-red-500',
    },
    not_eligible_to_rehire: {
      label: 'Not Eligible',
      className: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-400 dark:border-slate-700',
      dotColor: 'bg-slate-600',
    },
    demissionne: {
      label: 'Resigned',
      className: 'bg-orange-100 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border-orange-300 dark:border-orange-800',
      dotColor: 'bg-orange-500',
    },
  };

  const c = config[normalized] || {
    label: normalized,
    className: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-700',
    dotColor: 'bg-gray-400',
  };

  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border shrink-0 ${c.className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dotColor}`} />
      {c.label}
    </span>
  );
};

interface EmployeeSelectProps {
  employees: UserInformation[];
  value: string;                    // ID sélectionné (ou '')
  onChange: (employeeId: string, employeeName: string) => void;
  placeholder?: string;
  disabled?: boolean;
  currentNameFallback?: string;     // Pour afficher un nom si value='' mais currentNameFallback rempli
  onCreateNew?: () => void;         // ✅ Créer un nouvel employé
}

export default function EmployeeSelect({
  employees,
  value,
  onChange,
  placeholder = 'Sélectionner un employé...',
  disabled = false,
  currentNameFallback,
  onCreateNew,
}: EmployeeSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showInactive, setShowInactive] = useState(true); // Default true = show all
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Trouver l'employé sélectionné
  const selectedEmployee = useMemo(
    () => employees.find(e => e.id === value),
    [employees, value]
  );

  const selectedLabel = selectedEmployee
    ? `${selectedEmployee.first_name || ''} ${selectedEmployee.last_name || ''}`.trim()
    : currentNameFallback || '';

  const PRIORITY_STATUSES = ['active', 'selected', 'candidate'];

  // Filtrer & trier par recherche, statut et priorité
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let result = employees;

    // Masquer inactifs si l'utilisateur décoche le toggle
    if (!showInactive) {
      result = result.filter(e =>
        PRIORITY_STATUSES.includes(String(e.status || '').toLowerCase())
      );
    }

    // Filtrer par recherche texte
    if (q) {
      result = result.filter(e => {
        const full = `${e.first_name || ''} ${e.last_name || ''} ${e.preferred_name || ''} ${e.email || ''}`.toLowerCase();
        return full.includes(q);
      });
    }

    // Trier : actifs/prioritaires en haut, puis alphabétique
    return [...result].sort((a, b) => {
      const aIsPriority = PRIORITY_STATUSES.includes(String(a.status || '').toLowerCase());
      const bIsPriority = PRIORITY_STATUSES.includes(String(b.status || '').toLowerCase());

      if (aIsPriority && !bIsPriority) return -1;
      if (!aIsPriority && bIsPriority) return 1;

      const nameA = `${a.first_name || ''} ${a.last_name || ''}`.trim().toLowerCase();
      const nameB = `${b.first_name || ''} ${b.last_name || ''}`.trim().toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [employees, searchQuery, showInactive]);

  // Fermer au clic extérieur
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  // Focus l'input quand on ouvre
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSelect = (emp: UserInformation) => {
    const fullName = `${emp.first_name || ''} ${emp.last_name || ''}`.trim();
    onChange(emp.id, fullName);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('', '');
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
            e.preventDefault();
            setIsOpen(!isOpen);
          }
        }}
        aria-expanded={isOpen}
        aria-disabled={disabled}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-all select-none ${
          disabled
            ? 'bg-gray-100 dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-400 cursor-not-allowed'
            : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white hover:border-[#FC9905] focus:ring-2 focus:ring-[#FC9905] cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <User className="w-4 h-4 shrink-0 text-[#FC9905]" />
          {selectedLabel ? (
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="truncate text-sm font-medium">{selectedLabel}</span>
              {selectedEmployee?.status && (
                <StatusBadge status={selectedEmployee.status} />
              )}
            </div>
          ) : (
            <span className="truncate text-sm text-gray-400 italic">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedLabel && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-0.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
              title="Effacer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </div>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl overflow-hidden animate-in fade-in duration-100">
          {/* Search */}
          <div className="p-2 border-b border-gray-200 dark:border-gray-700">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher par nom, email..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg outline-none focus:ring-2 focus:ring-[#FC9905] text-gray-900 dark:text-white"
              />
            </div>
          </div>

          {/* Toggle show inactive */}
          <div className="px-3 py-1.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/60 flex items-center justify-between select-none">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#FC9905] cursor-pointer"
              />
              <span className="text-[10px] font-semibold text-gray-600 dark:text-gray-400">
                Afficher les employés inactifs/terminés
              </span>
            </label>
            <span className="text-[10px] font-mono text-gray-400">
              {filtered.length}/{employees.length}
            </span>
          </div>

          {/* List */}
          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400 italic">
                Aucun employé trouvé
              </div>
            ) : (
              filtered.map((emp) => {
                const fullName = `${emp.first_name || ''} ${emp.last_name || ''}`.trim();
                const isSelected = emp.id === value;
                const isInactive = !PRIORITY_STATUSES.includes(
                  String(emp.status || '').toLowerCase()
                );

                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => handleSelect(emp)}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-left text-sm transition-colors cursor-pointer border-b border-gray-100 dark:border-gray-800 last:border-0 ${
                      isSelected
                        ? 'bg-[#FC9905]/10 text-[#110195] dark:text-[#FC9905] font-semibold'
                        : isInactive
                        ? 'text-gray-500 dark:text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800/50 opacity-80'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    {/* Avatar */}
                    <div className={`w-7 h-7 rounded-full ${isInactive ? 'bg-gray-400 dark:bg-gray-600' : 'bg-[#110195]'} text-white flex items-center justify-center text-[10px] font-bold shrink-0 overflow-hidden`}>
                      {emp.photo_url ? (
                        <img src={emp.photo_url} alt={fullName} className="w-full h-full object-cover" />
                      ) : (
                        <span>{fullName.charAt(0).toUpperCase()}</span>
                      )}
                    </div>

                    {/* Nom + Email + Badge */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold truncate">{fullName || 'Sans nom'}</span>
                        <StatusBadge status={emp.status} />
                      </div>
                      {emp.email && (
                        <div className="text-[10px] text-gray-500 dark:text-gray-400 truncate">{emp.email}</div>
                      )}
                    </div>

                    {isSelected && <Check className="w-4 h-4 shrink-0 text-[#FC9905]" />}
                  </button>
                );
              })
            )}
          </div>

          {/* Bouton "Créer un nouvel employé" */}
          {onCreateNew && (
            <div className="p-2 border-t border-gray-200 dark:border-gray-700 bg-gradient-to-r from-[#110195]/5 to-[#FC9905]/5">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setSearchQuery('');
                  onCreateNew();
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#FC9905] hover:bg-orange-600 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>+ Créer un nouvel employé</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

