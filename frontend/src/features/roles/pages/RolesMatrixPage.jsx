import React, { useEffect, useState } from 'react';
import { ShieldCheck, Plus, Save, Trash2, Lock } from 'lucide-react';
import { rolesApi } from '../../../api/apiservice';
import {
  PageContainer, PageHeader, DataTableContainer, EntityEditModal,
  Badge, Button, Input, FormField,
} from '../../../components/ui';

export default function RolesMatrixPage() {
  const [roles, setRoles] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newRole, setNewRole] = useState({ role_label: '', description: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await rolesApi.list();
      setRoles(res.data.roles || []);
      setGroups(res.data.permission_groups || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const togglePermission = (roleCode, permKey) => {
    if (roleCode === 'superadmin') return;
    setRoles((prev) =>
      prev.map((r) => {
        if (r.role_code !== roleCode) return r;
        const has = r.permissions.includes(permKey);
        return {
          ...r,
          permissions: has
            ? r.permissions.filter((p) => p !== permKey)
            : [...r.permissions, permKey],
        };
      })
    );
  };

  const handleSaveMatrix = async () => {
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await rolesApi.saveMatrix(roles);
      setStatusMsg({ type: 'success', text: 'Roles & permissions matrix saved and synced to users.' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save matrix.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async () => {
    if (!newRole.role_label.trim()) return;
    setCreating(true);
    try {
      await rolesApi.create(newRole);
      setCreateOpen(false);
      setNewRole({ role_label: '', description: '' });
      await loadData();
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteRole = async (code) => {
    await rolesApi.remove(code);
    await loadData();
  };

  return (
    <PageContainer>
      <PageHeader
        title="Roles & Permissions Matrix"
        breadcrumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Roles & Permissions' }]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> New Role
            </Button>
            <Button variant="primary" onClick={handleSaveMatrix} disabled={saving || loading}>
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Matrix'}
            </Button>
          </div>
        }
      />

      {statusMsg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            statusMsg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <DataTableContainer loading={loading} empty={roles.length === 0}>
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold uppercase tracking-wider text-slate-500 min-w-[220px]">
                Module / Permission
              </th>
              {roles.map((r) => (
                <th key={r.role_code} className="px-4 py-3 text-center min-w-[130px]">
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-semibold text-slate-900">{r.role_label}</span>
                    <div className="flex items-center gap-1">
                      <Badge variant={r.role_code === 'superadmin' ? 'info' : 'neutral'}>
                        {r.role_code}
                      </Badge>
                      {Number(r.is_system) === 0 && (
                        <button
                          onClick={() => handleDeleteRole(r.role_code)}
                          title="Delete custom role"
                          className="rounded p-0.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {groups.map((grp) => (
              <React.Fragment key={grp.module}>
                <tr className="bg-slate-50/70">
                  <td colSpan={roles.length + 1} className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {grp.module}
                    </span>
                  </td>
                </tr>
                {grp.items.map((perm) => (
                  <tr key={perm.key} className="hover:bg-slate-50/60">
                    <td className="sticky left-0 bg-white px-4 py-2.5">
                      <p className="font-medium text-slate-800">{perm.label}</p>
                      <p className="font-mono text-[10px] text-slate-400">{perm.key}</p>
                    </td>
                    {roles.map((r) => {
                      const isSuper = r.role_code === 'superadmin';
                      const checked = isSuper || r.permissions.includes(perm.key);
                      return (
                        <td key={r.role_code} className="px-4 py-2.5 text-center">
                          <label className="inline-flex items-center justify-center cursor-pointer">
                            {isSuper ? (
                              <Lock className="h-3.5 w-3.5 text-blue-500" title="Super Admin has full access" />
                            ) : (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePermission(r.role_code, perm.key)}
                                className="h-4 w-4 rounded accent-blue-600 cursor-pointer"
                              />
                            )}
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </DataTableContainer>

      <EntityEditModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateRole}
        saving={creating}
        title="Create Custom Role"
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <FormField label="Role Name" required>
            <Input
              value={newRole.role_label}
              onChange={(e) => setNewRole({ ...newRole, role_label: e.target.value })}
              placeholder="e.g. QS Engineer"
              required
            />
          </FormField>
          <FormField label="Description">
            <Input
              value={newRole.description}
              onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
              placeholder="Optional role description"
            />
          </FormField>
        </div>
      </EntityEditModal>
    </PageContainer>
  );
}
