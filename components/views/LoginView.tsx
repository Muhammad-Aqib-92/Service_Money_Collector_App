import React, { useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import { asyncStorage } from '../../services/asyncStorage';
import { COLORS } from '../../constants';

interface LoginViewProps {
  onLogin: () => void;
  showSnackbar: (msg: string, type: 'success' | 'error') => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, showSnackbar }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const settings = asyncStorage.getSettingsSync();

    if (username === settings.username && password === settings.passwordHash) {
      onLogin();
    } else {
      showSnackbar('Incorrect username or password', 'error');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white px-6 max-w-md mx-auto">
      <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mb-6">
        <span className="material-symbols-outlined text-[#1A73E8] text-4xl">lock</span>
      </div>

      <h1 className="text-2xl font-bold text-gray-900 mb-2">Welcome Back</h1>
      <p className="text-gray-500 mb-8">Sign in to manage your collection.</p>

      <form onSubmit={handleSubmit} className="w-full space-y-2">
        <Input
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className="pt-4">
          <Button type="submit" fullWidth>Login</Button>
        </div>
      </form>

      <p className="mt-8 text-xs text-gray-400 text-center">
        Default credentials: admin / admin
      </p>
    </div>
  );
};