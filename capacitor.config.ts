import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.moneycollector',
  appName: 'MoneyCollectorApp',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {

  }
};

export default config;
