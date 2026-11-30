import React from 'react';
import { Users, CheckCircle2, XCircle, UserPlus, UserCheck, UserX, AlertTriangle, LogOut } from 'lucide-react';

interface RegisterStatsProps {
  total: number;
  active: number;
  inactive: number;
  candidate: number;
  selected?: number;
  fired?: number;
  notEligibleCount?: number;
  demissionneCount?: number;
  onFilter: (status: string) => void;
}

export default function RegisterStats({
  total,
  active,
  inactive,
  candidate,
  selected = 0,
  fired = 0,
  notEligibleCount = 0,
  demissionneCount = 0,
  onFilter
}: RegisterStatsProps) {
  const statItems = [
    {
      label: 'Total',
      filterKey: 'All',
      value: total,
      icon: Users,
      iconBg: 'bg-blue-500/30',
      iconColor: 'text-blue-100'
    },
    {
      label: 'Active',
      filterKey: 'Active',
      value: active,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-500/30',
      iconColor: 'text-emerald-100'
    },
    {
      label: 'Inactive',
      filterKey: 'Inactive',
      value: inactive,
      icon: XCircle,
      iconBg: 'bg-rose-500/30',
      iconColor: 'text-rose-100'
    },
    {
      label: 'Candidates',
      filterKey: 'Candidate',
      value: candidate,
      icon: UserPlus,
      iconBg: 'bg-amber-500/30',
      iconColor: 'text-amber-200'
    },
    {
      label: 'Selected',
      filterKey: 'Selected',
      value: selected,
      icon: UserCheck,
      iconBg: 'bg-blue-600/35',
      iconColor: 'text-blue-200'
    },
    {
      label: 'Fired',
      filterKey: 'Fired',
      value: fired,
      icon: UserX,
      iconBg: 'bg-red-600/35',
      iconColor: 'text-red-200'
    },
    {
      label: 'Not Eligible',
      filterKey: 'not_eligible_to_rehire',
      value: notEligibleCount,
      icon: AlertTriangle,
      iconBg: 'bg-gray-500/30',
      iconColor: 'text-gray-100',
      tooltip: 'Not Eligible to Rehire'
    },
    {
      label: 'Resigned',
      filterKey: 'demissionne',
      value: demissionneCount,
      icon: LogOut,
      iconBg: 'bg-orange-500/30',
      iconColor: 'text-orange-100',
      tooltip: 'Resigned'
    }
  ];

  return (
    <div className="w-full grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-3.5 lg:gap-4">
      {statItems.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            onClick={() => onFilter(item.filterKey)}
            className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3 cursor-pointer hover:bg-white/20 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] shadow-sm min-w-0"
            title={item.tooltip || `Filter by ${item.label}`}
          >
            <div className={`w-10 h-10 sm:w-11 sm:h-11 ${item.iconBg} rounded-xl flex items-center justify-center shrink-0`}>
              <Icon className={`w-5 h-5 ${item.iconColor}`} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white/80 text-[11px] sm:text-xs font-semibold tracking-wide truncate">{item.label}</p>
              <p className="text-xl sm:text-2xl font-bold text-white leading-tight mt-0.5">{item.value}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
