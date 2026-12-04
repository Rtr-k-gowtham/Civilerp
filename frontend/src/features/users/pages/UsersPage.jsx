import React, { useEffect, useState, useMemo } from 'react';
import { Users, ShieldCheck, UserCheck, UserX, Plus, Pencil, KeyRound, Power, Trash2 } from 'lucide-react';
import { usersApi } from '../../../api/apiservice';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PageContainer, PageHeader, KpiCard, DataTableContainer, SearchField,
  Pagination, EntityEditModal, ConfirmDialog, Modal, Badge, Button, Select, Input, FormField,
} from '../../../components/ui';

const ROLE_LABELS = {
  superadmin: 'Super Admin',
  admin: 'Admin',
  project_manager: 'Project Manager',
  site_engineer: 'Site Engineer',
  supervisor: 'Supervisor',
};

const ALL_PERMS = [
  'projects.view',
  'project.view', 'project.create', 'project.update', 'project.delete', 'project.change_status',
  'site.view', 'site.create', 'site.update', 'site.delete',
  'subcontractors.view', 'subcontractors.manage',
  'report.view', 'users.manage',
].filter((v, i, a) => v !== 'projects.view' && a.indexOf(v) === i);

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [rolePresets, setRolePresets] = useState({});
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'site_engineer',
    permissions: [],
    is_active: true,
  });

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, uRes] = await Promise.all([
        usersApi.masters(),
        usersApi.list({ search, role: roleFilter }),
      ]);
      setRoles(mRes.data.roles || []);
      setRolePresets(mRes.data.role_presets || {});
      setUsers(uRes.data.users || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, roleFilter]);

  const kpis = useMemo(() => {
    const active = users.filter((u) => Number(u.is_active) === 1).length;
    const admins = users.filter((u) => ['superadmin', 'admin'].includes(u.role)).length;
    const inactive = users.filter((u) => Number(u.is_active) !== 1).length;
    return { total: users.length, active, admins, inactive };
  }, [users]);

  const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
  const paged = users.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setErrorMsg('');
    const defaultRole = 'site_engineer';
    setForm({
      name: '',
      email: '',
      password: '',
      role: defaultRole,
      permissions: rolePresets[defaultRole] || [],
      is_active: true,
    });
    setEditOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setErrorMsg('');
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      permissions: Array.isArray(u.permissions) ? u.permissions : [],
      is_active: Number(u.is_active) === 1,
    });
    setEditOpen(true);
  };

  const handleRoleChange = (nextRole) => {
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      permissions: rolePresets[nextRole] || prev.permissions,
    }));
  };

  const togglePerm = (perm) => {
    setForm((prev) => {
      const exists = prev.permissions.includes(perm);
      return {
        ...prev,
        permissions: exists ? prev.permissions.filter((p) => p !== perm) : [...prev.permissions, perm],
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      if (editing) {
        const { password: _unused, ...rest } = form;
        await usersApi.update(editing.id, rest);
      } else {
        await usersApi.create(form);
      }
      setEditOpen(false);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save user.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget || newPassword.length < 6) return;
    setResetting(true);
    try {
      await usersApi.resetPassword(resetTarget.id, newPassword);
      setResetTarget(null);
      setNewPassword('');
    } finally {
      setResetting(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader title="User Directory" />

      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 gap-2.5">
            <SearchField value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, email, role..." />
            <Select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}>
              <option value="">All Roles</option>
              {roles.map((r) => (
                <option key={r.code} value={r.code}>{r.label}</option>
              ))}
            </Select>
          </div>
          <Button variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Create User
          </Button>
        </div>
      </div>

      <DataTableContainer loading={loading} empty={paged.length === 0}>
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3 w-10">#</th>
              <th className="px-4 py-3">User Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 hidden md:table-cell">Permissions</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {paged.map((u, idx) => (
              <tr key={u.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-slate-400">{(page - 1) * pageSize + idx + 1}</td>
                <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <Badge variant={u.role === 'superadmin' ? 'info' : u.role === 'admin' ? 'warning' : 'neutral'}>
                    {ROLE_LABELS[u.role] || u.role}
                  </Badge>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-500">
                  {u.role === 'superadmin' ? 'Full Access' : `${(u.permissions || []).length} permissions`}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={Number(u.is_active) === 1 ? 'success' : 'danger'}>
                    {Number(u.is_active) === 1 ? 'ACTIVE' : 'INACTIVE'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => { setResetTarget(u); setNewPassword(''); }}
                      className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                      title="Reset Password"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => openEdit(u)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit User">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {Number(u.id) !== Number(currentUser?.id) && (
                      <>
                        <button
                          onClick={async () => { await usersApi.toggleStatus(u.id); await loadData(); }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                          title="Toggle Active"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => setDeleteTarget(u)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete User">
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

      {/* Create / Edit User Modal */}
      <EntityEditModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleSave}
        saving={saving}
        title={editing ? `Edit ${editing.name}` : 'Create New User'}
      >
        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Full Name" required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </FormField>
          <FormField label="Email Address" required>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </FormField>
          <FormField label="Role" required>
            <Select value={form.role} onChange={(e) => handleRoleChange(e.target.value)}>
              {roles.map((r) => (
                <option key={r.code} value={r.code}>{r.label}</option>
              ))}
            </Select>
          </FormField>
          {!editing && (
            <FormField label="Initial Password (min 6 chars)" required>
              <Input
                type="password"
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </FormField>
          )}
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Permissions</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {ALL_PERMS.map((perm) => (
                <label key={perm} className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.role === 'superadmin' || form.permissions.includes(perm)}
                    disabled={form.role === 'superadmin'}
                    onChange={() => togglePerm(perm)}
                    className="h-3.5 w-3.5 accent-blue-600"
                  />
                  <span className="truncate">{perm}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </EntityEditModal>

      {/* Reset Password Modal */}
      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.name || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-slate-500">
            Set a new password for <strong className="text-slate-800">{resetTarget?.email}</strong>.
          </p>
          <FormField label="New Password (min 6 characters)" required>
            <Input
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password..."
              required
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetTarget(null)} disabled={resetting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={resetting}>
              {resetting ? 'Updating...' : 'Reset Password'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await usersApi.remove(deleteTarget.id);
          setDeleteTarget(null);
          await loadData();
        }}
        message={`Soft-delete user "${deleteTarget?.name}" (${deleteTarget?.email})?`}
      />
    </PageContainer>
  );
}
