import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { List, Map as MapIcon, Plus, ExternalLink, Pencil, Trash2, ArrowRight, User } from 'lucide-react';
import { sitesApi } from '../../../api/apiservice';
import { useAuth } from '../../../contexts/AuthContext';
import {
  PageContainer, PageHeader, DataTableContainer, SearchField,
  Pagination, ConfirmDialog, Badge, Button, Select, Input, LoadingScreen,
} from '../../../components/ui';

const STATUS_NAMES = { 1: 'PLANNED', 2: 'ACTIVE', 3: 'ON HOLD', 4: 'COMPLETED' };

export default function SitesListPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const canCreate = hasPermission('site.create');
  const canUpdate = hasPermission('site.update');
  const canDelete = hasPermission('site.delete');

  const [sites, setSites] = useState([]);
  const [projects, setProjects] = useState([]);
  const [mapLocations, setMapLocations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState('list');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [engineerFilter, setEngineerFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, sRes, mapRes] = await Promise.all([
        sitesApi.formMasters(),
        sitesApi.list({ search, project_id: projectFilter, status_id: statusFilter }),
        sitesApi.mapLocations(),
      ]);
      setProjects(mRes.data.projects || []);
      setSites(sRes.data.sites || []);
      setMapLocations(mapRes.data.locations || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, projectFilter, statusFilter]);

  const engineers = useMemo(() => {
    return [...new Set(sites.map((s) => s.site_engineer_name).filter(Boolean))];
  }, [sites]);

  const filtered = useMemo(() => {
    return sites.filter((s) => {
      if (engineerFilter && s.site_engineer_name !== engineerFilter) return false;
      if (fromDate && s.planned_start_date && s.planned_start_date < fromDate) return false;
      if (toDate && s.planned_start_date && s.planned_start_date > toDate) return false;
      return true;
    });
  }, [sites, engineerFilter, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditing(null);
    setGpsStatus('');
    const todayIso = new Date().toISOString().slice(0, 10);
    const nextCode = `SITE-${Math.floor(100 + Math.random() * 900)}`;
    setForm({
      project_id: projects[0]?.id || '',
      client_id: clients[0]?.id || '',
      client_name: clients[0]?.client_name || '',
      site_code: nextCode,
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
      planned_start_date: todayIso,
      expected_end_date: '',
      site_engineer_name: '',
      project_manager_name: '',
      supervisor_name: '',
      contact_name: '',
      contact_phone: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setGpsStatus('');
    setForm({
      ...row,
      client_id: row.client_id || '',
      client_name: row.client_name || '',
      contract_value: row.contract_value || '',
      project_manager_name: row.project_manager_name || '',
    });
    setModalOpen(true);
  };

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
      () => setGpsStatus('Unable to access GPS. Please enter manually.')
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const selectedClient = clients.find((c) => String(c.id) === String(form.client_id));
      const payload = {
        ...form,
        client_name: selectedClient ? selectedClient.client_name : form.client_name,
      };
      if (editing) {
        await sitesApi.update(editing.id, payload);
      } else {
        await sitesApi.create(payload);
      }
      setModalOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer>
      <PageHeader title="Site Directory" />

      {/* Unified Filter & Action Toolbar */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <SearchField
              value={search}
              onChange={(v) => { setSearch(v); setPage(1); }}
              placeholder="Search site name, code, city..."
            />
            <Select value={projectFilter} onChange={(e) => { setProjectFilter(e.target.value); setPage(1); }}>
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.project_name}</option>
              ))}
            </Select>
            <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All Statuses</option>
              <option value="1">Planned</option>
              <option value="2">Active</option>
              <option value="3">On Hold</option>
              <option value="4">Completed</option>
            </Select>
            <Select value={engineerFilter} onChange={(e) => { setEngineerFilter(e.target.value); setPage(1); }}>
              <option value="">All Engineers</option>
              {engineers.map((eng) => (
                <option key={eng} value={eng}>{eng}</option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'list' ? 'bg-white text-blue-600 shadow-2xs font-semibold' : 'text-slate-500'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List View
              </button>
              <button
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'map' ? 'bg-white text-blue-600 shadow-2xs font-semibold' : 'text-slate-500'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" /> Map View
              </button>
            </div>
            {canCreate && (
              <Button variant="primary" onClick={() => navigate('/sites/new')}>
                <Plus className="h-4 w-4" /> Create Site
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-36 h-8 text-xs" />
          <span>to</span>
          <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-36 h-8 text-xs" />
        </div>
      </div>

      {viewMode === 'map' ? (
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-3">
          <h3 className="text-xs font-semibold text-slate-900">GPS Geofence Site Locations ({mapLocations.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {mapLocations.map((loc) => (
              <div key={loc.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-blue-600">{loc.site_code}</span>
                    <h4 className="text-sm font-semibold text-slate-900">{loc.site_name}</h4>
                    <p className="text-xs text-slate-500">{loc.project_name} · {loc.city}, {loc.state_name}</p>
                  </div>
                  <Badge variant="info">{loc.geofence_radius_m}m Fence</Badge>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px]">
                  <span className="font-mono text-slate-500">
                    {Number(loc.latitude).toFixed(4)}, {Number(loc.longitude).toFixed(4)}
                  </span>
                  <div className="flex items-center gap-3">
                    <a
                      href={`https://maps.google.com/?q=${loc.latitude},${loc.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                    >
                      Open Map <ExternalLink className="h-3 w-3" />
                    </a>
                    <Link to={`/sites/${loc.id}/overview`} className="font-semibold text-blue-600 hover:underline">
                      Dashboard →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="md:hidden space-y-2.5">
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white">
                <LoadingScreen compact message="Loading sites..." />
              </div>
            ) : paged.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white py-10 text-center text-xs text-slate-500">No sites found.</div>
            ) : (
              paged.map((row) => (
                <div key={row.id} className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-blue-600">{row.site_code}</span>
                      <Link to={`/sites/${row.id}/overview`} className="block truncate text-sm font-semibold text-slate-900">
                        {row.site_name}
                      </Link>
                      <p className="truncate text-[11px] text-slate-500">{row.client_name || row.project_name}</p>
                    </div>
                    <Badge variant={Number(row.site_status_id) === 2 ? 'success' : 'warning'}>
                      {STATUS_NAMES[row.site_status_id] || 'ACTIVE'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3 w-3" /> {row.site_engineer_name || 'Unassigned'}
                    </span>
                    <span className="font-semibold text-slate-800">{Math.round(row.progress_percentage || 0)}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-blue-600" style={{ width: `${Math.min(100, row.progress_percentage || 0)}%` }} />
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                    <Link to={`/sites/${row.id}/overview`} className="text-xs font-semibold text-blue-600">
                      Open Dashboard →
                    </Link>
                    <div className="flex items-center gap-1">
                      {canUpdate && (
                        <button onClick={() => navigate(`/sites/${row.id}/edit`)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button onClick={() => setDeleteTarget(row)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block">
            <DataTableContainer loading={loading} empty={paged.length === 0}>
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50/80 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 w-10">#</th>
                  <th className="px-4 py-3">Site Code</th>
                  <th className="px-4 py-3">Site Name</th>
                  <th className="px-4 py-3 hidden md:table-cell">Client / Project</th>
                  <th className="px-4 py-3 hidden lg:table-cell">Site Engineer</th>
                  <th className="px-4 py-3 hidden lg:table-cell">Start Date</th>
                  <th className="px-4 py-3 hidden xl:table-cell">Expected Completion</th>
                  <th className="px-4 py-3">Progress %</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paged.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-slate-400">{(page - 1) * pageSize + idx + 1}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-blue-600 whitespace-nowrap">
                      <Link to={`/sites/${row.id}/overview`} className="hover:underline">{row.site_code}</Link>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.site_name}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-slate-600">{row.client_name || row.project_name}</td>
                    <td className="px-4 py-3 hidden lg:table-cell text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        {row.site_engineer_name || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-slate-500 whitespace-nowrap">{row.planned_start_date || '—'}</td>
                    <td className="px-4 py-3 hidden xl:table-cell text-slate-500 whitespace-nowrap">{row.expected_end_date || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full bg-blue-600" style={{ width: `${Math.min(100, row.progress_percentage || 0)}%` }} />
                        </div>
                        <span className="font-semibold text-slate-700">{Math.round(row.progress_percentage || 0)}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={Number(row.site_status_id) === 2 ? 'success' : 'warning'}>
                        {STATUS_NAMES[row.site_status_id] || 'ACTIVE'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link to={`/sites/${row.id}/overview`} className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50" title="Open Site Dashboard">
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        {canUpdate && (
                          <button onClick={() => navigate(`/sites/${row.id}/edit`)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button onClick={() => setDeleteTarget(row)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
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
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await sitesApi.remove(deleteTarget.id);
          setDeleteTarget(null);
          await loadData();
        }}
        message={`Soft-delete site "${deleteTarget?.site_name}"?`}
      />
    </PageContainer>
  );
}
