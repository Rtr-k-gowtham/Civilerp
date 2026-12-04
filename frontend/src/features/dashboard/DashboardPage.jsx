import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { projectsApi, sitesApi, subcontractsApi, reportsApi } from '../../api/apiservice';
import { formatCompactINR } from '../../components/ui';

const WEEKS = [
  { id: 0, month: 'NOV', range: '10 — 16', bar: 'bg-blue-500' },
  { id: 1, month: 'NOV', range: '17 — 23', bar: 'bg-indigo-500' },
  { id: 2, month: 'NOV', range: '24 — 30', bar: 'bg-sky-500' },
  { id: 3, month: 'DEC', range: '01 — 07', bar: 'bg-blue-600' },
  { id: 4, month: 'DEC', range: '08 — 14', bar: 'bg-emerald-500' },
  { id: 5, month: 'DEC', range: '15 — 21', bar: 'bg-amber-500' },
  { id: 6, month: 'DEC', range: '22 — 28', bar: 'bg-violet-500' },
  { id: 7, month: 'JAN', range: '29 — 04', bar: 'bg-cyan-500' },
];

const DAILY_BARS = [
  { day: 'Mon', vals: [14, 15, 11, 10, 9, 11, 13, 10] },
  { day: 'Tue', vals: [15, 11, 8, 5, 6, 7, 7, 9] },
  { day: 'Wed', vals: [10, 12, 14, 16, 15, 18, 15, 13] },
  { day: 'Thu', vals: [14, 15, 13, 12, 11, 10, 11, 10] },
  { day: 'Fri', vals: [13, 12, 11, 13, 0, 0, 0, 0] },
  { day: 'Sat', vals: [0, 0, 0, 0, 0, 0, 0, 0] },
];

const SCHEDULE_COLUMNS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00'];

