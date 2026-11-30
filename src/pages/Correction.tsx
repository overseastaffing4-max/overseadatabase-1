// src/pages/Correction.tsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { agentService, Agent } from '../services/agentService';
import { extractTime } from '../services/pointageService';
import { sanitizeInput } from '../utils/security';
import { 
  Clock, Calendar, User, FileEdit, Send, CheckCircle2, 
  AlertCircle, ArrowLeft, RotateCw, Sparkles, MessageSquare, 
  Check, X, Loader2, Info, ChevronRight, ShieldCheck
} from 'lucide-react';

interface RecentCorrection {
  id: string | number;
  agent_id: string;
  date: string;
  type: 'IN' | 'OUT';
  heure_souhaitee: string | null;
  heure_originale: string | null;
  statut: string;
  motif?: string;
  created_at?: string;
}

export default function Correction() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [loadingAgents, setLoadingAgents] = useState(true);

  // Form state
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    type: 'IN' as 'IN' | 'OUT',
    heure: '',
    raison: ''
  });

  // Current original pointage detected in database
  const [detectedPointage, setDetectedPointage] = useState<{
    loaded: boolean;
    clockInTime: string | null;
    clockOutTime: string | null;
  }>({
    loaded: false,
    clockInTime: null,
    clockOutTime: null
  });

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Recent corrections list for this agent or all
  const [recentCorrections, setRecentCorrections] = useState<RecentCorrection[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(false);

  // Load agents on mount
  useEffect(() => {
    async function loadAgents() {
      try {
        setLoadingAgents(true);
        const data = await agentService.getAllAgents();
        setAgents(data);
        if (data.length > 0) {
          // Default to first agent or saved agent
          const savedId = localStorage.getItem('oversea_selected_agent_id');
          const matched = data.find(a => a.id === savedId);
          setSelectedAgentId(matched ? matched.id : data[0].id);
        }
      } catch (err) {
        console.error('Erreur chargement agents:', err);
      } finally {
        setLoadingAgents(false);
      }
    }
    loadAgents();
  }, []);

  // Whenever agent, date, or type changes, check for existing pointage
  useEffect(() => {
    if (!selectedAgentId || !form.date) return;

    let isMounted = true;
    async function fetchCurrentPointage() {
      try {
        const { data: pointage, error } = await supabase
          .from('pointages')
          .select('clock_in_time, clock_out_time')
          .eq('agent_id', selectedAgentId)
          .eq('date', form.date)
          .maybeSingle();

        if (isMounted) {
          if (error) {
            setDetectedPointage({ loaded: true, clockInTime: null, clockOutTime: null });
          } else if (pointage) {
            setDetectedPointage({
              loaded: true,
              clockInTime: pointage.clock_in_time ? extractTime(pointage.clock_in_time) : null,
              clockOutTime: pointage.clock_out_time ? extractTime(pointage.clock_out_time) : null
            });
          } else {
            setDetectedPointage({ loaded: true, clockInTime: null, clockOutTime: null });
          }
        }
      } catch (err) {
        if (isMounted) {
          setDetectedPointage({ loaded: true, clockInTime: null, clockOutTime: null });
        }
      }
    }

    fetchCurrentPointage();
    return () => {
      isMounted = false;
    };
  }, [selectedAgentId, form.date]);

  // Load recent corrections for the agent
  const fetchRecentCorrections = async (agentId: string) => {
    if (!agentId) return;
    try {
      setLoadingRecent(true);
      const { data, error } = await supabase
        .from('corrections')
        .select('*')
        .eq('agent_id', agentId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!error && data) {
        setRecentCorrections(
          data.map((r: any) => ({
            id: r.id,
            agent_id: r.agent_id,
            date: r.date,
            type: (r.type || 'IN').toUpperCase() as 'IN' | 'OUT',
            heure_souhaitee: r.heure_souhaitee ? extractTime(r.heure_souhaitee) : null,
            heure_originale: r.heure_originale ? extractTime(r.heure_originale) : null,
            statut: r.statut || 'EN_ATTENTE',
            motif: r.motif || r.raison || '',
            created_at: r.created_at
          }))
        );
      }
    } catch (err) {
      console.warn('Erreur chargement corrections récentes:', err);
    } finally {
      setLoadingRecent(false);
    }
  };

  useEffect(() => {
    if (selectedAgentId) {
      fetchRecentCorrections(selectedAgentId);
    }
  }, [selectedAgentId]);

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedAgentId) {
      setFeedback({ type: 'error', message: 'Veuillez sélectionner un agent.' });
      return;
    }
    if (!form.date) {
      setFeedback({ type: 'error', message: 'Veuillez sélectionner une date.' });
      return;
    }
    if (!form.heure) {
      setFeedback({ type: 'error', message: 'Veuillez renseigner l\'heure souhaitée.' });
      return;
    }
    const cleanRaison = sanitizeInput(form.raison).trim();
    if (!cleanRaison) {
      setFeedback({ type: 'error', message: 'Veuillez fournir une raison ou explication pour votre demande.' });
      return;
    }

    try {
      setSubmitting(true);

      // 1. Récupérer le pointage du jour pour obtenir l'heure originale
      const { data: pointage } = await supabase
        .from('pointages')
        .select('clock_in_time, clock_out_time')
        .eq('agent_id', selectedAgentId)
        .eq('date', form.date)
        .maybeSingle();

      // 2. Déterminer l'heure originale selon le type
      const rawOriginal = form.type === 'IN' 
        ? pointage?.clock_in_time 
        : pointage?.clock_out_time;

      const heureOriginale = rawOriginal ? extractTime(rawOriginal) : null;

      // 3. Insérer la correction avec heure_originale (format TIME compatible)
      const formattedHeureSouhaitee = extractTime(form.heure) || form.heure;
      const { error } = await supabase
        .from('corrections')
        .insert({
          agent_id: selectedAgentId,
          date: form.date,
          type: form.type,
          heure_souhaitee: formattedHeureSouhaitee,
          raison: cleanRaison.slice(0, 500),
          motif: cleanRaison.slice(0, 500),
          statut: 'EN_ATTENTE',
          heure_originale: heureOriginale, // ✅ Stockée ici au moment de la demande
        });

      if (error) {
        throw error;
      }

      setFeedback({
        type: 'success',
        message: 'Votre demande de correction a été soumise avec succès ! Elle sera examinée par un responsable.'
      });

      // Reset heure & raison
      setForm(prev => ({ ...prev, heure: '', raison: '' }));

      // Refresh recent list
      fetchRecentCorrections(selectedAgentId);
    } catch (err: any) {
      console.error('Erreur soumission correction:', err);
      setFeedback({
        type: 'error',
        message: err?.message || 'Une erreur est survenue lors de l\'enregistrement de votre demande.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const currentOriginalPreview = form.type === 'IN' 
    ? detectedPointage.clockInTime 
    : detectedPointage.clockOutTime;

  const selectedAgent = agents.find(a => a.id === selectedAgentId);

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 dark:from-[#0B0F19] dark:to-[#111827] text-gray-900 dark:text-gray-100 pb-16">
      {/* Top Navigation */}
      <header className="bg-white/90 dark:bg-[#1E293B]/90 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 sticky top-0 z-30 shadow-xs">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link 
              to="/attendance" 
              className="p-2 rounded-xl text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              title="Retour au tableau de présence"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#110195] to-[#FC9905] flex items-center justify-center text-white shadow-sm">
                <FileEdit className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                  Demande de Correction
                </h1>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                  Oversea ClockIn • Pointage
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/attendance"
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-[#FC9905]" />
              <span className="hidden sm:inline">Tableau des présences</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Form Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Intro Card */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-6 border border-gray-200 dark:border-gray-800 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#110195] to-[#FC9905]" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <span>Formulaire de correction de pointage</span>
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Soumettez une rectification pour une prise de poste (IN) ou une fin de poste (OUT). L'heure originale avant correction sera automatiquement conservée pour l'historique d'audit.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold shrink-0">
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              <span>Audit & Traçabilité active</span>
            </div>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div className={`p-4 rounded-2xl flex items-start gap-3 border transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
              : 'bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200 border-red-200 dark:border-red-800'
          }`}>
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 text-sm font-medium">
              {feedback.message}
            </div>
            <button 
              type="button" 
              onClick={() => setFeedback(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#1E293B] rounded-2xl p-6 sm:p-8 border border-gray-200 dark:border-gray-800 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Agent Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#FC9905]" />
                <span>Agent concerné *</span>
              </label>
              {loadingAgents ? (
                <div className="h-11 flex items-center gap-2 px-3 bg-gray-100 dark:bg-gray-800 rounded-xl text-xs text-gray-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#FC9905]" />
                  <span>Chargement des agents...</span>
                </div>
              ) : (
                <select
                  value={selectedAgentId}
                  onChange={(e) => {
                    setSelectedAgentId(e.target.value);
                    localStorage.setItem('oversea_selected_agent_id', e.target.value);
                  }}
                  className="w-full h-11 px-3.5 bg-gray-50 dark:bg-gray-900/80 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#110195] dark:focus:ring-[#FC9905] outline-none transition-all"
                  required
                >
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.prenom} {ag.nom} {ag.email ? `(${ag.email})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Date Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#FC9905]" />
                <span>Date du pointage à corriger *</span>
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm(prev => ({ ...prev, date: e.target.value }))}
                max={new Date().toISOString().split('T')[0]}
                className="w-full h-11 px-3.5 bg-gray-50 dark:bg-gray-900/80 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#110195] dark:focus:ring-[#FC9905] outline-none transition-all"
                required
              />
            </div>
          </div>

          {/* Type Selector (IN / OUT) */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FC9905]" />
              <span>Type de pointage *</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setForm(prev => ({ ...prev, type: 'IN' }))}
                className={`h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  form.type === 'IN'
                    ? 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-500 ring-2 ring-blue-400/30'
                    : 'bg-gray-50 dark:bg-gray-900/50 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                <div className={`w-3 h-3 rounded-full ${form.type === 'IN' ? 'bg-blue-600' : 'bg-gray-400'}`} />
                <span>ARRIVÉE (IN - Prise de poste)</span>
              </button>

              <button
                type="button"
                onClick={() => setForm(prev => ({ ...prev, type: 'OUT' }))}
                className={`h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                  form.type === 'OUT'
                    ? 'bg-orange-50 dark:bg-orange-950/80 text-orange-700 dark:text-orange-300 border-orange-500 ring-2 ring-orange-400/30'
                    : 'bg-gray-50 dark:bg-gray-900/50 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                <div className={`w-3 h-3 rounded-full ${form.type === 'OUT' ? 'bg-orange-600' : 'bg-gray-400'}`} />
                <span>DÉPART (OUT - Fin de poste)</span>
              </button>
            </div>
          </div>

          {/* Real-Time Detection Card: Heure Originale Preview */}
          <div className="p-4 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/50 space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-purple-900 dark:text-purple-200 uppercase tracking-wider">
                <RotateCw className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>Heure originale enregistrée (table pointages) :</span>
              </div>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                currentOriginalPreview 
                  ? 'bg-purple-200 dark:bg-purple-900/80 text-purple-900 dark:text-purple-200' 
                  : 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
              }`}>
                {currentOriginalPreview ? 'Pointage existant' : 'Aucun pointage initial'}
              </span>
            </div>
            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-2xl font-mono font-extrabold text-purple-900 dark:text-purple-200">
                {currentOriginalPreview || '—'}
              </span>
              <p className="text-xs text-purple-700/80 dark:text-purple-300/70">
                {currentOriginalPreview 
                  ? `Cette valeur (${currentOriginalPreview}) sera figée dans la colonne "heure_originale" de la table corrections et restera intacte après approbation.`
                  : `Aucun pointage d'origine n'a été trouvé pour le ${form.date} (${form.type}). La valeur "—" sera enregistrée.`
                }
              </p>
            </div>
          </div>

          {/* Desired Time Input */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FC9905]" />
              <span>Heure souhaitée (Nouvelle heure demandée) *</span>
            </label>
            <div className="relative">
              <input
                type="time"
                value={form.heure}
                onChange={(e) => setForm(prev => ({ ...prev, heure: e.target.value }))}
                className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-900/80 border border-gray-300 dark:border-gray-700 rounded-xl text-base font-mono font-bold focus:ring-2 focus:ring-[#110195] dark:focus:ring-[#FC9905] outline-none transition-all"
                placeholder="HH:MM"
                required
              />
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Indiquez l'heure exacte à laquelle le pointage réel aurait dû être enregistré (ex: 08:00).
            </p>
          </div>

          {/* Reason / Motif Textarea */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#FC9905]" />
              <span>Motif / Justification de la correction *</span>
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={form.raison}
              onChange={(e) => setForm(prev => ({ ...prev, raison: e.target.value.slice(0, 500) }))}
              placeholder="Expliquez la raison de l'écart (ex: oubli de pointage, coupure de connexion, intervention urgente, problème d'accès...)"
              className="w-full p-3.5 bg-gray-50 dark:bg-gray-900/80 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#110195] dark:focus:ring-[#FC9905] outline-none transition-all resize-none"
              required
            />
          </div>

          {/* Submit Button */}
          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-[#110195] to-[#2510c4] hover:from-[#0d0175] hover:to-[#1a0aa0] text-white font-bold rounded-xl text-sm shadow-md flex items-center justify-center gap-2.5 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Envoi en cours...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Soumettre la demande de correction</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Recent Corrections for Selected Agent */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#FC9905]" />
              <span>Historique récent des demandes ({selectedAgent?.prenom} {selectedAgent?.nom})</span>
            </h3>
            {selectedAgentId && (
              <button
                type="button"
                onClick={() => fetchRecentCorrections(selectedAgentId)}
                className="text-xs text-[#110195] dark:text-[#FC9905] font-semibold hover:underline flex items-center gap-1"
              >
                <RotateCw className="w-3 h-3" />
                <span>Actualiser</span>
              </button>
            )}
          </div>

          {loadingRecent ? (
            <div className="p-8 text-center bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800">
              <Loader2 className="w-6 h-6 animate-spin text-[#FC9905] mx-auto mb-2" />
              <p className="text-xs text-gray-500">Chargement de l'historique...</p>
            </div>
          ) : recentCorrections.length === 0 ? (
            <div className="p-8 text-center bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 text-gray-500 text-xs">
              Aucune demande de correction récente enregistrée pour cet agent.
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-800 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Heure originale</th>
                      <th className="py-3 px-4">Heure souhaitée</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4">Date de demande</th>
                      <th className="py-3 px-4">Motif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60 font-medium">
                    {recentCorrections.map((corr) => {
                      const isPending = corr.statut === 'EN_ATTENTE';
                      const isApproved = corr.statut === 'APPROUVEE';
                      const isRejected = corr.statut === 'REJETEE';

                      return (
                        <tr key={corr.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/40 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-gray-900 dark:text-white">
                            {corr.date}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              corr.type === 'IN'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                : 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'
                            }`}>
                              {corr.type === 'IN' ? 'ARRIVÉE (IN)' : 'DÉPART (OUT)'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-purple-700 dark:text-purple-300">
                            {corr.heure_originale || <span className="text-gray-400">—</span>}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-[#110195] dark:text-[#FC9905]">
                            {corr.heure_souhaitee || '—'}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              isPending
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                                : isApproved
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                                : 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300'
                            }`}>
                              {isPending && <Clock className="w-3 h-3 text-amber-600" />}
                              {isApproved && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                              {isRejected && <X className="w-3 h-3 text-red-600" />}
                              <span>{isPending ? 'En attente' : isApproved ? 'Approuvée' : 'Rejetée'}</span>
                            </span>
                          </td>
                          <td className="py-3 px-4 text-gray-500 dark:text-gray-400 font-mono text-[11px]">
                            {corr.created_at ? new Date(corr.created_at).toLocaleString('fr-FR', {
                              day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
                            }) : '—'}
                          </td>
                          <td className="py-3 px-4 text-gray-600 dark:text-gray-300 italic max-w-xs truncate" title={corr.motif}>
                            {corr.motif || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
