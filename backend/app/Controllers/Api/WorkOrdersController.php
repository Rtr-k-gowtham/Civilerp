<?php

namespace App\Controllers\Api;

use Config\Database;

class WorkOrdersController extends BaseApiController
{
    private function ensureColumns($db): void
    {
        $cols = [
            'trade_type_id'     => 'INT NULL',
            'items_json'        => 'TEXT NULL',
            'retention_percent' => 'DECIMAL(5,2) NOT NULL DEFAULT 5.00',
            'tds_percent'       => 'DECIMAL(5,2) NOT NULL DEFAULT 2.00',
            'start_date'        => 'DATE NULL',
            'end_date'          => 'DATE NULL',
        ];
        foreach ($cols as $col => $def) {
            if (!$db->fieldExists($col, 'subcontract_work_orders')) {
                if ($db->DBDriver === 'SQLite3') {
                    $db->query("ALTER TABLE subcontract_work_orders ADD COLUMN {$col} TEXT");
                } else {
                    $db->query("ALTER TABLE subcontract_work_orders ADD COLUMN {$col} {$def}");
                }
            }
        }
    }

    private function generateWoNumber($db): string
    {
        $prefix = 'WO-SC-';
        $rows = $db->table('subcontract_work_orders')
            ->select('wo_number')
            ->where('company_id', $this->companyId())
            ->get()
            ->getResultArray();
        $existing = array_column($rows, 'wo_number');
        $seq = count($existing) + 1;
        while (in_array($prefix . str_pad((string) $seq, 3, '0', STR_PAD_LEFT), $existing, true)) {
            $seq++;
        }
        return $prefix . str_pad((string) $seq, 3, '0', STR_PAD_LEFT);
    }

    public function masters()
    {
        $db = Database::connect();
        $projects = $db->table('projects')->select('id, project_code, project_name')->where('company_id', $this->companyId())->where('deleted_at', null)->get()->getResultArray();
        $sites = $db->table('project_sites')->select('id, project_id, site_code, site_name')->where('company_id', $this->companyId())->where('deleted_at', null)->get()->getResultArray();
        $contractors = $db->table('subcontractors')->select('id, contractor_code, contractor_name, contractor_type_id, default_retention_percent, default_tds_percent')->where('company_id', $this->companyId())->where('deleted_at', null)->get()->getResultArray();
        $trades = $db->table('subcontractors_contractor_type_masters')->select('id, contractor_type_code, contractor_type_name')->where('company_id', $this->companyId())->where('deleted_at', null)->get()->getResultArray();

        return $this->ok([
            'projects'    => $projects,
            'sites'       => $sites,
            'contractors' => $contractors,
            'trades'      => $trades,
        ], 'Work order masters fetched.');
    }

    public function index()
    {
        $db = Database::connect();
        $this->ensureColumns($db);

        $search = trim((string) ($this->request->getGet('search') ?? ''));
        $projectId = $this->request->getGet('project_id');
        $status = trim((string) ($this->request->getGet('status') ?? ''));

        $builder = $db->table('subcontract_work_orders w')
            ->select('w.*, p.project_name, s.site_name, sc.contractor_name, sc.contractor_code, t.contractor_type_name')
            ->join('projects p', 'p.id = w.project_id', 'left')
            ->join('project_sites s', 's.id = w.site_id', 'left')
            ->join('subcontractors sc', 'sc.id = w.subcontractor_id', 'left')
            ->join('subcontractors_contractor_type_masters t', 't.id = COALESCE(w.trade_type_id, sc.contractor_type_id)', 'left')
            ->where('w.company_id', $this->companyId())
            ->where('w.deleted_at', null);

        if ($search !== '') {
            $builder->groupStart()
                ->like('w.wo_number', $search)
                ->orLike('w.work_title', $search)
                ->orLike('sc.contractor_name', $search)
                ->orLike('p.project_name', $search)
                ->groupEnd();
        }
        if ($projectId) {
            $builder->where('w.project_id', (int) $projectId);
        }
        if ($status !== '') {
            $builder->where('w.status', $status);
        }

        $orders = $builder->orderBy('w.id', 'DESC')->get()->getResultArray();
        foreach ($orders as &$o) {
            $o['items'] = json_decode($o['items_json'] ?? '[]', true) ?: [];
            $o['balance_payable'] = (float) $o['certified_value'] - (float) $o['paid_value'];
            unset($o['items_json']);
        }

        return $this->ok(['work_orders' => $orders], 'Work orders fetched.');
    }

