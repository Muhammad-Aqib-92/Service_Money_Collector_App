import React, { useState, useEffect, useCallback } from 'react';
import { Header } from '../Header';
import { Button } from '../Button';
import { Input } from '../Input';
import { asyncStorage } from '../../services/asyncStorage';
import { Client, Package } from '../../types';

interface AddClientViewProps {
  clientId?: string | null;
  onBack: () => void;
  onSuccess: () => void;
  showSnackbar: (msg: string, type: 'success' | 'error') => void;
}

export const AddClientView: React.FC<AddClientViewProps> = ({ clientId, onBack, onSuccess, showSnackbar }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [packageDetails, setPackageDetails] = useState('');
  const [internetSpeed, setInternetSpeed] = useState('');
  const [packagePrice, setPackagePrice] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  // New state variables for clients and packages
  const [clients, setClients] = useState<Client[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState('');

  const loadData = useCallback(async () => {
    const [fetchedClients, fetchedPackages] = await Promise.all([
      asyncStorage.getClients(),
      asyncStorage.getPackages()
    ]);
    setClients(fetchedClients);
    setPackages(fetchedPackages);

    if (clientId) {
      const client = fetchedClients.find(c => c.id === clientId);
      if (client) {
        setName(client.name);
        setPhone(client.phone);
        setAddress(client.address || '');
        setNotes(client.notes || '');
        setUsername(client.username || '');
        setPassword(client.password || '');
        setPackageDetails(client.packageDetails || '');
        setInternetSpeed(client.internetSpeed || '');
        setPackagePrice(client.packagePrice ? client.packagePrice.toString() : '');
        setSelectedPackageId(client.packageId || ''); // Set selected package ID
        setIsEditing(true);
      }
    } else {
      // Reset if adding new
      setName('');
      setPhone('');
      setAddress('');
      setNotes('');
      setUsername('');
      setPassword('');
      setPackageDetails('');
      setInternetSpeed('');
      setPackagePrice('');
      setSelectedPackageId('');
      setIsEditing(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadData();
  }, [clientId, loadData]);

  const handleSave = async () => { // Made handleSave async
    if (!name.trim()) {
      showSnackbar('Client name is required', 'error');
      return;
    }
    if (!phone.trim()) {
      showSnackbar('Phone number is required', 'error');
      return;
    }

    const clientData: Client = {
      id: clientId || Date.now().toString(), // Use existing ID if editing
      name,
      phone,
      address,
      notes,
      username,
      password,
      packageDetails,
      internetSpeed: internetSpeed ? `${internetSpeed} Mbps` : '',
      packagePrice: packagePrice ? parseFloat(packagePrice) : undefined,
      packageId: selectedPackageId || undefined, // Save selected package ID
      // Preserve creation date if editing, else new date
      createdAt: clientId ? (clients.find(c => c.id === clientId)?.createdAt || Date.now()) : Date.now(),
    };

    await asyncStorage.saveClient(clientData); // Use asyncStorage.saveClient
    showSnackbar(isEditing ? 'Client updated successfully' : 'Client added successfully', 'success');
    onSuccess();
  };

  console.log('Render AddClientView, notes:', notes);

  return (
    <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen">
      <Header title={isEditing ? "Edit Client" : "Add New Client"} onBack={onBack} />
      <div className="p-4">
        <div className="space-y-2">
          <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Phone Number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
            <Input label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-xl space-y-2 border border-gray-100 dark:border-gray-700">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300">Package Details</h3>
              {/* Package Selector */}
              <select
                className="text-xs border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500"
                onChange={(e) => {
                  const pkgId = e.target.value;
                  if (pkgId) {
                    const pkg = packages.find(p => p.id === pkgId);
                    if (pkg) {
                      console.log('Selected Package:', pkg);
                      setPackageDetails(pkg.name);
                      setInternetSpeed(pkg.speed);
                      setPackagePrice(pkg.price.toString());
                      if (pkg.details) {
                        console.log('Setting notes to:', pkg.details);
                        setNotes(pkg.details);
                      } else {
                        console.log('No details found in package');
                      }
                    }
                  }
                }}
                defaultValue=""
              >
                <option value="" disabled>Select Saved Package</option>
                {packages.map(pkg => (
                  <option key={pkg.id} value={pkg.id}>{pkg.name} - {pkg.speed}Mbps</option>
                ))}
              </select>
            </div>
            <Input label="Package Name" placeholder="e.g. Home Basic" value={packageDetails} onChange={(e) => setPackageDetails(e.target.value)} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="Mbps" type="number" placeholder="e.g. 10" value={internetSpeed.replace(' Mbps', '')} onChange={(e) => setInternetSpeed(e.target.value)} />
              <Input label="Price" type="number" placeholder="e.g. 2000" value={packagePrice} onChange={(e) => setPackagePrice(e.target.value)} />
            </div>
          </div>

          <Input label="Notes (Optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <div className="mt-8">
          <Button fullWidth onClick={handleSave}>{isEditing ? "Update Client" : "Save Client"}</Button>
        </div>
      </div>
    </div>
  );
};