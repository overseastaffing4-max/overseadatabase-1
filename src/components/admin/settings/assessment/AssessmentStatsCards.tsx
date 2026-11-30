// src/components/admin/settings/assessment/AssessmentStatsCards.tsx
import React from 'react';
import { ClipboardCheck, CheckCircle2, Award, TrendingUp } from 'lucide-react';
import { AssessmentStats } from '../../../../types/assessment';

interface Props {
  stats: AssessmentStats;
  isFr: boolean;
}

export function AssessmentStatsCards({ stats, isFr }: Props) {
  const cards = [
    {
      label: isFr ? 'Total Sessions' : 'Total Sessions',
      value: stats.totalSessions,
      icon: ClipboardCheck,
      color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
      subtext: `${stats.pendingSessions} ${isFr ? 'en attente' : 'pending'}`,
    },
    {
      label: isFr ? 'Complétées' : 'Completed',
      value: stats.completedSessions,
      icon: CheckCircle2,
      color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      subtext: `${stats.inProgressSessions} ${isFr ? 'en cours' : 'in progress'}`,
    },
    {
      label: isFr ? 'Score Moyen' : 'Average Score',
      value: `${stats.averageScore}/58`,
      icon: Award,
      color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      subtext: `${stats.passRate}% ${isFr ? 'de réussite' : 'pass rate'}`,
    },
    {
      label: isFr ? 'Taux de Réussite' : 'Pass Rate',
      value: `${stats.passRate}%`,
      icon: TrendingUp,
      color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
      subtext: isFr ? 'Seuil: 80%' : 'Threshold: 80%',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <div
            key={i}
            className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {card.label}
                </p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                  {card.value}
                </p>
                <p className="text-[10px] text-gray-500 mt-1">
                  {card.subtext}
                </p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
