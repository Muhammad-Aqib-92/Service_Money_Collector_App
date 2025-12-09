import React, { useState, useRef, useEffect } from 'react';
import { Header } from '../Header';
import { Button } from '../Button';
import { Input } from '../Input';
import { asyncStorage } from '../../services/asyncStorage';
import { format } from 'date-fns';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

interface SettingsViewProps {
    onLogout: () => void;
    showSnackbar: (msg: string, type: 'success' | 'error') => void;
    forceRefresh: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onLogout, showSnackbar, forceRefresh }) => {
    const [settings, setSettings] = useState(asyncStorage.getSettingsSync());
    const [newUsername, setNewUsername] = useState(settings.username);
    const [newPassword, setNewPassword] = useState(settings.passwordHash);
    const [profilePhoto, setProfilePhoto] = useState(settings.profilePhoto || '');
    const [darkMode, setDarkMode] = useState(settings.darkMode || false);
    const [lastBackupTime, setLastBackupTime] = useState<number | null>(null);
    const [isBackingUp, setIsBackingUp] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const csvInputRef = useRef<HTMLInputElement>(null);
    const profileInputRef = useRef<HTMLInputElement>(null);

    // Sync state if settings change externally
    useEffect(() => {
        setProfilePhoto(settings.profilePhoto || '');

        // Load last backup time
        asyncStorage.getLastBackupTime().then(time => {
            setLastBackupTime(time);
        });
    }, [settings]);

    const handleSaveCreds = async () => {
        const updatedSettings = {
            ...settings,
            username: newUsername,
            passwordHash: newPassword,
            darkMode: darkMode
        };
        await asyncStorage.saveSettings(updatedSettings);
        setSettings(updatedSettings); // Update local state
        forceRefresh(); // Force App to re-render and apply theme
        showSnackbar('Settings updated', 'success');
    };

    const toggleDarkMode = async () => {
        const newMode = !darkMode;
        setDarkMode(newMode);
        const newSettings = { ...asyncStorage.getSettingsSync(), darkMode: newMode };
        await asyncStorage.saveSettings(newSettings);
        setSettings(newSettings);
        forceRefresh();
    };

    const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            const base64 = event.target?.result as string;
            try {
                const newSettings = { ...asyncStorage.getSettingsSync(), profilePhoto: base64 };
                await asyncStorage.saveSettings(newSettings);
                setSettings(newSettings);
                setProfilePhoto(base64);
                showSnackbar('Profile photo updated', 'success');
            } catch (err) {
                console.error(err);
                showSnackbar('Storage full. Could not save image.', 'error');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleExportJson = async () => {
        const json = await asyncStorage.exportData();
        const fileName = `MoneyCollector_Backup_${format(new Date(), 'yyyy-MM-dd_HHmm')}.json`;

        try {
            // 1. Request Permissions first
            try {
                await Filesystem.requestPermissions();
            } catch (permError) {
                console.log("Permission request failed or rejected:", permError);
            }

            // Write to Downloads for Storage
            try {
                // Try saving to public Downloads folder
                await Filesystem.writeFile({
                    path: `Download/${fileName}`,
                    data: json,
                    directory: Directory.ExternalStorage,
                    encoding: Encoding.UTF8,
                    recursive: true // Ensure Download folder exists
                });
                alert(`Success! Backup saved to Downloads folder as ${fileName}`);
                showSnackbar('Backup saved to Downloads', 'success');
            } catch (e) {
                console.error("Could not save to Downloads, trying fallback to Share:", e);
                try {
                    // Fallback: Write to Cache and Share
                    const fileResult = await Filesystem.writeFile({
                        path: fileName,
                        data: json,
                        directory: Directory.Cache,
                        encoding: Encoding.UTF8
                    });

                    await Share.share({
                        title: 'Backup Data',
                        text: 'Here is your MoneyCollector backup.',
                        url: fileResult.uri,
                        dialogTitle: 'Save Backup'
                    });

                    showSnackbar('Backup ready to share', 'success');
                } catch (innerE) {
                    console.error("Fallback failed:", innerE);
                    showSnackbar('Backup failed: Could not save or share file.', 'error');
                }
            }
        } catch (error) {
            console.error('Backup failed:', error);
            showSnackbar('Backup failed: ' + (error as any).message, 'error');
        }
    };

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleCsvImportClick = () => {
        csvInputRef.current?.click();
    }

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            const content = event.target?.result as string;
            const success = await asyncStorage.importData(content);
            if (success) {
                showSnackbar('Data imported successfully', 'success');
                const updated = await asyncStorage.getSettings();
                setSettings(updated);
                setNewUsername(updated.username);
                setNewPassword(updated.passwordHash);
                setProfilePhoto(updated.profilePhoto || '');
                forceRefresh();
            } else {
                showSnackbar('Invalid backup file', 'error');
            }
            if (fileInputRef.current) fileInputRef.current.value = '';
        };
        reader.readAsText(file);
    };

    const handleCsvChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            const content = event.target?.result as string;
            const result = await asyncStorage.importFromCSV(content);
            if (result.success) {
                showSnackbar(result.message, 'success');
                forceRefresh();
            } else {
                showSnackbar(`Import failed: ${result.message}`, 'error');
            }
            if (csvInputRef.current) csvInputRef.current.value = '';
        };
        reader.readAsText(file);
    };

    const handleManualBackup = async () => {
        setIsBackingUp(true);
        const result = await asyncStorage.manualBackup();
        if (result.success) {
            showSnackbar(result.message, 'success');
            const time = await asyncStorage.getLastBackupTime();
            setLastBackupTime(time);
        } else {
            showSnackbar(result.message, 'error');
        }
        setIsBackingUp(false);
    };

    return (
        <div className="pb-24 bg-[#F2F2F2] dark:bg-gray-900 min-h-screen">
            <Header title="Settings" />

            <div className="p-4 space-y-6">

                {/* Profile Card */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col items-center animate-fade-in">
                    <div className="relative group mb-4">
                        <div className="w-24 h-24 rounded-full bg-blue-50 border-[3px] border-white shadow-md flex items-center justify-center overflow-hidden">
                            {profilePhoto ? (
                                <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <span className="material-symbols-outlined text-4xl text-[#1A73E8]">person</span>
                            )}
                        </div>
                        <button
                            onClick={() => profileInputRef.current?.click()}
                            className="absolute bottom-0 right-0 bg-[#1A73E8] text-white p-2 rounded-full shadow-lg active:scale-90 transition-transform border-2 border-white"
                        >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                        </button>
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">{settings.username}</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 font-medium bg-gray-100 dark:bg-gray-700 px-3 py-1 rounded-full mt-2">Administrator</p>

                    <input
                        type="file"
                        ref={profileInputRef}
                        onChange={handleProfilePhotoChange}
                        className="hidden"
                        accept="image/*"
                    />
                </div>

                {/* Account Settings */}
                <section>
                    <h3 className="font-bold text-gray-800 dark:text-white mb-3 text-sm uppercase tracking-wider opacity-70 px-1 flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px]">manage_accounts</span>
                        Account
                    </h3>
                    <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 space-y-4">
                        <Input label="Username" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} />
                        <Input label="Password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                        <div className="pt-1">
                            <Button onClick={handleSaveCreds} fullWidth variant="primary">Update Credentials</Button>
                        </div>

                    </div>
                </section>

                {/* Appearance */}
                <section>
                    <h3 className="font-bold text-gray-800 dark:text-white mb-3 text-sm uppercase tracking-wider opacity-70 px-1 flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px]">palette</span>
                        Appearance
                    </h3>
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-full ${darkMode ? 'bg-purple-900/30 text-purple-400' : 'bg-purple-50 text-purple-600'}`}>
                                <span className="material-symbols-outlined">{darkMode ? 'dark_mode' : 'light_mode'}</span>
                            </div>
                            <div>
                                <h4 className="font-bold text-gray-900 dark:text-white">Dark Mode</h4>
                                <p className="text-xs text-gray-500 dark:text-gray-400">Easier on the eyes</p>
                            </div>
                        </div>
                        <button
                            onClick={toggleDarkMode}
                            className={`w-12 h-6 rounded-full relative transition-colors duration-300 ${darkMode ? 'bg-[#1A73E8]' : 'bg-gray-300'}`}
                        >
                            <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform duration-300 ${darkMode ? 'left-7' : 'left-1'}`}></div>
                        </button>
                    </div>
                </section>

                {/* Auto-Backup */}
                <section>
                    <h3 className="font-bold text-gray-800 dark:text-white mb-3 text-sm uppercase tracking-wider opacity-70 px-1 flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px]">backup</span>
                        Auto-Backup
                    </h3>
                    <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded-full text-green-600 dark:text-green-400">
                                <span className="material-symbols-outlined">cloud_done</span>
                            </div>
                            <div className="flex-1">
                                <h4 className="font-bold text-gray-900 dark:text-white">Automatic Protection</h4>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                    Your data is automatically backed up to Downloads folder after every change
                                </p>
                                {lastBackupTime && (
                                    <p className="text-xs text-green-600 dark:text-green-400 mt-2 font-medium">
                                        Last backup: {format(new Date(lastBackupTime), 'dd MMM yyyy, h:mm a')}
                                    </p>
                                )}
                                {!lastBackupTime && (
                                    <p className="text-xs text-gray-400 mt-2">
                                        No backups yet
                                    </p>
                                )}
                            </div>
                        </div>
                        <button
                            onClick={handleManualBackup}
                            disabled={isBackingUp}
                            className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${isBackingUp
                                    ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-wait'
                                    : 'bg-[#1A73E8] text-white active:scale-95 shadow-md'
                                }`}
                        >
                            {isBackingUp ? (
                                <>
                                    <span className="material-symbols-outlined animate-spin">progress_activity</span>
                                    Backing up...
                                </>
                            ) : (
                                <>
                                    <span className="material-symbols-outlined">save</span>
                                    Backup Now
                                </>
                            )}
                        </button>
                    </div>
                </section>

                {/* Data Management */}
                <section>
                    <h3 className="font-bold text-gray-800 dark:text-white mb-3 text-sm uppercase tracking-wider opacity-70 px-1 flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px]">database</span>
                        Data Management
                    </h3>
                    <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 space-y-4">
                        {/* Backup Button */}
                        <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                            <div className="flex items-center gap-3 mb-3">
                                <div className="p-2 bg-white dark:bg-gray-800 rounded-full text-[#1A73E8] shadow-sm">
                                    <span className="material-symbols-outlined">cloud_download</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-900 dark:text-blue-900">Backup Data</h4>
                                    <p className="text-xs text-gray-500">Save all clients & payments to a file</p>
                                </div>
                            </div>
                            <Button onClick={handleExportJson} fullWidth variant="primary" className="h-10 text-sm">
                                Download Backup
                            </Button>
                        </div>

                        {/* Restore Grid */}
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={handleImportClick}
                                className="flex flex-col items-center justify-center p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-600 transition-colors group"
                            >
                                <span className="material-symbols-outlined text-3xl text-gray-600 dark:text-gray-300 mb-2 group-active:scale-90 transition-transform">restore_page</span>
                                <span className="font-bold text-gray-800 dark:text-white text-sm">Restore JSON</span>
                                <span className="text-[10px] text-gray-500 dark:text-gray-400">From Backup</span>
                            </button>

                            <button
                                onClick={handleCsvImportClick}
                                className="flex flex-col items-center justify-center p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-600 transition-colors group"
                            >
                                <span className="material-symbols-outlined text-3xl text-[#0F9D58] mb-2 group-active:scale-90 transition-transform">table_view</span>
                                <span className="font-bold text-gray-800 dark:text-white text-sm">Import CSV</span>
                                <span className="text-[10px] text-gray-500 dark:text-gray-400">Excel Data</span>
                            </button>
                        </div>

                        {/* Hidden Inputs */}
                        {/* Hidden Inputs - Accept * to avoid Android file picker graying out valid files */}
                        <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".json,application/json,text/plain,*/*" />
                        <input type="file" ref={csvInputRef} onChange={handleCsvChange} className="hidden" accept=".csv,text/csv,application/vnd.ms-excel,text/plain,*/*" />
                    </div>
                </section>

                {/* Logout */}
                <div className="pt-4 pb-6">
                    <Button onClick={onLogout} fullWidth variant="danger" icon="logout">Log Out</Button>
                    <p className="text-center text-gray-400 text-xs mt-6 font-mono">v1.0.0 • Offline Build</p>
                </div>
            </div>
        </div>
    );
};