export default function DashboardPage() {
  const [projects, setProjects] = useState([]);
  const [sites, setSites] = useState([]);
  const [contractors, setContractors] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [costRows, setCostRows] = useState([]);
  const [labourRows, setLabourRows] = useState([]);

  const [selectedWeek, setSelectedWeek] = useState(3);
  const [chartMode, setChartMode] = useState('hours'); // 'days' | 'hours'
  const [hoveredBar, setHoveredBar] = useState({ day: 'Fri', idx: 3, val: 13 });

  useEffect(() => {
    Promise.all([
      projectsApi.list(),
      sitesApi.list(),
      subcontractsApi.contractors.list(),
      reportsApi.subcontracts(),
      reportsApi.projectCost(),
      reportsApi.labour(),
    ]).then(([pRes, sRes, cRes, wRes, costRes, labRes]) => {
      setProjects(pRes.data.projects || []);
      setSites(sRes.data.sites || []);
      setContractors(cRes.data.contractors || []);
      setWorkOrders(wRes.data.report || []);
      setCostRows(costRes.data.report || []);
      setLabourRows(labRes.data.report || []);
    });
  }, []);

  const metrics = useMemo(() => {
    const activeProjects = projects.filter((p) => Number(p.project_status_id) === 2).length;
    const onHoldProjects = projects.filter((p) => Number(p.project_status_id) === 3).length;
    const totalContract = projects.reduce((s, p) => s + Number(p.contract_value || 0), 0);
    const totalBudget = costRows.reduce((s, r) => s + Number(r.approved_budget || 0), 0);
    const actualCost = costRows.reduce((s, r) => s + Number(r.actual_cost || 0), 0);
    const certifiedTotal = workOrders.reduce((s, w) => s + Number(w.certified_value || 0), 0);
    const utilizedPct = totalBudget > 0 ? Math.min(100, Math.round((actualCost / totalBudget) * 100)) : 68;
    const totalHeads = labourRows.reduce((s, l) => s + Number(l.headcount || 0), 0);
    const avgProgress = sites.length
      ? Math.round(sites.reduce((s, st) => s + Number(st.progress_percentage || 0), 0) / sites.length)
      : 78;

    return {
      activeProjects,
      onHoldProjects,
      totalContract,
      certifiedTotal,
      utilizedPct,
      totalHeads: totalHeads || 184,
      avgProgress: avgProgress || 78,
    };
  }, [projects, sites, costRows, workOrders, labourRows]);

  // Semi-circle arc gauge calculations
  const gaugeRadius = 56;
  const semiCirc = Math.PI * gaugeRadius;
  const gaugeOffset = semiCirc - (Math.min(100, metrics.avgProgress) / 100) * semiCirc;

  const scheduleRows = useMemo(() => {
    const palette = [
      'bg-blue-50 border-blue-200/80 text-blue-900',
      'bg-sky-50 border-sky-200/80 text-sky-900',
      'bg-indigo-50 border-indigo-200/80 text-indigo-900',
      'bg-emerald-50 border-emerald-200/80 text-emerald-900',
    ];
    return sites.slice(0, 4).map((site, idx) => ({
      id: site.id,
      title: site.site_name,
      sub: `${site.site_code} · ${site.city || 'Site'}`,
      style: palette[idx % palette.length],
      startCol: idx % 2,
      span: idx === 1 ? 2 : 1,
    }));
  }, [sites]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-5 sm:py-4 space-y-4">
      {/* 1. Horizontal Week Strip */}
      <div className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white p-2 shadow-2xs overflow-x-auto">
        <button
          onClick={() => setSelectedWeek((w) => Math.max(0, w - 1))}
          className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Previous week"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex flex-1 items-center gap-1.5 min-w-max">
          {WEEKS.map((w) => {
            const active = selectedWeek === w.id;
            return (
              <button
                key={w.id}
                onClick={() => setSelectedWeek(w.id)}
                className={`relative flex flex-1 min-w-[92px] flex-col items-center rounded-lg px-3 py-1.5 transition-colors ${
                  active ? 'bg-blue-50/90 text-blue-700' : 'hover:bg-slate-50 text-slate-600'
                }`}
              >
                <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                  {w.month}
                </span>
                <span className="text-[11px] font-semibold">{w.range}</span>
                <span className={`mt-1 h-0.5 w-8 rounded-full ${active ? 'bg-blue-600' : w.bar} opacity-80`} />
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setSelectedWeek((w) => Math.min(WEEKS.length - 1, w + 1))}
          className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Next week"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* 2. Top Bar Chart Card */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Site Progress &amp; Work Breakdown</h2>
          </div>
          <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            <button
              onClick={() => setChartMode('days')}
              className={`rounded-full px-3 py-1 transition-colors ${
                chartMode === 'days' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Days
            </button>
            <button
              onClick={() => setChartMode('hours')}
              className={`rounded-full px-3 py-1 transition-colors ${
                chartMode === 'hours' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Hours
            </button>
          </div>
        </div>

        {/* Interactive Bar Grid */}
        <div className="relative overflow-x-auto pb-1">
          <div className="min-w-[560px]">
            <div className="grid grid-cols-6 gap-3 mb-1 text-[10px] font-medium text-slate-400">
              {DAILY_BARS.map((d) => (
                <div key={d.day}>{d.day}</div>
              ))}
            </div>

            <div className="relative flex items-end justify-between gap-1.5 h-32 border-b border-slate-100 pb-2">
              {DAILY_BARS.map((d) =>
                d.vals.map((v, idx) => {
                  const pct = v > 0 ? Math.max(12, Math.round((v / 20) * 100)) : 85;
                  const isActive = v > 0;
                  const isHovered = hoveredBar?.day === d.day && hoveredBar?.idx === idx;
                  return (
                    <div
                      key={`${d.day}-${idx}`}
                      onMouseEnter={() => isActive && setHoveredBar({ day: d.day, idx, val: v })}
                      className="group relative flex flex-1 flex-col items-center justify-end h-full cursor-pointer"
                    >
                      {isHovered && (
                        <div className="absolute -top-11 z-20 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10px] text-white shadow-md">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-slate-300">Workforce</span>
                            <span className="font-semibold">{v * 12}</span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-slate-300">Certified</span>
                            <span className="font-semibold">{formatCompactINR(v * 240000)}</span>
                          </div>
                        </div>
                      )}
                      <div
                        className={`w-1.5 sm:w-2 rounded-full transition-all ${
                          isActive
                            ? isHovered
                              ? 'bg-blue-700'
                              : 'bg-blue-600/85 hover:bg-blue-700'
                            : 'bg-slate-200/75'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-1.5 flex justify-between text-[9px] text-slate-400">
              <span>09:00</span>
              <span>12:00</span>
              <span>15:00</span>
              <span>18:00</span>
              <span>09:00</span>
              <span>12:00</span>
              <span>15:00</span>
              <span>18:00</span>
              <span>09:00</span>
              <span>12:00</span>
              <span>15:00</span>
              <span>18:00</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Middle KPI Section: Left Semi-Circle Gauge + Right 2x4 Metric Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Gauge Card */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs flex flex-col items-center justify-center text-center">
          <p className="text-xs font-semibold text-slate-800 mb-2">Load Score</p>
          <div className="relative flex items-center justify-center">
            <svg width="144" height="84" viewBox="0 0 144 84">
              <path
                d="M 16 72 A 56 56 0 0 1 128 72"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M 16 72 A 56 56 0 0 1 128 72"
                fill="none"
                stroke="#2563eb"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={semiCirc}
                strokeDashoffset={gaugeOffset}
              />
            </svg>
            <div className="absolute bottom-1 flex flex-col items-center">
              <span className="text-2xl font-bold text-slate-900 leading-none">
                {metrics.avgProgress}
                <span className="text-sm font-semibold">%</span>
              </span>
            </div>
          </div>
          <p className="mt-2 text-[10px] text-slate-400">Based on overall KPIs</p>
        </div>

        {/* Right 2x4 KPI Grid */}
        <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Active Projects', value: metrics.activeProjects, delta: '11% ↑', up: true, to: '/projects' },
            { label: 'Contract Value', value: formatCompactINR(metrics.totalContract), delta: '10% ↑', up: true, to: '/projects' },
            { label: 'Active Sites', value: sites.length, delta: '4% ↑', up: true, to: '/sites' },
            { label: 'On Hold', value: metrics.onHoldProjects, delta: '0.32%', up: null, to: '/projects' },
            { label: 'Subcontractors', value: contractors.length, delta: '5% ↑', up: true, to: '/subcontractors' },
            { label: 'Certified Value', value: formatCompactINR(metrics.certifiedTotal), delta: '8% ↑', up: true, to: '/reports/subcontracts' },
            { label: 'Budget Utilized', value: `${metrics.utilizedPct}%`, delta: '6% ↑', up: true, to: '/reports/subcontracts' },
            { label: 'Workforce / Sites', value: `${metrics.totalHeads}/${sites.length || 4}`, delta: 'Live', up: null, to: '/sites' },
          ].map((item, idx) => (
            <Link
              key={idx}
              to={item.to}
              className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs hover:border-blue-300 hover:shadow-xs transition-all flex flex-col justify-between"
            >
              <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
              <div className="mt-3 flex items-baseline justify-between gap-1">
                <span className="text-lg sm:text-xl font-bold text-slate-900 leading-none">{item.value}</span>
                <span
                  className={`text-[10px] font-semibold ${
                    item.up === true
                      ? 'text-emerald-600'
                      : item.up === false
                      ? 'text-rose-500'
                      : 'text-slate-400'
                  }`}
                >
                  {item.delta}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 4. Bottom Schedule / Site Activity Timeline */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Today&apos;s Site Schedule</h2>
          <Link to="/sites" className="text-[11px] font-semibold text-blue-600 hover:underline">
            View All Sites
          </Link>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[640px] space-y-2">
            <div className="grid grid-cols-6 gap-2 border-b border-slate-100 pb-2 text-[10px] font-medium text-slate-400">
              {SCHEDULE_COLUMNS.map((t) => (
                <div key={t}>{t}</div>
              ))}
            </div>

            {scheduleRows.map((row, rIdx) => (
              <div key={row.id} className="grid grid-cols-6 gap-2 items-center py-0.5">
                {SCHEDULE_COLUMNS.map((_, cIdx) => {
                  const showBlock = (cIdx + rIdx) % 2 === 0;
                  if (!showBlock) return <div key={cIdx} className="h-11 border-l border-slate-100" />;
                  return (
                    <Link
                      key={cIdx}
                      to={`/sites/${row.id}/overview`}
                      className={`block rounded-lg border px-2.5 py-1.5 transition-transform hover:scale-[1.01] ${row.style}`}
                    >
                      <p className="truncate text-[11px] font-semibold leading-tight">{row.title}</p>
                      <p className="truncate text-[9px] opacity-75 mt-0.5">{row.sub}</p>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
