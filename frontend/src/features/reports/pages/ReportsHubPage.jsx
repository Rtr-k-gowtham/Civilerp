import React, { useEffect, useState, useMemo } from 'react';
import { BarChart3, Printer, Download, IndianRupee, CheckCircle2, Users, Package } from 'lucide-react';
import { reportsApi, projectsApi } from '../../../api/apiservice';
import {
  PageContainer, PageHeader, KpiCard, DataTableContainer, SearchField,
  Pagination, Badge, Button, Select, Input, formatINR,
} from '../../../components/ui';

const REPORT_TABS = [
  { key: 'subcontracts', label: 'Subcontracts' },
  { key: 'daily-progress', label: 'Daily Site Reports' },
  { key: 'project-cost', label: 'Budget vs Actual' },
  { key: 'labour', label: 'Labour Cost' },
  { key: 'materials', label: 'Materials' },
  { key: 'expenses', label: 'Expenses' },
];

export default function ReportsHubPage({ initialTab = 'subcontracts' }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [projects, setProjects] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [projectId, setProjectId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    projectsApi.list().then((res) => setProjects(res.data.projects || []));
  }, []);

  useEffect(() => {
    setLoading(true);
    setPage(1);
    const params = { project_id: projectId, from_date: fromDate, to_date: toDate };
    const fetchers = {
      subcontracts: () => reportsApi.subcontracts(params),
      'daily-progress': () => reportsApi.dailyProgress(params),
      'project-cost': () => reportsApi.projectCost(params),
      labour: () => reportsApi.labour(params),
      materials: () => reportsApi.materials(params),
      expenses: () => reportsApi.expenses(params),
    };
    (fetchers[activeTab] || fetchers.subcontracts)()
      .then((res) => setRows(res.data.report || []))
      .finally(() => setLoading(false));
  }, [activeTab, projectId, fromDate, toDate]);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  }, [rows, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const exportCsv = () => {
    if (!filtered.length) return;
    const headers = Object.keys(filtered[0]);
    const csv = [
      headers.join(','),
      ...filtered.map((row) =>
        headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civildesk_${activeTab}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpiCards = useMemo(() => {
    if (activeTab === 'subcontracts') {
      const awarded = filtered.reduce((s, r) => s + Number(r.awarded_value || 0), 0);
      const certified = filtered.reduce((s, r) => s + Number(r.certified_value || 0), 0);
      const paid = filtered.reduce((s, r) => s + Number(r.paid_value || 0), 0);
      const balance = filtered.reduce((s, r) => s + Number(r.balance_payable || 0), 0);
      return [
        { label: 'Total Awarded', value: formatINR(awarded), status: 'info', icon: IndianRupee },
        { label: 'Certified Value', value: formatINR(certified), status: 'success', icon: CheckCircle2 },
        { label: 'Paid Value', value: formatINR(paid), status: 'neutral', icon: IndianRupee },
        { label: 'Balance Payable', value: formatINR(balance), status: 'warning', icon: IndianRupee },
      ];
    }
    if (activeTab === 'project-cost') {
      const budget = filtered.reduce((s, r) => s + Number(r.approved_budget || 0), 0);
      const actual = filtered.reduce((s, r) => s + Number(r.actual_cost || 0), 0);
      const variance = filtered.reduce((s, r) => s + Number(r.variance || 0), 0);
      return [
        { label: 'Projects', value: filtered.length, status: 'info', icon: BarChart3 },
        { label: 'Approved Budget', value: formatINR(budget), status: 'neutral', icon: IndianRupee },
        { label: 'Actual Cost', value: formatINR(actual), status: 'warning', icon: IndianRupee },
        { label: 'Budget Variance', value: formatINR(variance), status: variance >= 0 ? 'success' : 'danger', icon: CheckCircle2 },
      ];
    }
    if (activeTab === 'labour') {
      const heads = filtered.reduce((s, r) => s + Number(r.headcount || 0), 0);
      const cost = filtered.reduce((s, r) => s + Number(r.total_cost || 0), 0);
      return [
        { label: 'Attendance Entries', value: filtered.length, status: 'info', icon: Users },
        { label: 'Total Headcount', value: heads, status: 'success', icon: Users },
        { label: 'Total Labour Cost', value: formatINR(cost), status: 'warning', icon: IndianRupee },
        { label: 'Avg Cost / Head', value: heads ? formatINR(cost / heads) : '₹0', status: 'neutral', icon: IndianRupee },
      ];
    }
    return [
      { label: 'Total Records', value: filtered.length, status: 'info', icon: BarChart3 },
      { label: 'Active Filter', value: projectId ? 'Filtered' : 'All Projects', status: 'neutral', icon: Package },
      { label: 'Total Amount', value: formatINR(filtered.reduce((s, r) => s + Number(r.amount || r.consumed_value || 0), 0)), status: 'warning', icon: IndianRupee },
      { label: 'Export Ready', value: 'CSV / Print', status: 'success', icon: CheckCircle2 },
    ];
  }, [activeTab, filtered, projectId]);

  return (
    <PageContainer>
      <PageHeader
        title="Reports & Analytics"
        breadcrumbs={[{ label: 'Dashboard', to: '/' }, { label: 'Reports' }]}
        actions={
          <div className="no-print flex items-center gap-2">
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
            </Button>
            <Button variant="accent" onClick={exportCsv}>
              <Download className="h-4 w-4" /> Export Excel/CSV
            </Button>
          </div>
        }
      />

      {/* Report Type Tabs */}
      <div className="no-print flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {REPORT_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              activeTab === t.key ? 'bg-slate-900 text-amber-400' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Top KPI Ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((k, idx) => (
          <KpiCard key={idx} {...k} />
        ))}
      </div>

      {/* Filter Bar */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.project_name}</option>
          ))}
        </Select>
        <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" />
        <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} aria-label="To date" />
        <SearchField value={search} onChange={setSearch} placeholder="Filter rows..." />
      </div>

      {/* Normalized Data Table */}
      <DataTableContainer loading={loading} empty={paged.length === 0}>
        {activeTab === 'subcontracts' && (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">WO # / Contractor</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Awarded</th>
                <th className="px-4 py-3">Certified</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{r.contractor_name}</p>
                    <p className="font-mono text-xs text-slate-500">{r.wo_number} · {r.work_title}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.project_name}</td>
                  <td className="px-4 py-3">{formatINR(r.awarded_value)}</td>
                  <td className="px-4 py-3">{formatINR(r.certified_value)}</td>
                  <td className="px-4 py-3 text-emerald-700 font-medium">{formatINR(r.paid_value)}</td>
                  <td className="px-4 py-3 font-semibold text-amber-700">{formatINR(r.balance_payable)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full bg-amber-500" style={{ width: `${Math.min(100, r.progress_pct || 0)}%` }} />
                      </div>
                      <span className="text-xs font-semibold">{r.progress_pct}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'daily-progress' && (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Project / Site</th>
                <th className="px-4 py-3">Workforce</th>
                <th className="px-4 py-3">Work Summary</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{r.report_date}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{r.project_name}</p>
                    <p className="text-xs text-slate-500">{r.site_name}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold">{r.workforce_count}</td>
                  <td className="px-4 py-3 text-slate-700 max-w-md">{r.work_summary}</td>
                  <td className="px-4 py-3"><Badge variant="success">{r.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'project-cost' && (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Approved Budget</th>
                <th className="px-4 py-3">Subcontract</th>
                <th className="px-4 py-3">Labour</th>
                <th className="px-4 py-3">Actual Cost</th>
                <th className="px-4 py-3">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold">{r.project_name}</td>
                  <td className="px-4 py-3">{formatINR(r.approved_budget)}</td>
                  <td className="px-4 py-3">{formatINR(r.subcontract_cost)}</td>
                  <td className="px-4 py-3">{formatINR(r.labour_cost)}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(r.actual_cost)}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">{formatINR(r.variance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'labour' && (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Project / Site</th>
                <th className="px-4 py-3">Trade</th>
                <th className="px-4 py-3">Headcount</th>
                <th className="px-4 py-3">Wage</th>
                <th className="px-4 py-3">Total Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">{r.attendance_date}</td>
                  <td className="px-4 py-3">{r.project_name} · {r.site_name}</td>
                  <td className="px-4 py-3 font-medium">{r.trade_name}</td>
                  <td className="px-4 py-3">{r.headcount}</td>
                  <td className="px-4 py-3">{formatINR(r.daily_wage)}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(r.total_cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'materials' && (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Consumed</th>
                <th className="px-4 py-3">Closing</th>
                <th className="px-4 py-3">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">{r.log_date}</td>
                  <td className="px-4 py-3 font-semibold">{r.material_name} ({r.unit})</td>
                  <td className="px-4 py-3">{r.project_name}</td>
                  <td className="px-4 py-3">{r.consumed_qty}</td>
                  <td className="px-4 py-3">{r.closing_qty}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(r.consumed_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'expenses' && (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Bill #</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Category / Vendor</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-xs">{r.bill_no}</td>
                  <td className="px-4 py-3">{r.bill_date}</td>
                  <td className="px-4 py-3">{r.project_name}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.vendor_name}</p>
                    <p className="text-xs text-slate-500">{r.category}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold">{formatINR(r.amount)}</td>
                  <td className="px-4 py-3"><Badge variant={r.status === 'PAID' ? 'success' : 'warning'}>{r.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DataTableContainer>

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
    </PageContainer>
  );
}
