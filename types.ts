export enum Screen {
  LOGIN = 'LOGIN',
  DASHBOARD = 'DASHBOARD',
  CLIENTS = 'CLIENTS',
  CLIENT_DETAILS = 'CLIENT_DETAILS',
  ADD_CLIENT = 'ADD_CLIENT',
  PAYMENTS = 'PAYMENTS', // List of payments or Month records
  ADD_PAYMENT = 'ADD_PAYMENT',
  REPORTS = 'REPORTS',
  SETTINGS = 'SETTINGS',
  PACKAGES = 'PACKAGES',
  REMINDERS = 'REMINDERS',
  ADD_PACKAGE = 'ADD_PACKAGE',
}

export interface Package {
  id: string;
  name: string;
  speed: string;
  price: number;
  details?: string;
}

export enum PaymentMethod {
  CASH = 'Cash',
  BANK_TRANSFER = 'Bank Transfer',
  EASYPAISA = 'Easypaisa',
  JAZZCASH = 'JazzCash',
  NAYAPAY = 'Nayapay',
  SADAPAY = 'Sadapay',
  HBL = 'HBL',
  UBL = 'UBL',
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes?: string;
  username?: string;
  password?: string;
  packageDetails?: string;
  internetSpeed?: string;
  packagePrice?: number;
  packageId?: string;
  createdAt: number;
}

export enum TransactionType {
  INCOME = 'INCOME',
  REFUND = 'REFUND',
}

export interface Payment {
  id: string;
  clientId: string;
  amount: number;
  date: number; // Timestamp
  monthStr: string; // YYYY-MM format for easy filtering
  method: PaymentMethod;
  type?: TransactionType; // Optional for backward compatibility (default INCOME)
  notes?: string;
}

export interface UserSettings {
  username: string;
  passwordHash: string; // Simple string match for this offline app
  darkMode: boolean;
  currencySymbol: string;
  profilePhoto?: string; // Base64 string for local storage
}

export interface SnackbarState {
  open: boolean;
  message: string;
  type: 'success' | 'error' | 'info';
}