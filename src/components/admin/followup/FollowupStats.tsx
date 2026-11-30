// src/components/admin/followup/FollowupStats.tsx
import React from 'react';
import {
  ClipboardList, Loader, CheckCircle2, XCircle, Bell,
  Video, MessageSquare, AlertOctagon,
} from 'lucide-react';
import { useFollowupLanguage } from '../../../contexts/FollowupLanguageContext';

interface FollowupStatsProps {
  total: number;
  inProgress: number;
  completed: number;
  rejected: number;
  upcomingToday: number;
  interviewsToday: number;
  assessmentsToday: number;
  notQualifiedCount: number;
  avgScore?: number;
  onFilter: (status: string) => void;
}

export function FollowupStats({
  total,
  inProgress,
  completed,
  rejected,
  upcomingToday,
  interviewsToday,
  assessmentsToday,
  notQualifiedCount,
  onFilter,
}: FollowupStatsProps) {
  const { t } = useFollowupLanguage();

  const statItems = [
    {
      label: t('Total', 'Total'),
      filterKey: 'all',
      value: total,
      icon: ClipboardList,
      iconBg: 'bg-blue-500/30',
      iconColor: 'text-blue-100',
      onClick: true,
      subtext: null,
      pulse: false,
    },
    {
      label: t('En cours', 'In Progress'),
      filterKey: 'in_progress',
      value: inProgress,
      icon: Loader,
      iconBg: 'bg-blue-600/35',
      iconColor: 'text-blue-200',
      onClick: true,
      subtext: null,
      pulse: false,
    },
    {
      label: t('Complétés', 'Completed'),
      filterKey: 'completed',
      value: completed,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-500/30',
      iconColor: 'text-emerald-100',
      onClick: true,
      subtext: null,
      pulse: false,
    },
    {
      label: t('Rejetés', 'Rejected'),
      filterKey: 'rejected',
      value: rejected,
      icon: XCircle,
      iconBg: 'bg-rose-500/30',
      iconColor: 'text-rose-100',
      onClick: true,
      subtext: null,
      pulse: false,
    },
    {
      label: t("Aujourd'hui", 'Today'),
      filterKey: null,
      value: upcomingToday,
      icon: Bell,
      iconBg: 'bg-[#FC9905]/30',
      iconColor: 'text-[#FC9905]',
      pulse: upcomingToday > 0,
      subtext: (
        <div className="flex items-center gap-3 text-xs text-white/70 font-medium tracking-wide pl-1">
          <span className="inline-flex items-center gap-1">
            <Video className="w-3.5 h-3.5 text-white/80" />
            <span>{interviewsToday}</span>
          </span>
          <span className="text-white/30">|</span>
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5 text-white/80" />
            <span>{assessmentsToday}</span>
          </span>
        </div>
      ),
      onClick: false,
    },
    {
      label: t('Non Qualifiés', 'Not Qualified'),
      filterKey: 'not_qualified',
      value: notQualifiedCount,
      icon: AlertOctagon,
      iconBg: 'bg-red-500/35 border border-red-400/40',
      iconColor: 'text-red-100',
      onClick: true,
      subtext: null,
      pulse: notQualifiedCount > 0,
    },
  ];

  return (
    <div className="w-full grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4 lg:gap-5">
      {statItems.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            onClick={() => item.onClick && item.filterKey && onFilter(item.filterKey)}
            className={`bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 flex flex-col gap-2 transition-all duration-200 shadow-sm min-w-0 ${
              item.onClick ? 'cursor-pointer hover:bg-white/20 hover:scale-[1.02] active:scale-[0.98]' : ''
            }`}
            title={item.onClick ? `${t('Filtrer par', 'Filter by')} ${item.label}` : undefined}
          >
            <div className="flex items-center gap-3 sm:gap-4">
              <div className={`w-11 h-11 sm:w-12 sm:h-12 ${item.iconBg} rounded-xl flex items-center justify-center shrink-0 ${item.pulse ? 'animate-pulse' : ''}`}>
                <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${item.iconColor}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-white/80 text-xs sm:text-sm font-semibold tracking-wide whitespace-nowrap">
                  {item.label}
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-white leading-tight mt-0.5">
                  {item.value}
                </p>
              </div>
            </div>
            {item.subtext && item.subtext}
          </div>
        );
      })}
    </div>
  );
}

export default FollowupStats;