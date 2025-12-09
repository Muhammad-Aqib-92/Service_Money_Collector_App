import React, { useEffect } from 'react';
import { SnackbarState } from '../types';

interface SnackbarProps {
  state: SnackbarState;
  onClose: () => void;
}

export const Snackbar: React.FC<SnackbarProps> = ({ state, onClose }) => {
  useEffect(() => {
    if (state.open) {
      const timer = setTimeout(() => {
        onClose();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [state.open, onClose]);

  if (!state.open) return null;

  const bgColors = {
    success: 'bg-[#34A853]',
    error: 'bg-[#D93025]',
    info: 'bg-[#212121]',
  };

  return (
    <div className={`fixed bottom-24 left-4 right-4 z-[100] ${bgColors[state.type]} text-white px-4 py-3 rounded-lg shadow-lg flex items-center justify-between animate-fade-in-up`}>
      <span className="text-sm font-medium">{state.message}</span>
      <button onClick={onClose} className="text-white hover:bg-white/20 rounded-full p-1">
        <span className="material-symbols-outlined text-sm">close</span>
      </button>
    </div>
  );
};