// src/components/admin/email/EmailStats.tsx
import React from 'react';
import { Mail, Calendar, TrendingUp, Users, CheckCircle2, Target } from 'lucide-react';

interface EmailStatsProps {
  total: number;
  today: number;
  todayTarget: number;
  thisWeek: number;
  thisMonth: number;
  uniqueOrganizations: number;
  onFilter?: (filter: string) => void;
}

export function EmailStats({
  total, today, todayTarget, thisWeek, thisMonth, uniqueOrganizations, onFilter,
}: EmailStatsProps) {
  const statItems = [
    {
      label: 'Total',
      filterKey: 'all',
      value: total,
      icon: Mail,
      iconBg: 'bg-blue-500/30',
      iconColor: 'text-blue-100',
      onClick: true,
    },
    {
      label: 'Aujourd\'hui',
      filterKey: 'today',
      value: today,
      icon: Calendar,
      iconBg: 'bg-[#FC9905]/30',
      iconColor: 'text-[#FC9905]',
      subtext: `${today}/${todayTarget} objectif`,
      pulse: today > 0,
      onClick: true,
    },
    {
      label: 'Cette semaine',
      filterKey: 'week',
      value: thisWeek,
      icon: TrendingUp,
      iconBg: 'bg-emerald-500/30',
      iconColor: 'text-emerald-100',
      onClick: true,
    },
    {
      label: 'Ce mois',
      filterKey: 'month',
      value: thisMonth,
      icon: Target,
      iconBg: 'bg-purple-500/30',
      iconColor: 'text-purple-100',
      onClick: true,
    },
    {
      label: 'Organisations',
      filterKey: null,
      value: uniqueOrganizations,
      icon: Users,
      iconBg: 'bg-indigo-500/30',
      iconColor: 'text-indigo-100',
      onClick: false,
    },
    {
      label: 'Total Mois',
      filterKey: null,
      value: thisMonth,
      icon: CheckCircle2,
      iconBg: 'bg-rose-500/30',
      iconColor: 'text-rose-100',
      onClick: false,
    },
  ];

  return (
    <div className="w-full grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4 lg:gap-5">
      {statItems.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            onClick={() => item.onClick && item.filterKey && onFilter?.(item.filterKey)}
            className={`bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 flex flex-col gap-2 transition-all duration-200 shadow-sm min-w-0 ${
              item.onClick ? 'cursor-pointer hover:bg-white/20 hover:scale-[1.02] active:scale-[0.98]' : ''
            }`}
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
            {item.subtext && (
              <div className="text-xs text-white/70 font-medium tracking-wide pl-1">
                {item.subtext}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
