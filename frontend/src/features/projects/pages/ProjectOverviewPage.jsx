import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Building2, Users, Flag, History, MapPin, Plus, Trash2 } from 'lucide-react';
import { projectsApi } from '../../../api/apiservice';
import { PageContainer, PageHeader, KpiCard, Badge, Button, Input, Select, LoadingScreen, formatINR } from '../../../components/ui';

const STATUS_LABELS = { 1: 'Planned', 2: 'In Progress', 3: 'On Hold', 4: 'Completed' };

export default function ProjectOverviewPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [memberForm, setMemberForm] = useState({ member_name: '', role_title: '', phone: '' });
  const [milestoneForm, setMilestoneForm] = useState({ title: '', due_date: '', billing_percentage: 10 });
  const [statusChange, setStatusChange] = useState({ to_status_id: 2, remarks: '' });

  const load = async () => {
    setLoading(true);
    try {
      const res = await projectsApi.get(id);
      setData(res.data);
      setStatusChange({ to_status_id: res.data.project?.project_status_id || 2, remarks: '' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  if (loading) {
    return (
      <PageContainer>
        <div className="rounded-xl border border-slate-200 bg-white">
          <LoadingScreen message="Loading project..." />
        </div>
      </PageContainer>
    );
  }

  const project = data?.project;
  if (!project) {
    return (
      <PageContainer>
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-rose-600">Project not found.</div>
      </PageContainer>
    );
  }

  const handleAddMember = async (e) => {
    e.preventDefault();
    await projectsApi.teamMembers.create(id, memberForm);
    setMemberForm({ member_name: '', role_title: '', phone: '' });
    await load();
  };

  const handleAddMilestone = async (e) => {
    e.preventDefault();
    await projectsApi.addMilestone(id, milestoneForm);
    setMilestoneForm({ title: '', due_date: '', billing_percentage: 10 });
    await load();
  };

  const handleChangeStatus = async (e) => {
    e.preventDefault();
    await projectsApi.changeStatus(id, statusChange);
    await load();
  };

  return (
    <PageContainer>
      <PageHeader
        title={project.project_name}
        subtitle={`${project.project_code} · Client: ${project.client_name} · ${project.billing_method_name}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/' },
          { label: 'Projects', to: '/projects' },
          { label: project.project_code },
        ]}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Contract Value" value={formatINR(project.contract_value)} status="info" icon={Building2} />
        <KpiCard label="Approved Budget" value={formatINR(project.approved_budget)} status="neutral" icon={Building2} />
        <KpiCard label="Progress" value={`${project.progress_percentage}%`} status="success" icon={Flag} />
        <KpiCard label="Status" value={STATUS_LABELS[project.project_status_id] || 'Active'} status="warning" icon={History} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Linked Sites */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-amber-500" /> Project Sites ({data.sites?.length || 0})
          </h3>
          <div className="space-y-2">
            {(data.sites || []).map((s) => (
              <Link
                key={s.id}
                to={`/sites/${s.id}/overview`}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3 hover:border-amber-300"
              >
                <div>
                  <p className="font-semibold text-slate-900 text-sm">{s.site_name}</p>
                  <p className="text-xs text-slate-500">{s.site_code} · {s.city}</p>
                </div>
                <Badge variant="info">{s.progress_percentage}%</Badge>
              </Link>
            ))}
          </div>
        </div>

        {/* Status Transition */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <History className="h-4 w-4 text-amber-500" /> Status & Audit Trail
          </h3>
          <form onSubmit={handleChangeStatus} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Select
              value={statusChange.to_status_id}
              onChange={(e) => setStatusChange({ ...statusChange, to_status_id: Number(e.target.value) })}
            >
              <option value={1}>Planned</option>
              <option value={2}>In Progress</option>
              <option value={3}>On Hold</option>
              <option value={4}>Completed</option>
            </Select>
            <Input
              placeholder="Status remark..."
              value={statusChange.remarks}
              onChange={(e) => setStatusChange({ ...statusChange, remarks: e.target.value })}
            />
            <Button type="submit" variant="primary">Update Status</Button>
          </form>
          <div className="max-h-40 overflow-y-auto space-y-2 text-xs">
            {(data.status_history || []).map((h) => (
              <div key={h.id} className="rounded-lg bg-slate-50 p-2.5">
                <span className="font-semibold text-slate-800">{STATUS_LABELS[h.to_status_id]}</span>
                <span className="text-slate-400"> · {h.changed_by_name}</span>
                {h.remarks && <p className="mt-0.5 text-slate-600">{h.remarks}</p>}
              </div>
            ))}
          </div>
        </div>

        {/* Team Members */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <Users className="h-4 w-4 text-amber-500" /> Project Team
          </h3>
          <div className="space-y-2">
            {(data.team_members || []).map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{m.member_name}</p>
                  <p className="text-xs text-slate-500">{m.role_title} · {m.phone || '—'}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await projectsApi.teamMembers.remove(id, m.id);
                    await load();
                  }}
                >
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Input placeholder="Name" value={memberForm.member_name} onChange={(e) => setMemberForm({ ...memberForm, member_name: e.target.value })} required />
            <Input placeholder="Role (e.g. QS)" value={memberForm.role_title} onChange={(e) => setMemberForm({ ...memberForm, role_title: e.target.value })} required />
            <Button type="submit" variant="secondary"><Plus className="h-3.5 w-3.5" /> Add</Button>
          </form>
        </div>

        {/* Milestones */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <Flag className="h-4 w-4 text-amber-500" /> Billing Milestones
          </h3>
          <div className="space-y-2">
            {(data.milestones || []).map((ms) => (
              <div key={ms.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{ms.title}</p>
                  <p className="text-xs text-slate-500">Due: {ms.due_date || 'TBD'} · {ms.billing_percentage}% Billing</p>
                </div>
                <Badge variant={ms.status === 'COMPLETED' ? 'success' : 'warning'}>{ms.status}</Badge>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddMilestone} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Input placeholder="Milestone title" value={milestoneForm.title} onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })} required />
            <Input type="date" value={milestoneForm.due_date} onChange={(e) => setMilestoneForm({ ...milestoneForm, due_date: e.target.value })} />
            <Button type="submit" variant="secondary"><Plus className="h-3.5 w-3.5" /> Add</Button>
          </form>
        </div>
      </div>
    </PageContainer>
  );
}
