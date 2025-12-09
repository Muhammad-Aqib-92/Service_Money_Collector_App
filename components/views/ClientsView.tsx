import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Fuse from 'fuse.js';
import { Client, Payment, Screen, TransactionType, Package } from '../../types';
import { Header } from '../Header';
import { Card } from '../Card';
import { Input } from '../Input';
import { asyncStorage } from '../../services/asyncStorage';
import { differenceInDays, format } from 'date-fns';
import { SwipeableClientCard } from '../SwipeableClientCard';

interface ClientsViewProps {
    onNavigate: (screen: Screen, params?: any) => void;
    showSnackbar?: (msg: string, type: 'success' | 'error') => void;
    initialFilter?: 'all' | 'active' | 'expiring' | 'expired';
    selectedMonth?: string | null;
}

export const ClientsView: React.FC<ClientsViewProps> = ({ onNavigate, showSnackbar, initialFilter = 'all', selectedMonth = null }) => {
    const [search, setSearch] = useState('');
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
    const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'expiring' | 'expired'>(initialFilter);
    const [clients, setClients] = useState<Client[]>([]);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [packages, setPackages] = useState<Package[]>([]);
    const [currencySymbol, setCurrencySymbol] = useState('');

    const loadData = useCallback(async () => {
        const [fetchedClients, fetchedPayments, fetchedPackages] = await Promise.all([
            asyncStorage.getClients(),
            asyncStorage.getPayments(),
            asyncStorage.getPackages()
        ]);
        setClients(fetchedClients);
        setPayments(fetchedPayments);
        setPackages(fetchedPackages);
        setCurrencySymbol(asyncStorage.getSettingsSync().currencySymbol);
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Sync filter if prop changes
    useEffect(() => {
        setFilterStatus(initialFilter);
    }, [initialFilter]);

    const getLastPayment = (clientId: string) => {
        const clientPayments = payments.filter(p => p.clientId === clientId).sort((a, b) => b.date - a.date);
        return clientPayments.length > 0 ? clientPayments[0] : null;
    };

    const getClientStatus = (clientId: string) => {
        // 1. Find latest INCOME payment
        const clientIncomePayments = payments
            .filter(p => p.clientId === clientId && p.type !== TransactionType.REFUND)
            .sort((a, b) => b.date - a.date);

        const lastIncome = clientIncomePayments[0];

        if (!lastIncome) return { status: 'expired', daysRemaining: -1, lastDate: null };

        // 2. Check if there's any REFUND after this payment
        const hasRefundAfterPayment = payments.some(p =>
            p.clientId === clientId &&
            p.type === TransactionType.REFUND &&
            p.date >= lastIncome.date // Refund happened on or after the payment
        );

        if (hasRefundAfterPayment) {
            return { status: 'expired', daysRemaining: -1, lastDate: lastIncome.date };
        }

        // 3. Normal Logic
        const daysDiff = differenceInDays(new Date(), new Date(lastIncome.date));
        const daysRemaining = 30 - daysDiff;

        return {
            status: daysRemaining >= 0 ? 'active' : 'expired',
            daysRemaining,
            lastDate: lastIncome.date
        };
    };

    // Improved search logic: Partial name match + Smart phone number match + Status Filter
    const handleWhatsApp = useCallback((client: Client) => {
        if (!client.phone) {
            alert("This client has no phone number.");
            return;
        }

        // Strip non-numeric characters
        const cleanPhone = client.phone.replace(/[^0-9]/g, '');
        if (cleanPhone.length < 10) {
            alert("Invalid phone number for WhatsApp.");
            return;
        }

        // Find Package Details
        let pkgName = client.packageDetails || 'Internet';
        let pkgPrice = client.packagePrice || 0;

        if (client.packageId) {
            const pkg = packages.find(p => p.id === client.packageId);
            if (pkg) {
                pkgName = pkg.name;
                pkgPrice = pkg.price;
            }
        }

        // Find last payment date for start/expiry info
        const clientIncomePayments = payments
            .filter(p => p.clientId === client.id && p.type !== TransactionType.REFUND)
            .sort((a, b) => b.date - a.date);

        const lastPayment = clientIncomePayments[0];
        let dateInfo = '';

        if (lastPayment) {
            const startDate = format(new Date(lastPayment.date), 'dd MMM yyyy');
            const expiryDate = format(new Date(lastPayment.date + 30 * 24 * 60 * 60 * 1000), 'dd MMM yyyy');
            dateInfo = `\nPackage Started: ${startDate}\nExpiry Date: ${expiryDate}`;
        }

        const message = `Dear Customer ${client.name}, your internet package (${pkgName} - ${currencySymbol} ${pkgPrice}) is about to expire.${dateInfo}\n\nPlease pay your bill of ${currencySymbol} ${pkgPrice} to avoid service interruption. Thank you.`;
        const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    }, [packages, payments, currencySymbol]);

    const filteredClients = useMemo(() => {
        let result = clients;

        // 1. Filter by Status
        if (filterStatus !== 'all') {
            result = result.filter(c => {
                // If a specific month is selected (Historical View)
                if (selectedMonth) {
                    const clientMonthPayments = payments.filter(p => p.clientId === c.id && p.monthStr === selectedMonth);
                    const hasIncome = clientMonthPayments.some(p => p.type !== TransactionType.REFUND);
                    const hasRefund = clientMonthPayments.some(p => p.type === TransactionType.REFUND);

                    const isEffectivePaid = hasIncome && !hasRefund;

                    if (filterStatus === 'active') {
                        return isEffectivePaid;
                    }
                    if (filterStatus === 'expired') {
                        return !isEffectivePaid;
                    }
                    // 'expiring' doesn't really make sense for past months, so maybe treat as active or hide?
                    // For now, let's just return false if expiring is selected in past month
                    return false;
                }

                // Default Rolling Logic (Current Month / General Status)
                const { status, daysRemaining } = getClientStatus(c.id);

                if (filterStatus === 'expiring') {
                    // Expiring logic: Active AND daysRemaining <= 5
                    return status === 'active' && daysRemaining <= 5;
                }

                return status === filterStatus;
            });
        }

        // 2. Filter by Search
        const query = search.trim();
        if (query) {
            // Fuse.js Fuzzy Search
            const fuse = new Fuse(result, {
                keys: ['name', 'phone'],
                threshold: 0.3, // 0.0 = exact match, 1.0 = match anything. 0.3 is good for typos.
                distance: 100,
                minMatchCharLength: 2
            });

            const fuseResults = fuse.search(query);

            // If we have fuzzy results, use them
            if (fuseResults.length > 0) {
                result = fuseResults.map(r => r.item);
            } else {
                // Fallback to strict includes if fuzzy fails (e.g. for very short numbers)
                const lowerQuery = query.toLowerCase();
                result = result.filter(c =>
                    c.name.toLowerCase().includes(lowerQuery) ||
                    c.phone.includes(query)
                );
            }
        }
        return result;
    }, [clients, search, filterStatus, payments, selectedMonth]);

    const handleEdit = useCallback((id: string) => {
        setActiveMenuId(null);
        onNavigate(Screen.ADD_CLIENT, { clientId: id });
    }, [onNavigate]);

    const handleDelete = useCallback(async (id: string) => {
        setActiveMenuId(null);
        if (confirm('Are you sure you want to delete this client?')) {
            await asyncStorage.deleteClient(id);
            if (showSnackbar) showSnackbar('Client deleted successfully', 'success');
            loadData(); // Refresh clients after deletion
        }
    }, [showSnackbar, loadData]);

    return (
        <div
            className="pb-24 h-full flex flex-col bg-[#F2F2F2] dark:bg-gray-900"
            onClick={() => setActiveMenuId(null)}
        >
            <Header title={selectedMonth ? `Clients (${selectedMonth})` : "Clients"} onBack={() => onNavigate(Screen.DASHBOARD)} />

            <div className="sticky top-16 z-30 bg-[#F2F2F2] dark:bg-gray-900 pt-2 px-4 pb-2 space-y-3 shadow-sm border-b border-gray-200/50 dark:border-gray-800">
                {/* Filter Tabs */}
                <div className="flex p-1 bg-gray-200 dark:bg-gray-800 rounded-xl overflow-x-auto">
                    {(['all', 'active', 'expiring', 'expired'] as const).map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setFilterStatus(tab)}
                            className={`flex-1 py-2 px-2 text-sm font-bold rounded-lg capitalize transition-all whitespace-nowrap ${filterStatus === tab
                                ? 'bg-white dark:bg-gray-700 text-gray-800 dark:text-white shadow-sm'
                                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                                }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                <Input
                    label=""
                    placeholder="Search by name or phone..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="mb-0"
                    autoComplete="off"
                />
            </div>

            <div className="p-4 space-y-3 flex-1">
                {filteredClients.length === 0 ? (
                    <div className="text-center mt-10 text-gray-400">
                        <span className="material-symbols-outlined text-4xl mb-2">search_off</span>
                        <p>No {filterStatus !== 'all' ? filterStatus : ''} clients found.</p>
                    </div>
                ) : (
                    filteredClients.map(client => {
                        const { status, daysRemaining } = getClientStatus(client.id);
                        const lastPay = getLastPayment(client.id);

                        return (
                            <SwipeableClientCard
                                key={client.id}
                                client={client}
                                status={status}
                                daysRemaining={daysRemaining}
                                lastPay={lastPay}
                                onNavigate={onNavigate}
                                handleWhatsApp={handleWhatsApp}
                                handleEdit={handleEdit}
                                handleDelete={handleDelete}
                                activeMenuId={activeMenuId}
                                setActiveMenuId={setActiveMenuId}
                            />
                        );
                    })
                )}
            </div>

            {/* FAB */}
            <button
                onClick={() => onNavigate(Screen.ADD_CLIENT, { clientId: null })}
                className="fixed bottom-24 right-6 w-14 h-14 bg-[#1A73E8] rounded-2xl shadow-lg shadow-blue-500/30 flex items-center justify-center text-white active:scale-90 transition-transform z-40"
            >
                <span className="material-symbols-outlined text-[28px]">add</span>
            </button>
        </div>
    );
};