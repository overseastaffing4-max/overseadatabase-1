// src/components/assessment/AssessmentLayout.tsx
import React from 'react';

interface AssessmentLayoutProps {
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
}

export default function AssessmentLayout({ children, maxWidth = '3xl' }: AssessmentLayoutProps) {
  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
  }[maxWidth];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-amber-50/30 py-6 px-3 sm:py-10 sm:px-6 font-sans text-gray-800">
      <div className={`mx-auto w-full ${maxWidthClass}`}>
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_15px_50px_rgba(17,1,149,0.10)]">
          {/* Header image */}
          <div className="relative bg-white">
            <img
              src="/header.png"
              alt="Oversea Staffing Solutions"
              className="block h-auto w-full object-cover"
            />
            {/* Blue-orange accent bar */}
            <div className="flex h-1.5 w-full">
              <div className="w-[65%] bg-[#110195]" />
              <div className="flex-1 bg-[#FC9905]" />
            </div>
          </div>

          {/* Content */}
          {children}

          {/* Footer */}
          <div className="border-t border-gray-100 bg-gray-50/50 px-6 py-3 flex items-center justify-between text-[10px] text-gray-400">
            <span>© {new Date().getFullYear()} Oversea Staffing Solutions</span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FC9905]" />
              Secure Assessment
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
