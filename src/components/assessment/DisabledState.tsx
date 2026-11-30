import React from 'react';
import { Lock } from 'lucide-react';
import AssessmentLayout from './AssessmentLayout';

interface DisabledStateProps {
  employeeName: string;
  alreadyCompleted?: boolean;
}

export default function DisabledState({ employeeName, alreadyCompleted }: DisabledStateProps) {
  return (
    <AssessmentLayout maxWidth="lg">
      <div className="px-6 sm:px-10 py-12 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-rose-100 mb-4">
          <Lock className="w-8 h-8 text-rose-500" />
        </div>
        <h1 className="text-2xl font-serif font-black text-[#110195]">
          {alreadyCompleted ? 'Assessment Already Completed' : 'Assessment Link Disabled'}
        </h1>
        <p className="text-sm text-gray-600 mt-3 max-w-md mx-auto">
          {alreadyCompleted
            ? `Thank you, ${employeeName}. Your assessment has already been submitted and recorded. If you believe this is an error or need further assistance, please contact the recruitment team.`
            : `Dear ${employeeName}, this assessment link has been disabled by an administrator. Please contact your recruitment coordinator for an updated link or more information.`}
        </p>
        <div className="mt-8 pt-6 border-t border-gray-100 text-xs text-gray-600">
          Oversea Staffing Solutions — Human Resources & Talent Acquisition
        </div>
      </div>
    </AssessmentLayout>
  );
}
