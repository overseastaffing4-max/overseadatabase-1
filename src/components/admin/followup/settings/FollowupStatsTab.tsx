// src/components/admin/followup/settings/FollowupStatsTab.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart, Bar, PieChart as RePieChart, Pie, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Cell,
} from 'recharts';
import {
  BarChart3, PieChart, TrendingUp, Loader2,
  User, UserRound, RefreshCw, AlertCircle,
  BarChart2, CircleDot, Activity, Trophy, Layers,
} from 'lucide-react';
import { followupService, FollowupWithStats } from '../../../../services/followupService';
import { useFollowupLanguage } from '../../../../contexts/FollowupLanguageContext';
import { useLanguageSync } from '../../../../hooks/useLanguageSync';

type ChartType = 'bar' | 'pie' | 'line' | 'doughnut';

const COLORS = [
  '#110195', '#FC9905', '#10b981', '#f59e0b', '#ef4444',
  '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#f97316',
  '#6366f1', '#14b8a6', '#eab308', '#a855f7', '#22c55e',
  '#0ea5e9', '#d946ef', '#22d3ee', '#fbbf24', '#a3e635',
];

export default function FollowupStatsTab() {
  const { t } = useFollowupLanguage();
  useLanguageSync();
  const [followups, setFollowups] = useState<FollowupWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [applicantChartType, setApplicantChartType] = useState<ChartType>('bar');
  const [usernameChartType, setUsernameChartType] = useState<ChartType>('bar');
  const [statusChartType, setStatusChartType] = useState<ChartType>('pie');

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await followupService.getAllFollowupsWithStats();
      setFollowups(data);
    } catch (err) {
      console.error('Erreur chargement stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // ============================================================
  // AGRÉGATION par APPLICANT
  // ============================================================
  const applicantData = useMemo(() => {
    const map = new Map<string, number>();
    followups.forEach(f => {
      const key = f.person_name?.trim() || 'Unnamed';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [followups]);

  // ============================================================
  // AGRÉGATION par USERNAME
  // ============================================================
  const usernameData = useMemo(() => {
    const map = new Map<string, number>();
    followups.forEach(f => {
      const key = f.user_name?.trim() || 'Unassigned';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [followups]);

  // ============================================================
  // ✅ NOUVEAU : Agrégation par STATUT
  // ============================================================
  const statusData = useMemo(() => {
    const statusCounts: Record<string, number> = {
      in_progress: 0,
      completed: 0,
      rejected: 0,
    };

    followups.forEach((f) => {
      const status = (f.status || 'in_progress') as string;
      if (status in statusCounts) {
        statusCounts[status] += 1;
      }
    });

    // Mapping pour affichage avec labels lisibles
    const statusLabels: Record<string, string> = {
      in_progress: 'In Progress',
      completed: 'Completed',
      rejected: 'Rejected',
    };

    return Object.entries(statusCounts)
      .map(([status, count]) => ({
        name: statusLabels[status] || status,
        count,
        status, // garder l'id brut pour la couleur
      }))
      .filter((item) => item.count > 0) // ne garder que les statuts avec des follow-ups
      .sort((a, b) => b.count - a.count);
  }, [followups]);

  // ✅ NOUVEAU : Couleurs spécifiques aux statuts
  const STATUS_COLORS: Record<string, string> = {
    in_progress: '#FC9905', // orange
    completed: '#10b981', // vert
    rejected: '#ef4444', // rouge
  };

  // ============================================================
  // RENDER CHART
  // ============================================================
  const renderChart = (
    data: { name: string; count: number; status?: string }[],
    type: ChartType,
    customColors?: Record<string, string>
  ) => {
    if (data.length === 0) {
      return (
        <div className="h-[300px] flex flex-col items-center justify-center text-gray-400">
          <AlertCircle className="w-10 h-10 mb-3 text-gray-300" />
          <p className="text-sm font-medium">No data available</p>
          <p className="text-xs mt-1">Create follow-ups to view statistics</p>
        </div>
      );
    }

    const chartMargin = { top: 20, right: 30, left: 0, bottom: 100 };

    if (type === 'pie' || type === 'doughnut') {
      const innerRadius = type === 'doughnut' ? 60 : 0;
      return (
        <ResponsiveContainer width="100%" height={350}>
          <RePieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={(entry: any) => `${entry.name}: ${entry.count}`}
              outerRadius={110}
              innerRadius={innerRadius}
              fill="#8884d8"
              dataKey="count"
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={
                    customColors && entry.status
                      ? customColors[entry.status] || COLORS[index % COLORS.length]
                      : COLORS[index % COLORS.length]
                  }
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(17, 1, 149, 0.95)',
                border: 'none',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '12px',
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 10 }}
              iconType="circle"
            />
          </RePieChart>
        </ResponsiveContainer>
      );
    }

    if (type === 'line') {
      return (
        <ResponsiveContainer width="100%" height={350}>
          <LineChart data={data} margin={chartMargin}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="name"
              angle={-45}
              textAnchor="end"
              height={100}
              tick={{ fontSize: 11, fill: '#6b7280' }}
            />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7280' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(17, 1, 149, 0.95)',
                border: 'none',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line
              type="monotone"
              dataKey="count"
              name="Count"
              stroke="#110195"
              strokeWidth={3}
              dot={{ fill: '#FC9905', strokeWidth: 2, r: 5 }}
              activeDot={{ r: 7, fill: '#FC9905' }}
            />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    return (
      <ResponsiveContainer width="100%" height={350}>
        <BarChart data={data} margin={chartMargin}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis
            dataKey="name"
            angle={-45}
            textAnchor="end"
            height={100}
            tick={{ fontSize: 11, fill: '#6b7280' }}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7280' }} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 1, 149, 0.95)',
              border: 'none',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="count" name="Count" radius={[6, 6, 0, 0]}>
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={
                  customColors && entry.status
                    ? customColors[entry.status] || COLORS[index % COLORS.length]
                    : COLORS[index % COLORS.length]
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    );
  };

  // ============================================================
  // SÉLECTEUR DE TYPE
  // ============================================================
  const ChartTypeSelector = ({
    value, onChange,
  }: { value: ChartType; onChange: (v: ChartType) => void }) => {
    const options: { id: ChartType; label: string; icon: any }[] = [
      { id: 'bar', label: t('Barres', 'Bar'), icon: BarChart2 },
      { id: 'pie', label: t('Camembert', 'Pie'), icon: PieChart },
      { id: 'doughnut', label: t('Donut', 'Donut'), icon: CircleDot },
      { id: 'line', label: t('Ligne', 'Line'), icon: Activity },
    ];
    return (
      <div className="flex items-center gap-1 p-1 bg-gray-100 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
        {options.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              value === id
                ? 'bg-white dark:bg-gray-700 text-[#110195] dark:text-[#FC9905] shadow-sm border border-[#110195]/20 dark:border-[#FC9905]/20'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-200'
            }`}
            title={label}
          >
            <Icon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>
    );
  };

  // ============================================================
  // LOADING
  // ============================================================
  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 text-[#FC9905] animate-spin" />
        <p className="text-sm text-gray-500">{t('Chargement des statistiques...', 'Loading statistics...')}</p>
      </div>
    );
  }

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
        <div>
          <h2 className="text-xl font-serif font-bold text-[#110195] dark:text-white flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-[#FC9905]" />
            <span>{t('Statistiques des Follow-ups', 'Follow-up Statistics')}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {t(`Analyse visuelle par applicant et username • ${followups.length} suivis au total`, `Visual analysis by applicant and username • ${followups.length} total follow-ups`)}
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FC9905]' : ''}`} />
          <span>{t('Actualiser', 'Refresh')}</span>
        </button>
      </div>

      {/* ============================================================
          PART A: BY APPLICANT
      ============================================================ */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#110195] to-[#2A17B8] flex items-center justify-center shadow-sm">
              <User className="w-5 h-5 text-[#FC9905]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#110195] dark:text-white">
                {t('Par Applicant', 'By Applicant')}
              </h3>
              <p className="text-xs text-gray-500">
                {applicantData.length} {t('applicant(s) distinct(s)', `distinct applicant${applicantData.length > 1 ? 's' : ''}`)}
              </p>
            </div>
          </div>
          <ChartTypeSelector value={applicantChartType} onChange={setApplicantChartType} />
        </div>

        {renderChart(applicantData, applicantChartType)}

        {/* Top applicants */}
        {applicantData.length > 0 && (
          <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-[#FC9905]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                {t('Top 3 Applicants', 'Top 3 Applicants')}
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {applicantData.slice(0, 3).map((item, index) => (
                <div
                  key={item.name}
                  className="p-3 rounded-xl bg-gradient-to-br from-[#110195]/5 to-[#FC9905]/10 border border-[#110195]/15 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${
                      index === 0 ? 'bg-yellow-500' : index === 1 ? 'bg-gray-400' : 'bg-amber-700'
                    }`}>
                      {index + 1}
                    </span>
                    <span className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">
                      {item.name}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-[#110195] dark:text-[#FC9905] shrink-0 ml-2">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ============================================================
          PART B: BY USERNAME
      ============================================================ */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#FC9905] to-orange-600 flex items-center justify-center shadow-sm">
              <UserRound className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#110195] dark:text-white">
                {t('Par Username', 'By Username')}
              </h3>
              <p className="text-xs text-gray-500">
                {usernameData.length} {t('username(s) distinct(s)', `distinct username${usernameData.length > 1 ? 's' : ''}`)}
              </p>
            </div>
          </div>
          <ChartTypeSelector value={usernameChartType} onChange={setUsernameChartType} />
        </div>

        {renderChart(usernameData, usernameChartType)}

        {/* Top usernames */}
        {usernameData.length > 0 && (
          <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-[#FC9905]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                {t('Top 3 Usernames', 'Top 3 Usernames')}
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {usernameData.slice(0, 3).map((item, index) => (
                <div
                  key={item.name}
                  className="p-3 rounded-xl bg-gradient-to-br from-[#FC9905]/5 to-[#110195]/10 border border-[#FC9905]/15 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${
                      index === 0 ? 'bg-yellow-500' : index === 1 ? 'bg-gray-400' : 'bg-amber-700'
                    }`}>
                      {index + 1}
                    </span>
                    <span className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">
                      {item.name}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-[#FC9905] shrink-0 ml-2">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ============================================================
          PART C: BY STATUS
      ============================================================ */}
      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center shadow-sm">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#110195] dark:text-white">
                {t('Par Statut', 'By Status')}
              </h3>
              <p className="text-xs text-gray-500">
                {statusData.length} {t('statuts', 'statuses')} • {followups.length} {t('suivis', 'follow-ups')}
              </p>
            </div>
          </div>
          <ChartTypeSelector value={statusChartType} onChange={setStatusChartType} />
        </div>

        {renderChart(statusData, statusChartType, STATUS_COLORS)}

        {/* Stat pills summary */}
        {statusData.length > 0 && (
          <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2 mb-3">
              <Layers className="w-4 h-4 text-[#FC9905]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                {t('Répartition', 'Distribution')}
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {statusData.map((item) => {
                const color = STATUS_COLORS[item.status || ''] || '#6b7280';
                const percentage = followups.length > 0
                  ? Math.round((item.count / followups.length) * 100)
                  : 0;
                return (
                  <div
                    key={item.status}
                    className="p-3 rounded-xl border flex items-center justify-between"
                    style={{
                      borderColor: `${color}40`,
                      backgroundColor: `${color}10`,
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-gray-500">
                          {t(`${percentage}% du total`, `${percentage}% of total`)}
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-lg font-bold shrink-0 ml-2"
                      style={{ color }}
                    >
                      {item.count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
