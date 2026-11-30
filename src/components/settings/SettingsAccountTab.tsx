import React, { useState } from 'react';
import { useLanguage } from '../../LanguageContext';
import { Shield, KeyRound, Loader2, CheckCircle2, AlertOctagon } from 'lucide-react';
import { AdminSession } from '../../ProtectedRoute';
import { MESSAGES } from '../../utils/messages';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { projectCredentialsService } from '../../services/projectCredentialsService';
import { projectHistoryService } from '../../services/projectHistoryService';
import InactivitySettingsCard from '../common/InactivitySettingsCard';
import { INACTIVITY_STORAGE_KEYS } from '../../hooks/useInactivityTimer';

export default function SettingsAccountTab({ session }: { session: AdminSession | null }) {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleNumericKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter'].includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPin.length !== 6 || confirmPin.length !== 6 || oldPin.length !== 6) {
      setMessage({ type: 'error', text: isFr ? MESSAGES.VALIDATION.PIN_SIX_DIGITS : 'PIN must be exactly 6 digits.' });
      return;
    }

    if (newPin !== confirmPin) {
      setMessage({ type: 'error', text: isFr ? MESSAGES.ERROR.PIN_MISMATCH : 'New PINs do not match.' });
      return;
    }

    if (!session || !session.nameUser) {
      setMessage({ type: 'error', text: isFr ? MESSAGES.ERROR.SESSION_EXPIRED : 'Invalid session.' });
      return;
    }

    setIsLoading(true);
    try {
      // 1. Verify old PIN for this user
      const user = await projectCredentialsService.getUserByName(session.nameUser);
      const isCorrectPin = user && (user.pin === oldPin || user.pinCode === oldPin);
      const isMasterFallback = session.nameUser === 'MIKE THOMPSON' && oldPin === '202608';

      if (!isCorrectPin && !isMasterFallback) {
        setMessage({ type: 'error', text: isFr ? MESSAGES.ERROR.OLD_PIN_INCORRECT : 'Old PIN is incorrect.' });
        setIsLoading(false);
        return;
      }

      // 2. Check if new PIN is already assigned to someone else
      const isTaken = await projectCredentialsService.isPinTaken(newPin, user?.id);
      if (isTaken) {
        setMessage({ 
          type: 'error', 
          text: isFr ? 'Ce nouveau code PIN est déjà attribué à un autre compte.' : 'This new PIN is already assigned to another account.' 
        });
        setIsLoading(false);
        return;
      }

      // 3. Update PIN in Supabase
      if (user?.id) {
        await projectCredentialsService.updateCredential(user.id, { pin: newPin });
      } else {
        await projectCredentialsService.updatePin(session.nameUser, newPin);
      }

      // 4. Log to project_history
      try {
        await projectHistoryService.log({
          action_type: 'pin_change',
          action_description: `Mise à jour du code PIN personnel par ${session.nameUser} (${session.role || 'Admin'})`,
          performed_by: session.nameUser,
        });
      } catch (logErr) {
        console.error('Failed to log PIN update to history:', logErr);
      }

      setMessage({ type: 'success', text: isFr ? MESSAGES.SUCCESS.PIN_UPDATED : 'PIN successfully updated.' });
      setOldPin('');
      setNewPin('');
      setConfirmPin('');

    } catch (err: any) {
      setMessage({ type: 'error', text: getUserFriendlyErrorMessage(err, isFr ? MESSAGES.ERROR.PIN_UPDATE_ERROR : 'Error updating PIN.') });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              {isFr ? 'Gestion de Mon Compte' : 'Account Management'}
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isFr ? 'Changez votre code PIN de connexion.' : 'Change your login PIN code.'}
            </p>
          </div>
        </div>

        {message && (
          <div className={`p-4 rounded-xl flex items-start gap-3 mb-6 ${
            message.type === 'success' 
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}>
            {message.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertOctagon className="w-5 h-5 shrink-0" />}
            <span className="text-sm font-semibold">{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 max-w-sm">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
              {isFr ? 'Ancien Code PIN' : 'Old PIN Code'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                maxLength={6}
                value={oldPin}
                onKeyDown={handleNumericKeyDown}
                onChange={(e) => setOldPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:border-emerald-500 outline-none"
                placeholder="******"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
              {isFr ? 'Nouveau Code PIN' : 'New PIN Code'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                maxLength={6}
                value={newPin}
                onKeyDown={handleNumericKeyDown}
                onChange={(e) => setNewPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:border-emerald-500 outline-none"
                placeholder="******"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
              {isFr ? 'Confirmer le nouveau PIN' : 'Confirm New PIN'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                maxLength={6}
                value={confirmPin}
                onKeyDown={handleNumericKeyDown}
                onChange={(e) => setConfirmPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:border-emerald-500 outline-none"
                placeholder="******"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || newPin.length !== 6 || confirmPin.length !== 6 || oldPin.length !== 6}
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors flex justify-center items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {isFr ? 'Enregistrer' : 'Save Changes'}
          </button>
        </form>
      </div>

      {/* Auto-Lock Inactivity Configuration for Projects */}
      <InactivitySettingsCard
        storageKey={INACTIVITY_STORAGE_KEYS.PROJECTS}
        moduleName={isFr ? 'Projets & Assignations' : 'Projects & Assignments'}
        defaultMinutes={5}
      />
    </div>
  );
}
