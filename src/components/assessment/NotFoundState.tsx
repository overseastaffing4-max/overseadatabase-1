// src/components/assessment/NotFoundState.tsx
import React from 'react';
import { AlertCircle } from 'lucide-react';
import AssessmentLayout from './AssessmentLayout';

interface NotFoundStateProps {
  slug?: string;
}

export default function NotFoundState({ slug }: NotFoundStateProps) {
  return (
    <AssessmentLayout maxWidth="lg">
      <div className="px-6 sm:px-10 py-12 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-100 mb-4">
          <AlertCircle className="w-8 h-8 text-[#FC9905]" />
        </div>
        <h1 className="text-2xl font-serif font-black text-[#110195]">
          Assessment Not Found
        </h1>
        <p className="text-sm text-gray-600 mt-3 max-w-md mx-auto">
          The assessment link <code className="font-mono bg-gray-100 px-2 py-0.5 rounded text-xs">{slug}</code> is invalid.
        </p>
        <p className="text-xs text-gray-400 mt-3">
          Please verify the URL or contact the person who sent you this link.
        </p>
      </div>
    </AssessmentLayout>
  );
}
