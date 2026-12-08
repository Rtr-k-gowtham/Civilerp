import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, IndianRupee, CheckCircle2 } from 'lucide-react';
import { workOrdersApi, subcontractorTypesApi } from '../../../api/apiservice';
import {
  PageContainer, PageHeader, DataTableContainer, SearchField,
  Pagination, EntityEditModal, ConfirmDialog, Modal, Badge, Button, Select, Input, FormField, LoadingScreen, formatCompactINR, formatINR,
} from '../../../components/ui';

export default function WorkOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [masters, setMasters] = useState({ projects: [], sites: [], contractors: [], trades: [] });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    project_id: '',
    site_id: '',
    subcontractor_id: '',
    trade_type_id: '',
    work_title: '',
    awarded_value: 0,
    retention_percent: 5,
    tds_percent: 2,
    items: [],
  });

  const [certTarget, setCertTarget] = useState(null);
  const [certForm, setCertForm] = useState({ certify_amount: 0, pay_amount: 0 });
  const [certSaving, setCertSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, oRes] = await Promise.all([
        workOrdersApi.masters(),
        workOrdersApi.list({ search, project_id: projectFilter }),
      ]);
      setMasters(mRes.data);
      setOrders(oRes.data.work_orders || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, projectFilter]);

  const totalPages = Math.max(1, Math.ceil(orders.length / pageSize));
  const paged = orders.slice((page - 1) * pageSize, page * pageSize);

  const loadTradeItems = async (tradeId) => {
    if (!tradeId) return;
    const res = await subcontractorTypesApi.templates.list(tradeId);
    const tpls = res.data.templates || [];
    setForm((prev) => ({
      ...prev,
      items: tpls.map((t) => ({
        item_description: t.item_description,
        unit: t.unit,
        qty: 1,
        rate: Number(t.default_rate || 0),
      })),
    }));
  };

  const openCreate = () => {
    setEditing(null);
    const firstProj = masters.projects?.[0]?.id || '';
    const firstSub = masters.contractors?.[0];
    setForm({
      project_id: firstProj,
      site_id: '',
      subcontractor_id: firstSub?.id || '',
      trade_type_id: firstSub?.contractor_type_id || '',
      work_title: '',
      awarded_value: 0,
      retention_percent: firstSub?.default_retention_percent ?? 5,
      tds_percent: firstSub?.default_tds_percent ?? 2,
      items: [],
    });
    if (firstSub?.contractor_type_id) {
      loadTradeItems(firstSub.contractor_type_id);
    }
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      ...row,
      site_id: row.site_id || '',
      trade_type_id: row.trade_type_id || '',
      items: row.items || [],
    });
    setModalOpen(true);
  };

  const handleSubcontractorChange = (subId) => {
    const sub = masters.contractors.find((c) => String(c.id) === String(subId));
    setForm((prev) => ({
      ...prev,
      subcontractor_id: subId,
      trade_type_id: sub?.contractor_type_id || prev.trade_type_id,
      retention_percent: sub?.default_retention_percent ?? prev.retention_percent,
      tds_percent: sub?.default_tds_percent ?? prev.tds_percent,
    }));
    if (sub?.contractor_type_id) {
      loadTradeItems(sub.contractor_type_id);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        await workOrdersApi.update(editing.id, form);
      } else {
        await workOrdersApi.create(form);
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleCertify = async (e) => {
    e.preventDefault();
    if (!certTarget) return;
    setCertSaving(true);
    try {
      await workOrdersApi.certify(certTarget.id, certForm);
      setCertTarget(null);
      await loadData();
    } finally {
      setCertSaving(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader title="Work Orders & Work Breakdown" />

      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 gap-2.5">
            <SearchField value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search WO #, title, contractor..." />
            <Select value={projectFilter} onChange={(e) => { setProjectFilter(e.target.value); setPage(1); }}>
              <option value="">All Projects</option>
              {masters.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.project_name}</option>
              ))}
            </Select>
          </div>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Create Work Order
          </Button>
        </div>
      </div>

      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white">
            <LoadingScreen compact message="Loading work orders..." />
          </div>
        ) : paged.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-10 text-center text-xs text-slate-500">No work orders found.</div>
        ) : (
          paged.map((w) => (
            <div key={w.id} className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-semibold text-blue-600">{w.wo_number}</span>
                  <h3 className="text-sm font-semibold text-slate-900">{w.work_title}</h3>
                  <p className="text-[11px] text-slate-500">{w.contractor_name} · {w.contractor_type_name}</p>
                </div>
                <Badge variant="success">{w.status}</Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-[11px]">
                <div><span className="text-slate-400 block">Awarded</span><strong>{formatCompactINR(w.awarded_value)}</strong></div>
                <div><span className="text-slate-400 block">Certified</span><strong>{formatCompactINR(w.certified_value)}</strong></div>
                <div><span className="text-slate-400 block">Balance</span><strong className="text-blue-600">{formatCompactINR(w.balance_payable)}</strong></div>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                <button
                  onClick={() => { setCertTarget(w); setCertForm({ certify_amount: 0, pay_amount: 0 }); }}
                  className="text-xs font-semibold text-blue-600"
                >
                  + Certify / Pay
                </button>
                <div className="flex items-center gap-1">
                  <button onClick={() => openEdit(w)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><Pencil className="h-3.5 w-3.5" /></button>
                  <button onClick={() => setDeleteTarget(w)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block">
        <DataTableContainer loading={loading} empty={paged.length === 0}>
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 w-10">#</th>
                <th className="px-4 py-3">WO #</th>
                <th className="px-4 py-3">Work Title / Project</th>
                <th className="px-4 py-3">Contractor &amp; Trade</th>
                <th className="px-4 py-3">Awarded</th>
                <th className="px-4 py-3">Certified</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {paged.map((w, idx) => (
                <tr key={w.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-slate-400">{(page - 1) * pageSize + idx + 1}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-blue-600 whitespace-nowrap">{w.wo_number}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{w.work_title}</p>
                    <p className="text-[11px] text-slate-400">{w.project_name}{w.site_name ? ` · ${w.site_name}` : ''}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{w.contractor_name}</p>
                    <Badge variant="info">{w.contractor_type_name || 'Trade'}</Badge>
                  </td>
                  <td className="px-4 py-3 font-semibold">{formatCompactINR(w.awarded_value)}</td>
                  <td className="px-4 py-3">{formatCompactINR(w.certified_value)}</td>
                  <td className="px-4 py-3 font-semibold text-blue-600">{formatCompactINR(w.balance_payable)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-blue-600" style={{ width: `${Math.min(100, w.progress_pct || 0)}%` }} />
                      </div>
                      <span className="font-semibold">{Math.round(w.progress_pct || 0)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => { setCertTarget(w); setCertForm({ certify_amount: 0, pay_amount: 0 }); }}
                        className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                        title="Certify RA Bill / Payment"
                      >
                        <IndianRupee className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => openEdit(w)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => setDeleteTarget(w)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableContainer>
      </div>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {/* Create / Edit Work Order Modal */}
      <EntityEditModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
        saving={saving}
        maxWidth="max-w-3xl"
        title={editing ? `Edit ${editing.wo_number}` : 'Create Work Order'}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Project" required>
              <Select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} required>
                <option value="">Select Project</option>
                {masters.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.project_name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Site">
              <Select value={form.site_id} onChange={(e) => setForm({ ...form, site_id: e.target.value })}>
                <option value="">All Sites / General</option>
                {masters.sites
                  .filter((s) => !form.project_id || String(s.project_id) === String(form.project_id))
                  .map((s) => (
                    <option key={s.id} value={s.id}>{s.site_name}</option>
                  ))}
              </Select>
            </FormField>
            <FormField label="Subcontractor" required>
              <Select value={form.subcontractor_id} onChange={(e) => handleSubcontractorChange(e.target.value)} required>
                <option value="">Select Subcontractor</option>
                {masters.contractors.map((c) => (
                  <option key={c.id} value={c.id}>{c.contractor_name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Contractor Trade Master">
              <Select
                value={form.trade_type_id}
                onChange={(e) => {
                  setForm({ ...form, trade_type_id: e.target.value });
                  loadTradeItems(e.target.value);
                }}
              >
                <option value="">Select Trade</option>
                {masters.trades.map((t) => (
                  <option key={t.id} value={t.id}>{t.contractor_type_name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Work Title" required className="sm:col-span-2">
              <Input
                value={form.work_title}
                onChange={(e) => setForm({ ...form, work_title: e.target.value })}
                placeholder="e.g., Tower A Blockwork & Plastering"
                required
              />
            </FormField>
            <FormField label="Awarded Value (₹)" required>
              <Input type="number" value={form.awarded_value} onChange={(e) => setForm({ ...form, awarded_value: e.target.value })} required />
            </FormField>
            <div className="grid grid-cols-2 gap-2">
              <FormField label="Retention %">
                <Input type="number" step="0.5" value={form.retention_percent} onChange={(e) => setForm({ ...form, retention_percent: e.target.value })} />
              </FormField>
              <FormField label="TDS %">
                <Input type="number" step="0.5" value={form.tds_percent} onChange={(e) => setForm({ ...form, tds_percent: e.target.value })} />
              </FormField>
            </div>
          </div>

          {form.items?.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">Work Breakdown Items (from Trade Master)</span>
                <span className="text-slate-500">{form.items.length} items</span>
              </div>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                {form.items.map((it, i) => (
                  <div key={i} className="flex items-center justify-between py-1.5">
                    <span>{it.item_description} ({it.unit})</span>
                    <span className="font-semibold">{formatINR(it.rate)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </EntityEditModal>

      {/* Certify RA Bill / Payment Modal */}
      <Modal
        isOpen={Boolean(certTarget)}
        onClose={() => setCertTarget(null)}
        title={`Certify RA Bill / Pay — ${certTarget?.wo_number || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCertify} className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
            <p><span className="text-slate-500">Contractor:</span> <strong>{certTarget?.contractor_name}</strong></p>
            <p><span className="text-slate-500">Awarded:</span> {formatINR(certTarget?.awarded_value)}</p>
            <p><span className="text-slate-500">Already Certified:</span> {formatINR(certTarget?.certified_value)}</p>
          </div>
          <FormField label="Add Certified Bill Amount (₹)">
            <Input type="number" min="0" value={certForm.certify_amount} onChange={(e) => setCertForm({ ...certForm, certify_amount: e.target.value })} />
          </FormField>
          <FormField label="Record Payment Amount (₹)">
            <Input type="number" min="0" value={certForm.pay_amount} onChange={(e) => setCertForm({ ...certForm, pay_amount: e.target.value })} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCertTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={certSaving}>
              <CheckCircle2 className="h-4 w-4" />
              {certSaving ? 'Saving...' : 'Record Entry'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await workOrdersApi.remove(deleteTarget.id);
          setDeleteTarget(null);
          await loadData();
        }}
        message={`Soft-delete work order "${deleteTarget?.wo_number}"?`}
      />
    </PageContainer>
  );
}
