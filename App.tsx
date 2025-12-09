import React, { useState, useEffect, useCallback } from 'react';
import { Screen, SnackbarState, Client, Payment, Package } from './types';
import { asyncStorage } from './services/asyncStorage';
import { BottomNav } from './components/BottomNav';
import { Snackbar } from './components/Snackbar';
import { COLORS } from './constants';

// Views
// Views (Lazy Loaded)
const LoginView = React.lazy(() => import('./components/views/LoginView').then(module => ({ default: module.LoginView })));
const DashboardView = React.lazy(() => import('./components/views/DashboardView').then(module => ({ default: module.DashboardView })));
const ClientsView = React.lazy(() => import('./components/views/ClientsView').then(module => ({ default: module.ClientsView })));
const ClientDetailsView = React.lazy(() => import('./components/views/ClientDetailsView').then(module => ({ default: module.ClientDetailsView })));
const PaymentsView = React.lazy(() => import('./components/views/PaymentsView').then(module => ({ default: module.PaymentsView })));
const AddClientView = React.lazy(() => import('./components/views/AddClientView').then(module => ({ default: module.AddClientView })));
const AddPaymentView = React.lazy(() => import('./components/views/AddPaymentView').then(module => ({ default: module.AddPaymentView })));
const ReportsView = React.lazy(() => import('./components/views/ReportsView').then(module => ({ default: module.ReportsView })));
const SettingsView = React.lazy(() => import('./components/views/SettingsView').then(module => ({ default: module.SettingsView })));
const PackagesView = React.lazy(() => import('./components/views/PackagesView').then(module => ({ default: module.PackagesView })));
const AddPackageView = React.lazy(() => import('./components/views/AddPackageView').then(module => ({ default: module.AddPackageView })));
const RemindersView = React.lazy(() => import('./components/views/RemindersView').then(module => ({ default: module.RemindersView })));

