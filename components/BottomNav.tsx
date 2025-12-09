import React from 'react';
import { Screen } from '../types';

interface BottomNavProps {
  currentScreen: Screen;
  onNavigate: (screen: Screen) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentScreen, onNavigate }) => {
  // Map screens to their base tab for highlighting
  const getTab = (screen: Screen) => {
    if (screen === Screen.DASHBOARD) return Screen.DASHBOARD;
    if (screen === Screen.CLIENTS || screen === Screen.ADD_CLIENT || screen === Screen.CLIENT_DETAILS) return Screen.CLIENTS;
    if (screen === Screen.PAYMENTS || screen === Screen.ADD_PAYMENT) return Screen.PAYMENTS;
    if (screen === Screen.REPORTS) return Screen.REPORTS;
    if (screen === Screen.SETTINGS) return Screen.SETTINGS;
    return Screen.DASHBOARD;
  };

  const activeTab = getTab(currentScreen);

  const navItems = [
    { screen: Screen.DASHBOARD, label: 'Home', icon: 'home' },
    { screen: Screen.CLIENTS, label: 'Clients', icon: 'group' },
    { screen: Screen.PAYMENTS, label: 'Payments', icon: 'payments' },
    { screen: Screen.REPORTS, label: 'Reports', icon: 'bar_chart' },
    { screen: Screen.SETTINGS, label: 'Settings', icon: 'settings' },
  ];

  return (
    <nav className="h-[80px] bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex justify-around items-center px-2 sticky bottom-0 z-50 pb-4">
      {navItems.map((item) => {
        const isActive = activeTab === item.screen;
        return (
          <button
            key={item.screen}
            onClick={() => onNavigate(item.screen)}
            className={`flex flex-col items-center justify-center w-full py-2 transition-colors ${isActive ? 'text-[#1A73E8] dark:text-[#4285F4]' : 'text-gray-500 dark:text-gray-400'}`}
          >
            <div className={`rounded-full px-4 py-1 ${isActive ? 'bg-blue-100 dark:bg-blue-900/30' : 'bg-transparent'}`}>
              <span className={`material-symbols-outlined text-[24px] ${isActive ? 'font-semibold' : ''}`}>{item.icon}</span>
            </div>
            <span className="text-[12px] mt-1 font-medium">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};