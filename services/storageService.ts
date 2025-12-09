import { Client, Payment, UserSettings, Package } from '../types';
import { STORAGE_KEYS, DEFAULT_SETTINGS } from '../constants';

// Helper to simulate latency if needed, but prompt requested instant.
// So we access localStorage directly.

export const getSettings = (): UserSettings => {
  const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
  return data ? JSON.parse(data) : DEFAULT_SETTINGS;
};

export const saveSettings = (settings: UserSettings): void => {
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
};

export const getClients = (): Client[] => {
  const data = localStorage.getItem(STORAGE_KEYS.CLIENTS);
  return data ? JSON.parse(data) : [];
};

export const saveClient = (client: Client): void => {
  const clients = getClients();
  const existingIndex = clients.findIndex((c) => c.id === client.id);
  if (existingIndex >= 0) {
    clients[existingIndex] = client;
  } else {
    clients.push(client);
  }
  localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(clients));
};

export const deleteClient = (id: string): void => {
  const clients = getClients().filter((c) => c.id !== id);
  localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(clients));
  // Also cascade delete payments
  const payments = getPayments().filter(p => p.clientId !== id);
  localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
};

export const getPayments = (): Payment[] => {
  const data = localStorage.getItem(STORAGE_KEYS.PAYMENTS);



  return data ? JSON.parse(data) : [];
};

export const savePayment = (payment: Payment): void => {
  const payments = getPayments();
  const existingIndex = payments.findIndex((p) => p.id === payment.id);
  if (existingIndex >= 0) {
    payments[existingIndex] = payment;
  } else {
    payments.push(payment);
  }
  localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
};

export const deletePayment = (id: string): void => {
  const payments = getPayments().filter((p) => p.id !== id);
  localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));
};

// --- Packages ---

export const getPackages = (): Package[] => {
  const data = localStorage.getItem(STORAGE_KEYS.PACKAGES);
  return data ? JSON.parse(data) : [];
};

export const savePackage = (pkg: Package): void => {
  const packages = getPackages();
  const existingIndex = packages.findIndex((p) => p.id === pkg.id);
  if (existingIndex >= 0) {
    packages[existingIndex] = pkg;
  } else {
    packages.push(pkg);
  }
  localStorage.setItem(STORAGE_KEYS.PACKAGES, JSON.stringify(packages));
};

export const deletePackage = (id: string): void => {
  const packages = getPackages().filter((p) => p.id !== id);
  localStorage.setItem(STORAGE_KEYS.PACKAGES, JSON.stringify(packages));
};

export const exportData = (): string => {
  const data = {
    clients: getClients(),
    payments: getPayments(),
    packages: getPackages(),
    settings: getSettings(),
  };
  return JSON.stringify(data, null, 2);
};

export const importData = (jsonString: string): boolean => {
  try {
    const data = JSON.parse(jsonString);

    // Basic validation to ensure it's a valid backup file
    if (!data || typeof data !== 'object') return false;

    let hasImported = false;

    if (Array.isArray(data.clients)) {
      localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(data.clients));
      hasImported = true;
    }
    if (Array.isArray(data.payments)) {
      localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(data.payments));
      hasImported = true;
    }
    if (data.settings && typeof data.settings === 'object') {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(data.settings));
      hasImported = true;
    }
    if (Array.isArray(data.packages)) {
      localStorage.setItem(STORAGE_KEYS.PACKAGES, JSON.stringify(data.packages));
      hasImported = true;
    }

    return hasImported;
  } catch (e) {
    console.error("Import failed", e);
    return false;
  }
};

