<?php

namespace App\Controllers\Api;

use Config\Database;

class MaistrySlipsController extends BaseApiController
{
    private function ensureTable($db): void
    {
        if ($db->tableExists('maistry_slips')) {
            return;
        }
        if ($db->DBDriver === 'SQLite3') {
            $db->query("CREATE TABLE IF NOT EXISTS maistry_slips (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                site_id INTEGER NOT NULL,
                subcontractor_id INTEGER NOT NULL,
                ref_no TEXT NOT NULL,
                client_name TEXT,
                site_name TEXT,
                maistry_name TEXT,
                trade_name TEXT,
                start_date TEXT NOT NULL,
                end_date TEXT NOT NULL,
                rows_json TEXT NOT NULL,
                maistry_comm_pct REAL NOT NULL DEFAULT 0,
                round_off INTEGER NOT NULL DEFAULT 1,
                total_amount REAL NOT NULL DEFAULT 0,
                approval_status TEXT NOT NULL DEFAULT 'DRAFT',
                created_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )");
        } else {
            $db->query("CREATE TABLE IF NOT EXISTS maistry_slips (
                id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                company_id BIGINT UNSIGNED NOT NULL,
                site_id BIGINT UNSIGNED NOT NULL,
                subcontractor_id BIGINT UNSIGNED NOT NULL,
                ref_no VARCHAR(50) NOT NULL,
                client_name VARCHAR(180) NULL,
                site_name VARCHAR(180) NULL,
                maistry_name VARCHAR(180) NULL,
                trade_name VARCHAR(120) NULL,
                start_date DATE NOT NULL,
                end_date DATE NOT NULL,
                rows_json JSON NOT NULL,
                maistry_comm_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
                round_off TINYINT(1) NOT NULL DEFAULT 1,
                total_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
                approval_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
                created_by BIGINT UNSIGNED NULL,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                deleted_at DATETIME NULL,
                INDEX idx_ms_company (company_id)
            )");
        }
    }

    public function index()
    {
        $db = Database::connect();
        $this->ensureTable($db);

        $slips = $db->table('maistry_slips')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->orderBy('id', 'DESC')
            ->get()
            ->getResultArray();

        foreach ($slips as &$s) {
            $s['rows'] = json_decode($s['rows_json'] ?? '[]', true) ?: [];
            unset($s['rows_json']);
        }

        return $this->ok(['slips' => $slips], 'Maistry slips fetched.');
    }

