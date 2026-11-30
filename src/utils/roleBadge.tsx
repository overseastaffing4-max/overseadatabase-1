import React from 'react';

export const getRoleBadge = (role?: string | null) => {
  const normalized = (role || 'staff').toLowerCase();
  const config: Record<string, { label: string; color: string }> = {
    staff: {
      label: 'Staff',
      color: 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/30'
    },
    agent: {
      label: 'Agent',
      color: 'bg-[#FC9905]/20 text-[#FC9905] border-[#FC9905]/30'
    }
  };

  const c = config[normalized] || config.staff;

  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${c.color}`}>
      {c.label}
    </span>
  );
};