    public function create()
    {
        $db = Database::connect();
        $this->ensureColumns($db);

        $b = $this->jsonBody();
        if (empty($b['work_title']) || empty($b['subcontractor_id']) || empty($b['project_id'])) {
            return $this->failMsg('Project, subcontractor, and work title are required.', 422);
        }

        $items = is_array($b['items'] ?? null) ? $b['items'] : [];
        $itemsTotal = array_sum(array_map(fn($it) => (float) ($it['qty'] ?? 0) * (float) ($it['rate'] ?? 0), $items));
        $awardedValue = (float) ($b['awarded_value'] ?? 0);
        if ($awardedValue <= 0 && $itemsTotal > 0) {
            $awardedValue = $itemsTotal;
        }

        $woNumber = !empty($b['wo_number']) ? trim((string) $b['wo_number']) : $this->generateWoNumber($db);

        $db->table('subcontract_work_orders')->insert([
            'company_id'        => $this->companyId(),
            'project_id'        => (int) $b['project_id'],
            'site_id'           => !empty($b['site_id']) ? (int) $b['site_id'] : null,
            'subcontractor_id'  => (int) $b['subcontractor_id'],
            'trade_type_id'     => !empty($b['trade_type_id']) ? (int) $b['trade_type_id'] : null,
            'wo_number'         => $woNumber,
            'work_title'        => trim((string) $b['work_title']),
            'awarded_value'     => $awardedValue,
            'certified_value'   => (float) ($b['certified_value'] ?? 0),
            'paid_value'        => (float) ($b['paid_value'] ?? 0),
            'progress_pct'      => (float) ($b['progress_pct'] ?? 0),
            'retention_percent' => (float) ($b['retention_percent'] ?? 5),
            'tds_percent'       => (float) ($b['tds_percent'] ?? 2),
            'start_date'        => $b['start_date'] ?: null,
            'end_date'          => $b['end_date'] ?: null,
            'items_json'        => json_encode($items),
            'status'            => $b['status'] ?? 'ACTIVE',
        ]);

        $id = $db->insertID();
        return $this->ok(['id' => (int) $id, 'wo_number' => $woNumber], 'Work order created.', 201);
    }

    public function update($id = null)
    {
        $db = Database::connect();
        $this->ensureColumns($db);

        $existing = $db->table('subcontract_work_orders')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$existing) {
            return $this->failMsg('Work order not found.', 404);
        }

        $b = $this->jsonBody();
        $items = is_array($b['items'] ?? null) ? $b['items'] : (json_decode($existing['items_json'] ?? '[]', true) ?: []);

        $db->table('subcontract_work_orders')->where('id', (int) $id)->update([
            'project_id'        => (int) ($b['project_id'] ?? $existing['project_id']),
            'site_id'           => isset($b['site_id']) ? ($b['site_id'] ? (int) $b['site_id'] : null) : $existing['site_id'],
            'subcontractor_id'  => (int) ($b['subcontractor_id'] ?? $existing['subcontractor_id']),
            'trade_type_id'     => isset($b['trade_type_id']) ? ($b['trade_type_id'] ? (int) $b['trade_type_id'] : null) : $existing['trade_type_id'],
            'work_title'        => $b['work_title'] ?? $existing['work_title'],
            'awarded_value'     => (float) ($b['awarded_value'] ?? $existing['awarded_value']),
            'certified_value'   => (float) ($b['certified_value'] ?? $existing['certified_value']),
            'paid_value'        => (float) ($b['paid_value'] ?? $existing['paid_value']),
            'progress_pct'      => (float) ($b['progress_pct'] ?? $existing['progress_pct']),
            'retention_percent' => (float) ($b['retention_percent'] ?? $existing['retention_percent']),
            'tds_percent'       => (float) ($b['tds_percent'] ?? $existing['tds_percent']),
            'items_json'        => json_encode($items),
            'status'            => $b['status'] ?? $existing['status'],
        ]);

        return $this->ok(['id' => (int) $id], 'Work order updated.');
    }

    public function certifyBill($id = null)
    {
        $db = Database::connect();
        $existing = $db->table('subcontract_work_orders')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$existing) {
            return $this->failMsg('Work order not found.', 404);
        }

        $b = $this->jsonBody();
        $certAdd = (float) ($b['certify_amount'] ?? 0);
        $paidAdd = (float) ($b['pay_amount'] ?? 0);

        $nextCert = (float) $existing['certified_value'] + $certAdd;
        $nextPaid = (float) $existing['paid_value'] + $paidAdd;
        $awarded = max(1, (float) $existing['awarded_value']);
        $nextPct = min(100, round(($nextCert / $awarded) * 100, 1));

        $db->table('subcontract_work_orders')->where('id', (int) $id)->update([
            'certified_value' => $nextCert,
            'paid_value'      => $nextPaid,
            'progress_pct'    => $nextPct,
        ]);

        return $this->ok([
            'id'              => (int) $id,
            'certified_value' => $nextCert,
            'paid_value'      => $nextPaid,
            'progress_pct'    => $nextPct,
        ], 'RA Bill / Payment recorded.');
    }

    public function delete($id = null)
    {
        $db = Database::connect();
        $db->table('subcontract_work_orders')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update(['deleted_at' => date('Y-m-d H:i:s')]);
        return $this->ok(['id' => (int) $id], 'Work order deleted.');
    }
}
