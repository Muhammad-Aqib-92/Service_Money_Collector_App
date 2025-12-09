import { UserSettings } from './types';

export const COLORS = {
  primary: '#1A73E8',
  secondary: '#0F9D58',
  bg: '#F2F2F2',
  bgCard: '#FFFFFF',
  textMain: '#212121',
  textDesc: '#616161',
  textHint: '#9E9E9E',
  error: '#D93025',
  warning: '#F9AB00',
  success: '#34A853',
};

export const DEFAULT_SETTINGS: UserSettings = {
  username: 'admin',
  passwordHash: 'admin', // In a real app, this would be salted/hashed. keeping simple as requested.
  darkMode: false,
  currencySymbol: 'PKR',
  profilePhoto: '',
};

export const STORAGE_KEYS = {
  CLIENTS: 'mca_clients',
  PAYMENTS: 'mca_payments',
  SETTINGS: 'mca_settings',
  PACKAGES: 'mca_packages',
};