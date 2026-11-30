import React from 'react';

interface Option {
  label: string;
  value: string;
}

interface PaperRadioProps {
  label: string;
  name: string;
  value: string;
  options: Option[];
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  error?: string;
}

export default function PaperRadio({
  label,
  name,
  value,
  options,
  onChange,
  required = false,
  error
}: PaperRadioProps) {
  return (
    <div className="w-full flex flex-col relative">
      <label className="text-sm font-semibold text-gray-700 mb-2">
        {label} {required && <span className="text-[#FC9905]">*</span>}
      </label>
      
      <div className="flex flex-wrap gap-6 items-center mt-1">
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-2 cursor-pointer group">
            <div className="relative flex items-center justify-center w-[18px] h-[18px]">
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={onChange}
                required={required}
                className="peer sr-only"
              />
              <div className="w-full h-full border border-[#110195] rounded-full peer-checked:border-[#FC9905] transition-colors"></div>
              <div className="absolute w-2.5 h-2.5 bg-[#FC9905] rounded-full scale-0 peer-checked:scale-100 transition-transform"></div>
            </div>
            <span className="text-gray-800 text-sm group-hover:text-[#110195] transition-colors">{option.label}</span>
          </label>
        ))}
      </div>
      
      {error && (
        <span className="text-red-500 text-xs mt-1 absolute -bottom-5 left-0">
          {error}
        </span>
      )}
    </div>
  );
}
