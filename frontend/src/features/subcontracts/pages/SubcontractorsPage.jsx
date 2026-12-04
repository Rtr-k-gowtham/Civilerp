import React, { useEffect, useState } from 'react';
import { Plus, Eye, Pencil, Trash2, Power, FileCheck, User } from 'lucide-react';
import { subcontractsApi, subcontractorTypesApi } from '../../../api/apiservice';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PageContainer, PageHeader, DataTableContainer, SearchField,
  Pagination, EntityEditModal, ConfirmDialog, Modal, Badge, Button, Select, Input, Textarea, FormField,
} from '../../../components/ui';

const EMPTY_FORM = {
  contractor_name: '',
  entity_category: 'Firm',
  contractor_type_id: '',
  contact_person: '',
  phone: '',
  alternate_phone: '',
  email: '',
  gstin: '',
  pan: '',
  address_line1: '',
  city: '',
  state_name: '',
  postal_code: '',
  bank_name: '',
  bank_account_name: '',
  bank_account_no: '',
  bank_ifsc: '',
  default_retention_percent: 5,
  default_tds_percent: 2,
  payment_terms_days: 15,
  status_id: 1,
  notes: '',
};

export default function SubcontractorsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('subcontractors.manage');

  const [contractors, setContractors] = useState([]);
  const [types, setTypes] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [quickTradeName, setQuickTradeName] = useState('');
  const [showQuickTrade, setShowQuickTrade] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [docForm, setDocForm] = useState({ doc_type: 'GST Certificate', doc_number: '', file_name: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, cRes] = await Promise.all([
        subcontractsApi.masters(),
        subcontractsApi.contractors.list({ search, contractor_type_id: typeFilter, status: statusFilter }),
      ]);
      setTypes(mRes.data.contractor_types || []);
      setStatuses(mRes.data.statuses || []);
      setContractors(cRes.data.contractors || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(contractors.length / pageSize));
  const paged = contractors.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, contractor_type_id: types[0]?.id || '' });
    setEditOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({ ...EMPTY_FORM, ...row });
    setEditOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        await subcontractsApi.contractors.update(editing.id, form);
      } else {
        await subcontractsApi.contractors.create(form);
      }
      setEditOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row) => {
    await subcontractsApi.contractors.toggleStatus(row.id);
    await loadData();
  };

  const openDetail = async (row) => {
    const res = await subcontractsApi.contractors.get(row.id);
    setDetailData(res.data);
    setDetailOpen(true);
  };

  const handleAddDoc = async (e) => {
    e.preventDefault();
    if (!detailData?.contractor?.id || !docForm.file_name) return;
    await subcontractsApi.contractors.addDocument(detailData.contractor.id, docForm);
    setDocForm({ doc_type: 'GST Certificate', doc_number: '', file_name: '' });
    const res = await subcontractsApi.contractors.get(detailData.contractor.id);
    setDetailData(res.data);
  };

  const handleVerifyDoc = async (docId) => {
    await subcontractsApi.contractors.verifyDocument(detailData.contractor.id, docId);
    const res = await subcontractsApi.contractors.get(detailData.contractor.id);
    setDetailData(res.data);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await subcontractsApi.contractors.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  const statusBadge = (statusId, label) => {
    if (Number(statusId) === 1) return <Badge variant="success">{label || 'Active'}</Badge>;
    if (Number(statusId) === 3) return <Badge variant="danger">{label || 'Blacklisted'}</Badge>;
    return <Badge variant="warning">{label || 'Inactive'}</Badge>;
  };

  return (
    <PageContainer>
      <PageHeader title="Subcontractor Directory" />

      {/* Unified Filter & Action Toolbar */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="grid flex-1 grid-cols-1 sm:grid-cols-3 gap-2.5">
            <SearchField value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, code, phone, city..." />
            <Select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
              <option value="">All Trade Types</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>{t.contractor_type_name}</option>
              ))}
            </Select>
            <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.status_name}</option>
              ))}
            </Select>
          </div>
          {canManage && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Create Contractor
            </Button>
          )}
        </div>
      </div>

      <DataTableContainer loading={loading} empty={paged.length === 0} emptyText="No subcontractors match your filters.">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3 w-10">#</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Contractor Name</th>
              <th className="px-4 py-3">Category / Trade</th>
              <th className="px-4 py-3 hidden md:table-cell">Contact</th>
              <th className="px-4 py-3 hidden lg:table-cell">GSTIN / PAN</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {paged.map((row, idx) => (
              <tr key={row.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-slate-400">{(page - 1) * pageSize + idx + 1}</td>
                <td className="px-4 py-3 font-mono font-semibold text-blue-600 whitespace-nowrap">{row.contractor_code}</td>
                <td className="px-4 py-3 font-semibold text-slate-900">{row.contractor_name}</td>
                <td className="px-4 py-3">
                  <Badge variant={row.entity_category === 'Firm' ? 'info' : 'neutral'}>{row.entity_category}</Badge>
                  <span className="ml-1.5 text-slate-600">{row.contractor_type_name}</span>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {row.phone}
                  </span>
                  <span className="ml-2 text-slate-400">{row.city || ''}</span>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell font-mono text-[11px] text-slate-500">
                  {row.gstin || row.pan || '—'}
                </td>
                <td className="px-4 py-3">{statusBadge(row.status_id, row.status_name)}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button onClick={() => openDetail(row)} className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50" title="View & KYC">
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    {canManage && (
                      <>
                        <button onClick={() => handleToggleStatus(row)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Toggle Status">
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => openEdit(row)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => setDeleteTarget(row)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableContainer>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      {/* Create / Edit Modal */}
      <EntityEditModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleSave}
        saving={saving}
        title={editing ? `Edit ${editing.contractor_name}` : 'Add Subcontractor'}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Entity Category" required>
            <Select value={form.entity_category} onChange={(e) => setForm({ ...form, entity_category: e.target.value })}>
              <option value="Firm">Firm / Company</option>
              <option value="Individual">Individual / Maistry</option>
            </Select>
          </FormField>
          <FormField label="Trade Type" required>
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Select
                  value={form.contractor_type_id}
                  onChange={(e) => setForm({ ...form, contractor_type_id: e.target.value })}
                  required
                >
                  <option value="">Select Trade</option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>{t.contractor_type_name}</option>
                  ))}
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowQuickTrade((v) => !v)}
                  title="Quick Add Trade Type"
                  className="shrink-0 h-10"
                >
                  + Trade
                </Button>
              </div>
              {showQuickTrade && (
                <div className="flex items-center gap-1.5">
                  <Input
                    value={quickTradeName}
                    onChange={(e) => setQuickTradeName(e.target.value)}
                    placeholder="New trade name..."
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={async () => {
                      if (!quickTradeName.trim()) return;
                      const res = await subcontractorTypesApi.create({ contractor_type_name: quickTradeName.trim(), is_active: true });
                      const newType = res.data.type;
                      setTypes((prev) => [...prev, newType]);
                      setForm((prev) => ({ ...prev, contractor_type_id: newType.id }));
                      setQuickTradeName('');
                      setShowQuickTrade(false);
                    }}
                  >
                    Add
                  </Button>
                </div>
              )}
            </div>
          </FormField>
          <FormField label="Contractor / Firm Name" required className="sm:col-span-2">
            <Input value={form.contractor_name} onChange={(e) => setForm({ ...form, contractor_name: e.target.value })} required />
          </FormField>
          <FormField label="Contact Person">
            <Input value={form.contact_person || ''} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
          </FormField>
          <FormField label="Phone Number" required>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </FormField>
          <FormField label="Email">
            <Input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </FormField>
          <FormField label="City">
            <Input value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </FormField>
          {form.entity_category === 'Firm' && (
            <FormField label="GSTIN">
              <Input value={form.gstin || ''} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} />
            </FormField>
          )}
          <FormField label="PAN">
            <Input value={form.pan || ''} onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })} />
          </FormField>
          <FormField label="Bank Name">
            <Input value={form.bank_name || ''} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} />
          </FormField>
          <FormField label="Account Number">
            <Input value={form.bank_account_no || ''} onChange={(e) => setForm({ ...form, bank_account_no: e.target.value })} />
          </FormField>
          <FormField label="IFSC Code">
            <Input value={form.bank_ifsc || ''} onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value.toUpperCase() })} />
          </FormField>
          <FormField label="Retention %">
            <Input type="number" step="0.5" value={form.default_retention_percent} onChange={(e) => setForm({ ...form, default_retention_percent: e.target.value })} />
          </FormField>
          <FormField label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </FormField>
        </div>
      </EntityEditModal>

      {/* Detail + KYC Documents Modal */}
      <Modal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData?.contractor?.contractor_name || 'Subcontractor Details'}
      >
        {detailData && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3.5">
              <div><span className="text-xs text-slate-500">Code</span><p className="font-mono font-semibold">{detailData.contractor.contractor_code}</p></div>
              <div><span className="text-xs text-slate-500">Trade</span><p className="font-medium">{detailData.contractor.contractor_type_name}</p></div>
              <div><span className="text-xs text-slate-500">Phone</span><p className="font-medium">{detailData.contractor.phone}</p></div>
              <div><span className="text-xs text-slate-500">GSTIN</span><p className="font-mono">{detailData.contractor.gstin || 'N/A'}</p></div>
              <div><span className="text-xs text-slate-500">Bank</span><p>{detailData.contractor.bank_name || 'N/A'}</p></div>
              <div><span className="text-xs text-slate-500">A/C & IFSC</span><p className="font-mono text-xs">{detailData.contractor.bank_account_no || '—'} / {detailData.contractor.bank_ifsc || '—'}</p></div>
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-slate-900">KYC & Compliance Documents</h3>
              <div className="space-y-2">
                {(detailData.documents || []).map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5">
                    <div>
                      <p className="font-medium text-slate-800">{doc.doc_type} — <span className="font-mono text-xs">{doc.file_name}</span></p>
                      <p className="text-xs text-slate-500">{doc.doc_number || 'No Ref #'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={doc.verification_status === 'VERIFIED' ? 'success' : 'warning'}>
                        {doc.verification_status}
                      </Badge>
                      {canManage && doc.verification_status !== 'VERIFIED' && (
                        <Button size="sm" variant="secondary" onClick={() => handleVerifyDoc(doc.id)}>
                          <FileCheck className="h-3.5 w-3.5" /> Verify
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {canManage && (
                <form onSubmit={handleAddDoc} className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Select value={docForm.doc_type} onChange={(e) => setDocForm({ ...docForm, doc_type: e.target.value })}>
                    <option>GST Certificate</option>
                    <option>PAN Card</option>
                    <option>Cancelled Cheque</option>
                    <option>Labour License</option>
                  </Select>
                  <Input placeholder="File name (e.g. kyc.pdf)" value={docForm.file_name} onChange={(e) => setDocForm({ ...docForm, file_name: e.target.value })} required />
                  <Button type="submit" variant="primary">+ Upload Doc</Button>
                </form>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Are you sure you want to delete "${deleteTarget?.contractor_name}"? This soft-deletes the record.`}
      />
    </PageContainer>
  );
}
