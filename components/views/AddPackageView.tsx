import React, { useState } from 'react';
import { Header } from '../Header';
import { Button } from '../Button';
import { Input } from '../Input';
import { asyncStorage } from '../../services/asyncStorage';
import { Package } from '../../types';

interface AddPackageViewProps {
    onBack: () => void;
    onSuccess: () => void;
    showSnackbar: (msg: string, type: 'success' | 'error') => void;
}

export const AddPackageView: React.FC<AddPackageViewProps> = ({ onBack, onSuccess, showSnackbar }) => {
    const [name, setName] = useState('');
    const [speed, setSpeed] = useState('');
    const [price, setPrice] = useState('');
    const [details, setDetails] = useState('');

    const handleSave = async () => {
        if (!name.trim()) {
            showSnackbar('Package name is required', 'error');
            return;
        }
        if (!speed.trim()) {
            showSnackbar('Speed is required', 'error');
            return;
        }
        if (!price || isNaN(Number(price))) {
            showSnackbar('Valid price is required', 'error');
            return;
        }

        const newPackage: Package = {
            id: Date.now().toString(),
            name,
            speed,
            price: Number(price),
            details
        };

        await asyncStorage.savePackage(newPackage);
        showSnackbar('Package created successfully', 'success');
        onSuccess();
    };

    return (
        <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen">
            <Header title="Add New Package" onBack={onBack} />
            <div className="p-4 space-y-4">
                <Input label="Package Name" placeholder="e.g. Gold Plan" value={name} onChange={(e) => setName(e.target.value)} />
                <Input label="Internet Speed (Mbps)" type="number" placeholder="e.g. 10" value={speed} onChange={(e) => setSpeed(e.target.value)} />
                <Input label="Price" type="number" placeholder="e.g. 2500" value={price} onChange={(e) => setPrice(e.target.value)} />
                <Input label="Package Details (Optional)" placeholder="e.g. Includes Router, Free Installation" value={details} onChange={(e) => setDetails(e.target.value)} />

                <div className="mt-8">
                    <Button fullWidth onClick={handleSave}>Save Package</Button>
                </div>
            </div>
        </div>
    );
};
