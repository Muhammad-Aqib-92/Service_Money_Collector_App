import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react'; // Add useRef and useEffect
import { Payment, Client, TransactionType } from '../../types';
import { asyncStorage } from '../../services/asyncStorage';
import { Header } from '../Header';
import { Card } from '../Card';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from 'recharts';
import { format } from 'date-fns';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

interface ReportsViewProps {
  clients: Client[];
  payments: Payment[];
  onBack: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ clients, payments, onBack }) => {
  const [isExporting, setIsExporting] = useState(false);

  // --- NEW: Create a ref to always hold the latest version of the data ---
  const paymentsRef = useRef(payments);
  useEffect(() => {
    paymentsRef.current = payments;
  }, [payments]);

  const clientsRef = useRef(clients);
  useEffect(() => {
    clientsRef.current = clients;
  }, [clients]);
  // ---------------------------------------------------------------------

  // --- No changes needed to chartData or stats ---
  const chartData = useMemo(() => {
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = format(d, 'yyyy-MM');
      const label = format(d, 'MMM');
      const total = payments.filter(p => p.monthStr === key).reduce((sum, p) => {
        return p.type === TransactionType.REFUND ? sum - p.amount : sum + p.amount;
      }, 0);
      data.push({ name: label, total, key });
    }
    return data;
  }, [payments]);

  const stats = useMemo(() => {
    const totalAllTime = payments.reduce((sum, p) => {
      return p.type === TransactionType.REFUND ? sum - p.amount : sum + p.amount;
    }, 0);
    const count = payments.length;
    const avg = chartData.length > 0 ? totalAllTime / (chartData.length || 1) : 0;
    let maxMonth = { name: '-', total: 0 };
    chartData.forEach(d => { if (d.total > maxMonth.total) maxMonth = d; });

    // --- NEW INSIGHTS ---
    const currentMonthStr = format(new Date(), 'yyyy-MM');
    const newClientsThisMonth = clients.filter(c => format(new Date(c.createdAt), 'yyyy-MM') === currentMonthStr).length;

    // Collection Rate
    // Active clients (approximate as total clients for now, or filter by status if we had a strict status field)
    const totalClients = clients.length;

    // Calculate Paid Clients Count (Strict: Income AND No Refund in current month)
    const currentMonthPayments = payments.filter(p => p.monthStr === currentMonthStr);
    const incomeClientIds = new Set(currentMonthPayments.filter(p => p.type !== TransactionType.REFUND).map(p => p.clientId));
    const refundedClientIds = new Set(currentMonthPayments.filter(p => p.type === TransactionType.REFUND).map(p => p.clientId));

    const paidClientsCount = [...incomeClientIds].filter(id => !refundedClientIds.has(id)).length;

    const collectionRate = totalClients > 0 ? Math.round((paidClientsCount / totalClients) * 100) : 0;

    return { totalAllTime, count, avg, maxMonth, newClientsThisMonth, collectionRate, paidClientsCount, totalClients };
  }, [payments, chartData, clients]);


  // ... (keep existing imports)

  // --- NATIVE EXPORT IMPLEMENTATION ---
  const handleExport = useCallback(async () => {
    const currentPayments = paymentsRef.current;
    const currentClients = clientsRef.current;

    if (currentPayments.length === 0) {
      alert("There is no data to export.");
      return;
    }

    setIsExporting(true);

    try {
      // 1. Request Permissions first (Required for Android 10 and below, and sometimes 11+)
      try {
        await Filesystem.requestPermissions();
      } catch (permError) {
        console.log("Permission request failed or rejected:", permError);
        // Continue anyway, as some versions don't need explicit request if scoped storage is used
      }

      const headers = ['Transaction Date', 'Month', 'Client Name', 'Phone Number', 'Address', 'Amount', 'Payment Method', 'Notes'];

      // OPTIMIZATION: Create a lookup map for clients to avoid O(N*M) complexity
      const clientMap = new Map<string, Client>(currentClients.map(c => [c.id, c]));

      const rows = currentPayments.map(p => {
        const client = clientMap.get(p.clientId);
        const name = client ? client.name : 'Unknown Client';
        const phone = client ? client.phone : '-';
        const address = client ? (client.address || '-') : '-';
        const safeName = name.replace(/"/g, '""');
        const safePhone = phone.replace(/"/g, '""');
        const safeAddress = address.replace(/"/g, '""');
        const safeNotes = (p.notes || '').replace(/"/g, '""');

        return [
          format(new Date(p.date), 'yyyy-MM-dd'),
          p.monthStr,
          `"${safeName}"`,
          `"${safePhone}"`,
          `"${safeAddress}"`,
          p.amount.toString(),
          `"${p.method}"`,
          `"${safeNotes}"`
        ].join(',');
      });

      const csvContent = [headers.join(','), ...rows].join('\n');
      const fileName = `MoneyCollector_Report_${format(new Date(), 'yyyy-MM-dd')}.csv`;

      // Write to Downloads for Storage
      try {
        // Try saving to public Downloads folder
        await Filesystem.writeFile({
          path: `Download/${fileName}`,
          data: csvContent,
          directory: Directory.ExternalStorage,
          encoding: Encoding.UTF8,
          recursive: true // Ensure Download folder exists
        });
        alert(`Success! File saved to Downloads folder as ${fileName}`);
      } catch (e) {
        console.error("Could not save to Downloads, trying fallback to Share:", e);
        try {
          // Fallback: Write to Cache and Share
          const fileResult = await Filesystem.writeFile({
            path: fileName,
            data: csvContent,
            directory: Directory.Cache,
            encoding: Encoding.UTF8
          });

          await Share.share({
            title: 'Export Report',
            text: 'Here is your MoneyCollector report.',
            url: fileResult.uri,
            dialogTitle: 'Save Report'
          });

          // No alert needed as Share dialog opens
        } catch (innerE) {
          console.error("Fallback failed:", innerE);
          alert("Export failed: Could not save or share file. Please check permissions.");
        }
      }

    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed: ' + (error as any).message);
    } finally {
      setIsExporting(false);
    }
  }, []);

  // --- No changes to the JSX (the return part) ---
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-gray-900 text-white p-3 rounded-xl shadow-xl border border-gray-700 text-center">
          <p className="text-xs font-medium text-gray-400 mb-1">{label}</p>
          <p className="text-lg font-bold">{asyncStorage.getSettingsSync().currencySymbol} {payload[0].value.toLocaleString()}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="pb-24">
      <Header title="Analytics & Reports" onBack={onBack} />
      <div className="p-4 space-y-6">
        <Card className="bg-white dark:bg-gray-800 border-l-4 border-l-[#1A73E8] shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-full text-[#1A73E8] dark:text-blue-400">
              <span className="material-symbols-outlined text-[20px]">savings</span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider">Total Lifetime Revenue</p>
          </div>
          <p className="text-4xl font-bold text-gray-900 dark:text-white mt-1">{asyncStorage.getSettingsSync().currencySymbol} {stats.totalAllTime.toLocaleString()}</p>
          <p className="text-sm text-gray-400 mt-1 font-medium">{stats.count} total transactions recorded</p>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          <Card className="bg-white dark:bg-gray-800 flex flex-col justify-center p-4">
            <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">Monthly Avg</p>
            <div className="flex items-center gap-1">
              <span className="material-symbols-outlined text-[#0F9D58] text-[18px]">trending_up</span>
              <p className="text-xl font-bold text-gray-800 dark:text-white">{asyncStorage.getSettingsSync().currencySymbol} {Math.round(stats.avg).toLocaleString()}</p>
            </div>
          </Card>
          <Card className="bg-white dark:bg-gray-800 flex flex-col justify-center p-4">
            <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">Best Month ({stats.maxMonth.name})</p>
            <div className="flex items-center gap-1">
              <span className="material-symbols-outlined text-[#F9AB00] text-[18px]">emoji_events</span>
              <p className="text-xl font-bold text-gray-800 dark:text-white">{asyncStorage.getSettingsSync().currencySymbol} {stats.maxMonth.total.toLocaleString()}</p>
            </div>
          </Card>
          <Card className="bg-white dark:bg-gray-800 flex flex-col justify-center p-4">
            <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">New Clients (This Month)</p>
            <div className="flex items-center gap-1">
              <span className="material-symbols-outlined text-[#1A73E8] text-[18px]">person_add</span>
              <p className="text-xl font-bold text-gray-800 dark:text-white">{stats.newClientsThisMonth}</p>
            </div>
          </Card>
          <Card className="bg-white dark:bg-gray-800 flex flex-col justify-center p-4">
            <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">Collection Rate</p>
            <div className="flex items-center gap-1">
              <span className="material-symbols-outlined text-[#9333EA] text-[18px]">donut_large</span>
              <p className="text-xl font-bold text-gray-800 dark:text-white">{stats.collectionRate}%</p>
            </div>
            <p className="text-[10px] text-gray-400 mt-1">{stats.paidClientsCount} / {stats.totalClients} Paid</p>
          </Card>
        </div>
        <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-gray-400 text-[20px]">bar_chart</span>
              Revenue Trend
            </h3>
            <span className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-300 px-2 py-1 rounded-md font-medium">Last 6 Months</span>
          </div>
          <div className="h-64 w-full -ml-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9CA3AF' }} dy={10} />
                <YAxis hide />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F3F4F6', radius: 4 }} />
                <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={40}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.key === format(new Date(), 'yyyy-MM') ? '#1A73E8' : '#CBD5E1'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="pt-2">
          <button onClick={handleExport} disabled={isExporting} className={`w-full h-14 flex items-center justify-center gap-3 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-200 ${isExporting ? 'bg-gray-400 cursor-wait' : 'bg-[#1A73E8] active:scale-95 hover:bg-blue-700'}`}>
            {isExporting ? (
              <><span className="material-symbols-outlined animate-spin">progress_activity</span>Generating...</>
            ) : (
              <><span className="material-symbols-outlined">download</span>Export All Data to CSV</>
            )}
          </button>
          <p className="text-center text-xs text-gray-400 mt-3">
            Export includes Name, Phone, and Address for easy Excel viewing.
          </p>
        </div>
      </div>
    </div>
  );
};