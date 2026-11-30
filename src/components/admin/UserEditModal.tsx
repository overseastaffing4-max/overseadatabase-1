// src/components/admin/UserEditModal.tsx
import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Agent } from '../../services/agentService';
import { AgentFormData } from '../../types/admin';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { 
  filterAllowedInput,
  isValidEmail,
  isValidName,
  sanitizeObject,
} from '../../utils/security';
import { 
  X, User, Mail, Shield, Clock, Calendar, Check, 
  Loader2, AlertCircle, Sparkles, CheckCircle2, Lock,
  Eye, EyeOff 
} from 'lucide-react';

interface UserEditModalProps {
  isOpen: boolean;
  agent: Agent | null; // null => creating new agent, non-null => editing
  onClose: () => void;
  onSave: (formData: AgentFormData) => Promise<void>;
  isLoading: boolean;
}

const DAYS_OF_WEEK = [
  { key: 'lundi', label: 'Lun', full: 'Lundi' },
  { key: 'mardi', label: 'Mar', full: 'Mardi' },
  { key: 'mercredi', label: 'Mer', full: 'Mercredi' },
  { key: 'jeudi', label: 'Jeu', full: 'Jeudi' },
  { key: 'vendredi', label: 'Ven', full: 'Vendredi' },
  { key: 'samedi', label: 'Sam', full: 'Samedi' },
  { key: 'dimanche', label: 'Dim', full: 'Dimanche' },
];

