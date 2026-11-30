import React from 'react';

interface Option {
  label: string;
  value: string;
}

interface PaperSelectProps {
  label: string;
  name: string;
  value: string;
  options: Option[];
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  required?: boolean;
  error?: string;
  placeholder?: string;
}

export default function PaperSelect({
  label,
  name,
  value,
  options,
  onChange,
  required = false,
  error,
  placeholder = "Select an option..."
}: PaperSelectProps) {
  return (
    <div className="w-full flex flex-col relative group">
      <label htmlFor={name} className="text-sm font-semibold text-gray-700 mb-1">
        {label} {required && <span className="text-[#FC9905]">*</span>}
      </label>
      
      <select
        id={name}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        className={`
          w-full bg-transparent border-0 border-b border-gray-300 
          px-0 py-2 text-gray-900 
          focus:ring-0 focus:outline-none focus:border-[#FC9905] focus:border-b-2
          transition-colors duration-200 cursor-pointer appearance-none
        `}
      >
        <option value="" disabled className="text-gray-400">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      
      {/* Custom dropdown arrow to match styling */}
      <div className="absolute right-0 top-8 pointer-events-none text-gray-400">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {error && (
        <span className="text-red-500 text-xs mt-1 absolute -bottom-5 left-0">
          {error}
        </span>
      )}
    </div>
  );
}
