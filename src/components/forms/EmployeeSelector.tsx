// src/components/forms/EmployeeSelector.tsx
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { 
  Search, 
  AlertCircle, 
  ShieldCheck, 
  CheckCircle2, 
  User, 
  X, 
  ChevronDown, 
  Check, 
  Loader2,
  RefreshCw
} from 'lucide-react';
import { UserInformation } from '../../types/userInformation';

interface EmployeeSelectorProps {
  onSelect: (employeeId: string, employeeData?: UserInformation) => void;
  selectedId: string | null;
  anonymized?: boolean;
  filterMedical?: boolean;
  filterStatus?: string[];
  title?: string;
  subtitle?: string;
  required?: boolean;
  key?: React.Key;
}

/**
 * Normalisation pour recherche insensible aux accents et à la casse
 */
const normalizeText = (str?: string | null): string => {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

/**
 * Anonymisation du nom :
 * Exemple : "Achely Chery" → "A***** Chery"
 */
export const anonymizeName = (firstName?: string | null, lastName?: string | null): string => {
  const f = (firstName || '').trim();
  const l = (lastName || '').trim();
  if (!f && !l) return 'Anonyme';
  if (!f) return l;

  const firstInitial = f.charAt(0).toUpperCase();
  const maskLength = Math.max(1, f.length - 1);
  const maskedFirstName = firstInitial + '*'.repeat(maskLength);

  return l ? `${maskedFirstName} ${l}` : maskedFirstName;
};

/**
 * Anonymisation de l'email :
 * Exemple : "achely.chery@oversea.com" → "a***********@o******.com"
 */
export const anonymizeEmail = (email?: string | null): string => {
  if (!email || !email.includes('@')) return '***@***.***';
  const [localPart, domain] = email.split('@');
  if (!localPart || !domain) return '***@***.***';

  const maskedLocal = localPart.charAt(0) + '*'.repeat(Math.max(1, localPart.length - 1));
  const domainParts = domain.split('.');
  const domainName = domainParts[0] || '';
  const domainExt = domainParts.slice(1).join('.');
  const maskedDomain = domainName.charAt(0) + '*'.repeat(Math.max(1, domainName.length - 1));

  return `${maskedLocal}@${maskedDomain}${domainExt ? `.${domainExt}` : ''}`;
};

/**
 * Vérifie si un employé a déjà des informations médicales remplies.
 */
const hasFilledMedicalInfo = (e: any): boolean => {
  const isFilled = (val: any) =>
    val !== null && val !== undefined && String(val).trim().length > 0;

  return (
    isFilled(e.medical_conditions) ||
    isFilled(e.chronic_illness) ||
    isFilled(e.allergies) ||
    isFilled(e.blood_type) ||
    isFilled(e.medications) ||
    isFilled(e.under_medication) ||
    isFilled(e.emergency_medical_contact_name) ||
    isFilled(e.medical_notes) ||
    isFilled(e.smell_intolerance)
  );
};

export function EmployeeSelector({
  onSelect,
  selectedId,
  anonymized = true,
  filterMedical,
  filterStatus,
  title,
  subtitle,
  required,
}: EmployeeSelectorProps) {
  const [employees, setEmployees] = useState<UserInformation[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const shouldFilterMedical = filterMedical !== undefined ? filterMedical : anonymized;

  // Récupérer les employés
  useEffect(() => {
    const fetchEmployees = async () => {
      setLoading(true);
      setFetchError(null);
      try {
        let query = supabase.from('user_information').select('*');

        if (filterStatus && Array.isArray(filterStatus) && filterStatus.length > 0) {
          query = query.in('status', filterStatus);
        }

        if (anonymized) {
          query = query.order('created_at', { ascending: true });
        } else {
          query = query.order('first_name', { ascending: true });
        }

        const { data, error } = await query;

        if (error) {
          console.error('Error fetching employees:', error);
          setFetchError('Impossible de charger la liste des employés.');
          setEmployees([]);
        } else {
          let list = data || [];
          if (shouldFilterMedical) {
            list = list.filter((emp) => !hasFilledMedicalInfo(emp));
          }
          setEmployees(list);
        }
      } catch (err: any) {
        console.error('Fetch error:', err);
        setFetchError('Erreur de connexion au serveur.');
        setEmployees([]);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployees();
  }, [anonymized, shouldFilterMedical, JSON.stringify(filterStatus)]);

  // Fermer le menu lors d'un clic à l'extérieur
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Employé sélectionné
  const selectedEmployee = employees.find((e) => e.id === selectedId) || null;

  // Filtrage intelligent
  const filteredEmployees = employees.filter((e) => {
    if (!searchTerm.trim()) return true;

    const term = normalizeText(searchTerm);
    const searchWords = term.split(/\s+/).filter(Boolean);

    const fName = normalizeText(e.first_name);
    const lName = normalizeText(e.last_name);
    const fullName = `${fName} ${lName}`;
    const reverseFullName = `${lName} ${fName}`;
    const email = normalizeText(e.email);
    const status = normalizeText(e.status);
    const phone = normalizeText(e.phone_primary);
    const preferredName = normalizeText(e.preferred_name);
    const maskedName = anonymized ? normalizeText(anonymizeName(e.first_name, e.last_name)) : '';
    const maskedMail = anonymized ? normalizeText(anonymizeEmail(e.email)) : '';

    const searchableText = `${fullName} ${reverseFullName} ${email} ${status} ${phone} ${preferredName} ${maskedName} ${maskedMail}`;

    // Chaque mot saisi doit être présent dans l'un des champs de l'employé
    return searchWords.every((word) => searchableText.includes(word));
  });

  const handleSelectEmployee = (emp: UserInformation) => {
    onSelect(emp.id, emp);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleClearSelection = () => {
    onSelect('', undefined);
    setSearchTerm('');
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div className="space-y-3" ref={containerRef}>
      {/* En-tête du sélecteur */}
      <div className="flex items-center justify-between">
        <div>
          <label className="block text-sm font-bold text-[#110195] dark:text-white">
            {title || (anonymized ? "1. Sélectionner l'employé concerné (Anonymisé)" : "Sélectionner un employé")}
            {required && <span className="text-red-500 ml-1 font-bold">*</span>}
          </label>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {subtitle || (
              anonymized
                ? "Recherchez et sélectionnez l'employé dont les informations restent à renseigner."
                : "Recherchez par nom, prénom, email ou statut."
            )}
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#110195]/10 text-[#110195] dark:bg-white/10 dark:text-white shrink-0">
          {employees.length} disponible{employees.length > 1 ? 's' : ''}
        </span>
      </div>

      {fetchError && (
        <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-xs font-medium text-red-600 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Barre de recherche avec autocomplétion dropdown */}
      <div className="relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            placeholder={
              anonymized
                ? "Tapez pour rechercher (nom, initiale, statut...)..."
                : "Tapez pour rechercher par prénom, nom, email, statut..."
            }
            value={searchTerm}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setIsOpen(true);
            }}
            disabled={loading || employees.length === 0}
            className="w-full pl-10 pr-20 py-2.5 sm:py-3 text-sm rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-[#FC9905] focus:border-[#FC9905] outline-none transition-all shadow-xs disabled:opacity-60"
          />

          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                title="Effacer la recherche"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="p-1.5 text-gray-400 hover:text-[#110195] dark:hover:text-[#FC9905] rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-colors"
              title={isOpen ? "Fermer la liste" : "Ouvrir la liste"}
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#FC9905]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Menu déroulant des résultats de recherche */}
        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 z-50 max-h-64 overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
            {/* Barre d'état du filtrage */}
            <div className="px-3.5 py-2 bg-gray-50/80 dark:bg-gray-900/60 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 sticky top-0 backdrop-blur-xs z-10">
              <span>
                {filteredEmployees.length} employé{filteredEmployees.length > 1 ? 's' : ''} trouvé{filteredEmployees.length > 1 ? 's' : ''}
                {searchTerm && ` pour "${searchTerm}"`}
              </span>
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="text-xs text-[#110195] dark:text-[#FC9905] font-semibold hover:underline cursor-pointer"
                >
                  Voir tous
                </button>
              )}
            </div>

            {loading ? (
              <div className="p-6 text-center text-gray-500 dark:text-gray-400 text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#FC9905]" />
                <span>Chargement des employés...</span>
              </div>
            ) : filteredEmployees.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                  Aucun employé ne correspond à votre recherche "{searchTerm}"
                </p>
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="mt-2 text-xs font-bold text-[#FC9905] hover:underline cursor-pointer"
                >
                  Réinitialiser le filtre
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-800/60">
                {filteredEmployees.map((e) => {
                  const isSelected = e.id === selectedId;
                  const displayName = anonymized
                    ? anonymizeName(e.first_name, e.last_name)
                    : `${e.first_name || ''} ${e.last_name || ''}`.trim() || 'Sans nom';
                  const displayEmail = anonymized ? anonymizeEmail(e.email) : e.email || 'Sans email';
                  const initial = e.first_name ? e.first_name.charAt(0).toUpperCase() : 'U';

                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => handleSelectEmployee(e)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer group ${
                        isSelected
                          ? 'bg-[#110195]/10 dark:bg-white/10'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Avatar initials */}
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 transition-transform group-hover:scale-105 ${
                          isSelected
                            ? 'bg-[#110195] text-white shadow-sm'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                        }`}>
                          {initial}
                        </div>

                        {/* Nom & Email */}
                        <div className="min-w-0 truncate">
                          <div className="flex items-center gap-2">
                            <span className={`text-sm truncate font-semibold ${
                              isSelected
                                ? 'text-[#110195] dark:text-white font-bold'
                                : 'text-gray-900 dark:text-gray-100'
                            }`}>
                              {displayName}
                            </span>
                            {e.status && (
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                                e.status.toLowerCase() === 'active'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              }`}>
                                {e.status}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                            {displayEmail}
                          </p>
                        </div>
                      </div>

                      {/* Indicateur de sélection */}
                      {isSelected ? (
                        <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 group-hover:text-[#110195] dark:group-hover:text-[#FC9905] font-medium shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          Choisir
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Message si aucun employé dans la base */}
      {employees.length === 0 && !loading && (
        <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">Aucun employé disponible</p>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5 leading-relaxed">
              {anonymized
                ? "Tous les employés actifs ou sélectionnés ont déjà leurs informations médicales renseignées dans le système."
                : "Aucun agent ou employé n'a été trouvé dans la base de données."}
            </p>
          </div>
        </div>
      )}

      {/* Carte récapitulative de l'employé sélectionné */}
      {selectedEmployee && (
        <div className="p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
              {anonymized
                ? `${selectedEmployee.first_name?.charAt(0) || ''}*`
                : `${selectedEmployee.first_name?.charAt(0) || ''}${selectedEmployee.last_name?.charAt(0) || ''}`}
            </div>
            <div className="min-w-0 truncate">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900 dark:text-white text-sm truncate">
                  {anonymized
                    ? anonymizeName(selectedEmployee.first_name, selectedEmployee.last_name)
                    : `${selectedEmployee.first_name || ''} ${selectedEmployee.last_name || ''}`}
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 capitalize shrink-0">
                  {selectedEmployee.status || 'Actif'}
                </span>
              </div>
              <p className="text-xs text-gray-600 dark:text-gray-400 truncate mt-0.5">
                {anonymized ? anonymizeEmail(selectedEmployee.email) : selectedEmployee.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                if (inputRef.current) inputRef.current.focus();
              }}
              className="px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg transition-colors cursor-pointer"
            >
              Changer
            </button>
            <button
              type="button"
              onClick={handleClearSelection}
              className="p-1 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              title="Désélectionner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default EmployeeSelector;
