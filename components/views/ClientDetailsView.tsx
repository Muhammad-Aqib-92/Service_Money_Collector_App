import React, { useState, useEffect } from 'react';
import { Screen, Client, Payment, Package, TransactionType } from '../../types';
import { Header } from '../Header';
import { Button } from '../Button';
import { Card } from '../Card';
import { asyncStorage } from '../../services/asyncStorage';
import { generateReceipt } from '../../services/pdfService';
import { format } from 'date-fns';

interface ClientDetailsViewProps {
    clientId: string;
    onBack: () => void;
    onNavigate: (screen: Screen, params?: any) => void;
    showSnackbar: (msg: string, type: 'success' | 'error') => void;
    forceRefresh: () => void;
}

export const ClientDetailsView: React.FC<ClientDetailsViewProps> = ({ clientId, onBack, onNavigate, showSnackbar, forceRefresh }) => {
    const [client, setClient] = useState<Client | undefined>(undefined);
    const [clientPayments, setClientPayments] = useState<Payment[]>([]);
    const [pkg, setPkg] = useState<Package | undefined>(undefined);
    const [currencySymbol, setCurrencySymbol] = useState('');

    const loadData = async () => {
        if (clientId) {
            const [clients, payments, packages] = await Promise.all([
                asyncStorage.getClients(),
                asyncStorage.getPayments(),
                asyncStorage.getPackages()
            ]);

            const foundClient = clients.find(c => c.id === clientId);
            setClient(foundClient);

            if (foundClient) {
                setClientPayments(payments.filter(p => p.clientId === clientId).sort((a, b) => b.date - a.date));
                setPkg(packages.find(p => p.id === foundClient.packageId));
            }
            setCurrencySymbol(asyncStorage.getSettingsSync().currencySymbol);
        }
    };

    useEffect(() => {
        loadData();
    }, [clientId, forceRefresh]); // Added forceRefresh to dependency array to trigger reload

    const handleDelete = async () => {
        if (confirm('Are you sure you want to delete this client and all their data?')) {
            await asyncStorage.deleteClient(clientId);
            showSnackbar('Client deleted', 'success');
            forceRefresh();
            onBack();
        }
    };

    if (!client) return <div>Client not found</div>;

    return (
        <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen">
            <Header title="Client Details" onBack={onBack} actionIcon="delete" onAction={handleDelete} />

            <div className="p-4 space-y-6">
                {/* Info Card */}
                <Card className="border-l-4 border-l-[#1A73E8] bg-white dark:bg-gray-800">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{client.name}</h2>
                    <div className="mt-3 space-y-2">
                        <div className="flex items-center text-gray-600">
                            <span className="material-symbols-outlined text-[20px] mr-3 text-gray-400">call</span>
                            {client.phone}
                        </div>
                        <div className="flex items-start text-gray-600 dark:text-gray-300">
                            <span className="material-symbols-outlined text-[20px] mr-3 text-gray-400 dark:text-gray-500 flex-shrink-0">location_on</span>
                            <span className="break-words min-w-0 flex-1">{client.address || 'No address provided'}</span>
                        </div>
                        {client.notes && (
                            <div className="flex items-start text-gray-600 dark:text-gray-300">
                                <span className="material-symbols-outlined text-[20px] mr-3 text-gray-400 dark:text-gray-500 flex-shrink-0">description</span>
                                <span className="break-words min-w-0 flex-1">{client.notes}</span>
                            </div>
                        )}
                    </div>
                </Card>

                {/* Actions */}
                <Button fullWidth variant="secondary" icon="add_card" onClick={() => onNavigate(Screen.ADD_PAYMENT, { clientId })}>
                    Record New Payment
                </Button>

                {/* History */}
                <div>
                    <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-3">Payment History</h3>
                    <div className="space-y-3">
                        {clientPayments.length === 0 ? (
                            <p className="text-gray-400 text-center py-4">No payment records found.</p>
                        ) : (
                            clientPayments.map(p => {
                                const isRefund = p.type === TransactionType.REFUND;
                                return (
                                    <Card key={p.id} className="flex justify-between items-center bg-white dark:bg-gray-800">
                                        <div>
                                            <p className="font-medium text-gray-900 dark:text-white">{format(p.date, 'MMMM d, yyyy')}</p>
                                            <p className={`text-xs ${isRefund ? 'text-red-500 font-medium' : 'text-gray-500 dark:text-gray-400'}`}>
                                                {isRefund ? 'Refund' : p.method}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <p className={`font-bold text-[16px] ${isRefund ? 'text-red-600' : 'text-[#0F9D58]'}`}>
                                                {isRefund ? '- ' : '+ '}{asyncStorage.getSettingsSync().currencySymbol} {p.amount}
                                            </p>
                                            <button
                                                onClick={() => generateReceipt(p, client)}
                                                className="p-2 text-gray-400 hover:text-[#1A73E8] hover:bg-blue-50 rounded-full transition-colors active:scale-90"
                                                title="Download Receipt"
                                            >
                                                <span className="material-symbols-outlined text-[20px]">download</span>
                                            </button>
                                        </div>
                                    </Card>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};