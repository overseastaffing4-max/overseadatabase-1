// src/pages/Admin/Email.tsx
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Mail, Settings, Lock, Loader2, ClipboardList, Calendar, ArrowLeft } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { emailService, EmailRecord, EmailStats as StatsType } from '../../services/emailService';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { MESSAGES } from '../../utils/messages';
import { EmailStats } from '../../components/admin/email/EmailStats';
import { EmailSearchBar } from '../../components/admin/email/EmailSearchBar';
import { EmailTable } from '../../components/admin/email/EmailTable';
import { AddEmailRecordModal } from '../../components/admin/email/AddEmailRecordModal';

export default function Email() {
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<StatsType>({
    total: 0, today: 0, todayTarget: 50, thisWeek: 0, thisMonth: 0, uniqueOrganizations: 0,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const currentMatchIndexRef = useRef(-1);
  const [matchStats, setMatchStats] = useState({ current: 0, total: 0 });

  const [viewingEmail, setViewingEmail] = useState<EmailRecord | null>(null);
  const [isAddingEmail, setIsAddingEmail] = useState(false);
  const [statFilter, setStatFilter] = useState<string>('all');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fetchedEmails, fetchedStats] = await Promise.all([
        emailService.getAllEmails(),
        emailService.getStats(),
      ]);
      setEmails(fetchedEmails);
      setStats(fetchedStats);
    } catch (err: any) {
      setError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.FETCH));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filteredEmails = useMemo(() => {
    return emails.filter(em => {
      const q = (searchQuery || '').toLowerCase().trim();
      const matchesSearch = !q ||
        (em.nom || '').toLowerCase().includes(q) ||
        (em.organisation || '').toLowerCase().includes(q) ||
        (em.email || '').toLowerCase().includes(q) ||
        (em.message || '').toLowerCase().includes(q);

      let matchesDate = true;
      if (dateFilter) {
        const emDate = em.created_at ? new Date(em.created_at) : null;
        if (emDate) {
          const d = new Date(dateFilter);
          const matchYear = emDate.getFullYear() === d.getFullYear();
          const matchMonth = emDate.getMonth() === d.getMonth();
          const matchDay = emDate.getDate() === d.getDate();
          matchesDate = matchYear && matchMonth && matchDay;
        } else {
          matchesDate = false;
        }
      }

      let matchesStat = true;
      const now = new Date();
      if (statFilter === 'today') {
        const emDate = em.created_at ? new Date(em.created_at) : null;
        if (emDate) {
          matchesStat = emDate.getFullYear() === now.getFullYear() &&
                       emDate.getMonth() === now.getMonth() &&
                       emDate.getDate() === now.getDate();
        } else matchesStat = false;
      } else if (statFilter === 'week') {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        matchesStat = em.created_at ? new Date(em.created_at) >= weekAgo : false;
      } else if (statFilter === 'month') {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        matchesStat = em.created_at ? new Date(em.created_at) >= startOfMonth : false;
      }

      return matchesSearch && matchesDate && matchesStat;
    });
  }, [emails, searchQuery, dateFilter, statFilter]);

  const applyActiveHighlight = (currentIndex: number, matches: NodeListOf<Element>) => {
    matches.forEach((el, idx) => {
      if (idx === currentIndex) {
        el.classList.add('bg-[#110195]', 'text-white', 'ring-4', 'ring-[#FC9905]', 'scale-110');
        el.classList.remove('bg-yellow-300');
      } else {
        el.classList.remove('bg-[#110195]', 'text-white', 'ring-4', 'ring-[#FC9905]', 'scale-110');
        el.classList.add('bg-yellow-300');
      }
    });
  };

  useEffect(() => {
    currentMatchIndexRef.current = -1;
    const updateStats = () => {
      if (!searchQuery || !searchQuery.trim()) {
        setMatchStats({ current: 0, total: 0 });
        return;
      }
      const matches = document.querySelectorAll('.search-highlight-match, mark');
      if (matches.length > 0) {
        currentMatchIndexRef.current = 0;
        applyActiveHighlight(0, matches);
        setMatchStats({ current: 1, total: matches.length });
        (matches[0] as HTMLElement)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        setMatchStats({ current: 0, total: 0 });
      }
    };
    const t = setTimeout(updateStats, 80);
    return () => clearTimeout(t);
  }, [searchQuery, dateFilter, emails.length]);

  const navigateMatch = (direction: 'next' | 'prev') => {
    if (!searchQuery || !searchQuery.trim()) return;
    const matches = document.querySelectorAll('.search-highlight-match, mark');
    if (matches.length === 0) return;

    let currentIndex = currentMatchIndexRef.current;
    if (direction === 'next') {
      currentIndex = currentIndex + 1;
      if (currentIndex >= matches.length || currentIndex < 0) currentIndex = 0;
    } else {
      currentIndex = currentIndex - 1;
      if (currentIndex < 0) currentIndex = matches.length - 1;
    }
    currentMatchIndexRef.current = currentIndex;
    applyActiveHighlight(currentIndex, matches);
    (matches[currentIndex] as HTMLElement)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setMatchStats({ current: currentIndex + 1, total: matches.length });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setDateFilter('');
    setStatFilter('all');
  };

  const handleDownloadPDF = async () => {
    if (!filteredEmails || filteredEmails.length === 0) {
      alert("Aucune donnée à exporter.");
      return;
    }
    try {
      const doc = new jsPDF('landscape', 'mm', 'a4');
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(17, 1, 149);
      doc.text("Oversea Staffing Solutions", 14, 16);

      doc.setFontSize(13);
      doc.text(`Emails Envoyés (${filteredEmails.length})`, 14, 26);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text(`Exporté le ${new Date().toLocaleDateString('fr-FR')}`, 14, 31);

      const head = [['Nom', 'Organisation', 'Email', 'Message', 'Date']];
      const body = filteredEmails.map(em => [
        em.nom || '-',
        em.organisation || '-',
        em.email || '-',
        (em.message || '-').substring(0, 50) + ((em.message || '').length > 50 ? '...' : ''),
        em.created_at ? new Date(em.created_at).toLocaleDateString('fr-FR') : '-',
      ]);

      autoTable(doc, {
        startY: 36,
        head, body,
        theme: 'grid',
        headStyles: { fillColor: [17, 1, 149], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
        bodyStyles: { fontSize: 8, textColor: [40, 40, 40] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 10, right: 10 },
      });

      const dateStr = new Date().toISOString().slice(0, 10);
      doc.save(`emails_${dateStr}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Erreur lors de la génération du PDF.');
    }
  };

  const handleLockPage = () => {
    try {
      sessionStorage.removeItem('email_pin_verified');
    } catch (e) {}
    window.dispatchEvent(new CustomEvent('email_lock'));
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B0F19] flex flex-col">
      {/* HERO */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-12 md:pt-16 pb-14 relative overflow-hidden shrink-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.1),transparent)] pointer-events-none" />
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full"
          >
            {/* Back to Dashboard Button */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-colors backdrop-blur-sm mb-6"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>
            <div className="max-w-4xl mb-10">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div className="inline-flex items-center bg-white/80 backdrop-blur-md px-2.5 py-1 rounded-xl shadow-sm border border-white/60">
                  <img
                    src="https://i.postimg.cc/xjL3Jnyp/profl-simple.png"
                    alt="Oversea Staffing Solutions"
                    className="h-14 md:h-18 w-auto object-contain"
                  />
                </div>
              </div>

              {/* Nav Pills */}
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FC9905]/20 text-[#FC9905] uppercase tracking-wider backdrop-blur-sm border border-[#FC9905]/30">
                  <Mail className="w-3.5 h-3.5" /> Emails
                </span>
                <Link to="/followup" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 transition-colors border border-indigo-500/20 uppercase tracking-wider backdrop-blur-sm">
                  <ClipboardList className="w-3.5 h-3.5" /> Follow-ups
                </Link>
                <Link to="/" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 transition-colors border border-emerald-500/20 uppercase tracking-wider backdrop-blur-sm">
                  <Calendar className="w-3.5 h-3.5" /> Projets
                </Link>
                <Link to="/email/setting" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors border border-white/20 uppercase tracking-wider backdrop-blur-sm">
                  <Settings className="w-3.5 h-3.5 text-[#FC9905]" /> Paramètres
                </Link>
                <button
                  type="button"
                  onClick={handleLockPage}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/20 hover:bg-red-500/30 text-red-300 transition-colors border border-red-500/20 uppercase tracking-wider backdrop-blur-sm cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" /> Verrouiller
                </button>
              </div>

              <h1 className="text-4xl md:text-5xl font-display font-bold text-white leading-tight mb-6">
                Emails Envoyés
              </h1>
              <p className="text-lg md:text-xl text-white/90 font-light leading-relaxed">
                Suivi des emails envoyés aux organisations.
              </p>
            </div>

            <div className="w-full">
              <EmailStats
                total={stats.total}
                today={stats.today}
                todayTarget={stats.todayTarget}
                thisWeek={stats.thisWeek}
                thisMonth={stats.thisMonth}
                uniqueOrganizations={stats.uniqueOrganizations}
                onFilter={setStatFilter}
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* MAIN */}
      <main className="flex-1 max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <EmailSearchBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          dateFilter={dateFilter}
          setDateFilter={setDateFilter}
          onAdd={() => setIsAddingEmail(true)}
          onDownload={handleDownloadPDF}
          onReset={handleResetFilters}
          matchStats={matchStats}
          navigateMatch={navigateMatch}
        />

        {error && (
          <div className="mt-6 p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 className="w-12 h-12 animate-spin text-[#FC9905] mb-4" />
            <p className="text-gray-500">Chargement des emails...</p>
          </div>
        ) : (
          <EmailTable
            emails={filteredEmails}
            searchQuery={searchQuery}
            onView={setViewingEmail}
          />
        )}
      </main>

      {/* MODALS */}
      {viewingEmail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-gray-800">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-xl font-bold text-[#110195] dark:text-white">Détails de l'email</h2>
              <button onClick={() => setViewingEmail(null)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div><strong>Nom :</strong> {viewingEmail.nom || '—'}</div>
              <div><strong>Organisation :</strong> {viewingEmail.organisation || '—'}</div>
              <div><strong>Email :</strong> {viewingEmail.email || '—'}</div>
              <div><strong>Message :</strong></div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 whitespace-pre-wrap">{viewingEmail.message || '—'}</div>
              <div><strong>Date :</strong> {viewingEmail.created_at ? new Date(viewingEmail.created_at).toLocaleString('fr-FR') : '—'}</div>
            </div>
            <div className="flex justify-end mt-6">
              <button
                onClick={() => setViewingEmail(null)}
                className="px-5 py-2.5 bg-[#110195] hover:bg-[#0d017a] text-white rounded-xl font-bold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {isAddingEmail && (
        <AddEmailRecordModal
          onClose={() => setIsAddingEmail(false)}
          onSuccess={() => { setIsAddingEmail(false); fetchData(); }}
        />
      )}
    </div>
  );
}
