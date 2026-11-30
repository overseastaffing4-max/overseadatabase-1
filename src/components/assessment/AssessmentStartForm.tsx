// src/components/assessment/AssessmentStartForm.tsx
import React, { useState, useEffect } from 'react';
import {
  User, Mail, Phone, Play, Loader2, AlertCircle,
  ShieldCheck, Clock, Award,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AssessmentLayout from './AssessmentLayout';
import { assessmentService } from '../../services/assessmentService';
import {
  assessmentSettingsService,
  AssessmentSettings,
} from '../../services/assessmentSettingsService';

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export default function AssessmentStartForm() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<FormData>({
    firstName: '', lastName: '', email: '', phone: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState<AssessmentSettings | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await assessmentSettingsService.get();
        if (!cancelled) setSettings(s);
      } catch (err) {
        console.warn('Could not load assessment settings, using fallback:', err);
      } finally {
        if (!cancelled) setSettingsLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Fallback si settings non chargés (valeurs par défaut)
  const totalMinutes = settings
    ? settings.grammar_minutes + settings.reading_minutes + settings.typing_minutes
    : 30;
  const grammarMinutes = settings?.grammar_minutes ?? 12;
  const readingMinutes = settings?.reading_minutes ?? 12;
  const typingMinutes = settings?.typing_minutes ?? 6;

  const updateField = (key: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const validateEmail = (email: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  };

  const validatePhone = (phone: string): boolean => {
    const cleaned = phone.replace(/[\s\-\(\)\.\+]/g, '');
    return cleaned.length >= 7;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validations
    if (!formData.firstName.trim()) {
      setError('Please enter your first name.');
      return;
    }
    if (!formData.lastName.trim()) {
      setError('Please enter your last name.');
      return;
    }
    if (!formData.email.trim() || !validateEmail(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!formData.phone.trim() || !validatePhone(formData.phone)) {
      setError('Please enter a valid phone number.');
      return;
    }

    setSubmitting(true);
    try {
      // ============================================================
      // CHECK : Session existante avec les mêmes coordonnées ?
      // ============================================================
      const existing = await assessmentService.findExistingSessionByCandidate({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
      });

      if (existing) {
        const { session, matchType } = existing;

        // Nom uniquement → bloquer avec message de vérification
        if (matchType === 'name') {
          setError(
            `We found an existing assessment under a similar name (${session.candidate_first_name || ''} ${session.candidate_last_name || ''}). ` +
            `If this is you, please contact your recruiter to have your assessment reactivated. ` +
            `If you are a different person, please verify your name.`
          );
          setSubmitting(false);
          return;
        }

        // Email/phone → vérifier le statut
        if (session.status === 'completed') {
          setError(
            `You have already completed an assessment with these contact details ` +
            `(attempt #${session.attempt_number || 1}). ` +
            `Please contact your recruiter to have your assessment reactivated. ` +
            `Multiple attempts are not allowed.`
          );
          setSubmitting(false);
          return;
        }

        if (session.status === 'disabled') {
          setError(
            `An assessment linked to your contact details has been disabled by an administrator. ` +
            `Please contact your recruiter for more information.`
          );
          setSubmitting(false);
          return;
        }

        // Pending ou in_progress → rediriger vers la session existante
        if (session.status === 'pending' || session.status === 'in_progress') {
          navigate(`/assessment/${session.slug}`, { replace: true });
          return;
        }
      }

      // ============================================================
      // Aucune session existante → créer normalement
      // ============================================================
      const session = await assessmentService.createSessionFromCandidate({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
      });
      navigate(`/assessment/${session.slug}`, { replace: true });
    } catch (err: any) {
      console.error('Error creating assessment:', err);
      setError(err?.message || 'An error occurred. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <AssessmentLayout maxWidth="2xl">
      <div className="px-6 sm:px-10 py-8 sm:py-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#110195] to-[#2A17B8] shadow-lg mb-4">
            <Award className="w-8 h-8 text-[#FC9905]" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-black text-[#110195] tracking-tight">
            Candidate Assessment
          </h1>
          <p className="text-sm text-gray-500 mt-2 max-w-md mx-auto">
            Welcome to Oversea Staffing Solutions. Please fill in your information below
            to begin the assessment.
          </p>
        </div>

        {/* Info banner — DYNAMIQUE */}
        <div className="rounded-xl border border-[#110195]/20 bg-blue-50/40 p-4 mb-6 flex items-start gap-3">
          <Clock className="w-5 h-5 text-[#110195] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-[#110195]">
              {settingsLoaded ? (
                <>Total duration: {totalMinutes} minutes</>
              ) : (
                <span className="inline-block w-32 h-3 bg-gray-200 rounded animate-pulse" />
              )}
            </p>
            <p className="text-[11px] text-gray-600 mt-0.5">
              {settingsLoaded ? (
                <>Grammar ({grammarMinutes} min) + Reading ({readingMinutes} min) + Typing ({typingMinutes} min). Results are final.</>
              ) : (
                <span className="inline-block w-64 h-3 bg-gray-200 rounded animate-pulse" />
              )}
            </p>
          </div>
        </div>

        {/* Anti-duplicate info banner */}
        <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-4 mb-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#FC9905] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-amber-900">
              One assessment per candidate
            </p>
            <p className="text-[11px] text-amber-800 mt-0.5">
              If you have already taken an assessment with these contact details, you must contact
              your recruiter to have it reactivated. Multiple attempts are not allowed.
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#110195]" />
                First Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) => updateField('firstName', e.target.value)}
                placeholder="e.g. Mike"
                autoComplete="given-name"
                disabled={submitting}
                className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 disabled:bg-gray-50 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#110195]" />
                Last Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => updateField('lastName', e.target.value)}
                placeholder="e.g. Thompson"
                autoComplete="family-name"
                disabled={submitting}
                className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 disabled:bg-gray-50 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#110195]" />
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="your.email@example.com"
              autoComplete="email"
              disabled={submitting}
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 disabled:bg-gray-50 disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#110195]" />
              Phone Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+1 555 123 4567"
              autoComplete="tel"
              disabled={submitting}
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-[#110195] focus:ring-2 focus:ring-[#110195]/20 disabled:bg-gray-50 disabled:cursor-not-allowed"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl bg-[#FC9905] hover:bg-[#e68a00] text-white font-bold text-base shadow-lg shadow-amber-500/30 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Creating your assessment...</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Assessment</span>
                </>
              )}
            </button>
            <p className="text-[11px] text-gray-500 text-center mt-3 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Your information is securely stored and reviewed only by our team.
            </p>
          </div>
        </form>
      </div>
    </AssessmentLayout>
  );
}
