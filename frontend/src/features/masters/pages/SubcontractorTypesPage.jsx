import React, { useEffect, useState } from 'react';
import { Layers, Plus, Pencil, Trash2, ListChecks, ArrowUp, ArrowDown } from 'lucide-react';
import { subcontractorTypesApi, subcontractsApi } from '../../../api/apiservice';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PageContainer, PageHeader, KpiCard, DataTableContainer, SearchField,
  EntityEditModal, ConfirmDialog, Modal, Badge, Button, Select, Input, FormField, formatINR,
} from '../../../components/ui';

export default function SubcontractorTypesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('subcontractors.manage');

  const [types, setTypes] = useState([]);
  const [units, setUnits] = useState(['Nos', 'Day', 'Shift', 'Hours', 'Sq.ft', 'Cu.m', 'Rft', 'Trip', 'Kg', 'Ton', 'Ls']);
  const [classifications, setClassifications] = useState(['manpower', 'equipment', 'expense', 'others']);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Level 1 modal
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState({ contractor_type_code: '', contractor_type_name: '', sort_order: 0, is_active: true });
  const [savingType, setSavingType] = useState(false);

  // Level 2 template modal
  const [selectedType, setSelectedType] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  // Level 2 sub-modal (Add/Edit Template Item)
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({
    item_description: '',
    classification: 'manpower',
    unit: 'Day',
    default_rate: 0,
    maistry_scope: false,
  });
  const [savingItem, setSavingItem] = useState(false);

  const [deleteTypeTarget, setDeleteTypeTarget] = useState(null);

  const loadTypes = async () => {
    setLoading(true);
    try {
      const [mRes, tRes] = await Promise.all([subcontractsApi.masters(), subcontractorTypesApi.list()]);
      setTypes(tRes.data.types || []);
      if (mRes.data.units) setUnits(mRes.data.units);
      if (mRes.data.classifications) setClassifications(mRes.data.classifications);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTypes();
  }, []);

  const filtered = types.filter((t) => {
    const q = search.toLowerCase();
    return t.contractor_type_name.toLowerCase().includes(q) || t.contractor_type_code.toLowerCase().includes(q);
  });

  const openCreateType = () => {
    setEditingType(null);
    setTypeForm({ contractor_type_code: '', contractor_type_name: '', sort_order: types.length + 1, is_active: true });
    setTypeModalOpen(true);
  };

  const openEditType = (t) => {
    setEditingType(t);
    setTypeForm({
      contractor_type_code: t.contractor_type_code,
      contractor_type_name: t.contractor_type_name,
      sort_order: t.sort_order,
      is_active: Number(t.is_active) === 1,
    });
    setTypeModalOpen(true);
  };

  const saveType = async () => {
    setSavingType(true);
    try {
      if (editingType) {
        await subcontractorTypesApi.update(editingType.id, typeForm);
      } else {
        await subcontractorTypesApi.create(typeForm);
      }
      setTypeModalOpen(false);
      await loadTypes();
    } finally {
      setSavingType(false);
    }
  };

  const openTemplates = async (t) => {
    setSelectedType(t);
    setLoadingTemplates(true);
    try {
      const res = await subcontractorTypesApi.templates.list(t.id);
      setTemplates(res.data.templates || []);
    } finally {
      setLoadingTemplates(false);
    }
  };

  const openCreateItem = () => {
    setEditingItem(null);
    setItemForm({ item_description: '', classification: 'manpower', unit: 'Day', default_rate: 850, maistry_scope: true });
    setItemModalOpen(true);
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setItemForm({
      item_description: item.item_description,
      classification: item.classification,
      unit: item.unit,
      default_rate: item.default_rate,
      maistry_scope: Number(item.maistry_scope) === 1,
    });
    setItemModalOpen(true);
  };

  const saveItem = async () => {
    if (!selectedType) return;
    setSavingItem(true);
    try {
      if (editingItem) {
        await subcontractorTypesApi.templates.update(selectedType.id, editingItem.id, itemForm);
      } else {
        await subcontractorTypesApi.templates.create(selectedType.id, itemForm);
      }
      setItemModalOpen(false);
      await openTemplates(selectedType);
      await loadTypes();
    } finally {
      setSavingItem(false);
    }
  };

  const deleteItem = async (itemId) => {
    if (!selectedType) return;
    await subcontractorTypesApi.templates.remove(selectedType.id, itemId);
    await openTemplates(selectedType);
    await loadTypes();
  };

  const moveItem = async (index, dir) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= templates.length) return;
    const next = [...templates];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    setTemplates(next);
    await subcontractorTypesApi.reorderTemplates(
      selectedType.id,
      next.map((i) => i.id)
    );
  };

  return (
    <PageContainer>
      <PageHeader title="Contractor Trade Master" />

      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <SearchField value={search} onChange={setSearch} placeholder="Search trade code or name..." className="flex-1" />
          {canManage && (
            <Button variant="primary" onClick={openCreateType}>
              <Plus className="h-4 w-4" /> Create Trade Type
            </Button>
          )}
        </div>
      </div>

      <DataTableContainer loading={loading} empty={filtered.length === 0}>
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3 w-10">#</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Trade Name</th>
              <th className="px-4 py-3">Rate Templates</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.map((t, idx) => (
              <tr key={t.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-slate-400">{idx + 1}</td>
                <td className="px-4 py-3 font-mono font-semibold text-blue-600">{t.contractor_type_code}</td>
                <td className="px-4 py-3 font-semibold text-slate-900">{t.contractor_type_name}</td>
                <td className="px-4 py-3">
                  <Button size="sm" variant="secondary" onClick={() => openTemplates(t)}>
                    <ListChecks className="h-3.5 w-3.5 text-blue-600" />
                    Manage Templates ({t.template_count || 0})
                  </Button>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={Number(t.is_active) === 1 ? 'success' : 'neutral'}>
                    {Number(t.is_active) === 1 ? 'ACTIVE' : 'INACTIVE'}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {canManage && (
                    <div className="inline-flex items-center gap-1">
                      <button onClick={() => openEditType(t)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => setDeleteTypeTarget(t)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableContainer>

      {/* Level 1: Create/Edit Trade Type */}
      <EntityEditModal
        isOpen={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        onSubmit={saveType}
        saving={savingType}
        title={editingType ? 'Edit Trade Type' : 'Add Trade Type'}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Trade Code (auto if blank)">
            <Input
              value={typeForm.contractor_type_code}
              onChange={(e) => setTypeForm({ ...typeForm, contractor_type_code: e.target.value.toUpperCase() })}
              placeholder="e.g. SUB-MAIS"
            />
          </FormField>
          <FormField label="Sort Order">
            <Input
              type="number"
              value={typeForm.sort_order}
              onChange={(e) => setTypeForm({ ...typeForm, sort_order: e.target.value })}
            />
          </FormField>
          <FormField label="Trade Name" required className="sm:col-span-2">
            <Input
              value={typeForm.contractor_type_name}
              onChange={(e) => setTypeForm({ ...typeForm, contractor_type_name: e.target.value })}
              required
            />
          </FormField>
        </div>
      </EntityEditModal>

      {/* Level 2: Rate Template Items Modal */}
      <Modal
        isOpen={Boolean(selectedType)}
        onClose={() => setSelectedType(null)}
        title={`Rate Card Templates — ${selectedType?.contractor_type_name || ''}`}
        maxWidth="max-w-4xl"
      >
        <div className="mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-slate-500">Ordered items pre-populate Daily Wage Registers & Weekly Slips.</p>
          {canManage && (
            <Button size="sm" variant="accent" onClick={openCreateItem}>
              <Plus className="h-3.5 w-3.5" /> Add Template Item
            </Button>
          )}
        </div>

        <DataTableContainer loading={loadingTemplates} empty={templates.length === 0} emptyText="No rate template items yet.">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Description</th>
                <th className="px-3 py-2.5">Class</th>
                <th className="px-3 py-2.5">Unit</th>
                <th className="px-3 py-2.5">Default Rate</th>
                <th className="px-3 py-2.5">Maistry Scope</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {templates.map((item, idx) => (
                <tr key={item.id}>
                  <td className="px-3 py-2.5 text-xs text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900">{item.item_description}</td>
                  <td className="px-3 py-2.5 capitalize">
                    <Badge variant="info">{item.classification}</Badge>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{item.unit}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{formatINR(item.default_rate)}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant={Number(item.maistry_scope) === 1 ? 'success' : 'neutral'}>
                      {Number(item.maistry_scope) === 1 ? 'Yes' : 'No'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {canManage && (
                      <div className="inline-flex items-center gap-0.5">
                        <Button size="sm" variant="ghost" onClick={() => moveItem(idx, -1)} disabled={idx === 0}>
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => moveItem(idx, 1)} disabled={idx === templates.length - 1}>
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => openEditItem(item)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteItem(item.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableContainer>
      </Modal>

      {/* Level 2 Sub-Modal: Add/Edit Template Item */}
      <EntityEditModal
        isOpen={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        onSubmit={saveItem}
        saving={savingItem}
        title={editingItem ? 'Edit Template Item' : 'Add Template Item'}
        maxWidth="max-w-lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Item Description" required className="sm:col-span-2">
            <Input
              value={itemForm.item_description}
              onChange={(e) => setItemForm({ ...itemForm, item_description: e.target.value })}
              required
            />
          </FormField>
          <FormField label="Classification">
            <Select value={itemForm.classification} onChange={(e) => setItemForm({ ...itemForm, classification: e.target.value })}>
              {classifications.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Unit">
            <Select value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}>
              {units.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Default Rate (INR)">
            <Input
              type="number"
              step="0.5"
              value={itemForm.default_rate}
              onChange={(e) => setItemForm({ ...itemForm, default_rate: e.target.value })}
            />
          </FormField>
          <FormField label="Maistry Commission Scope">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm">
              <input
                type="checkbox"
                checked={itemForm.maistry_scope}
                onChange={(e) => setItemForm({ ...itemForm, maistry_scope: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
              Include in Maistry Scope
            </label>
          </FormField>
        </div>
      </EntityEditModal>

      <ConfirmDialog
        isOpen={Boolean(deleteTypeTarget)}
        onClose={() => setDeleteTypeTarget(null)}
        onConfirm={async () => {
          await subcontractorTypesApi.remove(deleteTypeTarget.id);
          setDeleteTypeTarget(null);
          await loadTypes();
        }}
        message={`Delete trade type "${deleteTypeTarget?.contractor_type_name}"?`}
      />
    </PageContainer>
  );
}