const App: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<Screen>(Screen.LOGIN);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [editClientId, setEditClientId] = useState<string | null>(null);
  const [clientsFilter, setClientsFilter] = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  const [clientsMonth, setClientsMonth] = useState<string | null>(null); // New state for month filtering
  const [snackbar, setSnackbar] = useState<SnackbarState>({ open: false, message: '', type: 'info' });

  // Shared Data State (Lifted state for simplicity in this structure)
  const [clients, setClients] = useState<Client[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Simple way to force refresh

  const showSnackbar = (message: string, type: 'success' | 'error' | 'info') => {
    setSnackbar({ open: true, message, type });
  };

  // Initialization & Migration
  useEffect(() => {
    const init = async () => {
      // 1. Migrate if needed
      await asyncStorage.migrateFromLocalStorage();

      // 2. Load Data
      await asyncStorage.getSettings(); // Preload settings for sync access
      await refreshData();

      // 3. Stop Loading
      setLoading(false);
    };

    init();
  }, [refreshTrigger]);

  // Dark Mode Effect
  useEffect(() => {
    const applyTheme = async () => {
      const settings = await asyncStorage.getSettings();
      if (settings.darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };
    applyTheme();
  }, [refreshTrigger]);

  const refreshData = useCallback(async () => {
    const [c, p, pkg] = await Promise.all([
      asyncStorage.getClients(),
      asyncStorage.getPayments(),
      asyncStorage.getPackages()
    ]);
    setClients(c);
    setPayments(p);
    setPackages(pkg);
  }, []);

  const handleLogin = () => {
    setIsAuthenticated(true);
    setCurrentScreen(Screen.DASHBOARD);
    refreshData();
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setCurrentScreen(Screen.LOGIN);
  };

  const navigate = (screen: Screen, params?: any) => {
    // Check if clientId is explicitly passed (including null)
    if (params && 'clientId' in params) {
      setSelectedClientId(params.clientId);
    } else if (screen === Screen.ADD_CLIENT) {
      // If navigating to Add Client without params, ensure we are in "New" mode
      if (!params || !('clientId' in params)) {
        setSelectedClientId(null);
      }
    }

    // Handle Clients Filter
    if (screen === Screen.CLIENTS) {
      if (params?.filter) setClientsFilter(params.filter);

      // Only set month if explicitly passed, otherwise reset if coming from bottom nav (no params)
      // But we want to keep it if we are just switching filters? No, usually switching filters resets context unless specified.
      // Let's say: if params has month, set it. If params is empty (bottom nav), reset it.
      if (params && 'month' in params) {
        setClientsMonth(params.month);
      } else if (!params) {
        setClientsMonth(null);
      }
    }

    // Check if paymentId is explicitly passed
    if (params && 'paymentId' in params) {
      setSelectedPaymentId(params.paymentId);
    } else if (screen === Screen.ADD_PAYMENT) {
      // If navigating to Add Payment:
      // 1. Reset paymentId unless specified (for editing)
      if (!params || !('paymentId' in params)) {
        setSelectedPaymentId(null);
      }
      // 2. Reset clientId unless specified (for adding payment to specific client)
      // This ensures the "Search Client" view shows up when coming from Dashboard
      if (!params || !('clientId' in params)) {
        setSelectedClientId(null);
      }
    }

    setCurrentScreen(screen);
    setEditClientId(params?.clientId || null);
    // Refresh data on navigation is redundant if we use setRefreshTrigger on mutations.
    // refreshData();
  };

  // Splash Screen
  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#1A73E8] flex flex-col items-center justify-center text-white">
        <span className="material-symbols-outlined text-[64px] mb-4">savings</span>
        <h1 className="text-2xl font-bold tracking-wider">MoneyCollectorApp</h1>
      </div>
    );
  }

  // Auth Check
  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} showSnackbar={showSnackbar} />;
  }

  // Authenticated Layout
  return (
    <div className="min-h-screen bg-[#F2F2F2] dark:bg-gray-900 flex flex-col max-w-md mx-auto shadow-2xl relative transition-colors duration-300">
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <React.Suspense fallback={
          <div className="h-full flex items-center justify-center">
            <span className="material-symbols-outlined text-4xl text-gray-300 animate-spin">progress_activity</span>
          </div>
        }>
          {currentScreen === Screen.DASHBOARD && (
            <DashboardView
              clients={clients}
              payments={payments}
              onNavigate={navigate}
            />
          )}
          {currentScreen === Screen.CLIENTS && (
            <ClientsView
              clients={clients}
              payments={payments}
              onNavigate={navigate}
              showSnackbar={showSnackbar}
              initialFilter={clientsFilter}
              selectedMonth={clientsMonth} // Pass the month
            />
          )}
          {currentScreen === Screen.ADD_CLIENT && (
            <AddClientView
              clientId={selectedClientId}
              onBack={() => navigate(Screen.CLIENTS)}
              showSnackbar={showSnackbar}
              onSuccess={() => {
                setRefreshTrigger(prev => prev + 1);
                navigate(Screen.CLIENTS);
              }}
            />
          )}
          {currentScreen === Screen.CLIENT_DETAILS && selectedClientId && (
            <ClientDetailsView
              clientId={selectedClientId}
              onBack={() => navigate(Screen.CLIENTS)}
              onNavigate={navigate}
              showSnackbar={showSnackbar}
              forceRefresh={() => setRefreshTrigger(prev => prev + 1)}
            />
          )}
          {currentScreen === Screen.PAYMENTS && (
            <PaymentsView
              payments={payments}
              clients={clients}
              onNavigate={navigate}
              showSnackbar={showSnackbar}
            />
          )}
          {currentScreen === Screen.ADD_PAYMENT && (
            <AddPaymentView
              clients={clients}
              preSelectedClientId={selectedClientId}
              paymentId={selectedPaymentId}
              onBack={() => selectedClientId ? navigate(Screen.CLIENT_DETAILS, { clientId: selectedClientId }) : navigate(Screen.PAYMENTS)}
              showSnackbar={showSnackbar}
              onSuccess={() => {
                setRefreshTrigger(prev => prev + 1);
                if (selectedClientId) {
                  navigate(Screen.CLIENT_DETAILS, { clientId: selectedClientId });
                } else {
                  navigate(Screen.PAYMENTS);
                }
              }}
            />
          )}
          {currentScreen === Screen.REPORTS && (
            <ReportsView
              clients={clients}
              payments={payments}
              onBack={() => navigate(Screen.DASHBOARD)}
            />
          )}
          {currentScreen === Screen.REMINDERS && (
            <RemindersView
              clients={clients}
              payments={payments}
              onBack={() => navigate(Screen.DASHBOARD)}
              onNavigate={navigate}
            />
          )}
          {currentScreen === Screen.SETTINGS && (
            <SettingsView
              onLogout={handleLogout}
              showSnackbar={showSnackbar}
              forceRefresh={() => setRefreshTrigger(prev => prev + 1)}
            />
          )}
          {currentScreen === Screen.PACKAGES && (
            <PackagesView
              packages={packages}
              onNavigate={navigate}
              onDelete={async (id) => {
                await asyncStorage.deletePackage(id);
                setRefreshTrigger(prev => prev + 1);
                showSnackbar('Package deleted', 'success');
              }}
            />
          )}
          {currentScreen === Screen.ADD_PACKAGE && (
            <AddPackageView
              onBack={() => navigate(Screen.PACKAGES)}
              onSuccess={() => {
                navigate(Screen.PACKAGES);
                setRefreshTrigger(prev => prev + 1);
              }}
              showSnackbar={showSnackbar}
            />
          )}
        </React.Suspense>
      </div>

      <BottomNav currentScreen={currentScreen} onNavigate={(s) => navigate(s)} />

      <Snackbar state={snackbar} onClose={() => setSnackbar({ ...snackbar, open: false })} />
    </div>
  );
};

export default App;