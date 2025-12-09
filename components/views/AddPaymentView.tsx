import React, { useState, useEffect, useMemo } from 'react';
import Fuse from 'fuse.js';
import { Header } from '../Header';
import { Button } from '../Button';
import { Input } from '../Input';
import { Card } from '../Card';
import { asyncStorage } from '../../services/asyncStorage';
import { Client, Payment, PaymentMethod, TransactionType } from '../../types';
import { format } from 'date-fns';

interface AddPaymentViewProps {
    clients: Client[];
    preSelectedClientId: string | null;
    paymentId?: string | null;
    onBack: () => void;
    onSuccess: () => void;
    showSnackbar: (msg: string, type: 'success' | 'error') => void;
}

export const AddPaymentView: React.FC<AddPaymentViewProps> = ({ clients, preSelectedClientId, paymentId, onBack, onSuccess, showSnackbar }) => {
    const [clientId, setClientId] = useState(preSelectedClientId || '');
    const [clientSearch, setClientSearch] = useState('');
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [method, setMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
    const [transactionType, setTransactionType] = useState<TransactionType>(TransactionType.INCOME);
    const [notes, setNotes] = useState('');
    const [isEditing, setIsEditing] = useState(false);
    const [maxRefundable, setMaxRefundable] = useState(0);

    // Calculate Max Refundable whenever Client changes
    useEffect(() => {
        const calculateBalance = async () => {
            if (!clientId) {
                setMaxRefundable(0);
                return;
            }
            const allPayments = await asyncStorage.getPayments();
            const clientPayments = allPayments.filter(p => p.clientId === clientId);

            const netCollected = clientPayments.reduce((sum, p) => {
                // If editing, exclude the current transaction value from the "historical" balance
                // so we validate against the REST of the history.
                if (paymentId && p.id === paymentId) return sum;
                return p.type === TransactionType.REFUND ? sum - p.amount : sum + p.amount;
            }, 0);

            setMaxRefundable(netCollected);
        };
        calculateBalance();
    }, [clientId, paymentId]);

    useEffect(() => {
        const loadData = async () => {
            if (paymentId) {
                // Editing existing payment
                setIsEditing(true);
                const payments = await asyncStorage.getPayments();
                const payment = payments.find(p => p.id === paymentId);
                if (payment) {
                    setClientId(payment.clientId);
                    setAmount(payment.amount.toString());
                    setDate(format(payment.date, 'yyyy-MM-dd'));
                    setMethod(payment.method);
                    setTransactionType(payment.type || TransactionType.INCOME);
                    setNotes(payment.notes || '');

                    // Set search text to client name
                    const client = clients.find(c => c.id === payment.clientId);
                    if (client) setClientSearch(client.name);
                }
            } else {
                // Adding new payment
                setIsEditing(false);
                setDate(format(new Date(), 'yyyy-MM-dd'));
                setMethod(PaymentMethod.CASH);
                setTransactionType(TransactionType.INCOME);
                setNotes('');

                if (preSelectedClientId) {
                    setClientId(preSelectedClientId);
                    const client = clients.find(c => c.id === preSelectedClientId);
                    if (client) {
                        setClientSearch(client.name);
                        if (client.packagePrice) {
                            setAmount(client.packagePrice.toString());
                        } else {
                            setAmount('');
                        }
                    }
                } else {
                    setClientId('');
                    setClientSearch('');
                    setAmount('');
                }
            }
        };
        loadData();
    }, [paymentId, preSelectedClientId, clients]);

    const filteredClients = useMemo(() => {
        const query = clientSearch.trim();
        if (!query) return clients;

        const fuse = new Fuse(clients, {
            keys: ['name', 'phone'],
            threshold: 0.3,
            distance: 100,
            minMatchCharLength: 2
        });

        const results = fuse.search(query);
        if (results.length > 0) {
            return results.map(r => r.item);
        }

        // Fallback
        const lowerQuery = query.toLowerCase();
        return clients.filter(c =>
            c.name.toLowerCase().includes(lowerQuery) ||
            c.phone.includes(query)
        );
    }, [clients, clientSearch]);

    const selectedClient = clients.find(c => c.id === clientId);

    const handleSave = async () => {
        if (!clientId) {
            showSnackbar('Please select a client', 'error');
            return;
        }
        if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
            showSnackbar('Valid amount is required', 'error');
            return;
        }
        if (!date) {
            showSnackbar('Date is required', 'error');
            return;
        }

        // --- VALIDATION: Check for over-refund ---
        if (transactionType === TransactionType.REFUND) {
            const refundAmount = Number(amount);
            if (refundAmount > maxRefundable) {
                showSnackbar(`Cannot refund more than collected amount (${asyncStorage.getSettingsSync().currencySymbol} ${maxRefundable})`, 'error');
                return;
            }
        }
        // ---------------------------------------------

        // Parse manually to ensure local time consistency
        const [year, month, day] = date.split('-').map(Number);
        const paymentDate = new Date(year, month - 1, day);

        const newPayment: Payment = {
            id: paymentId || Date.now().toString(), // Use existing ID if editing
            clientId,
            amount: Number(amount),
            date: paymentDate.getTime(),
            monthStr: format(paymentDate, 'yyyy-MM'),
            method,
            type: transactionType,
            notes,
        };

        await asyncStorage.savePayment(newPayment);
        const action = transactionType === TransactionType.REFUND ? 'Refund' : 'Payment';
        showSnackbar(isEditing ? `${action} updated successfully` : `${action} recorded successfully`, 'success');
        onSuccess();
    };

    const methodOptions = Object.values(PaymentMethod).map(m => ({ value: m, label: m }));

    // STEP 1: Client Selection Screen (If no client selected)
    if (!clientId) {
        return (
            <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen flex flex-col">
                <Header title="Select Client" onBack={onBack} />

                <div className="p-4 sticky top-16 bg-[#F2F2F2] dark:bg-gray-900 z-10 border-b border-gray-100 dark:border-gray-800">
                    <Input
                        label="Search client by name or phone..."
                        value={clientSearch}
                        onChange={(e) => setClientSearch(e.target.value)}
                        autoFocus
                        className="mb-0"
                        autoComplete="off"
                    />
                </div>

                <div className="p-4 space-y-3 flex-1 overflow-y-auto">
                    {filteredClients.length === 0 ? (
                        <div className="text-center mt-10 text-gray-400">
                            <span className="material-symbols-outlined text-4xl mb-2">person_search</span>
                            <p>No clients found matching "{clientSearch}".</p>
                        </div>
                    ) : (
                        filteredClients.map(client => (
                            <Card
                                key={client.id}
                                onClick={() => {
                                    setClientId(client.id);
                                    // Auto-fill amount if package price exists
                                    if (client.packagePrice) {
                                        setAmount(client.packagePrice.toString());
                                    } else {
                                        setAmount('');
                                    }
                                }}
                                className="flex justify-between items-center active:bg-blue-50 dark:active:bg-blue-900/20 border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all bg-white dark:bg-gray-800"
                            >
                                <div>
                                    <h3 className="font-bold text-gray-900 dark:text-white">{client.name}</h3>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                        <span className="material-symbols-outlined text-[14px]">call</span>
                                        {client.phone}
                                    </p>
                                </div>
                                <span className="material-symbols-outlined text-gray-300">arrow_forward_ios</span>
                            </Card>
                        ))
                    )}
                </div>
            </div>
        );
    }

    // STEP 2: Payment Form (If client selected)
    const isRefund = transactionType === TransactionType.REFUND;

    return (
        <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen">
            <Header title={isEditing ? (isRefund ? "Edit Refund" : "Edit Payment") : "Add Transaction"} onBack={onBack} />
            <div className="p-4">

                {/* Selected Client Card */}
                <div className={`mb-6 p-4 rounded-xl border flex justify-between items-center animate-fade-in-up ${isRefund ? 'bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800' : 'bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800'}`}>
                    <div>
                        <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${isRefund ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`}>Client</p>
                        <p className="font-bold text-gray-900 dark:text-white text-lg leading-none">{selectedClient?.name || 'Unknown Client'}</p>
                        <p className={`text-sm mt-1 ${isRefund ? 'text-red-600/80 dark:text-red-400/80' : 'text-blue-600/80 dark:text-blue-400/80'}`}>{selectedClient?.phone}</p>
                    </div>
                    {/* Allow changing client only if NOT passed as a fixed prop */}
                    {!preSelectedClientId && (
                        <button
                            onClick={() => setClientId('')}
                            className={`w-10 h-10 rounded-full bg-white dark:bg-gray-800 flex items-center justify-center shadow-sm active:scale-90 transition-transform ${isRefund ? 'text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40' : 'text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40'}`}
                            title="Change Client"
                        >
                            <span className="material-symbols-outlined text-[20px]">edit</span>
                        </button>
                    )}
                </div>

                <div className="space-y-4 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>

                    {/* Transaction Type Toggle */}
                    <div className="bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex">
                        <button
                            onClick={() => setTransactionType(TransactionType.INCOME)}
                            className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-2 ${transactionType === TransactionType.INCOME ? 'bg-[#1A73E8] text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                        >
                            <span className="material-symbols-outlined text-[18px]">add_circle</span>
                            Income
                        </button>
                        <button
                            onClick={() => setTransactionType(TransactionType.REFUND)}
                            className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-2 ${transactionType === TransactionType.REFUND ? 'bg-red-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                        >
                            <span className="material-symbols-outlined text-[18px]">remove_circle</span>
                            Refund
                        </button>
                    </div>

                    <div>
                        <Input
                            label="Amount"
                            type="number"
                            inputMode="numeric"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            autoFocus // Focus amount immediately after selecting client
                        />
                        {isRefund && (
                            <p className="text-xs text-red-600 dark:text-red-400 ml-1 mt-1 font-medium flex items-center gap-1">
                                <span className="material-symbols-outlined text-[14px]">info</span>
                                Max Refundable: {asyncStorage.getSettingsSync().currencySymbol} {maxRefundable.toLocaleString()}
                            </p>
                        )}
                    </div>

                    <Input
                        label="Date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                    />
                    <Input
                        as="select"
                        label="Method"
                        value={method}
                        onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                        options={methodOptions}
                    />
                    <Input
                        label="Notes (Optional)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                    />
                </div>

                <div className="mt-8 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
                    <Button fullWidth onClick={handleSave} variant={isRefund ? 'danger' : 'primary'}>
                        {isEditing ? (isRefund ? "Update Refund" : "Update Payment") : (isRefund ? "Record Refund" : "Save Payment")}
                    </Button>
                </div>
            </div>
        </div>
    );
};