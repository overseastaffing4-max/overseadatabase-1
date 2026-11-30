import React from 'react';

interface PaperCheckboxProps {
  label: string;
  name: string;
  value: string;
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function PaperCheckbox({
  label,
  name,
  value,
  checked,
  onChange
}: PaperCheckboxProps) {
  return (
    <label className="flex items-center gap-2 cursor-pointer group">
      <div className="relative flex items-center justify-center w-[18px] h-[18px]">
        <input
          type="checkbox"
          name={name}
          value={value}
          checked={checked}
          onChange={onChange}
          className="peer sr-only"
        />
        <div className="w-full h-full border border-[#110195] peer-checked:bg-[#FC9905] peer-checked:border-[#FC9905] transition-colors flex items-center justify-center">
          <svg
            className="w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
      </div>
      <span className="text-gray-800 text-sm group-hover:text-[#110195] transition-colors">
        {label}
      </span>
    </label>
  );
}
