<?php

namespace App\Controllers\Api;

use App\Models\ProjectModel;
use Config\Database;

class ProjectsController extends BaseApiController
{
    public function index()
    {
        $db = Database::connect();
        $search = trim((string) ($this->request->getGet('search') ?? ''));
        $statusId = $this->request->getGet('status_id');

        $builder = $db->table('projects p')
            ->where('p.company_id', $this->companyId())
            ->where('p.deleted_at', null);

        if ($search !== '') {
            $builder->groupStart()
                ->like('p.project_name', $search)
                ->orLike('p.project_code', $search)
                ->orLike('p.client_name', $search)
                ->groupEnd();
        }
        if ($statusId) {
            $builder->where('p.project_status_id', (int) $statusId);
        }

        $projects = $builder->orderBy('p.id', 'DESC')->get()->getResultArray();
        foreach ($projects as &$p) {
            $p['site_count'] = $db->table('project_sites')
                ->where('project_id', $p['id'])
                ->where('deleted_at', null)
                ->countAllResults();
        }

        return $this->ok(['projects' => $projects], 'Projects fetched.');
    }

    public function show($id = null)
    {
        $model = new ProjectModel();
        $project = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$project) {
            return $this->failMsg('Project not found.', 404);
        }

        $db = Database::connect();
        $sites = $db->table('project_sites')->where('company_id', $this->companyId())->where('project_id', (int) $id)->where('deleted_at', null)->get()->getResultArray();
        $milestones = $db->table('project_milestones')->where('company_id', $this->companyId())->where('project_id', (int) $id)->where('deleted_at', null)->get()->getResultArray();
        $teamMembers = $db->table('project_team_members')->where('company_id', $this->companyId())->where('project_id', (int) $id)->where('deleted_at', null)->get()->getResultArray();
        $statusHistory = $db->table('project_status_history')->where('company_id', $this->companyId())->where('project_id', (int) $id)->orderBy('id', 'DESC')->get()->getResultArray();

