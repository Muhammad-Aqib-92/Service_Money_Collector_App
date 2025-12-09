
import React, { useMemo, useState } from 'react';
import { Client, Payment, Screen, TransactionType } from '../../types';
import { asyncStorage } from '../../services/asyncStorage';
import { Header } from '../Header';
import { Card } from '../Card';
import { format, differenceInDays } from 'date-fns';
import { COLORS } from '../../constants';

interface DashboardViewProps {
    clients: Client[];
    payments: Payment[];
    onNavigate: (screen: Screen, params?: any) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ clients, payments, onNavigate }) => {
    const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));

    const stats = useMemo(() => {
        // 1. Financials (Strictly based on Selected Month)
        // 1. Financials (Strictly based on Selected Month)
        const monthPayments = payments.filter(p => p.monthStr === selectedMonth);
        const totalCollected = monthPayments.reduce((sum, p) => {
            if (p.type === TransactionType.REFUND) {
                return sum - p.amount;
            }
            return sum + p.amount;
        }, 0);
        const incomeClients = new Set(monthPayments.filter(p => p.type !== TransactionType.REFUND).map(p => p.clientId));
        const refundedClients = new Set(monthPayments.filter(p => p.type === TransactionType.REFUND).map(p => p.clientId));
        // A client is "Paid" only if they have income AND NO refund for the month
        const paidCount = new Set([...incomeClients].filter(clientId => !refundedClients.has(clientId))).size;

        // 2. Month-wise Status Logic
        // If selected month is current month, use rolling logic.
        // If selected month is past, use strict "Paid in Month" vs "Did not pay in Month" logic.
        const currentMonthStr = format(new Date(), 'yyyy-MM');
        const isPastMonth = selectedMonth < currentMonthStr;

        let expiredCount = 0;

        if (isPastMonth) {
            // In a past month, anyone who didn't pay is considered "Expired/Unpaid" for that period
            const totalClients = clients.length;
            expiredCount = totalClients - paidCount;
        } else {
            // Current Month: Use Rolling Logic
            clients.forEach(client => {
                const clientPayments = payments
                    .filter(p => p.clientId === client.id)
                    .sort((a, b) => b.date - a.date);

                // Find the latest INCOME payment
                const lastIncome = clientPayments.find(p => p.type !== TransactionType.REFUND);

                if (!lastIncome) {
                    expiredCount++; // Never paid = Expired
                } else {
                    // Check if this latest income was refunded
                    // A refund effectively "cancels" the active status if it happened after or on the same day
                    const hasInvalidatingRefund = clientPayments.some(p =>
                        p.type === TransactionType.REFUND && p.date >= lastIncome.date
                    );

                    if (hasInvalidatingRefund) {
                        expiredCount++;
                    } else {
                        // Standard expiry check (30 days from last valid income)
                        const daysDiff = differenceInDays(new Date(), new Date(lastIncome.date));
                        if (daysDiff > 30) {
                            expiredCount++;
                        }
                    }
                }
            });
        }

        const totalClients = clients.length;
        const progress = totalClients > 0 ? (paidCount / totalClients) * 100 : 0;

        return { totalCollected, paidCount, expiredCount, totalClients, progress };
    }, [payments, clients, selectedMonth]);

    // Filter "Recent" payments to only show activity for the SELECTED month
    const monthActivity = useMemo(() => {
        return payments
            .filter(p => p.monthStr === selectedMonth)
            .sort((a, b) => b.date - a.date)
            .slice(0, 5);
    }, [payments, selectedMonth]);

    const getClientName = (id: string) => clients.find(c => c.id === id)?.name || 'Unknown';

    // Check if we should show "No Records" state
    const currentMonthStr = format(new Date(), 'yyyy-MM');
    const isPastMonth = selectedMonth < currentMonthStr;
    const showEmptyHistoryState = isPastMonth && stats.totalClients === 0;

    return (
        <div className="pb-24">
            <Header title="Dashboard" />

            <div className="p-4 space-y-5">
                {/* Month Selector - Ghost Input Technique */}
                <div className="relative flex items-center justify-between bg-white dark:bg-gray-800 rounded-xl p-3 px-4 shadow-sm border border-gray-100 dark:border-gray-700 active:bg-gray-50 dark:active:bg-gray-700 transition-colors">
                    <div className="flex items-center gap-2 text-gray-700 pointer-events-none">
                        <span className="material-symbols-outlined text-[#1A73E8]">calendar_month</span>
                        <span className="text-sm font-semibold">Period</span>
                    </div>

                    {/* Visual Display */}
                    <div className="flex items-center gap-1 pointer-events-none">
                        <span className="text-[#1A73E8] font-bold text-[16px]">
                            {format(new Date(selectedMonth + '-01'), 'MMMM yyyy')}
                        </span>
                        <span className="material-symbols-outlined text-[#1A73E8] text-sm">arrow_drop_down</span>
                    </div>

                    {/* Invisible Clickable Input Overlay */}
                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                </div>

                {showEmptyHistoryState ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center animate-fade-in">
                        <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                            <span className="material-symbols-outlined text-4xl text-gray-400">history_toggle_off</span>
                        </div>
                        <h3 className="text-lg font-bold text-gray-700 dark:text-gray-300 mb-1">No Records Available</h3>
                        <p className="text-gray-500 dark:text-gray-400 text-sm max-w-[250px]">
                            No clients or payment data found for {format(new Date(selectedMonth + '-01'), 'MMMM yyyy')}.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* 1. HERO CARD: Total Collected - Centered & Bold */}
                        <Card className="bg-gradient-to-br from-[#1A73E8] to-[#1557B0] text-white border-none shadow-xl shadow-blue-900/20 relative overflow-hidden py-8">
                            {/* Decorative Background */}
                            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
                            <div className="absolute bottom-0 left-0 w-40 h-40 bg-black/10 rounded-full blur-2xl translate-y-1/2 -translate-x-1/3 pointer-events-none"></div>

                            <div className="relative z-10 flex flex-col items-center justify-center text-center">
                                <div className="flex items-center gap-2 mb-2 opacity-90">
                                    <span className="material-symbols-outlined text-[20px]">payments</span>
                                    <span className="text-sm font-bold tracking-wider uppercase">Total Collected</span>
                                </div>

                                <div className="flex items-start justify-center -ml-2">
                                    <span className="text-3xl font-medium opacity-80 mt-2 mr-1">{asyncStorage.getSettingsSync().currencySymbol}</span>
                                    <h2 className="text-4xl md:text-[56px] leading-none font-bold tracking-tight break-all">{stats.totalCollected.toLocaleString()}</h2>
                                </div>

                                <div className="mt-6 w-full max-w-[80%]">
                                    <div className="flex justify-between text-xs text-blue-100 mb-1.5 font-medium px-1">
                                        <span>Target Progress</span>
                                        <span>{Math.round(stats.progress)}%</span>
                                    </div>
                                    <div className="w-full bg-black/20 h-2.5 rounded-full overflow-hidden backdrop-blur-sm border border-white/10">
                                        <div
                                            className="bg-[#34A853] h-full rounded-full shadow-[0_0_12px_rgba(52,168,83,0.8)] transition-all duration-1000 ease-out relative"
                                            style={{ width: `${stats.progress}% ` }}
                                        >
                                            <div className="absolute right-0 top-0 bottom-0 w-1 bg-white/50"></div>
                                        </div>
                                    </div>
                                    <p className="text-[11px] text-blue-200 mt-2 font-medium">
                                        <span className="font-bold text-white">{stats.paidCount}</span> of {stats.totalClients} clients paid
                                    </p>
                                </div>
                            </div>
                        </Card>

                        {/* 2. SPLIT CARDS: Paid vs Pending - Centered with Icons */}
                        <div className="grid grid-cols-2 gap-4">
                            {/* Paid Card */}
                            <Card
                                className="flex flex-col items-center justify-center p-4 py-6 relative overflow-hidden border-b-4 border-b-[#34A853] hover:bg-green-50/30 transition-colors cursor-pointer active:scale-95"
                                onClick={() => onNavigate(Screen.CLIENTS, { filter: 'active', month: selectedMonth })}
                            >
                                <div className="w-12 h-12 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center mb-3 text-[#34A853] shadow-sm">
                                    <span className="material-symbols-outlined text-[28px]">check</span>
                                </div>
                                <h3 className="text-3xl font-bold text-gray-900 dark:text-white">{stats.paidCount}</h3>
                                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mt-1">Paid (Month)</p>
                            </Card>

                            {/* Pending Card */}
                            <Card
                                className="flex flex-col items-center justify-center p-4 py-6 relative overflow-hidden border-b-4 border-b-[#F9AB00] hover:bg-orange-50/30 transition-colors cursor-pointer active:scale-95"
                                onClick={() => onNavigate(Screen.CLIENTS, { filter: 'expired', month: selectedMonth })}
                            >
                                <div className="w-12 h-12 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center mb-3 text-[#F9AB00] shadow-sm">
                                    <span className="material-symbols-outlined text-[28px]">priority_high</span>
                                </div>
                                <h3 className="text-3xl font-bold text-gray-900 dark:text-white">{stats.expiredCount}</h3>
                                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mt-1">Expired</p>
                            </Card>
                        </div>

                        {/* Quick Actions */}
                        <div className="grid grid-cols-4 gap-2 mb-6">
                            <button
                                onClick={() => onNavigate(Screen.ADD_PAYMENT)}
                                className="flex flex-col items-center justify-center bg-white dark:bg-gray-800 p-2 py-3 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 active:scale-95 transition-transform"
                            >
                                <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mb-2 text-blue-600 dark:text-blue-400">
                                    <span className="material-symbols-outlined">add</span>
                                </div>
                                <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300">Transaction</span>
                            </button>
                            <button
                                onClick={() => onNavigate(Screen.ADD_CLIENT)}
                                className="flex flex-col items-center justify-center bg-white dark:bg-gray-800 p-2 py-3 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 active:scale-95 transition-transform"
                            >
                                <div className="w-10 h-10 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center mb-2 text-green-600 dark:text-green-400">
                                    <span className="material-symbols-outlined">person_add</span>
                                </div>
                                <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300">Client</span>
                            </button>
                            <button
                                onClick={() => onNavigate(Screen.PACKAGES)}
                                className="flex flex-col items-center justify-center bg-white dark:bg-gray-800 p-2 py-3 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 active:scale-95 transition-transform"
                            >
                                <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center mb-2 text-purple-600 dark:text-purple-400">
                                    <span className="material-symbols-outlined">inventory_2</span>
                                </div>
                                <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300">Packages</span>
                            </button>
                            <button
                                onClick={() => onNavigate(Screen.REMINDERS)}
                                className="flex flex-col items-center justify-center bg-white dark:bg-gray-800 p-2 py-3 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 active:scale-95 transition-transform"
                            >
                                <div className="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center mb-2 text-orange-600 dark:text-orange-400">
                                    <span className="material-symbols-outlined">notifications</span>
                                </div>
                                <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300">Reminders</span>
                            </button>
                        </div>

                        {/* Recent Activity (Filtered by Selected Month) */}
                        <div className="pt-2">
                            <div className="flex justify-between items-center mb-3">
                                <h3 className="font-bold text-gray-800 dark:text-white text-lg">
                                    Activity <span className="text-sm font-normal text-gray-500 dark:text-gray-400">({selectedMonth})</span>
                                </h3>
                                <button onClick={() => onNavigate(Screen.PAYMENTS)} className="text-[#1A73E8] text-sm font-medium hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded-lg transition-colors">View All</button>
                            </div>

                            <div className="space-y-2.5">
                                {monthActivity.length === 0 ? (
                                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 text-center border border-gray-100 dark:border-gray-700 border-dashed">
                                        <span className="material-symbols-outlined text-gray-300 dark:text-gray-600 text-3xl mb-2">calendar_today</span>
                                        <p className="text-gray-400 text-sm">No activity recorded for this month.</p>
                                    </div>
                                ) : (
                                    monthActivity.map(p => {
                                        const isRefund = p.type === TransactionType.REFUND;
                                        return (
                                            <Card key={p.id} className="flex justify-between items-center py-3 px-4 active:scale-[0.99] transition-transform">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${isRefund ? 'bg-red-50 dark:bg-red-900/20 text-red-600' : 'bg-blue-50 dark:bg-blue-900/20 text-[#1A73E8] dark:text-[#4285F4]'}`}>
                                                        {isRefund ? <span className="material-symbols-outlined">remove</span> : getClientName(p.clientId).charAt(0)}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-gray-900 dark:text-white text-[15px]">{getClientName(p.clientId)}</p>
                                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{format(p.date, 'MMM d')} • {isRefund ? 'Refund' : p.method}</p>
                                                    </div>
                                                </div>
                                                <span className={`font-bold text-[16px] ${isRefund ? 'text-red-600' : 'text-[#0F9D58]'}`}>
                                                    {isRefund ? '- ' : '+ '}{asyncStorage.getSettingsSync().currencySymbol} {p.amount}
                                                </span>
                                            </Card>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