export const importFromCSV = (csvText: string): { success: boolean, message: string } => {
  try {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let inQuote = false;

    // Robust CSV Parser for handling commas inside quotes
    for (let i = 0; i < csvText.length; i++) {
      const char = csvText[i];
      const nextChar = csvText[i + 1];

      if (char === '"') {
        if (inQuote && nextChar === '"') {
          currentField += '"';
          i++;
        } else {
          inQuote = !inQuote;
        }
      } else if (char === ',' && !inQuote) {
        currentRow.push(currentField);
        currentField = '';
      } else if ((char === '\n' || char === '\r') && !inQuote) {
        currentRow.push(currentField);
        if (currentRow.length > 1 || (currentRow.length === 1 && currentRow[0] !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        if (char === '\r' && nextChar === '\n') i++;
      } else {
        currentField += char;
      }
    }
    // Push last field/row
    if (currentField || currentRow.length > 0) {
      currentRow.push(currentField);
      rows.push(currentRow);
    }

    if (rows.length < 2) return { success: false, message: 'CSV file appears empty or invalid.' };

    // Normalize Headers
    const headers = rows[0].map(h => h.trim().toLowerCase().replace(/"/g, ''));

    // Map column indices
    const idxName = headers.findIndex(h => h.includes('client') && h.includes('name'));
    const idxPhone = headers.findIndex(h => h.includes('phone'));
    const idxAmount = headers.findIndex(h => h.includes('amount'));
    const idxDate = headers.findIndex(h => h.includes('date')); // Transaction Date
    const idxMethod = headers.findIndex(h => h.includes('method'));
    const idxNotes = headers.findIndex(h => h.includes('notes'));
    const idxAddress = headers.findIndex(h => h.includes('address'));

    if (idxName === -1 || idxAmount === -1 || idxDate === -1) {
      return { success: false, message: 'CSV must have columns: Client Name, Amount, Date' };
    }

    const clients = getClients();
    const payments = getPayments();
    let newClientsCount = 0;
    let newPaymentsCount = 0;

    // Process Rows (Skip header)
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length < 2) continue; // Skip empty rows

      const name = row[idxName]?.trim();
      const amountStr = row[idxAmount]?.trim();
      const dateStr = row[idxDate]?.trim();

      if (!name || !amountStr || !dateStr) continue;

      // Optional fields
      const phone = idxPhone !== -1 ? row[idxPhone]?.trim() : '';
      const address = idxAddress !== -1 ? row[idxAddress]?.trim() : '';
      const methodStr = idxMethod !== -1 ? row[idxMethod]?.trim() : 'Cash';
      const notes = idxNotes !== -1 ? row[idxNotes]?.trim() : '';

      // 1. Find or Create Client
      let client = clients.find(c => c.name.toLowerCase() === name.toLowerCase());
      // If phone exists, assume same person if phone matches
      if (!client && phone) {
        client = clients.find(c => c.phone === phone);
      }

      if (!client) {
        client = {
          id: `csv_c_${Date.now()}_${i}`,
          name: name.replace(/^"|"$/g, ''), // Strip outer quotes if parser missed any
          phone: phone || 'No Phone',
          address: address,
          notes: '',
          createdAt: Date.now()
        };
        clients.push(client);
        newClientsCount++;
      }

      // 2. Create Payment
      // Remove currency symbols or commas from amount
      const cleanAmount = amountStr.replace(/[^0-9.-]+/g, '');
      const amount = parseFloat(cleanAmount);

      if (isNaN(amount)) continue;

      // Parse Date (Expect yyyy-MM-dd from our export, or try standard parse)
      let dateObj: Date;
      const dateParts = dateStr.split('-'); // yyyy-mm-dd
      if (dateParts.length === 3) {
        dateObj = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
      } else {
        dateObj = new Date(dateStr);
      }

      if (isNaN(dateObj.getTime())) continue;

      // Basic duplicate check (Same client, same amount, same date)
      const exists = payments.some(p =>
        p.clientId === client!.id &&
        Math.abs(p.amount - amount) < 0.01 &&
        p.date === dateObj.getTime()
      );

      if (!exists) {
        const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
        const yyyy = dateObj.getFullYear();

        const payment = {
          id: `csv_p_${Date.now()}_${i}`,
          clientId: client.id,
          amount,
          date: dateObj.getTime(),
          monthStr: `${yyyy}-${mm}`,
          method: (methodStr as any) || 'Cash',
          notes: notes.replace(/^"|"$/g, '')
        };
        payments.push(payment);
        newPaymentsCount++;
      }
    }

    localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(clients));
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));

    return {
      success: true,
      message: `Imported ${newPaymentsCount} payments. Created ${newClientsCount} new clients.`
    };

  } catch (e) {
    console.error(e);
    return { success: false, message: 'Failed to parse CSV file.' };
  }
};