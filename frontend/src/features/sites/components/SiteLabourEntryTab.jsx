import React, { useEffect, useState, useMemo } from 'react';
import {
  FileText, HardHat, CheckCircle2, Search, Plus, Trash2, Save, Users, Wrench, Receipt, Sparkles, Eye,
} from 'lucide-react';
import { subcontractsApi, subcontractorTypesApi, sitesApi } from '../../../api/apiservice';
import { Badge, Button, Input, Select, Modal, LoadingScreen, formatINR } from '../../../components/ui';

const TYPE_STYLE = {
  manpower: { label: 'Manpower', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: Users },
  equipment: { label: 'Equipment', cls: 'bg-violet-50 text-violet-700 border-violet-200', icon: Wrench },
  expense: { label: 'Expense', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: Receipt },
  others: { label: 'Others', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: FileText },
};

export default function SiteLabourEntryTab({ siteId }) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [contractors, setContractors] = useState([]);
  const [selectedSubId, setSelectedSubId] = useState('');
  const [logDate, setLogDate] = useState(todayIso);

  const [items, setItems] = useState([]);
  const [itemSearch, setItemSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all'); // 'all' | 'manpower' | 'equipment' | 'expense'
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [savedEntries, setSavedEntries] = useState([]);
  const [viewEntry, setViewEntry] = useState(null);

  const [showAddEquipment, setShowAddEquipment] = useState(false);
  const [customItem, setCustomItem] = useState({
    item_description: '',
    classification: 'equipment',
    unit: 'Shift',
    rate: 1500,
    qty: 1,
  });

  const loadEntries = async () => {
    const res = await sitesApi.labourEntries.list(siteId);
    setSavedEntries(res.data.entries || []);
  };

  useEffect(() => {
    Promise.all([subcontractsApi.contractors.list({ status: 1 }), sitesApi.labourEntries.list(siteId)]).then(
      ([cRes, eRes]) => {
        const list = cRes.data.contractors || [];
        setContractors(list);
        setSavedEntries(eRes.data.entries || []);
        if (list.length > 0) {
          setSelectedSubId(String(list[0].id));
        }
      }
    );
  }, [siteId]);

  const selectedContractor = useMemo(
    () => contractors.find((c) => String(c.id) === String(selectedSubId)) || null,
    [contractors, selectedSubId]
  );

  // Auto-load trade template items whenever subcontractor or logDate changes
  useEffect(() => {
    if (!selectedContractor) {
      setItems([]);
      return;
    }

    // Check if an entry already exists for this subcontractor + date
    const existing = savedEntries.find(
      (e) => String(e.subcontractor_id) === String(selectedContractor.id) && e.log_date === logDate
    );
    if (existing && Array.isArray(existing.items) && existing.items.length > 0) {
      setItems(existing.items);
      return;
    }

    setLoadingTemplates(true);
    subcontractorTypesApi.templates
      .list(selectedContractor.contractor_type_id)
      .then((res) => {
        const tpls = res.data.templates || [];
        setItems(
          tpls.map((t) => ({
            id: `tpl-${t.id}`,
            item_description: t.item_description,
            classification: t.classification || 'manpower',
            unit: t.unit || 'Day',
            qty: '',
            rate: Number(t.default_rate || 0),
            remarks: '',
          }))
        );
      })
      .finally(() => setLoadingTemplates(false));
  }, [selectedContractor, logDate, savedEntries]);

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (classFilter !== 'all' && it.classification !== classFilter) return false;
      if (itemSearch.trim() && !it.item_description.toLowerCase().includes(itemSearch.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [items, classFilter, itemSearch]);

  const updateItem = (id, field, value) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customItem.item_description.trim()) return;
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        item_description: customItem.item_description.trim(),
        classification: customItem.classification,
        unit: customItem.unit,
        qty: Number(customItem.qty || 1),
        rate: Number(customItem.rate || 0),
        remarks: '',
      },
    ]);
    setCustomItem({ item_description: '', classification: 'equipment', unit: 'Shift', rate: 1500, qty: 1 });
    setShowAddEquipment(false);
  };

  const filledCount = items.filter((it) => Number(it.qty || 0) > 0).length;
  const grandTotal = items.reduce((sum, it) => sum + Number(it.qty || 0) * Number(it.rate || 0), 0);

  const handleSaveEntry = async () => {
    if (!selectedSubId) return;
    setSaving(true);
    setSaveMsg('');
    try {
      await sitesApi.labourEntries.save(siteId, {
        subcontractor_id: Number(selectedSubId),
        log_date: logDate,
        items,
      });
      await loadEntries();
      setSaveMsg('Daily labour entry saved successfully.');
    } catch (err) {
      setSaveMsg(err.message || 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Main New Daily Entry Card */}
      <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">New Daily Entry</h2>
              <p className="text-[11px] text-slate-500">
                Select subcontractor &amp; date to auto-load trade items (1 log per subcontractor per day)
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
            <Sparkles className="h-3 w-3" /> {items.length} items loaded
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Subcontractor & Log Date Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <label className="font-semibold uppercase tracking-wider text-slate-600">
                  Subcontractor <span className="text-rose-500">*</span>
                </label>
                <span className="text-emerald-600 font-medium">
                  {contractors.length} of {contractors.length} available today
                </span>
              </div>
              <div className="relative flex items-center">
                <HardHat className="pointer-events-none absolute left-3 h-4 w-4 text-emerald-600" />
                <Select
                  value={selectedSubId}
                  onChange={(e) => { setSelectedSubId(e.target.value); setSaveMsg(''); }}
                  className="pl-9 font-medium"
                >
                  {contractors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.contractor_name} — {c.contractor_type_name}
                    </option>
                  ))}
                </Select>
              </div>
              {selectedContractor && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Trade: <strong>{selectedContractor.contractor_type_name}</strong> · {items.length} trade items auto-loaded
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Log Date <span className="text-rose-500">*</span>
              </label>
              <Input type="date" value={logDate} onChange={(e) => { setLogDate(e.target.value); setSaveMsg(''); }} />
              {logDate === todayIso && (
                <p className="text-[11px] font-medium text-emerald-600">• Today&apos;s Date</p>
              )}
            </div>
          </div>

          {/* Filter & Add Equipment Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Filter loaded items (e.g. Mason, Mixer)..."
                className="pl-8 h-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all', label: 'All' },
                { key: 'manpower', label: 'Manpower' },
                { key: 'equipment', label: 'Equipment' },
                { key: 'expense', label: 'Expenses' },
              ].map((pill) => (
                <button
                  key={pill.key}
                  onClick={() => setClassFilter(pill.key)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    classFilter === pill.key
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowAddEquipment((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" /> Add Equipment Used
              </button>
            </div>
          </div>

          {showAddEquipment && (
            <form
              onSubmit={handleAddCustom}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3"
            >
              <Input
                placeholder="Item description (e.g. JCB, Tea)"
                value={customItem.item_description}
                onChange={(e) => setCustomItem({ ...customItem, item_description: e.target.value })}
                className="sm:col-span-2 h-9 text-xs"
                required
              />
              <Select
                value={customItem.classification}
                onChange={(e) => setCustomItem({ ...customItem, classification: e.target.value })}
                className="h-9 text-xs"
              >
                <option value="equipment">Equipment</option>
                <option value="manpower">Manpower</option>
                <option value="expense">Expense</option>
                <option value="others">Others</option>
              </Select>
              <Input
                type="number"
                placeholder="Rate"
                value={customItem.rate}
                onChange={(e) => setCustomItem({ ...customItem, rate: e.target.value })}
                className="h-9 text-xs"
              />
              <Button type="submit" size="sm" variant="primary">Add Row</Button>
            </form>
          )}

          {/* Mobile Card Entry View (< md) */}
          <div className="md:hidden space-y-2.5">
            {loadingTemplates ? (
              <LoadingScreen compact message="Loading trade template items..." />
            ) : filteredItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No items match this filter.</div>
            ) : (
              filteredItems.map((it, idx) => {
                const st = TYPE_STYLE[it.classification] || TYPE_STYLE.others;
                const Icon = st.icon;
                const amount = Number(it.qty || 0) * Number(it.rate || 0);
                return (
                  <div key={it.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-slate-400">#{idx + 1}</span>
                          <span className="text-xs font-semibold text-slate-900">{it.item_description}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.cls}`}>
                            <Icon className="h-3 w-3" />
                            {st.label}
                          </span>
                          <span className="text-[11px] text-slate-500">Unit: {it.unit}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(it.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Qty</label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          placeholder="0"
                          value={it.qty === 0 || it.qty === '0' ? '' : (it.qty ?? '')}
                          onChange={(e) => updateItem(it.id, 'qty', e.target.value)}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-900 placeholder:text-slate-300 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Rate (₹)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={it.rate}
                          onChange={(e) => updateItem(it.id, 'rate', e.target.value)}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Amount</label>
                        <div className="flex h-9 items-center justify-end rounded-lg bg-blue-50/70 px-2 text-xs font-bold text-blue-700">
                          {formatINR(amount)}
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={it.remarks || ''}
                      onChange={(e) => updateItem(it.id, 'remarks', e.target.value)}
                      placeholder="Remarks (optional)..."
                      className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Editable Line-Item Table (>= md) */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 w-8">#</th>
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Unit</th>
                  <th className="px-3 py-2.5 w-24">Qty</th>
                  <th className="px-3 py-2.5 w-28">Rate (Rs)</th>
                  <th className="px-3 py-2.5 text-right">Amount (Rs)</th>
                  <th className="px-3 py-2.5">Remarks</th>
                  <th className="px-3 py-2.5 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loadingTemplates ? (
                  <tr>
                    <td colSpan={9}>
                      <LoadingScreen compact message="Loading trade template items..." />
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">No items match this filter.</td>
                  </tr>
                ) : (
                  filteredItems.map((it, idx) => {
                    const st = TYPE_STYLE[it.classification] || TYPE_STYLE.others;
                    const Icon = st.icon;
                    const amount = Number(it.qty || 0) * Number(it.rate || 0);
                    return (
                      <tr key={it.id} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2.5 text-slate-400">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">{it.item_description}</td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.cls}`}>
                            <Icon className="h-3 w-3" />
                            {st.label}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{it.unit}</td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            placeholder="0"
                            value={it.qty === 0 || it.qty === '0' ? '' : (it.qty ?? '')}
                            onChange={(e) => updateItem(it.id, 'qty', e.target.value)}
                            className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-right text-xs font-semibold text-slate-900 placeholder:text-slate-300 focus:border-blue-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={it.rate}
                            onChange={(e) => updateItem(it.id, 'rate', e.target.value)}
                            className="h-8 w-24 rounded-lg border border-slate-200 px-2 text-right text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                          {formatINR(amount)}
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            value={it.remarks || ''}
                            onChange={(e) => updateItem(it.id, 'remarks', e.target.value)}
                            placeholder="—"
                            className="h-8 w-28 rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeItem(it.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Remove row"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Grand Total Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 border border-slate-200/70">
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Grand Total ({filledCount} Items Filled)
              </span>
              <span className="text-lg font-bold text-blue-600">{formatINR(grandTotal)}</span>
            </div>
            <div className="flex items-center gap-3">
              {saveMsg && <span className="text-xs font-medium text-emerald-700">{saveMsg}</span>}
              <Button variant="primary" onClick={handleSaveEntry} disabled={saving || !selectedSubId}>
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Daily Entry'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Daily Labour Logs History */}
      {savedEntries.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Saved Daily Subcontractor Entries ({savedEntries.length})
          </h3>

          {/* Mobile Card List (< md) */}
          <div className="md:hidden space-y-2.5">
            {savedEntries.map((entry) => (
              <div key={entry.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500">{entry.log_date}</p>
                    <p className="truncate text-xs font-semibold text-slate-900">{entry.contractor_name}</p>
                  </div>
                  <Badge variant="info">{entry.contractor_type_name}</Badge>
                </div>
                <div className="flex items-center justify-between text-xs border-t border-slate-200/60 pt-2">
                  <span className="text-slate-500">{entry.filled_items_count} items filled</span>
                  <strong className="text-sm text-blue-600">{formatINR(entry.total_amount)}</strong>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => setViewEntry(entry)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-50 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    <Eye className="h-3.5 w-3.5" /> View Details
                  </button>
                  <button
                    onClick={async () => {
                      await sitesApi.labourEntries.remove(siteId, entry.id);
                      await loadEntries();
                    }}
                    className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-[10px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Subcontractor</th>
                  <th className="px-3 py-2">Trade</th>
                  <th className="px-3 py-2">Items Filled</th>
                  <th className="px-3 py-2 text-right">Total Amount</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savedEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 font-medium">{entry.log_date}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{entry.contractor_name}</td>
                    <td className="px-3 py-2.5"><Badge variant="info">{entry.contractor_type_name}</Badge></td>
                    <td className="px-3 py-2.5">{entry.filled_items_count} items</td>
                    <td className="px-3 py-2.5 text-right font-bold text-slate-900">{formatINR(entry.total_amount)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setViewEntry(entry)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                          title="View Details"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        <button
                          onClick={async () => {
                            await sitesApi.labourEntries.remove(siteId, entry.id);
                            await loadEntries();
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View Saved Entry Modal */}
      <Modal
        isOpen={Boolean(viewEntry)}
        onClose={() => setViewEntry(null)}
        title={`Daily Labour Entry — ${viewEntry?.contractor_name || ''}`}
        maxWidth="max-w-3xl"
      >
        {viewEntry && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 p-3.5">
              <div>
                <span className="text-slate-400 block">Date</span>
                <strong className="text-slate-900">{viewEntry.log_date}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Trade</span>
                <strong className="text-slate-900">{viewEntry.contractor_type_name || '—'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Items Filled</span>
                <strong className="text-slate-900">{viewEntry.filled_items_count}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Grand Total</span>
                <strong className="text-blue-600 text-sm">{formatINR(viewEntry.total_amount)}</strong>
              </div>
            </div>

            {/* Mobile Itemized Cards (< md) */}
            <div className="md:hidden space-y-2">
              {(viewEntry.items || []).map((it, idx) => {
                const amount = Number(it.qty || 0) * Number(it.rate || 0);
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border border-slate-200 p-2.5 space-y-1 ${
                      Number(it.qty || 0) > 0 ? 'bg-white' : 'bg-slate-50/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{idx + 1}. {it.item_description}</span>
                      <span className="font-bold text-blue-600">{formatINR(amount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="capitalize">{it.classification} · {it.unit}</span>
                      <span>Qty: <strong>{it.qty || 0}</strong> × {formatINR(it.rate)}</span>
                    </div>
                    {it.remarks && <p className="text-[11px] text-slate-500">Note: {it.remarks}</p>}
                  </div>
                );
              })}
            </div>

            {/* Desktop Itemized Table (>= md) */}
            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-left text-[10px] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                    <th className="px-3 py-2">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {(viewEntry.items || []).map((it, idx) => {
                    const amount = Number(it.qty || 0) * Number(it.rate || 0);
                    return (
                      <tr key={idx} className={Number(it.qty || 0) > 0 ? '' : 'opacity-50'}>
                        <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                        <td className="px-3 py-2 font-semibold text-slate-900">{it.item_description}</td>
                        <td className="px-3 py-2 capitalize">{it.classification}</td>
                        <td className="px-3 py-2 text-slate-500">{it.unit}</td>
                        <td className="px-3 py-2 text-right font-semibold">{it.qty}</td>
                        <td className="px-3 py-2 text-right">{formatINR(it.rate)}</td>
                        <td className="px-3 py-2 text-right font-semibold text-slate-900">{formatINR(amount)}</td>
                        <td className="px-3 py-2 text-slate-500">{it.remarks || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setSelectedSubId(String(viewEntry.subcontractor_id));
                  setLogDate(viewEntry.log_date);
                  setViewEntry(null);
                }}
              >
                Load into Form
              </Button>
              <Button variant="primary" onClick={() => setViewEntry(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
