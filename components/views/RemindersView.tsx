import React, { useMemo, useState } from 'react';
import { Client, Payment, Screen, TransactionType } from '../../types';
import { Header } from '../Header';
import { Card } from '../Card';
import { format } from 'date-fns';
import { asyncStorage } from '../../services/asyncStorage';
import { Clipboard } from '@capacitor/clipboard';
import { Share } from '@capacitor/share';

interface RemindersViewProps {
    clients: Client[];
    payments: Payment[];
    onBack: () => void;
    onNavigate: (screen: Screen, params?: any) => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({ clients, payments, onBack, onNavigate }) => {
    const [copied, setCopied] = useState(false);

    const currentMonthStr = format(new Date(), 'yyyy-MM');

    // Filter Logic: "Due" Clients
    // A client is DUE if they are NOT in the "Paid" set.
    // "Paid" means: Has Income Payment AND No Refund for the current month.
    const dueClients = useMemo(() => {
        const currentMonthPayments = payments.filter(p => p.monthStr === currentMonthStr);

        const incomeClientIds = new Set(currentMonthPayments.filter(p => p.type !== TransactionType.REFUND).map(p => p.clientId));
        const refundedClientIds = new Set(currentMonthPayments.filter(p => p.type === TransactionType.REFUND).map(p => p.clientId));

        // Use array filter to return full Client objects
        return clients.filter(client => {
            const hasIncome = incomeClientIds.has(client.id);
            const isRefunded = refundedClientIds.has(client.id);

            // If they have income AND haven't been refunded, they are PAID.
            // So we want the opposite: (!hasIncome OR isRefunded)
            return !hasIncome || isRefunded;
        }).sort((a, b) => a.name.localeCompare(b.name));
    }, [clients, payments, currentMonthStr]);

    const handleCopyAll = async () => {
        const numbers = dueClients.map(c => c.phone).join('\n');
        if (!numbers) {
            alert('No numbers to copy');
            return;
        }

        await Clipboard.write({
            string: numbers
        });
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleWhatsApp = (phone: string, name: string) => {
        const message = `Hello ${name}, this is a friendly reminder for your ${currentMonthStr} payment. Please pay at your earliest convenience. Thank you!`;
        const url = `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    };

    return (
        <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen">
            <Header title="Payment Reminders" onBack={onBack} />

            <div className="p-4 space-y-4">
                {/* Hero / Action Card */}
                <Card className="bg-white dark:bg-gray-800 border-l-4 border-l-[#F9AB00] shadow-sm p-5">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <h2 className="text-xl font-bold text-gray-800 dark:text-white">Pending Payments</h2>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                {dueClients.length} clients need to pay for <strong>{format(new Date(), 'MMMM')}</strong>.
                            </p>
                        </div>
                        <div className="bg-orange-50 dark:bg-orange-900/20 p-2 rounded-full text-[#F9AB00]">
                            <span className="material-symbols-outlined text-[24px]">notifications_active</span>
                        </div>
                    </div>

                    <button
                        onClick={handleCopyAll}
                        className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 ${copied ? 'bg-green-600 text-white shadow-md' : 'bg-[#1A73E8] text-white shadow-blue-200 shadow-lg'}`}
                    >
                        {copied ? (
                            <>
                                <span className="material-symbols-outlined text-[18px]">check</span>
                                Copied to Clipboard!
                            </>
                        ) : (
                            <>
                                <span className="material-symbols-outlined text-[18px]">content_copy</span>
                                Copy All Numbers for Broadcast
                            </>
                        )}
                    </button>
                    <p className="text-[10px] text-center text-gray-400 mt-2">
                        Paste these numbers into your WhatsApp Broadcast List.
                    </p>
                </Card>

                {/* List of Clients */}
                <div className="space-y-3">
                    <h3 className="font-bold text-gray-700 dark:text-gray-300 ml-1">Client List</h3>

                    {dueClients.length === 0 ? (
                        <div className="text-center py-10 opacity-50">
                            <span className="material-symbols-outlined text-4xl mb-2">check_circle</span>
                            <p>All clear! Everyone has paid.</p>
                        </div>
                    ) : (
                        dueClients.map(client => (
                            <Card key={client.id} className="flex justify-between items-center p-3 px-4 bg-white dark:bg-gray-800 active:scale-[0.99] transition-transform">
                                <div className="flex items-center gap-3 overflow-hidden">
                                    <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-gray-500 dark:text-gray-300 font-bold flex-shrink-0">
                                        {client.name.charAt(0)}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-bold text-gray-900 dark:text-white truncate">{client.name}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{client.phone}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleWhatsApp(client.phone, client.name)}
                                    className="w-10 h-10 rounded-full bg-green-50 dark:bg-green-900/20 text-[#25D366] flex items-center justify-center hover:bg-green-100 transition-colors"
                                    title="Send WhatsApp Reminder"
                                >
                                    <span className="material-symbols-outlined text-[22px]">chat</span>
                                </button>
                            </Card>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};
