import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({ children, className = '', onClick }) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-gray-800 dark:border-gray-700 p-4 rounded-2xl shadow-sm border border-gray-100 ${onClick ? 'active:bg-gray-50 dark:active:bg-gray-700 transition-colors cursor-pointer' : ''} ${className}`}
    >
      {children}
    </div>
  );
};