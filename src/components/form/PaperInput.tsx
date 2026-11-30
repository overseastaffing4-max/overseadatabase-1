import React from 'react';
import { filterAllowedInput, InputRestrictionType } from '../../utils/security';

interface PaperInputProps {
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  required?: boolean;
  error?: string;
  type?: string;
  placeholder?: string;
  isTextArea?: boolean;
  restriction?: InputRestrictionType;
  maxLength?: number;
  autoComplete?: string;
}

export default function PaperInput({
  label,
  name,
  value,
  onChange,
  required = false,
  error,
  type = 'text',
  placeholder,
  isTextArea = false,
  restriction,
  maxLength,
  autoComplete = 'off',
}: PaperInputProps) {
  const baseClassName = `
    w-full bg-transparent border-0 border-b border-gray-300 
    px-0 py-2 text-gray-900 placeholder:text-gray-400
    focus:ring-0 focus:outline-none focus:border-[#FC9905] focus:border-b-2
    transition-colors duration-200
  `;

  // Determine appropriate inputMode based on restriction or type
  let inputMode: 'text' | 'numeric' | 'tel' | 'email' | undefined;
  if (restriction === 'numeric') inputMode = 'numeric';
  else if (restriction === 'phone') inputMode = 'tel';
  else if (restriction === 'email' || type === 'email') inputMode = 'email';
  else if (type === 'tel') inputMode = 'tel';

  const handleInternalChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    if (restriction) {
      const original = e.target.value;
      const filtered = filterAllowedInput(original, restriction);
      if (filtered !== original) {
        e.target.value = filtered;
      }
    }
    onChange(e);
  };

  // Block forbidden key strokes early on desktop
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    // Allow control keys (backspace, delete, tab, arrows, enter, copy/paste shortcuts)
    if (
      e.key === 'Backspace' ||
      e.key === 'Delete' ||
      e.key === 'Tab' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'Enter' ||
      e.key === 'Escape' ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }

    if (restriction === 'numeric') {
      if (!/^[0-9]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'phone') {
      if (!/^[0-9+\s().\-]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'national_id') {
      if (!/^[a-zA-Z0-9\-\s/]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'name') {
      // Disallow numbers and symbols
      if (/^[0-9<>/{}[\]=;:+_!@#$%^&*()\\|?`~]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'location') {
      // Disallow numbers and script characters
      if (/^[0-9<>/{}[\]=;:+_!@#$%^&*()\\|?`~]$/.test(e.key)) {
        e.preventDefault();
      }
    } else if (restriction === 'email') {
      if (/\s/.test(e.key) || /["'`;<>()]/.test(e.key)) {
        e.preventDefault();
      }
    }
  };

  return (
    <div className="w-full flex flex-col relative group">
      <label htmlFor={name} className="text-sm font-semibold text-gray-700 mb-1">
        {label} {required && <span className="text-[#FC9905]">*</span>}
      </label>
      
      {isTextArea ? (
        <textarea
          id={name}
          name={name}
          value={value}
          onChange={handleInternalChange}
          onKeyDown={handleKeyDown}
          required={required}
          placeholder={placeholder}
          rows={3}
          maxLength={maxLength}
          className={`${baseClassName} resize-none`}
        />
      ) : (
        <input
          id={name}
          name={name}
          type={type}
          inputMode={inputMode}
          value={value}
          onChange={handleInternalChange}
          onKeyDown={handleKeyDown}
          required={required}
          placeholder={placeholder}
          maxLength={maxLength}
          autoComplete={autoComplete}
          className={baseClassName}
        />
      )}
      
      {error && (
        <span className="text-red-500 text-xs mt-1 absolute -bottom-5 left-0 font-medium">
          {error}
        </span>
      )}
    </div>
  );
}

