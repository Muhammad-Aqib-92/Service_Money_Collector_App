import React from 'react';

interface HeaderProps {
  title: string;
  onBack?: () => void;
  actionIcon?: string;
  onAction?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ title, onBack, actionIcon, onAction }) => {
  return (
    <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center px-4 sticky top-0 z-40">
      {onBack && (
        <button onClick={onBack} className="mr-4 text-gray-700 dark:text-gray-300 p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
      )}
      <h1 className="text-[20px] font-semibold text-[#212121] dark:text-white flex-1 truncate">{title}</h1>
      {actionIcon && onAction && (
        <button onClick={onAction} className="ml-4 text-[#1A73E8] p-1 rounded-full hover:bg-blue-50">
          <span className="material-symbols-outlined">{actionIcon}</span>
        </button>
      )}
    </header>
  );
};