<?php

namespace App\Controllers\Api;

use Config\Database;

class DashboardReportsController extends BaseApiController
{
    public function dailyProgress()
    {
        $db = Database::connect();
        $projectId = $this->request->getGet('project_id');
        $from = $this->request->getGet('from_date');
        $to = $this->request->getGet('to_date');

        $builder = $db->table('daily_site_reports d')
            ->select('d.*, p.project_code, p.project_name, s.site_code, s.site_name')
            ->join('projects p', 'p.id = d.project_id', 'left')
            ->join('project_sites s', 's.id = d.site_id', 'left')
            ->where('d.company_id', $this->companyId())
            ->where('d.deleted_at', null);

        if ($projectId) $builder->where('d.project_id', (int) $projectId);
        if ($from) $builder->where('d.report_date >=', $from);
        if ($to) $builder->where('d.report_date <=', $to);

        $rows = $builder->orderBy('d.report_date', 'DESC')->get()->getResultArray();
        return $this->ok(['report' => $rows], 'Daily progress report fetched.');
    }

    public function costReport()
    {
        $db = Database::connect();
        $projectId = $this->request->getGet('project_id');

        $builder = $db->table('projects p')
            ->select('p.id, p.project_code, p.project_name, p.client_name, p.contract_value, p.approved_budget, p.progress_percentage')
            ->where('p.company_id', $this->companyId())
            ->where('p.deleted_at', null);

        if ($projectId) $builder->where('p.id', (int) $projectId);
        $rows = $builder->get()->getResultArray();

        foreach ($rows as &$r) {
            $subCost = (float) ($db->table('subcontract_work_orders')->selectSum('certified_value')->where('project_id', $r['id'])->where('deleted_at', null)->get()->getRowArray()['certified_value'] ?? 0);
            $labCost = (float) ($db->table('labour_attendance_entries')->selectSum('total_cost')->where('project_id', $r['id'])->where('deleted_at', null)->get()->getRowArray()['total_cost'] ?? 0);
            $expCost = (float) ($db->table('expense_bills')->selectSum('amount')->where('project_id', $r['id'])->where('deleted_at', null)->get()->getRowArray()['amount'] ?? 0);
            $r['subcontract_cost'] = $subCost;
            $r['labour_cost'] = $labCost;
            $r['expense_cost'] = $expCost;
            $r['actual_cost'] = $subCost + $labCost + $expCost;
            $r['variance'] = (float) $r['approved_budget'] - $r['actual_cost'];
        }

        return $this->ok(['report' => $rows], 'Project cost report fetched.');
    }

    public function labourReport()
    {
        $db = Database::connect();
        $projectId = $this->request->getGet('project_id');
        $from = $this->request->getGet('from_date');
        $to = $this->request->getGet('to_date');

        $builder = $db->table('labour_attendance_entries l')
            ->select('l.*, p.project_name, s.site_name')
            ->join('projects p', 'p.id = l.project_id', 'left')
            ->join('project_sites s', 's.id = l.site_id', 'left')
            ->where('l.company_id', $this->companyId())
            ->where('l.deleted_at', null);

        if ($projectId) $builder->where('l.project_id', (int) $projectId);
        if ($from) $builder->where('l.attendance_date >=', $from);
        if ($to) $builder->where('l.attendance_date <=', $to);

        $rows = $builder->orderBy('l.attendance_date', 'DESC')->get()->getResultArray();
        return $this->ok(['report' => $rows], 'Labour report fetched.');
    }

    public function materialReport()
    {
        $db = Database::connect();
        $projectId = $this->request->getGet('project_id');

        $builder = $db->table('daily_material_consumption m')
            ->select('m.*, p.project_name, s.site_name')
            ->join('projects p', 'p.id = m.project_id', 'left')
            ->join('project_sites s', 's.id = m.site_id', 'left')
            ->where('m.company_id', $this->companyId())
            ->where('m.deleted_at', null);

        if ($projectId) $builder->where('m.project_id', (int) $projectId);
        $rows = $builder->orderBy('m.log_date', 'DESC')->get()->getResultArray();

        foreach ($rows as &$r) {
            $r['closing_qty'] = (float) $r['opening_qty'] + (float) $r['received_qty'] - (float) $r['consumed_qty'];
            $r['consumed_value'] = (float) $r['consumed_qty'] * (float) $r['unit_rate'];
        }

        return $this->ok(['report' => $rows], 'Material consumption report fetched.');
    }

    public function subcontractReport()
    {
        $db = Database::connect();
        $projectId = $this->request->getGet('project_id');

        $builder = $db->table('subcontract_work_orders w')
            ->select('w.*, p.project_name, s.site_name, sc.contractor_name, sc.contractor_code')
            ->join('projects p', 'p.id = w.project_id', 'left')
            ->join('project_sites s', 's.id = w.site_id', 'left')
            ->join('subcontractors sc', 'sc.id = w.subcontractor_id', 'left')
            ->where('w.company_id', $this->companyId())
            ->where('w.deleted_at', null);

        if ($projectId) $builder->where('w.project_id', (int) $projectId);
        $rows = $builder->orderBy('w.id', 'DESC')->get()->getResultArray();

        foreach ($rows as &$r) {
            $r['balance_payable'] = (float) $r['certified_value'] - (float) $r['paid_value'];
        }

        return $this->ok(['report' => $rows], 'Subcontract report fetched.');
    }

    public function expenseReport()
    {
        $db = Database::connect();
        $projectId = $this->request->getGet('project_id');
        $from = $this->request->getGet('from_date');
        $to = $this->request->getGet('to_date');

        $builder = $db->table('expense_bills e')
            ->select('e.*, p.project_name, s.site_name')
            ->join('projects p', 'p.id = e.project_id', 'left')
            ->join('project_sites s', 's.id = e.site_id', 'left')
            ->where('e.company_id', $this->companyId())
            ->where('e.deleted_at', null);

        if ($projectId) $builder->where('e.project_id', (int) $projectId);
        if ($from) $builder->where('e.bill_date >=', $from);
        if ($to) $builder->where('e.bill_date <=', $to);

        $rows = $builder->orderBy('e.bill_date', 'DESC')->get()->getResultArray();
        return $this->ok(['report' => $rows], 'Expense report fetched.');
    }
}
