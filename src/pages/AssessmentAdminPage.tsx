// src/pages/AssessmentAdminPage.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ClipboardCheck, Search, RefreshCw, Loader2, AlertCircle,
  Eye, RotateCcw, Ban, CheckCircle2, Trash2, Copy, ExternalLink, Settings,
  Link as LinkIcon,
} from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import { assessmentService } from '../services/assessmentService';
import {
  AssessmentSessionWithEmployee,
  AssessmentStats,
  ASSESSMENT_CONFIG,
  getCandidateDisplayName,
  getCandidateDisplayEmail,
  getCandidateDisplayPhone,
} from '../types/assessment';
import { AssessmentStatsCards } from '../components/admin/settings/assessment/AssessmentStatsCards';
import { SessionDetailsModal } from '../components/admin/settings/assessment/SessionDetailsModal';
import { DisableSessionConfirmModal } from '../components/admin/settings/assessment/DisableSessionConfirmModal';
import { AssessmentSettingsModal } from '../components/admin/settings/assessment/AssessmentSettingsModal';

export default function AssessmentAdminPage() {
  const { language } = useLanguage();
  const isFr = language === 'FR';

  const [sessions, setSessions] = useState<AssessmentSessionWithEmployee[]>([]);
  const [stats, setStats] = useState<AssessmentStats>({
    totalSessions: 0, pendingSessions: 0, inProgressSessions: 0,
    completedSessions: 0, disabledSessions: 0, averageScore: 0, passRate: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [viewingSession, setViewingSession] = useState<AssessmentSessionWithEmployee | null>(null);
  const [disablingSession, setDisablingSession] = useState<AssessmentSessionWithEmployee | null>(null);
  const [restartingSession, setRestartingSession] = useState<AssessmentSessionWithEmployee | null>(null);
  const [deletingSession, setDeletingSession] = useState<AssessmentSessionWithEmployee | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [publicLinkCopied, setPublicLinkCopied] = useState(false);
  const PUBLIC_LINK = 'https://overseadatabase.netlify.app/assessment';

  const copyPublicLink = () => {
    navigator.clipboard.writeText(PUBLIC_LINK);
    setPublicLinkCopied(true);
    showToast('success', isFr ? 'Lien public copié !' : 'Public link copied!');
    setTimeout(() => setPublicLinkCopied(false), 2500);
  };

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [allSessions, statsData] = await Promise.all([
        assessmentService.getAllSessions(),
        assessmentService.getStats(),
      ]);
      setSessions(allSessions);
      setStats(statsData);
    } catch (err: any) {
      console.error('Error loading assessments:', err);
      showToast('error', err?.message || 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filteredSessions = useMemo(() => {
    return sessions.filter(s => {
      const q = searchQuery.trim().toLowerCase();
      const empName = getCandidateDisplayName(s).toLowerCase();
      const empEmail = (getCandidateDisplayEmail(s) || '').toLowerCase();
      const empPhone = (getCandidateDisplayPhone(s) || '').toLowerCase();
      const matchesSearch = !q ||
        empName.includes(q) ||
        empEmail.includes(q) ||
        empPhone.includes(q) ||
        s.slug.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [sessions, searchQuery, statusFilter]);

  const handleEnable = async (s: AssessmentSessionWithEmployee) => {
    setActionLoading(s.id);
    try {
      await assessmentService.enableSession(s.id);
      showToast('success', isFr ? 'Lien réactivé' : 'Link re-enabled');
      await fetchData();
    } catch (err: any) {
      showToast('error', err?.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleRestart = async (s: AssessmentSessionWithEmployee) => {
    setActionLoading(s.id);
    try {
      await assessmentService.restartSession(s.id);
      showToast('success', isFr ? 'Session redémarrée' : 'Session restarted');
      setRestartingSession(null);
      await fetchData();
    } catch (err: any) {
      showToast('error', err?.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (s: AssessmentSessionWithEmployee) => {
    setActionLoading(s.id);
    try {
      await assessmentService.deleteSession(s.id);
      showToast('success', isFr ? 'Session supprimée' : 'Session deleted');
      setDeletingSession(null);
      await fetchData();
    } catch (err: any) {
      showToast('error', err?.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDisable = async (s: AssessmentSessionWithEmployee) => {
    setActionLoading(s.id);
    try {
      await assessmentService.disableSession(s.id);
      showToast('success', isFr ? 'Lien désactivé' : 'Link disabled');
      setDisablingSession(null);
      await fetchData();
    } catch (err: any) {
      showToast('error', err?.message);
    } finally {
      setActionLoading(null);
    }
  };

  const copyLink = (slug: string) => {
    const url = `${window.location.origin}/assessment/${slug}`;
    navigator.clipboard.writeText(url);
    showToast('success', isFr ? 'Lien copié !' : 'Link copied!');
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { label: string; bg: string; text: string; border: string }> = {
      pending: { label: isFr ? 'En attente' : 'Pending', bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
      in_progress: { label: isFr ? 'En cours' : 'In Progress', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
      completed: { label: isFr ? 'Complétée' : 'Completed', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
      disabled: { label: isFr ? 'Désactivée' : 'Disabled', bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-300' },
    };
    const c = config[status] || config.pending;
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${c.bg} ${c.text} ${c.border}`}>
        {c.label}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#0F172A] text-[#1E293B] dark:text-[#E2E8F0]">
      {/* HERO */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-10 pb-10 md:pt-14 md:pb-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.1),transparent)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Back button */}
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-colors backdrop-blur-sm mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            {isFr ? 'Retour au Dashboard' : 'Back to Dashboard'}
          </Link>

          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
              <ClipboardCheck className="w-7 h-7 text-[#FC9905]" />
            </div>
            <div>
              <h1 className="text-2xl md:text-4xl font-display font-bold text-white leading-tight">
                {isFr ? 'Gestion des Évaluations' : 'Assessment Management'}
              </h1>
              <p className="text-sm md:text-base text-white/85 font-light mt-1">
                {isFr
                  ? 'Créez, configurez et suivez toutes les évaluations des candidats.'
                  : 'Create, configure and track all candidate assessments.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CONTENT */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Public Link Banner */}
        <div className="mb-6 bg-white dark:bg-[#1E293B] rounded-2xl border border-[#110195]/25 shadow-sm p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#110195] to-[#2A17B8] text-white flex items-center justify-center shrink-0 shadow-md">
                <LinkIcon className="w-5 h-5 text-[#FC9905]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {isFr ? 'Lien public d\'évaluation' : 'Public Assessment Link'}
                </p>
                <p className="text-sm font-bold text-[#110195] dark:text-[#FC9905] truncate mt-0.5">
                  {PUBLIC_LINK}
                </p>
                <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {isFr
                    ? 'Partagez ce lien avec les candidats. Ils rempliront le formulaire et créeront leur session automatiquement.'
                    : 'Share this link with candidates. They will fill the form and create their session automatically.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={copyPublicLink}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
                publicLinkCopied
                  ? 'bg-emerald-500 text-white'
                  : 'bg-[#FC9905] hover:bg-orange-600 text-white'
              }`}
            >
              {publicLinkCopied ? (
                <><CheckCircle2 className="w-4 h-4" /> {isFr ? 'Copié !' : 'Copied!'}</>
              ) : (
                <><Copy className="w-4 h-4" /> {isFr ? 'Copier le lien' : 'Copy link'}</>
              )}
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className={`fixed top-6 right-6 z-[60] px-4 py-3 rounded-xl shadow-2xl text-xs font-bold flex items-center gap-2 ${
            toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}>
            {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            {isFr ? 'Toutes les sessions' : 'All sessions'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#110195] hover:bg-[#0d017a] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              {isFr ? 'Configurer' : 'Configure'}
            </button>
            <button
              onClick={fetchData}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
              {isFr ? 'Actualiser' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="mb-6">
          <AssessmentStatsCards stats={stats} isFr={isFr} />
        </div>

        {/* Search + Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-[#1E293B] p-4 rounded-2xl border border-gray-200 dark:border-gray-800 mb-6">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFr ? 'Rechercher par nom, email, téléphone ou slug...' : 'Search by name, email, phone or slug...'}
              className="w-full pl-10 pr-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#FC9905] text-gray-900 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-[#FC9905] text-gray-900 dark:text-white cursor-pointer"
          >
            <option value="all">{isFr ? 'Tous les statuts' : 'All statuses'}</option>
            <option value="pending">{isFr ? 'En attente' : 'Pending'}</option>
            <option value="in_progress">{isFr ? 'En cours' : 'In Progress'}</option>
            <option value="completed">{isFr ? 'Complétées' : 'Completed'}</option>
            <option value="disabled">{isFr ? 'Désactivées' : 'Disabled'}</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#FC9905]" />
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="py-16 flex flex-col items-center justify-center text-center px-4">
              <ClipboardCheck className="w-10 h-10 text-gray-300 mb-2" />
              <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                {isFr ? 'Aucune session d\'évaluation' : 'No assessment sessions'}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {isFr
                  ? 'Les candidats créent leur session depuis /assessment'
                  : 'Candidates create their own session from /assessment'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50/80 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <tr>
                    <th className="py-3.5 px-4 text-left">{isFr ? 'Candidat' : 'Candidate'}</th>
                    <th className="py-3.5 px-4 text-left">{isFr ? 'Slug / Lien' : 'Slug / Link'}</th>
                    <th className="py-3.5 px-4 text-left">{isFr ? 'Statut' : 'Status'}</th>
                    <th className="py-3.5 px-4 text-center">{isFr ? 'Tentative' : 'Attempt'}</th>
                    <th className="py-3.5 px-4 text-center">{isFr ? 'Score' : 'Score'}</th>
                    <th className="py-3.5 px-4 text-left">{isFr ? 'Créée le' : 'Created'}</th>
                    <th className="py-3.5 px-4 text-right">{isFr ? 'Actions' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredSessions.map((s) => {
                    const empName = getCandidateDisplayName(s);
                    const empEmail = getCandidateDisplayEmail(s);
                    const empPhone = getCandidateDisplayPhone(s);
                    const pct = s.max_total > 0 ? Math.round((s.score_total / s.max_total) * 100) : 0;
                    const isPassed = pct >= ASSESSMENT_CONFIG.passThresholdPercent;

                    return (
                      <tr key={s.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#110195] text-white flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0">
                              {s.employee?.photo_url ? (
                                <img src={s.employee.photo_url} alt={empName} className="w-full h-full object-cover" />
                              ) : (
                                <span>{empName.charAt(0).toUpperCase()}</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-gray-900 dark:text-white text-xs truncate">{empName}</div>
                              <div className="text-[10px] text-gray-500 truncate">
                                {empEmail || '—'}
                                {empPhone && <span className="ml-1.5">• {empPhone}</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <code className="text-[10px] font-mono bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-gray-700 dark:text-gray-300">
                            {s.slug}
                          </code>
                        </td>
                        <td className="py-3.5 px-4">{getStatusBadge(s.status)}</td>
                        <td className="py-3.5 px-4 text-center text-xs font-mono">{s.attempt_number}</td>
                        <td className="py-3.5 px-4 text-center">
                          {s.status === 'completed' ? (
                            <div className="inline-flex flex-col items-center">
                              <span className={`text-sm font-bold ${isPassed ? 'text-emerald-600' : 'text-amber-600'}`}>
                                {s.score_total}/{s.max_total}
                              </span>
                              <span className="text-[10px] text-gray-500">{pct}%</span>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-gray-500 whitespace-nowrap">
                          {new Date(s.created_at).toLocaleDateString(isFr ? 'fr-FR' : 'en-US')}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => copyLink(s.slug)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-[#110195] hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                              title={isFr ? 'Copier le lien' : 'Copy link'}
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <Link
                              to={`/assessment/${s.slug}`}
                              target="_blank"
                              className="p-1.5 rounded-lg text-gray-500 hover:text-[#110195] hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                              title={isFr ? 'Ouvrir' : 'Open'}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                            {s.status === 'completed' && (
                              <button
                                onClick={() => setViewingSession(s)}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                                title={isFr ? 'Voir détails' : 'View details'}
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            )}
                            {s.status !== 'in_progress' && s.status !== 'disabled' && (
                              <button
                                onClick={() => setRestartingSession(s)}
                                disabled={actionLoading === s.id}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-[#FC9905] hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer disabled:opacity-50"
                                title={isFr ? 'Recommencer' : 'Restart'}
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            )}
                            {s.status === 'disabled' ? (
                              <button
                                onClick={() => handleEnable(s)}
                                disabled={actionLoading === s.id}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer disabled:opacity-50"
                                title={isFr ? 'Réactiver' : 'Enable'}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                onClick={() => setDisablingSession(s)}
                                disabled={actionLoading === s.id}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50"
                                title={isFr ? 'Désactiver' : 'Disable'}
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => setDeletingSession(s)}
                              disabled={actionLoading === s.id}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50"
                              title={isFr ? 'Supprimer' : 'Delete'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {isSettingsOpen && (
        <AssessmentSettingsModal
          isFr={isFr}
          onClose={() => setIsSettingsOpen(false)}
          onSaved={() => fetchData()}
        />
      )}

      {viewingSession && (
        <SessionDetailsModal
          session={viewingSession}
          isFr={isFr}
          onClose={() => setViewingSession(null)}
        />
      )}

      {disablingSession && (
        <DisableSessionConfirmModal
          isFr={isFr}
          session={disablingSession}
          mode="disable"
          onClose={() => setDisablingSession(null)}
          onConfirm={() => handleDisable(disablingSession)}
          loading={actionLoading === disablingSession.id}
        />
      )}

      {restartingSession && (
        <DisableSessionConfirmModal
          isFr={isFr}
          session={restartingSession}
          mode="restart"
          onClose={() => setRestartingSession(null)}
          onConfirm={() => handleRestart(restartingSession)}
          loading={actionLoading === restartingSession.id}
        />
      )}

      {deletingSession && (
        <DisableSessionConfirmModal
          isFr={isFr}
          session={deletingSession}
          mode="delete"
          onClose={() => setDeletingSession(null)}
          onConfirm={() => handleDelete(deletingSession)}
          loading={actionLoading === deletingSession.id}
        />
      )}
    </div>
  );
}
