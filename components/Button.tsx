import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  fullWidth?: boolean;
  icon?: string;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  fullWidth = false,
  icon,
  className = '',
  ...props
}) => {
  const baseStyles = "h-12 px-6 rounded-xl font-medium text-[15px] transition-transform active:scale-95 flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed";

  const variants = {
    primary: "bg-[#1A73E8] text-white hover:bg-blue-700",
    secondary: "bg-[#0F9D58] text-white hover:bg-green-700",
    danger: "bg-[#D93025] text-white hover:bg-red-700",
    outline: "border-2 border-[#1A73E8] dark:border-blue-400 text-[#1A73E8] dark:text-blue-400 bg-transparent hover:bg-blue-50 dark:hover:bg-blue-900/20",
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {icon && <span className="material-symbols-outlined text-[20px]">{icon}</span>}
      {children}
    </button>
  );
};