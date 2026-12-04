import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, ArrowRight, User } from 'lucide-react';
import { projectsApi } from '../../../api/apiservice';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PageContainer, PageHeader, DataTableContainer, SearchField,
  Pagination, EntityEditModal, ConfirmDialog, Badge, Button, Select, Input, Textarea, FormField, formatCompactINR,
} from '../../../components/ui';

const STATUS_LABELS = { 1: 'PLANNED', 2: 'ACTIVE', 3: 'ON HOLD', 4: 'COMPLETED' };

export default function ProjectsListPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('project.create');
  const canUpdate = hasPermission('project.update');
  const canDelete = hasPermission('project.delete');

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    project_name: '',
    client_name: '',
    project_type_name: 'Commercial',
    work_order_no: '',
    planned_start_date: '',
    expected_completion_date: '',
    contract_value: 0,
    approved_budget: 0,
    billing_method_name: 'Milestone Based',
    retention_percentage: 5,
    tax_percentage: 18,
    project_manager_name: '',
    site_engineer_name: '',
    project_status_id: 2,
    progress_percentage: 0,
    description: '',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await projectsApi.list({ search, status_id: statusFilter });
      setProjects(res.data.projects || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, statusFilter]);

  const filtered = useMemo(() => {
    if (!typeFilter) return projects;
    return projects.filter((p) => p.project_type_name === typeFilter);
  }, [projects, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setForm({
      project_name: '',
      client_name: '',
      project_type_name: 'Commercial',
      work_order_no: '',
      planned_start_date: '',
      expected_completion_date: '',
      contract_value: 50000000,
      approved_budget: 42000000,
      billing_method_name: 'Milestone Based',
      retention_percentage: 5,
      tax_percentage: 18,
      project_manager_name: '',
      site_engineer_name: '',
      project_status_id: 2,
      progress_percentage: 0,
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({ ...p });
    setModalOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        await projectsApi.update(editing.id, form);
      } else {
        await projectsApi.create(form);
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader title="Projects Directory" />

      {/* Unified Filter & Action Toolbar */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="grid flex-1 grid-cols-1 sm:grid-cols-3 gap-2.5">
            <SearchField
              value={search}
              onChange={(v) => { setSearch(v); setPage(1); }}
              placeholder="Search project name, code, client..."
            />
            <Select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
              <option value="">All Project Types</option>
              <option value="Commercial">Commercial</option>
              <option value="Residential">Residential</option>
              <option value="Infrastructure">Infrastructure</option>
              <option value="Industrial">Industrial</option>
            </Select>
            <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All Statuses</option>
              <option value="1">Planned</option>
              <option value="2">Active</option>
              <option value="3">On Hold</option>
              <option value="4">Completed</option>
            </Select>
          </div>
          {canCreate && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Create Project
            </Button>
          )}
        </div>
      </div>

      <DataTableContainer loading={loading} empty={paged.length === 0}>
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3 w-10">#</th>
              <th className="px-4 py-3">Project Code</th>
              <th className="px-4 py-3">Project Name</th>
              <th className="px-4 py-3 hidden md:table-cell">Client</th>
              <th className="px-4 py-3 hidden lg:table-cell">Manager</th>
              <th className="px-4 py-3 hidden lg:table-cell">Contract Value</th>
              <th className="px-4 py-3">Progress %</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {paged.map((p, idx) => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-slate-400">{(page - 1) * pageSize + idx + 1}</td>
                <td className="px-4 py-3 font-mono font-semibold text-blue-600 whitespace-nowrap">
                  <Link to={`/projects/${p.id}`} className="hover:underline">{p.project_code}</Link>
                </td>
                <td className="px-4 py-3 font-semibold text-slate-900">{p.project_name}</td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{p.client_name}</td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {p.project_manager_name || '—'}
                  </span>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell font-semibold text-slate-800">{formatCompactINR(p.contract_value)}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full bg-blue-600" style={{ width: `${Math.min(100, p.progress_percentage || 0)}%` }} />
                    </div>
                    <span className="font-semibold text-slate-700">{Math.round(p.progress_percentage || 0)}%</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={Number(p.project_status_id) === 2 ? 'success' : 'warning'}>
                    {STATUS_LABELS[p.project_status_id] || 'ACTIVE'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <Link to={`/projects/${p.id}`} className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50" title="Open">
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    {canUpdate && (
                      <button onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => setDeleteTarget(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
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
        title={editing ? `Edit ${editing.project_name}` : 'Create Project'}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Project Name" required className="sm:col-span-2">
            <Input value={form.project_name} onChange={(e) => setForm({ ...form, project_name: e.target.value })} required />
          </FormField>
          <FormField label="Client Name">
            <Input value={form.client_name || ''} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
          </FormField>
          <FormField label="Project Type">
            <Select value={form.project_type_name} onChange={(e) => setForm({ ...form, project_type_name: e.target.value })}>
              <option>Commercial</option>
              <option>Residential</option>
              <option>Infrastructure</option>
              <option>Industrial</option>
            </Select>
          </FormField>
          <FormField label="Contract Value (INR)">
            <Input type="number" value={form.contract_value} onChange={(e) => setForm({ ...form, contract_value: e.target.value })} />
          </FormField>
          <FormField label="Approved Budget (INR)">
            <Input type="number" value={form.approved_budget} onChange={(e) => setForm({ ...form, approved_budget: e.target.value })} />
          </FormField>
          <FormField label="Start Date">
            <Input type="date" value={form.planned_start_date || ''} onChange={(e) => setForm({ ...form, planned_start_date: e.target.value })} />
          </FormField>
          <FormField label="Expected Completion">
            <Input type="date" value={form.expected_completion_date || ''} onChange={(e) => setForm({ ...form, expected_completion_date: e.target.value })} />
          </FormField>
          <FormField label="Project Manager">
            <Input value={form.project_manager_name || ''} onChange={(e) => setForm({ ...form, project_manager_name: e.target.value })} />
          </FormField>
          <FormField label="Progress %">
            <Input type="number" step="0.5" max="100" value={form.progress_percentage} onChange={(e) => setForm({ ...form, progress_percentage: e.target.value })} />
          </FormField>
          <FormField label="Description" className="sm:col-span-2">
            <Textarea value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
          </FormField>
        </div>
      </EntityEditModal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await projectsApi.remove(deleteTarget.id);
          setDeleteTarget(null);
          await loadData();
        }}
        message={`Soft-delete project "${deleteTarget?.project_name}"?`}
      />
    </PageContainer>
  );
}
