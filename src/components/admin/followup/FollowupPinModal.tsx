// src/components/admin/followup/FollowupPinModal.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, AlertCircle, Loader2, X, Check } from 'lucide-react';
import { supabase } from '../../../services/supabase';

interface FollowupPinModalProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export function FollowupPinModal({ onSuccess, onCancel }: FollowupPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchPin = async () => {
      try {
        const { data, error } = await supabase
          .from('site')
          .select('followup_pin')
          .eq('id', 1)
          .single();

        if (error) {
          console.error('Error fetching followup_pin:', error);
          setError('Configuration error. Please contact administrator.');
          return;
        }

        setStoredPin(data?.followup_pin || '0000');
      } catch (err) {
        console.error('Error:', err);
        setError('Connection error.');
      }
    };

    fetchPin();
  }, []);

  const handleClose = () => {
    if (onCancel) onCancel();
    navigate('/');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!pin) {
      setError('Please enter your PIN code.');
      return;
    }

    setLoading(true);
    setError('');

    setTimeout(() => {
      if (pin === storedPin) {
        onSuccess();
      } else {
        setError('Invalid PIN code.');
        setPin('');
        setLoading(false);
      }
    }, 200);
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-[#0d017a]">
      {/* Carte blanche centrale */}
      <div className="relative w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-800 p-8 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Bouton X en haut à droite */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-500 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title="Close and go to Home"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header avec icône + titre du module */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#110195] to-[#2A17B8] flex items-center justify-center shadow-md shrink-0">
            <Lock className="w-7 h-7 text-[#FC9905]" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-xl sm:text-2xl font-bold text-[#110195] dark:text-white truncate">
              Follow-up Access
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Enter your 6-digit PIN to continue
            </p>
          </div>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              Security Code
            </label>
            <input
              type="password"
              maxLength={6}
              required
              autoFocus
              placeholder="••••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-full text-center tracking-[0.6em] text-3xl font-bold px-5 py-4 border-2 border-gray-300 dark:border-gray-700 rounded-2xl bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#FC9905] focus:border-[#FC9905] outline-none"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || pin.length < 4}
            className="w-full py-4 bg-[#110195] hover:bg-[#0d017a] text-white font-bold text-sm rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
            Unlock
          </button>
        </form>
      </div>
    </div>
  );
}

export default FollowupPinModal;