export default function UserEditModal({
  isOpen,
  agent,
  onClose,
  onSave,
  isLoading,
}: UserEditModalProps) {
  const isEditing = !!agent;

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('agent');
  const [actif, setActif] = useState(true);
  const [heureDebut, setHeureDebut] = useState('08:00');
  const [heureFin, setHeureFin] = useState('17:00');
  const [joursTravailles, setJoursTravailles] = useState<string[]>([
    'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'
  ]);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (agent) {
      setNom(agent.nom || '');
      setPrenom(agent.prenom || '');
      setEmail(agent.email || '');
      const rawRole = agent.role?.toLowerCase() || 'agent';
      setRole(rawRole === 'manager' ? 'staff' : rawRole);
      setActif(agent.actif !== undefined ? agent.actif : true);
      setHeureDebut(agent.heure_debut?.substring(0, 5) || '08:00');
      setHeureFin(agent.heure_fin?.substring(0, 5) || '17:00');
      setJoursTravailles(
        agent.jours_travailles && agent.jours_travailles.length > 0
          ? agent.jours_travailles.map(j => j.toLowerCase())
          : ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']
      );
      setPassword('');
      setFormError(null);
    } else {
      // Reset for creation
      setNom('');
      setPrenom('');
      setEmail('');
      setRole('agent');
      setActif(true);
      setHeureDebut('08:00');
      setHeureFin('17:00');
      setJoursTravailles(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']);
      setPassword('');
      setFormError(null);
    }
  }, [agent, isOpen]);

  if (!isOpen) return null;

  const toggleDay = (dayKey: string) => {
    if (joursTravailles.includes(dayKey)) {
      if (joursTravailles.length === 1) {
        setFormError(MESSAGES.VALIDATION.SELECT_AT_LEAST_ONE_DAY);
        return;
      }
      setJoursTravailles(joursTravailles.filter(d => d !== dayKey));
    } else {
      setJoursTravailles([...joursTravailles, dayKey]);
    }
    setFormError(null);
  };

  const setPreset = (preset: 'standard' | 'six_days' | 'all') => {
    if (preset === 'standard') {
      setJoursTravailles(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']);
    } else if (preset === 'six_days') {
      setJoursTravailles(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']);
    } else if (preset === 'all') {
      setJoursTravailles(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']);
    }
    setFormError(null);
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^[a-zA-ZÀ-ÿ\s'-]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleEmailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^[a-zA-Z0-9@._+-]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanPrenom = prenom.trim();
    const cleanNom = nom.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanNom || !cleanPrenom || !cleanEmail) {
      setFormError(MESSAGES.ERROR.AGENT_NAME_REQUIRED);
      return;
    }

    if (!isValidName(cleanPrenom)) {
      setFormError('Le prénom contient des caractères non autorisés.');
      return;
    }

    if (!isValidName(cleanNom)) {
      setFormError('Le nom contient des caractères non autorisés.');
      return;
    }

    if (!isValidEmail(cleanEmail)) {
      setFormError(MESSAGES.ERROR.INVALID_EMAIL);
      return;
    }

    if (!cleanEmail.endsWith('@overseastaffingsolutions.com')) {
      setFormError("L'adresse email doit obligatoirement se terminer par @overseastaffingsolutions.com");
      return;
    }

    if (!isEditing && password.trim().length < 8) {
      setFormError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (joursTravailles.length === 0) {
      setFormError(MESSAGES.ERROR.AT_LEAST_ONE_DAY);
      return;
    }

    const payload: AgentFormData = sanitizeObject({
      id: agent?.id,
      nom: cleanNom,
      prenom: cleanPrenom,
      email: cleanEmail,
      role: role.toLowerCase(),
      actif,
      heure_debut: heureDebut,
      heure_fin: heureFin,
      jours_travailles: joursTravailles,
      password: password.trim() || undefined,
    });

    try {
      await onSave(payload);
    } catch (err: any) {
      setFormError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.SAVE));
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.2 }}
        className="bg-white dark:bg-[#1E293B] rounded-3xl shadow-2xl w-full max-w-xl border border-gray-100 dark:border-gray-800 overflow-hidden my-6 relative"
      >
        {/* Top Accent Gradient */}
        <div className="h-2 bg-gradient-to-r from-[#110195] via-[#2A17B8] to-[#FC9905]" />

        {/* Modal Header */}
        <div className="p-6 pb-4 flex items-center justify-between border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-[#110195] dark:text-blue-300 flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                {isEditing ? `Modifier l'agent : ${agent.prenom} ${agent.nom}` : 'Ajouter un Nouvel Agent'}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                {isEditing ? 'Mise à jour des informations et des horaires' : 'Création d\'un compte agent dans la base Oversea'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl flex items-center gap-2.5 text-xs text-red-700 dark:text-red-300 font-medium"
            >
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{formError}</span>
            </motion.div>
          )}

          {/* Row 1: Prénom & Nom */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                Prénom <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={prenom}
                onKeyDown={handleNameKeyDown}
                onChange={(e) => setPrenom(filterAllowedInput(e.target.value, 'name').slice(0, 50))}
                placeholder="Ex: Jean"
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                Nom <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={nom}
                onKeyDown={handleNameKeyDown}
                onChange={(e) => setNom(filterAllowedInput(e.target.value, 'name').slice(0, 50))}
                placeholder="Ex: Dupont"
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
              />
            </div>
          </div>

          {/* Row 2: Email & Rôle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                Email Professionnel <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  maxLength={100}
                  value={email}
                  onKeyDown={handleEmailKeyDown}
                  onChange={(e) => setEmail(filterAllowedInput(e.target.value, 'email').slice(0, 100))}
                  placeholder="prenom.nom@overseastaffingsolutions.com"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                Domaine requis : <span className="font-semibold text-[#110195] dark:text-[#FC9905]">@overseastaffingsolutions.com</span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                Rôle de l'utilisateur
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none capitalize"
              >
                <option value="agent">Agent</option>
                <option value="staff">Staff</option>
              </select>
            </div>
          </div>

          {/* Optional Password when creating */}
          {!isEditing && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                Mot de passe <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 caractères"
                  className="w-full pl-9 pr-10 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-[#110195] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {/* Row 3: Actif / Inactif switch */}
          <div className="p-3.5 bg-gray-50 dark:bg-gray-900/40 rounded-2xl border border-gray-200/80 dark:border-gray-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 block">
                Statut du compte
              </span>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {actif ? 'L\'agent est actif et peut pointer ses heures' : 'L\'agent est désactivé'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActif(!actif)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                actif ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  actif ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Row 4: Horaires de travail */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-500" />
                <span>Heure d'arrivée cible (IN)</span>
              </label>
              <input
                type="time"
                required
                value={heureDebut}
                onChange={(e) => setHeureDebut(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white font-mono font-semibold focus:ring-2 focus:ring-[#110195] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#FC9905]" />
                <span>Heure de départ cible (OUT)</span>
              </label>
              <input
                type="time"
                required
                value={heureFin}
                onChange={(e) => setHeureFin(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white font-mono font-semibold focus:ring-2 focus:ring-[#110195] outline-none"
              />
            </div>
          </div>

          {/* Row 5: Jours travaillés (Checkboxes) */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#110195] dark:text-[#FC9905]" />
                <span>Jours Travaillés ({joursTravailles.length}/7)</span>
              </label>
              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPreset('standard')}
                  className="px-2 py-0.5 rounded bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold"
                >
                  Lun-Ven
                </button>
                <button
                  type="button"
                  onClick={() => setPreset('six_days')}
                  className="px-2 py-0.5 rounded bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold"
                >
                  Lun-Sam
                </button>
                <button
                  type="button"
                  onClick={() => setPreset('all')}
                  className="px-2 py-0.5 rounded bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold"
                >
                  Tous
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {DAYS_OF_WEEK.map((day) => {
                const isSelected = joursTravailles.includes(day.key);
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => toggleDay(day.key)}
                    className={`py-2 px-1 text-center rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 ${
                      isSelected
                        ? 'bg-[#110195] text-white border-[#110195] shadow-sm shadow-blue-900/20'
                        : 'bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  >
                    <span>{day.label}</span>
                    <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${
                      isSelected ? 'bg-[#FC9905] text-white' : 'bg-gray-200 dark:bg-gray-700'
                    }`}>
                      {isSelected && '✓'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 mt-6">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-5 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold rounded-xl text-sm transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2.5 bg-gradient-to-r from-[#110195] to-[#FC9905] hover:opacity-95 text-white font-bold rounded-xl text-sm shadow-md flex items-center gap-2 transition-all disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{isEditing ? 'Mettre à jour' : 'Créer l\'agent'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
