import React from 'react';
import { Header } from '../Header';
import { Card } from '../Card';
import { Package, Screen } from '../../types';
import { asyncStorage } from '../../services/asyncStorage';

interface PackagesViewProps {
    packages: Package[];
    onNavigate: (screen: Screen, params?: any) => void;
    onDelete: (id: string) => void;
}

export const PackagesView: React.FC<PackagesViewProps> = ({ packages, onNavigate, onDelete }) => {
    const currency = asyncStorage.getSettingsSync().currencySymbol;

    return (
        <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen">
            <Header title="Internet Packages" onBack={() => onNavigate(Screen.DASHBOARD)} />

            <div className="p-4 space-y-3">
                {packages.length === 0 ? (
                    <div className="text-center mt-20 text-gray-400">
                        <span className="material-symbols-outlined text-5xl mb-2">inventory_2</span>
                        <p>No packages found.</p>
                        <p className="text-sm">Create packages to quickly assign them to clients.</p>
                    </div>
                ) : (
                    packages.map(pkg => (
                        <Card key={pkg.id} className="flex justify-between items-center border border-gray-100 dark:border-gray-700 shadow-sm bg-white dark:bg-gray-800">
                            <div>
                                <h3 className="font-bold text-gray-900 dark:text-white">{pkg.name}</h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400">{pkg.speed} Mbps</p>
                                {pkg.details && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{pkg.details}</p>}
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="font-bold text-[#0F9D58]">{currency} {pkg.price}</span>
                                <button
                                    onClick={() => onDelete(pkg.id)}
                                    className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400 flex items-center justify-center active:bg-red-100 dark:active:bg-red-900/40"
                                >
                                    <span className="material-symbols-outlined text-[18px]">delete</span>
                                </button>
                            </div>
                        </Card>
                    ))
                )}
            </div>

            {/* Floating Action Button */}
            <button
                onClick={() => onNavigate(Screen.ADD_PACKAGE)}
                className="fixed bottom-6 right-6 w-14 h-14 bg-[#1A73E8] rounded-full shadow-lg flex items-center justify-center text-white active:scale-90 transition-transform z-[100]"
            >
                <span className="material-symbols-outlined text-3xl">add</span>
            </button>
        </div>
    );
};
