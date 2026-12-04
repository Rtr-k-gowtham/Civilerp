import React, { useEffect, useState } from 'react';
import { Mail, Send, CheckCircle2, Settings as SettingsIcon } from 'lucide-react';
import { settingsApi } from '../../../api/apiservice';
import {
  PageContainer, PageHeader, Button, Input, Select, FormField, Badge,
} from '../../../components/ui';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('email');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [hasPassword, setHasPassword] = useState(false);
  const [testEmail, setTestEmail] = useState('');

  const [form, setForm] = useState({
    smtp_host: '',
    smtp_port: 587,
    smtp_encryption: 'tls',
    smtp_user: '',
    smtp_password: '',
    from_name: 'Civil ERP',
    from_email: '',
    is_enabled: false,
  });

  useEffect(() => {
    setLoading(true);
    settingsApi
      .getEmail()
      .then((res) => {
        const s = res.data.email_settings || {};
        setHasPassword(Boolean(s.has_password));
        setForm({
          smtp_host: s.smtp_host || '',
          smtp_port: s.smtp_port || 587,
          smtp_encryption: s.smtp_encryption || 'tls',
          smtp_user: s.smtp_user || '',
          smtp_password: '',
          from_name: s.from_name || 'Civil ERP',
          from_email: s.from_email || '',
          is_enabled: Number(s.is_enabled) === 1,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await settingsApi.saveEmail(form);
      if (form.smtp_password) setHasPassword(true);
      setForm((prev) => ({ ...prev, smtp_password: '' }));
      setStatusMsg({ type: 'success', text: 'Email SMTP settings saved successfully.' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save email settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (e) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    setTesting(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await settingsApi.testEmail(testEmail.trim());
      setStatusMsg({ type: 'success', text: res.message || 'Test email sent.' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'SMTP test failed.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        breadcrumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Settings' }]}
      />

      {/* Settings Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <button
          onClick={() => setActiveTab('email')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'email' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          Email Configuration
        </button>
        <button
          onClick={() => setActiveTab('general')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'general' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <SettingsIcon className="h-3.5 w-3.5" />
          General
        </button>
      </div>

      {statusMsg.text && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            statusMsg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {activeTab === 'email' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* SMTP Configuration Form */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">SMTP Mail Server</h2>
                <p className="text-[11px] text-slate-500">Configure outgoing notifications, password resets & reports.</p>
              </div>
              <Badge variant={form.is_enabled ? 'success' : 'neutral'}>
                {form.is_enabled ? 'Enabled' : 'Disabled'}
              </Badge>
            </div>

            {loading ? (
              <p className="py-8 text-center text-xs text-slate-400">Loading settings...</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="SMTP Host" required>
                    <Input
                      value={form.smtp_host}
                      onChange={(e) => setForm({ ...form, smtp_host: e.target.value })}
                      placeholder="smtp.hostinger.com"
                      required
                    />
                  </FormField>
                  <FormField label="SMTP Port" required>
                    <Input
                      type="number"
                      value={form.smtp_port}
                      onChange={(e) => setForm({ ...form, smtp_port: e.target.value })}
                      placeholder="587"
                      required
                    />
                  </FormField>
                  <FormField label="Encryption">
                    <Select
                      value={form.smtp_encryption}
                      onChange={(e) => setForm({ ...form, smtp_encryption: e.target.value })}
                    >
                      <option value="tls">TLS (STARTTLS - Port 587)</option>
                      <option value="ssl">SSL (Port 465)</option>
                      <option value="none">None</option>
                    </Select>
                  </FormField>
                  <FormField label="SMTP Username" required>
                    <Input
                      value={form.smtp_user}
                      onChange={(e) => setForm({ ...form, smtp_user: e.target.value })}
                      placeholder="noreply@yourdomain.com"
                      required
                    />
                  </FormField>
                  <FormField label={hasPassword ? 'SMTP Password (saved — enter to change)' : 'SMTP Password'}>
                    <Input
                      type="password"
                      value={form.smtp_password}
                      onChange={(e) => setForm({ ...form, smtp_password: e.target.value })}
                      placeholder={hasPassword ? '••••••••••••' : 'Enter SMTP password'}
                    />
                  </FormField>
                  <FormField label="Sender Name">
                    <Input
                      value={form.from_name}
                      onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                      placeholder="CivilDesk ERP"
                    />
                  </FormField>
                  <FormField label="From Email Address" className="sm:col-span-2">
                    <Input
                      type="email"
                      value={form.from_email}
                      onChange={(e) => setForm({ ...form, from_email: e.target.value })}
                      placeholder="noreply@yourdomain.com"
                    />
                  </FormField>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={form.is_enabled}
                    onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Enable outgoing system emails
                </label>

                <div className="flex justify-end border-t border-slate-100 pt-3">
                  <Button type="submit" variant="primary" disabled={saving}>
                    <CheckCircle2 className="h-4 w-4" />
                    {saving ? 'Saving...' : 'Save Email Settings'}
                  </Button>
                </div>
              </>
            )}
          </form>

          {/* Test Email Card */}
          <form
            onSubmit={handleTest}
            className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4 h-fit"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Send Test Email</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Save your SMTP settings first, then send a verification email.
              </p>
            </div>
            <FormField label="Recipient Email" required>
              <Input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </FormField>
            <Button type="submit" variant="secondary" className="w-full" disabled={testing}>
              <Send className="h-3.5 w-3.5" />
              {testing ? 'Sending...' : 'Send Test Email'}
            </Button>
          </form>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs text-xs text-slate-600 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">Workspace Environment</h3>
          <p>Application: Civil ERP (CodeIgniter 4 + React PWA)</p>
          <p>Currency: INR (₹)</p>
          <p>Multi-Tenancy: Active (`company_id` scoped)</p>
        </div>
      )}
    </PageContainer>
  );
}
