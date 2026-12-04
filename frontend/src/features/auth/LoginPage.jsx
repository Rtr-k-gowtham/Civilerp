import React, { useState } from 'react';
import { HardHat, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button, Input, FormField } from '../../components/ui';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@civildesk.in');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 sm:p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="/logo.svg" alt="Civil ERP" className="mb-3 h-14 w-14 rounded-2xl object-contain border border-slate-200 bg-white shadow-sm" />
          <h1 className="text-2xl font-bold text-slate-900">Civil ERP</h1>
          <p className="mt-1 text-sm text-slate-500">Construction & Infrastructure Command</p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Email Address" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </FormField>

          <FormField label="Password" required>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </FormField>

          <Button type="submit" variant="accent" className="w-full h-11" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In to Civil ERP'}
          </Button>
        </form>

        <div className="mt-5 rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
          Demo Credentials: <strong className="text-slate-700">admin@civildesk.in</strong> /{' '}
          <strong className="text-slate-700">admin123</strong>
        </div>
      </div>
    </div>
  );
}