    public function aggregate()
    {
        $db = Database::connect();
        $this->ensureTable($db);

        $siteId = (int) ($this->request->getGet('site_id') ?? 0);
        $subId = (int) ($this->request->getGet('subcontractor_id') ?? 0);
        $startDate = (string) ($this->request->getGet('start_date') ?? date('Y-m-d', strtotime('-6 days')));
        $endDate = (string) ($this->request->getGet('end_date') ?? date('Y-m-d'));

        $site = $db->table('project_sites s')
            ->select('s.*, p.client_name AS project_client')
            ->join('projects p', 'p.id = s.project_id', 'left')
            ->where('s.id', $siteId)
            ->where('s.company_id', $this->companyId())
            ->get()
            ->getRowArray();

        $sub = $db->table('subcontractors sc')
            ->select('sc.*, t.contractor_type_name')
            ->join('subcontractors_contractor_type_masters t', 't.id = sc.contractor_type_id', 'left')
            ->where('sc.id', $subId)
            ->where('sc.company_id', $this->companyId())
            ->get()
            ->getRowArray();

        // Build 7-day date columns from startDate up to 7 days
        $dates = [];
        $cur = strtotime($startDate);
        $endTs = strtotime($endDate);
        while ($cur <= $endTs && count($dates) < 7) {
            $dates[] = date('Y-m-d', $cur);
            $cur = strtotime('+1 day', $cur);
        }
        while (count($dates) < 7) {
            $dates[] = date('Y-m-d', strtotime('+' . count($dates) . ' days', strtotime($startDate)));
        }

        // Fetch saved daily labour logs for this site + subcontractor + date window
        $logs = [];
        if ($db->tableExists('site_daily_labour_logs') && $siteId && $subId) {
            $logs = $db->table('site_daily_labour_logs')
                ->where('company_id', $this->companyId())
                ->where('site_id', $siteId)
                ->where('subcontractor_id', $subId)
                ->where('log_date >=', $dates[0])
                ->where('log_date <=', $dates[count($dates) - 1])
                ->where('deleted_at', null)
                ->get()
                ->getResultArray();
        }

        $rowMap = [];
        foreach ($logs as $log) {
            $d = $log['log_date'];
            $items = json_decode($log['items_json'] ?? '[]', true) ?: [];
            foreach ($items as $it) {
                $desc = trim((string) ($it['item_description'] ?? ''));
                if ($desc === '') continue;
                $key = strtolower($desc);
                if (!isset($rowMap[$key])) {
                    $rowMap[$key] = [
                        'description'    => $desc,
                        'classification' => $it['classification'] ?? 'manpower',
                        'rate'           => (float) ($it['rate'] ?? 0),
                        'days'           => array_fill_keys($dates, 0),
                    ];
                }
                $rowMap[$key]['days'][$d] = ($rowMap[$key]['days'][$d] ?? 0) + (float) ($it['qty'] ?? 0);
                if ((float) ($it['rate'] ?? 0) > 0) {
                    $rowMap[$key]['rate'] = (float) $it['rate'];
                }
            }
        }

        // If no logs exist yet, pre-populate from the subcontractor's trade templates
        if (empty($rowMap) && $sub && !empty($sub['contractor_type_id'])) {
            $tpls = $db->table('subcontractor_type_template_items')
                ->where('company_id', $this->companyId())
                ->where('subcontractor_type_id', (int) $sub['contractor_type_id'])
                ->where('deleted_at', null)
                ->orderBy('sort_order', 'ASC')
                ->get()
                ->getResultArray();
            foreach ($tpls as $t) {
                $key = strtolower($t['item_description']);
                $rowMap[$key] = [
                    'description'    => $t['item_description'],
                    'classification' => $t['classification'] ?? 'manpower',
                    'rate'           => (float) ($t['default_rate'] ?? 0),
                    'days'           => array_fill_keys($dates, 0),
                ];
            }
        }

        $refNo = 'MST-' . str_pad((string) ($subId ?: 1), 3, '0', STR_PAD_LEFT) . '-' . date('dm', strtotime($endDate));

        return $this->ok([
            'dates'        => $dates,
            'rows'         => array_values($rowMap),
            'logs_count'   => count($logs),
            'ref_no'       => $refNo,
            'client_name'  => $site['client_name'] ?: ($site['project_client'] ?? 'Client'),
            'site_name'    => $site['site_name'] ?? '',
            'maistry_name' => $sub['contractor_name'] ?? '',
            'trade_name'   => $sub['contractor_type_name'] ?? '',
        ], 'Weekly slip data aggregated.');
    }

    public function save()
    {
        $db = Database::connect();
        $this->ensureTable($db);
        $b = $this->jsonBody();

        if (empty($b['site_id']) || empty($b['subcontractor_id'])) {
            return $this->failMsg('Site and Maistry/Subcontractor are required.', 422);
        }

        $payload = [
            'company_id'       => $this->companyId(),
            'site_id'          => (int) $b['site_id'],
            'subcontractor_id' => (int) $b['subcontractor_id'],
            'ref_no'           => trim((string) ($b['ref_no'] ?? 'MST-001')),
            'client_name'      => $b['client_name'] ?? '',
            'site_name'        => $b['site_name'] ?? '',
            'maistry_name'     => $b['maistry_name'] ?? '',
            'trade_name'       => $b['trade_name'] ?? '',
            'start_date'       => $b['start_date'] ?? date('Y-m-d'),
            'end_date'         => $b['end_date'] ?? date('Y-m-d'),
            'rows_json'        => json_encode($b['rows'] ?? []),
            'maistry_comm_pct' => (float) ($b['maistry_comm_pct'] ?? 0),
            'round_off'        => !empty($b['round_off']) ? 1 : 0,
            'total_amount'     => (float) ($b['total_amount'] ?? 0),
            'approval_status'  => $b['approval_status'] ?? 'DRAFT',
            'created_by'       => $this->userId(),
        ];

        if (!empty($b['id'])) {
            $db->table('maistry_slips')->where('id', (int) $b['id'])->where('company_id', $this->companyId())->update($payload);
            $id = (int) $b['id'];
        } else {
            $db->table('maistry_slips')->insert($payload);
            $id = (int) $db->insertID();
        }

        return $this->ok(['id' => $id], 'Maistry slip saved.', 201);
    }

    public function approve($id = null)
    {
        $db = Database::connect();
        $this->ensureTable($db);
        $db->table('maistry_slips')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update(['approval_status' => 'SENT_FOR_APPROVAL']);
        return $this->ok(['id' => (int) $id, 'approval_status' => 'SENT_FOR_APPROVAL'], 'Slip sent for payment approval.');
    }

    public function delete($id = null)
    {
        $db = Database::connect();
        $this->ensureTable($db);
        $db->table('maistry_slips')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update(['deleted_at' => date('Y-m-d H:i:s')]);
        return $this->ok(['id' => (int) $id], 'Slip deleted.');
    }
}
