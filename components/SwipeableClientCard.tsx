import React from 'react';
import {
    LeadingActions,
    SwipeableList,
    SwipeableListItem,
    SwipeAction,
    TrailingActions,
} from 'react-swipeable-list';
import 'react-swipeable-list/dist/styles.css';
import { Card } from './Card';
import { Client, Screen } from '../types';
import { asyncStorage } from '../services/asyncStorage';

interface SwipeableClientCardProps {
    client: Client;
    status: 'active' | 'expired';
    daysRemaining: number;
    lastPay: any;
    onNavigate: (screen: Screen, params?: any) => void;
    handleWhatsApp: (client: Client) => void;
    handleEdit: (id: string) => void;
    handleDelete: (id: string) => void;
    activeMenuId: string | null;
    setActiveMenuId: (id: string | null) => void;
}

export const SwipeableClientCard = React.memo<SwipeableClientCardProps>(({
    client, status, daysRemaining, lastPay, onNavigate, handleWhatsApp, handleEdit, handleDelete, activeMenuId, setActiveMenuId
}) => {

    const leadingActions = () => (
        <LeadingActions>
            <SwipeAction onClick={() => handleEdit(client.id)}>
                <div className="bg-gray-200 text-gray-700 flex items-center justify-center w-20 h-full rounded-l-xl">
                    <span className="material-symbols-outlined">edit</span>
                </div>
            </SwipeAction>
        </LeadingActions>
    );

    const trailingActions = () => (
        <TrailingActions>
            <SwipeAction
                destructive={true}
                onClick={() => handleDelete(client.id)}
            >
                <div className="bg-red-500 text-white flex items-center justify-center w-20 h-full rounded-r-xl">
                    <span className="material-symbols-outlined">delete</span>
                </div>
            </SwipeAction>
        </TrailingActions>
    );

    return (
        <SwipeableList fullWidth={true}>
            <SwipeableListItem
                leadingActions={leadingActions()}
                trailingActions={trailingActions()}
            >
                <Card className="relative active:scale-[0.99] transition-transform w-full" onClick={() => onNavigate(Screen.CLIENT_DETAILS, { clientId: client.id })}>
                    <div className="flex justify-between items-start">
                        <div className="pr-2 flex-1 min-w-0">
                            <h3 className="font-bold text-gray-900 text-lg truncate">{client.name}</h3>
                            <div className="flex items-center text-gray-500 text-sm mt-1 truncate">
                                <span className="material-symbols-outlined text-[16px] mr-1 flex-shrink-0">call</span>
                                <span className="truncate">{client.phone}</span>
                            </div>

                            {/* Status Badge */}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                {status === 'active' ? (
                                    <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 text-xs font-bold px-2 py-1 rounded-md">
                                        <span className="material-symbols-outlined text-[14px]">timer</span>
                                        {daysRemaining} days left
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 text-xs font-bold px-2 py-1 rounded-md">
                                        <span className="material-symbols-outlined text-[14px]">history</span>
                                        {lastPay ? `Expired ${Math.abs(daysRemaining)} days ago` : 'No Payment History'}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="text-right flex flex-col items-end pl-2">
                            {/* Menu Trigger */}
                            <button
                                className="mb-2 -mr-2 p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-50 rounded-full transition-colors z-20"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMenuId(activeMenuId === client.id ? null : client.id);
                                }}
                            >
                                <span className="material-symbols-outlined text-[20px]">more_vert</span>
                            </button>

                            {lastPay && (
                                <div className="mt-1">
                                    <p className="text-[10px] text-gray-400 uppercase font-bold">Last Paid</p>
                                    <p className="font-bold text-[#0F9D58] text-base">{asyncStorage.getSettingsSync().currencySymbol} {lastPay.amount}</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Actions Toolbar (Active & Expired) */}
                    <div className="mt-4 pt-3 border-t border-gray-100 flex gap-2">
                        {status === 'expired' ? (
                            <button
                                className="flex-1 bg-[#1A73E8] text-white py-2 rounded-lg text-sm font-bold shadow-sm active:scale-95 transition-transform flex items-center justify-center gap-1"
                                onClick={(e) => { e.stopPropagation(); onNavigate(Screen.ADD_PAYMENT, { clientId: client.id }); }}
                            >
                                <span className="material-symbols-outlined text-[18px]">payments</span>
                                Activate
                            </button>
                        ) : (
                            <button
                                className="flex-1 bg-[#1A73E8] text-white py-2 rounded-lg text-sm font-bold shadow-sm active:scale-95 transition-transform flex items-center justify-center gap-1"
                                onClick={(e) => { e.stopPropagation(); onNavigate(Screen.ADD_PAYMENT, { clientId: client.id }); }}
                            >
                                <span className="material-symbols-outlined text-[18px]">add_card</span>
                                Payment
                            </button>
                        )}

                        <button
                            className="flex-1 bg-[#25D366] text-white py-2 rounded-lg text-sm font-bold shadow-sm active:scale-95 transition-transform flex items-center justify-center gap-1"
                            onClick={(e) => { e.stopPropagation(); handleWhatsApp(client); }}
                        >
                            <span className="material-symbols-outlined text-[18px]">chat</span>
                            WhatsApp
                        </button>
                    </div>

                    {/* Dropdown Menu */}
                    {activeMenuId === client.id && (
                        <div className="absolute right-4 top-12 bg-white shadow-xl rounded-xl border border-gray-100 z-50 w-36 overflow-hidden animate-fade-in">
                            <button
                                className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2 active:bg-blue-50"
                                onClick={(e) => { e.stopPropagation(); handleEdit(client.id); }}
                            >
                                <span className="material-symbols-outlined text-[18px]">edit</span>
                                Edit
                            </button>
                            <button
                                className="w-full text-left px-4 py-3 text-sm text-[#D93025] hover:bg-red-50 flex items-center gap-2 active:bg-red-100 border-t border-gray-50"
                                onClick={(e) => { e.stopPropagation(); handleDelete(client.id); }}
                            >
                                <span className="material-symbols-outlined text-[18px]">delete</span>
                                Delete
                            </button>
                        </div>
                    )}
                </Card>
            </SwipeableListItem>
        </SwipeableList>
    );
});
