import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement | HTMLSelectElement> {
  label: string;
  error?: string;
  as?: 'input' | 'select';
  options?: { value: string; label: string }[];
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  className = '',
  as = 'input',
  options,
  ...props
}) => {
  const baseStyles = "peer w-full h-14 px-4 pt-4 pb-1 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-[16px] focus:border-[#1A73E8] focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 focus:outline-none placeholder-transparent";

  return (
    <div className={`relative w-full mb-4 ${className}`}>
      {as === 'select' ? (
        <select
          className={`${baseStyles} appearance-none`}
          {...(props as React.SelectHTMLAttributes<HTMLSelectElement>)}
        >
          {options?.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : (
        <input
          className={baseStyles}
          placeholder={label} // Placeholder required for peer-placeholder-shown trick
          {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
        />
      )}

      <label
        className={`absolute left-4 top-1 text-[12px] text-gray-500 dark:text-gray-400 transition-all 
        peer-placeholder-shown:text-[16px] peer-placeholder-shown:top-4 peer-placeholder-shown:text-gray-400 dark:peer-placeholder-shown:text-gray-500
        peer-focus:top-1 peer-focus:text-[12px] peer-focus:text-[#1A73E8] pointer-events-none`}
      >
        {label}
      </label>

      {error && <p className="text-[#D93025] text-xs mt-1 ml-2">{error}</p>}

      {as === 'select' && (
        <div className="absolute right-4 top-4 pointer-events-none text-gray-500">
          <span className="material-symbols-outlined">arrow_drop_down</span>
        </div>
      )}
    </div>
  );
};