        return $this->ok([
            'project'        => $project,
            'sites'          => $sites,
            'milestones'     => $milestones,
            'team_members'   => $teamMembers,
            'status_history' => $statusHistory,
        ], 'Project details fetched.');
    }

    public function create()
    {
        $b = $this->jsonBody();
        if (empty($b['project_name'])) {
            return $this->failMsg('Project name is required.', 422);
        }

        $model = new ProjectModel();
        $code = !empty($b['project_code'])
            ? trim((string) $b['project_code'])
            : ('PRJ-' . date('Y') . '-' . substr((string) time(), -3));

        $newId = $model->insert([
            'company_id'               => $this->companyId(),
            'client_name'              => $b['client_name'] ?? 'Internal Client',
            'project_type_name'        => $b['project_type_name'] ?? 'Commercial',
            'project_code'             => $code,
            'project_name'             => trim((string) $b['project_name']),
            'description'              => $b['description'] ?? null,
            'work_order_no'            => $b['work_order_no'] ?? null,
            'planned_start_date'       => $b['planned_start_date'] ?? null,
            'expected_completion_date' => $b['expected_completion_date'] ?? null,
            'contract_value'           => (float) ($b['contract_value'] ?? 0),
            'approved_budget'          => (float) ($b['approved_budget'] ?? 0),
            'billing_method_name'      => $b['billing_method_name'] ?? 'Milestone Based',
            'retention_percentage'     => (float) ($b['retention_percentage'] ?? 5),
            'tax_percentage'           => (float) ($b['tax_percentage'] ?? 18),
            'project_manager_name'     => $b['project_manager_name'] ?? null,
            'site_engineer_name'       => $b['site_engineer_name'] ?? null,
            'project_status_id'        => (int) ($b['project_status_id'] ?? 2),
            'progress_percentage'      => (float) ($b['progress_percentage'] ?? 0),
            'notes'                    => $b['notes'] ?? null,
            'created_by'               => $this->userId(),
        ]);

        $db = Database::connect();
        $db->table('project_status_history')->insert([
            'company_id'      => $this->companyId(),
            'project_id'      => $newId,
            'from_status_id'  => null,
            'to_status_id'    => (int) ($b['project_status_id'] ?? 2),
            'remarks'         => 'Project created',
            'changed_by'      => $this->userId(),
            'changed_by_name' => $this->userName(),
        ]);

        return $this->ok(['project' => $model->find($newId)], 'Project created.', 201);
    }

    public function update($id = null)
    {
        $model = new ProjectModel();
        $existing = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$existing) {
            return $this->failMsg('Project not found.', 404);
        }
        $b = $this->jsonBody();
        $b['updated_by'] = $this->userId();
        $model->update((int) $id, $b);
        return $this->ok(['project' => $model->find((int) $id)], 'Project updated.');
    }

    public function delete($id = null)
    {
        $model = new ProjectModel();
        $model->where('company_id', $this->companyId())->delete((int) $id);
        return $this->ok(['id' => (int) $id], 'Project deleted.');
    }

    public function statusHistory($id = null)
    {
        $db = Database::connect();
        $history = $db->table('project_status_history')
            ->where('company_id', $this->companyId())
            ->where('project_id', (int) $id)
            ->orderBy('id', 'DESC')
            ->get()
            ->getResultArray();
        return $this->ok(['history' => $history], 'Status history fetched.');
    }

    public function changeStatus($id = null)
    {
        $b = $this->jsonBody();
        $model = new ProjectModel();
        $existing = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$existing) {
            return $this->failMsg('Project not found.', 404);
        }

        $toStatus = (int) ($b['to_status_id'] ?? $existing['project_status_id']);
        $model->update((int) $id, ['project_status_id' => $toStatus, 'updated_by' => $this->userId()]);

        $db = Database::connect();
        $db->table('project_status_history')->insert([
            'company_id'      => $this->companyId(),
            'project_id'      => (int) $id,
            'from_status_id'  => $existing['project_status_id'],
            'to_status_id'    => $toStatus,
            'remarks'         => $b['remarks'] ?? '',
            'changed_by'      => $this->userId(),
            'changed_by_name' => $this->userName(),
        ]);

        return $this->ok(['id' => (int) $id, 'project_status_id' => $toStatus], 'Project status updated.');
    }

    public function teamMembers($id = null)
    {
        $db = Database::connect();
        $members = $db->table('project_team_members')
            ->where('company_id', $this->companyId())
            ->where('project_id', (int) $id)
            ->where('deleted_at', null)
            ->get()
            ->getResultArray();
        return $this->ok(['team_members' => $members], 'Team members fetched.');
    }

    public function addTeamMember($id = null)
    {
        $b = $this->jsonBody();
        if (empty($b['member_name']) || empty($b['role_title'])) {
            return $this->failMsg('Member name and role are required.', 422);
        }
        $db = Database::connect();
        $db->table('project_team_members')->insert([
            'company_id'  => $this->companyId(),
            'project_id'  => (int) $id,
            'member_name' => $b['member_name'],
            'role_title'  => $b['role_title'],
            'phone'       => $b['phone'] ?? null,
            'email'       => $b['email'] ?? null,
        ]);
        $memberId = $db->insertID();
        $member = $db->table('project_team_members')->where('id', $memberId)->get()->getRowArray();
        return $this->ok(['team_member' => $member], 'Team member added.', 201);
    }

    public function deleteTeamMember($id = null, $memberId = null)
    {
        $db = Database::connect();
        $db->table('project_team_members')
            ->where('id', (int) $memberId)
            ->where('project_id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update(['deleted_at' => date('Y-m-d H:i:s')]);
        return $this->ok(['id' => (int) $memberId], 'Team member removed.');
    }

    public function addMilestone($id = null)
    {
        $b = $this->jsonBody();
        if (empty($b['title'])) {
            return $this->failMsg('Milestone title is required.', 422);
        }
        $db = Database::connect();
        $db->table('project_milestones')->insert([
            'company_id'         => $this->companyId(),
            'project_id'         => (int) $id,
            'title'              => $b['title'],
            'due_date'           => $b['due_date'] ?? null,
            'billing_percentage' => (float) ($b['billing_percentage'] ?? 0),
            'status'             => $b['status'] ?? 'PENDING',
        ]);
        $msId = $db->insertID();
        $ms = $db->table('project_milestones')->where('id', $msId)->get()->getRowArray();
        return $this->ok(['milestone' => $ms], 'Milestone added.', 201);
    }
}
