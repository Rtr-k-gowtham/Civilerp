import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Power, User } from 'lucide-react';
import { clientsApi } from '../../../api/apiservice';
import {
  PageContainer, PageHeader, DataTableContainer, SearchField,
  Pagination, EntityEditModal, ConfirmDialog, Badge, Button, Select, Input, Textarea, FormField,
} from '../../../components/ui';

const EMPTY_CLIENT = {
  client_name: '',
  company_name: '',
  contact_person: '',
  phone: '',
  email: '',
  gstin: '',
  pan: '',
  address_line1: '',
  city: '',
  state_name: '',
  postal_code: '',
  status_id: 1,
  notes: '',
};

export default function ClientsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_CLIENT);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await clientsApi.list({ search, status_id: statusFilter });
      setClients(res.data.clients || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(clients.length / pageSize));
  const paged = clients.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_CLIENT);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({ ...EMPTY_CLIENT, ...c });
    setModalOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        await clientsApi.update(editing.id, form);
      } else {
        await clientsApi.create(form);
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader title="Client Directory" />

      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 gap-2.5">
            <SearchField value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search client name, code, phone, city..." />
            <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All Statuses</option>
              <option value="1">Active</option>
              <option value="2">Inactive</option>
            </Select>
          </div>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Create Client
          </Button>
        </div>
      </div>

      <DataTableContainer loading={loading} empty={paged.length === 0}>
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3 w-10">#</th>
              <th className="px-4 py-3">Client Code</th>
              <th className="px-4 py-3">Client Name</th>
              <th className="px-4 py-3 hidden md:table-cell">Contact Person</th>
              <th className="px-4 py-3 hidden lg:table-cell">Phone / City</th>
              <th className="px-4 py-3 hidden lg:table-cell">GSTIN</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {paged.map((c, idx) => (
              <tr key={c.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-slate-400">{(page - 1) * pageSize + idx + 1}</td>
                <td className="px-4 py-3 font-mono font-semibold text-blue-600 whitespace-nowrap">{c.client_code}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{c.client_name}</p>
                  {c.company_name && <p className="text-[11px] text-slate-400">{c.company_name}</p>}
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {c.contact_person || '—'}
                  </span>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">
                  {c.phone || '—'} {c.city ? `· ${c.city}` : ''}
                </td>
                <td className="px-4 py-3 hidden lg:table-cell font-mono text-[11px] text-slate-500">{c.gstin || '—'}</td>
                <td className="px-4 py-3">
                  <Badge variant={Number(c.status_id) === 1 ? 'success' : 'neutral'}>
                    {Number(c.status_id) === 1 ? 'ACTIVE' : 'INACTIVE'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={async () => { await clientsApi.toggleStatus(c.id); await loadData(); }}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      title="Toggle Status"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => openEdit(c)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => setDeleteTarget(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableContainer>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      <EntityEditModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
        saving={saving}
        title={editing ? `Edit ${editing.client_name}` : 'Create Client'}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Client Name" required>
            <Input value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} placeholder="e.g., Alaguraja" required />
          </FormField>
          <FormField label="Company / Organization">
            <Input value={form.company_name || ''} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
          </FormField>
          <FormField label="Contact Person">
            <Input value={form.contact_person || ''} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
          </FormField>
          <FormField label="Phone">
            <Input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </FormField>
          <FormField label="Email">
            <Input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </FormField>
          <FormField label="GSTIN">
            <Input value={form.gstin || ''} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} />
          </FormField>
          <FormField label="Address Line 1" className="sm:col-span-2">
            <Input value={form.address_line1 || ''} onChange={(e) => setForm({ ...form, address_line1: e.target.value })} />
          </FormField>
          <FormField label="City">
            <Input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </FormField>
          <FormField label="State">
            <Input value={form.state_name || ''} onChange={(e) => setForm({ ...form, state_name: e.target.value })} />
          </FormField>
          <FormField label="Pincode">
            <Input value={form.postal_code || ''} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} />
          </FormField>
          <FormField label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </FormField>
        </div>
      </EntityEditModal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await clientsApi.remove(deleteTarget.id);
          setDeleteTarget(null);
          await loadData();
        }}
        message={`Soft-delete client "${deleteTarget?.client_name}"?`}
      />
    </PageContainer>
  );
}
