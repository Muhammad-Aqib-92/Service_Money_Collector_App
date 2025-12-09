import React, { useState, useMemo, useCallback, useEffect } from 'react';
import Fuse from 'fuse.js';
import { Client, Payment, Screen, TransactionType } from '../../types';
import { Header } from '../Header';
import { Card } from '../Card';
import { Input } from '../Input';
import { format } from 'date-fns';
import { asyncStorage } from '../../services/asyncStorage';

interface PaymentsViewProps {
    onNavigate: (screen: Screen, params?: any) => void;
    showSnackbar?: (msg: string, type: 'success' | 'error') => void;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({ onNavigate, showSnackbar }) => {
    const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
    const [search, setSearch] = useState('');
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

    const [payments, setPayments] = useState<Payment[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [currencySymbol, setCurrencySymbol] = useState('');

    const loadData = useCallback(async () => {
        const [fetchedPayments, fetchedClients] = await Promise.all([
            asyncStorage.getPayments(),
            asyncStorage.getClients()
        ]);
        setPayments(fetchedPayments.sort((a, b) => b.date - a.date));
        setClients(fetchedClients);
        setCurrencySymbol(asyncStorage.getSettingsSync().currencySymbol);
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const getClientName = (id: string) => clients.find(c => c.id === id)?.name || 'Unknown';

    const filteredPayments = useMemo(() => {
        let data = payments.filter(p => p.monthStr === selectedMonth);
        const query = search.trim();

        if (query) {
            // Prepare data for Fuse (we need to include client name in the object for searching)
            const searchableData = data.map(p => ({
                ...p,
                clientName: getClientName(p.clientId),
                amountStr: p.amount.toString()
            }));

            const fuse = new Fuse(searchableData, {
                keys: ['clientName', 'amountStr', 'notes'],
                threshold: 0.3,
                distance: 100,
                minMatchCharLength: 2
            });

            const fuseResults = fuse.search(query);

            if (fuseResults.length > 0) {
                data = fuseResults.map(r => r.item);
            } else {
                // Fallback
                const lowerQuery = query.toLowerCase();
                data = data.filter(p => {
                    const clientName = getClientName(p.clientId).toLowerCase();
                    const amountStr = p.amount.toString();
                    const notes = (p.notes || '').toLowerCase();
                    return clientName.includes(lowerQuery) || amountStr.includes(lowerQuery) || notes.includes(lowerQuery);
                });
            }
        }
        return data.sort((a, b) => b.date - a.date);
    }, [payments, selectedMonth, search, clients]);

    const stats = useMemo(() => {
        // 1. Total Collected (Net Revenue: Income - Refunds)
        const monthPayments = payments.filter(p => p.monthStr === selectedMonth);

        const totalCollected = monthPayments.reduce((sum, p) => {
            return p.type === TransactionType.REFUND ? sum - p.amount : sum + p.amount;
        }, 0);

        // 2. Total Outstanding (To Be Collected)
        // Logic: For each client, Expected (Package Price) - Net Paid (Income - Refunds)
        // If Net Paid >= Expected, Outstanding is 0.
        let totalOutstanding = 0;

        clients.forEach(client => {
            const clientPkgPrice = client.packagePrice || 0;

            const clientPayments = monthPayments.filter(p => p.clientId === client.id);
            const clientPaidNet = clientPayments.reduce((sum, p) => {
                return p.type === TransactionType.REFUND ? sum - p.amount : sum + p.amount;
            }, 0);

            const outstanding = Math.max(0, clientPkgPrice - clientPaidNet);
            totalOutstanding += outstanding;
        });

        return { totalCollected, totalOutstanding };
    }, [payments, clients, selectedMonth]);

    const handleEdit = (id: string) => {
        setActiveMenuId(null);
        onNavigate(Screen.ADD_PAYMENT, { paymentId: id });
    };

    const handleDelete = async (id: string) => {
        setActiveMenuId(null);
        if (confirm('Are you sure you want to delete this payment?')) {
            await asyncStorage.deletePayment(id);
            if (showSnackbar) showSnackbar('Payment deleted successfully', 'success');
            loadData(); // Reload data after deletion
        }
    };

    // Helper for avatar color based on name
    const getAvatarColor = (name: string) => {
        const colors = ['bg-blue-100 text-blue-700', 'bg-green-100 text-green-700', 'bg-purple-100 text-purple-700', 'bg-orange-100 text-orange-700', 'bg-teal-100 text-teal-700'];
        let hash = 0;
        for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
        return colors[Math.abs(hash) % colors.length];
    };

    return (
        <div
            className="pb-24 h-full flex flex-col bg-[#F2F2F2] dark:bg-gray-900"
            onClick={() => setActiveMenuId(null)}
        >
            <Header title="Records" />

            {/* Sticky Header Section */}
            <div className="sticky top-16 z-30 bg-[#F2F2F2] dark:bg-gray-900 pt-4 px-4 pb-2 space-y-4 shadow-sm border-b border-gray-200/50 dark:border-gray-800">

                {/* Month Selector Row */}
                <div className="flex gap-3">
                    <div className="flex-1 relative bg-white dark:bg-gray-800 rounded-xl p-3 px-4 shadow-sm border border-gray-200 dark:border-gray-700 flex justify-between items-center active:bg-gray-50 dark:active:bg-gray-700 transition-colors">
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Period</span>
                            <div className="flex items-center gap-1">
                                <span className="text-[#1A73E8] font-bold text-base">
                                    {format(new Date(selectedMonth + '-01'), 'MMMM yyyy')}
                                </span>
                                <span className="material-symbols-outlined text-[#1A73E8] text-sm">arrow_drop_down</span>
                            </div>
                        </div>
                        <input
                            type="month"
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-3">
                    {/* Total Collected */}
                    <div className="bg-gradient-to-br from-[#1A73E8] to-[#1557B0] rounded-2xl p-4 text-white shadow-lg shadow-blue-900/20 relative overflow-hidden">
                        <div className="absolute right-0 top-0 w-20 h-20 bg-white/10 rounded-full blur-xl -mr-4 -mt-4 pointer-events-none"></div>
                        <div className="relative z-10">
                            <p className="text-blue-100 text-[10px] font-bold uppercase tracking-wider mb-1">Collected</p>
                            <p className="text-xl font-bold">{asyncStorage.getSettingsSync().currencySymbol} {stats.totalCollected.toLocaleString()}</p>
                        </div>
                    </div>

                    {/* To Be Collected */}
                    <div className="bg-gradient-to-br from-[#F9AB00] to-[#E37400] rounded-2xl p-4 text-white shadow-lg shadow-orange-900/20 relative overflow-hidden">
                        <div className="absolute right-0 top-0 w-20 h-20 bg-white/10 rounded-full blur-xl -mr-4 -mt-4 pointer-events-none"></div>
                        <div className="relative z-10">
                            <p className="text-orange-100 text-[10px] font-bold uppercase tracking-wider mb-1">Outstanding</p>
                            <p className="text-xl font-bold">{asyncStorage.getSettingsSync().currencySymbol} {stats.totalOutstanding.toLocaleString()}</p>
                        </div>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                    <span className="absolute left-3 top-3.5 material-symbols-outlined text-gray-400 text-[20px]">search</span>
                    <input
                        type="text"
                        placeholder="Search client, amount..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full h-12 pl-10 pr-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:border-[#1A73E8] focus:ring-2 focus:ring-blue-50 dark:focus:ring-blue-900 outline-none shadow-sm placeholder-gray-400"
                    />
                </div>
            </div>

            {/* Payment List */}
            <div className="p-4 space-y-3 flex-1">
                {filteredPayments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center pt-12 text-gray-400 opacity-70">
                        {search ? (
                            <>
                                <span className="material-symbols-outlined text-5xl mb-2">search_off</span>
                                <p>No results for "{search}"</p>
                            </>
                        ) : (
                            <>
                                <span className="material-symbols-outlined text-5xl mb-2">receipt_long</span>
                                <p>No records in {format(new Date(selectedMonth + '-01'), 'MMMM')}</p>
                            </>
                        )}
                    </div>
                ) : (
                    filteredPayments.map(p => {
                        const clientName = getClientName(p.clientId);
                        const isRefund = p.type === TransactionType.REFUND;
                        const avatarColor = isRefund ? 'bg-red-100 text-red-700' : getAvatarColor(clientName);

                        return (
                            <Card key={p.id} className="relative flex justify-between items-center py-4 px-4 hover:shadow-md transition-shadow border-l-4 border-l-transparent hover:border-l-[#1A73E8] bg-white dark:bg-gray-800">
                                <div className="flex items-center gap-3 flex-1 min-w-0">
                                    {/* Avatar */}
                                    <div className={`w-12 h-12 rounded-full flex-shrink-0 flex items-center justify-center font-bold text-lg ${avatarColor}`}>
                                        {isRefund ? <span className="material-symbols-outlined">remove</span> : clientName.charAt(0).toUpperCase()}
                                    </div>

                                    <div className="min-w-0">
                                        <p className="font-bold text-gray-900 dark:text-white text-base truncate">{clientName}</p>
                                        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                            <span className={`px-1.5 py-0.5 rounded font-medium ${isRefund ? 'bg-red-50 text-red-600' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'}`}>
                                                {isRefund ? 'Refund' : p.method}
                                            </span>
                                            <span>•</span>
                                            <span>{format(p.date, 'd MMM')}</span>
                                        </div>
                                        {p.notes && <p className="text-xs text-gray-400 mt-1 italic truncate pr-4">{p.notes}</p>}
                                    </div>
                                </div>

                                <div className="text-right pl-2">
                                    <span className={`block font-bold text-xl ${isRefund ? 'text-red-600' : 'text-[#0F9D58]'}`}>
                                        {isRefund ? '- ' : '+ '}{asyncStorage.getSettingsSync().currencySymbol} {p.amount}
                                    </span>

                                    {/* Menu Trigger Area */}
                                    <button
                                        className="mt-1 p-1 -mr-2 text-gray-300 hover:text-gray-600 active:bg-gray-100 rounded-full transition-colors"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveMenuId(activeMenuId === p.id ? null : p.id);
                                        }}
                                    >
                                        <span className="material-symbols-outlined text-[20px]">more_horiz</span>
                                    </button>
                                </div>

                                {/* Popup Menu */}
                                {activeMenuId === p.id && (
                                    <div className="absolute right-10 top-8 bg-white dark:bg-gray-800 shadow-xl rounded-xl border border-gray-100 dark:border-gray-700 z-50 w-32 overflow-hidden animate-fade-in">
                                        <button
                                            className="w-full text-left px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2"
                                            onClick={(e) => { e.stopPropagation(); handleEdit(p.id); }}
                                        >
                                            <span className="material-symbols-outlined text-[18px]">edit</span>
                                            Edit
                                        </button>
                                        <button
                                            className="w-full text-left px-4 py-3 text-sm text-[#D93025] hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2 border-t border-gray-50 dark:border-gray-700"
                                            onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }}
                                        >
                                            <span className="material-symbols-outlined text-[18px]">delete</span>
                                            Delete
                                        </button>
                                    </div>
                                )}
                            </Card>
                        );
                    })
                )}
            </div>

            {/* FAB */}
            <button
                onClick={() => onNavigate(Screen.ADD_PAYMENT)}
                className="fixed bottom-24 right-6 w-14 h-14 bg-[#1A73E8] rounded-2xl shadow-lg shadow-blue-500/40 flex items-center justify-center text-white active:scale-90 transition-transform z-40 hover:bg-blue-600"
            >
                <span className="material-symbols-outlined text-[28px]">add</span>
            </button>
        </div>
    );
};