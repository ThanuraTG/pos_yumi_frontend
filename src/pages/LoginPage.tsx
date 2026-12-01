import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { Button } from '../components/common/Button';
import { apiClient } from '../services/api.client';
import { useAuthStore } from '../stores/useAuthStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { ENV } from '../config/env';

export const LoginPage: React.FC = () => {
  const { settings } = useSettingsStore();
  const pharmacyName = settings.PHARMACY_NAME || ENV.PHARMACY_NAME || ENV.APP_NAME;

  React.useEffect(() => {
    useSettingsStore.getState().loadSettings();
  }, []);

  const [username, setUsername] = useState(ENV.ENABLE_DEMO_CREDENTIALS ? ENV.DEMO_ADMIN_USERNAME : '');
  const [password, setPassword] = useState(ENV.ENABLE_DEMO_CREDENTIALS ? ENV.DEMO_ADMIN_PASSWORD : '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response: any = await apiClient.post('/auth/login', {
        username,
        password
      });

      setAuth(response.user, response.accessToken, response.refreshToken);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl p-8 rounded-3xl shadow-2xl border border-slate-200/50 dark:border-slate-800/80">
        {/* Brand Icon Header */}
        <div className="text-center mb-8">
          <div className="inline-flex w-16 h-16 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 items-center justify-center p-2 shadow-xl shadow-emerald-500/15 mb-3">
            <BrandLogo className="w-full h-full" alt={pharmacyName} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{pharmacyName} Login</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {ENV.APP_SUBTITLE}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-xl flex items-center gap-2 text-rose-600 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Username or Email
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Enter username"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="••••••••"
              />
            </div>
          </div>

          <Button type="submit" isLoading={isLoading} className="w-full py-3 text-sm font-bold mt-2">
            Sign In to Counter
          </Button>
        </form>

        {ENV.ENABLE_DEMO_CREDENTIALS && (
          <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
            <p className="text-[11px] text-slate-400">
              Default Admin: <span className="font-mono text-slate-600 dark:text-slate-300">{ENV.DEMO_ADMIN_USERNAME}</span> / <span className="font-mono text-slate-600 dark:text-slate-300">{ENV.DEMO_ADMIN_PASSWORD}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
