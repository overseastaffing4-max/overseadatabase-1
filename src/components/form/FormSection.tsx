import React from 'react';

interface FormSectionProps {
  title: string;
  children: React.ReactNode;
}

export default function FormSection({ title, children }: FormSectionProps) {
  return (
    <div className="mb-10 w-full">
      <h2 className="text-[#110195] font-serif font-bold uppercase text-lg sm:text-xl border-b border-[#110195] pb-2 mb-6 mt-8">
        {title}
      </h2>
      <div className="space-y-6">
        {children}
      </div>
    </div>
  );
}
