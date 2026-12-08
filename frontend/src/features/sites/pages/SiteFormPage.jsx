import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Navigation, Save } from 'lucide-react';
import { sitesApi } from '../../../api/apiservice';
import {
  PageContainer, PageHeader, Button, Select, Input, Textarea, FormField, LoadingScreen,
} from '../../../components/ui';

export default function SiteFormPage() {
  const { siteId } = useParams();
  const isEdit = Boolean(siteId);
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [users, setUsers] = useState([]);
  const [siteTypes, setSiteTypes] = useState([]);
  const [siteStatuses, setSiteStatuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    project_id: '',
    client_id: '',
    client_name: '',
    site_code: `SITE-${Math.floor(100 + Math.random() * 900)}`,
    site_name: '',
    site_type_id: 1,
    site_status_id: 2,
    address_line1: '',
    landmark: '',
    city: '',
    state_name: '',
    postal_code: '',
    geofence_radius_m: 100,
    latitude: '',
    longitude: '',
    contract_value: '',
    progress_percentage: 0,
    planned_start_date: new Date().toISOString().slice(0, 10),
    expected_end_date: '',
    site_engineer_name: '',
    project_manager_name: '',
    supervisor_name: '',
    contact_name: '',
    contact_phone: '',
    notes: '',
  });

  useEffect(() => {
    setLoading(true);
    const tasks = [sitesApi.formMasters()];
    if (isEdit) tasks.push(sitesApi.get(siteId));

    Promise.all(tasks)
      .then(([mRes, sRes]) => {
        const m = mRes.data;
        setProjects(m.projects || []);
        setClients(m.clients || []);
        setUsers(m.users || []);
        setSiteTypes(m.site_types || []);
        setSiteStatuses(m.site_statuses || []);

        if (isEdit && sRes?.data?.site) {
          const s = sRes.data.site;
          setForm({
            ...s,
            client_id: s.client_id || '',
            client_name: s.client_name || '',
            contract_value: s.contract_value || '',
            project_manager_name: s.project_manager_name || '',
          });
        } else {
          setForm((prev) => ({
            ...prev,
            project_id: m.projects?.[0]?.id || '',
            client_id: m.clients?.[0]?.id || '',
            client_name: m.clients?.[0]?.client_name || '',
          }));
        }
      })
      .finally(() => setLoading(false));
  }, [isEdit, siteId]);

  const handleAutoGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS is not supported by this browser.');
      return;
    }
    setGpsStatus('Fetching GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setGpsStatus('GPS synced.');
      },
      () => setGpsStatus('Unable to access GPS. Please enter coordinates manually.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const selectedClient = clients.find((c) => String(c.id) === String(form.client_id));
      const payload = {
        ...form,
        client_name: selectedClient ? selectedClient.client_name : form.client_name,
      };
      if (isEdit) {
        await sitesApi.update(siteId, payload);
      } else {
        await sitesApi.create(payload);
      }
      navigate('/sites');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save site.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title={isEdit ? `Edit Site — ${form.site_name || ''}` : 'Create Site'}
        breadcrumbs={[
          { label: 'Dashboard', to: '/' },
          { label: 'Site Directory', to: '/sites' },
          { label: isEdit ? 'Edit Site' : 'Create Site' },
        ]}
        actions={
          <Link to="/sites">
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" /> Back to Site Directory
            </Button>
          </Link>
        }
      />

      {loading ? (
        <div className="rounded-xl border border-slate-200/80 bg-white">
          <LoadingScreen message="Loading site form..." />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* 1. Basic & Client Details */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700 border-b border-slate-100 pb-2">
              1. Basic &amp; Client Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormField label="Site Name" required>
                <Input
                  value={form.site_name}
                  onChange={(e) => setForm({ ...form, site_name: e.target.value })}
                  placeholder="e.g., Riverside Tower Phase 1"
                  required
                />
              </FormField>
              <FormField label="Site Code" required>
                <Input
                  value={form.site_code}
                  onChange={(e) => setForm({ ...form, site_code: e.target.value.toUpperCase() })}
                  placeholder="SITE-140"
                  required
                />
              </FormField>
              <FormField label="Client" required>
                <Select value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })} required>
                  <option value="">Select Client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.client_name} ({c.client_code})
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Project">
                <Select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>
                  <option value="">Select Project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.project_name}</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Site Type">
                <Select value={form.site_type_id} onChange={(e) => setForm({ ...form, site_type_id: e.target.value })}>
                  {siteTypes.map((st) => (
                    <option key={st.id} value={st.id}>{st.name}</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Initial Operational Status">
                <Select value={form.site_status_id} onChange={(e) => setForm({ ...form, site_status_id: e.target.value })}>
                  {siteStatuses.map((ss) => (
                    <option key={ss.id} value={ss.id}>{ss.name}</option>
                  ))}
                </Select>
              </FormField>
            </div>
          </div>

          {/* 2. Location & GPS Coordinates */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                2. Location &amp; GPS Coordinates
              </h2>
              <button
                type="button"
                onClick={handleAutoGps}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
              >
                <Navigation className="h-3.5 w-3.5" /> Auto-Sync Current GPS Location
              </button>
            </div>
            {gpsStatus && <p className="text-xs text-blue-600">{gpsStatus}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormField label="Address Line 1 (Street / Survey No)" className="lg:col-span-2">
                <Input
                  value={form.address_line1 || ''}
                  onChange={(e) => setForm({ ...form, address_line1: e.target.value })}
                  placeholder="Street address, survey no, plot no"
                />
              </FormField>
              <FormField label="Landmark">
                <Input
                  value={form.landmark || ''}
                  onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                  placeholder="Nearby junction or prominent landmark"
                />
              </FormField>
              <FormField label="City">
                <Input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" />
              </FormField>
              <FormField label="District / State">
                <Input value={form.state_name || ''} onChange={(e) => setForm({ ...form, state_name: e.target.value })} placeholder="State" />
              </FormField>
              <FormField label="Pincode">
                <Input value={form.postal_code || ''} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} placeholder="6-digit PIN" />
              </FormField>
              <FormField label="Geofence Radius (m)">
                <Input type="number" value={form.geofence_radius_m} onChange={(e) => setForm({ ...form, geofence_radius_m: e.target.value })} />
              </FormField>
              <FormField label="GPS Latitude">
                <Input value={form.latitude || ''} onChange={(e) => setForm({ ...form, latitude: e.target.value })} placeholder="e.g., 12.971600" />
              </FormField>
              <FormField label="GPS Longitude">
                <Input value={form.longitude || ''} onChange={(e) => setForm({ ...form, longitude: e.target.value })} placeholder="e.g., 77.594600" />
              </FormField>
            </div>
          </div>

          {/* 3. Contract & Schedule */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700 border-b border-slate-100 pb-2">
              3. Contract &amp; Schedule
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <FormField label="Contract / Package Value (₹)">
                <Input
                  type="number"
                  value={form.contract_value || ''}
                  onChange={(e) => setForm({ ...form, contract_value: e.target.value })}
                  placeholder="e.g., 15000000"
                />
              </FormField>
              <FormField label="Execution Progress (%)">
                <Input
                  type="number"
                  step="0.5"
                  max="100"
                  value={form.progress_percentage}
                  onChange={(e) => setForm({ ...form, progress_percentage: e.target.value })}
                />
              </FormField>
              <FormField label="Planned Start Date">
                <Input
                  type="date"
                  value={form.planned_start_date || ''}
                  onChange={(e) => setForm({ ...form, planned_start_date: e.target.value })}
                />
              </FormField>
              <FormField label="Expected Completion Date">
                <Input
                  type="date"
                  value={form.expected_end_date || ''}
                  onChange={(e) => setForm({ ...form, expected_end_date: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          {/* 4. Team & Field Incharge Allocation */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700 border-b border-slate-100 pb-2">
              4. Team &amp; Field Incharge Allocation
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormField label="Site Engineer (Field Incharge)" required>
                <Select
                  value={form.site_engineer_name || ''}
                  onChange={(e) => setForm({ ...form, site_engineer_name: e.target.value })}
                  required
                >
                  <option value="">Select Site Engineer</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Project Manager (Office Lead)">
                <Select
                  value={form.project_manager_name || ''}
                  onChange={(e) => setForm({ ...form, project_manager_name: e.target.value })}
                >
                  <option value="">Select Project Manager</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Supervisor / Foreman">
                <Select
                  value={form.supervisor_name || ''}
                  onChange={(e) => setForm({ ...form, supervisor_name: e.target.value })}
                >
                  <option value="">Select Supervisor</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Site Contact Person">
                <Input value={form.contact_name || ''} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
              </FormField>
              <FormField label="Site Contact Phone">
                <Input value={form.contact_phone || ''} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} placeholder="9876543210" />
              </FormField>
            </div>
          </div>

          {/* 5. Operational Notes & Safety Instructions */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700 border-b border-slate-100 pb-2">
              5. Operational Notes &amp; Safety Instructions
            </h2>
            <FormField label="Notes & Special Requirements">
              <Textarea
                value={form.notes || ''}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3}
                placeholder="Any access restrictions, gate entry rules, material delivery hours, safety protocols..."
              />
            </FormField>
          </div>

          {/* Sticky Bottom Bar */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <Button variant="secondary" onClick={() => navigate('/sites')} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : isEdit ? 'Save Site Changes' : 'Create Site'}
            </Button>
          </div>
        </form>
      )}
    </PageContainer>
  );
}
