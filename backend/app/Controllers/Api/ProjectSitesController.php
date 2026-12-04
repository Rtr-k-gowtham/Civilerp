<?php

namespace App\Controllers\Api;

use App\Models\ProjectSiteModel;
use Config\Database;

class ProjectSitesController extends BaseApiController
{
    private array $siteTypes = [
        ['id' => 1, 'name' => 'Main Site'],
        ['id' => 2, 'name' => 'Utility / MLCP'],
        ['id' => 3, 'name' => 'Infrastructure / Metro'],
        ['id' => 4, 'name' => 'Warehouse / Plant'],
    ];

    private array $siteStatuses = [
        ['id' => 1, 'code' => 'PLANNED', 'name' => 'Planned'],
        ['id' => 2, 'code' => 'ACTIVE', 'name' => 'Active'],
        ['id' => 3, 'code' => 'ON_HOLD', 'name' => 'On Hold'],
        ['id' => 4, 'code' => 'COMPLETED', 'name' => 'Completed'],
    ];

    private function ensureExtraColumns($db): void
    {
        $cols = ['client_id' => 'INT NULL', 'client_name' => 'VARCHAR(180) NULL', 'contract_value' => 'DECIMAL(15,2) NULL', 'project_manager_name' => 'VARCHAR(120) NULL'];
        foreach ($cols as $col => $def) {
            if (!$db->fieldExists($col, 'project_sites')) {
                if ($db->DBDriver === 'SQLite3') {
                    $db->query("ALTER TABLE project_sites ADD COLUMN {$col} TEXT");
                } else {
                    $db->query("ALTER TABLE project_sites ADD COLUMN {$col} {$def}");
                }
            }
        }
    }

    public function formMasters()
    {
        $db = Database::connect();
        $this->ensureExtraColumns($db);
        ClientsController::ensureAndSeed($db, $this->companyId());

        $projects = $db->table('projects')
            ->select('id, project_code, project_name, client_name')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->orderBy('id', 'DESC')
            ->get()
            ->getResultArray();

        $clients = $db->table('clients')
            ->select('id, client_code, client_name')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->orderBy('id', 'DESC')
            ->get()
            ->getResultArray();

        $users = $db->table('users')
            ->select('id, name, role')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->where('is_active', 1)
            ->orderBy('name', 'ASC')
            ->get()
            ->getResultArray();

        return $this->ok([
            'site_types'    => $this->siteTypes,
            'site_statuses' => $this->siteStatuses,
            'projects'      => $projects,
            'clients'       => $clients,
            'users'         => $users,
        ], 'Site form masters fetched.');
    }

    public function mapLocations()
    {
        $db = Database::connect();
        $locations = $db->table('project_sites s')
            ->select('s.id, s.site_code, s.site_name, s.latitude, s.longitude, s.geofence_radius_m, s.city, s.state_name, s.site_status_id, s.progress_percentage, p.project_name')
            ->join('projects p', 'p.id = s.project_id', 'left')
            ->where('s.company_id', $this->companyId())
            ->where('s.deleted_at', null)
            ->where('s.latitude IS NOT NULL')
            ->where('s.longitude IS NOT NULL')
            ->get()
            ->getResultArray();

        return $this->ok(['locations' => $locations], 'Site map locations fetched.');
    }

    public function index()
    {
        $db = Database::connect();
        $search = trim((string) ($this->request->getGet('search') ?? ''));
        $projectId = $this->request->getGet('project_id');
        $statusId = $this->request->getGet('status_id');

        $builder = $db->table('project_sites s')
            ->select('s.*, p.project_code, p.project_name')
            ->join('projects p', 'p.id = s.project_id', 'left')
            ->where('s.company_id', $this->companyId())
            ->where('s.deleted_at', null);

        if ($search !== '') {
            $builder->groupStart()
                ->like('s.site_name', $search)
                ->orLike('s.site_code', $search)
                ->orLike('s.city', $search)
                ->orLike('p.project_name', $search)
                ->groupEnd();
        }
        if ($projectId) {
            $builder->where('s.project_id', (int) $projectId);
        }
        if ($statusId) {
            $builder->where('s.site_status_id', (int) $statusId);
        }

        $sites = $builder->orderBy('s.id', 'DESC')->get()->getResultArray();
        return $this->ok(['sites' => $sites], 'Sites fetched.');
    }

    public function show($id = null)
    {
        $db = Database::connect();
        $site = $db->table('project_sites s')
            ->select('s.*, p.project_code, p.project_name')
            ->join('projects p', 'p.id = s.project_id', 'left')
            ->where('s.id', (int) $id)
            ->where('s.company_id', $this->companyId())
            ->where('s.deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$site) {
            return $this->failMsg('Site not found.', 404);
        }
        return $this->ok(['site' => $site], 'Site fetched.');
    }

    public function create()
    {
        $b = $this->jsonBody();
        if (empty($b['site_name']) || empty($b['project_id'])) {
            return $this->failMsg('Site name and project are required.', 422);
        }

        $model = new ProjectSiteModel();
        $code = !empty($b['site_code']) ? trim((string) $b['site_code']) : ('SITE-' . substr((string) time(), -4));

        $newId = $model->insert([
            'company_id'           => $this->companyId(),
            'project_id'           => (int) ($b['project_id'] ?: 1),
            'client_id'            => !empty($b['client_id']) ? (int) $b['client_id'] : null,
            'client_name'          => $b['client_name'] ?? null,
            'site_code'            => $code,
            'site_name'            => trim((string) $b['site_name']),
            'site_type_id'         => (int) ($b['site_type_id'] ?? 1),
            'site_status_id'       => (int) ($b['site_status_id'] ?? 2),
            'is_primary'           => !empty($b['is_primary']) ? 1 : 0,
            'address_line1'        => $b['address_line1'] ?? null,
            'landmark'             => $b['landmark'] ?? null,
            'city'                 => $b['city'] ?? null,
            'district'             => $b['district'] ?? null,
            'state_name'           => $b['state_name'] ?? null,
            'postal_code'          => $b['postal_code'] ?? null,
            'latitude'             => isset($b['latitude']) && $b['latitude'] !== '' ? (float) $b['latitude'] : null,
            'longitude'            => isset($b['longitude']) && $b['longitude'] !== '' ? (float) $b['longitude'] : null,
            'geofence_radius_m'    => (int) ($b['geofence_radius_m'] ?? 100),
            'contract_value'       => isset($b['contract_value']) && $b['contract_value'] !== '' ? (float) $b['contract_value'] : null,
            'contact_name'         => $b['contact_name'] ?? null,
            'contact_phone'        => $b['contact_phone'] ?? null,
            'site_engineer_name'   => $b['site_engineer_name'] ?? null,
            'project_manager_name' => $b['project_manager_name'] ?? null,
            'supervisor_name'      => $b['supervisor_name'] ?? null,
            'planned_start_date'   => $b['planned_start_date'] ?? null,
            'expected_end_date'    => $b['expected_end_date'] ?? null,
            'progress_percentage'  => (float) ($b['progress_percentage'] ?? 0),
            'notes'                => $b['notes'] ?? null,
            'created_by'           => $this->userId(),
        ]);

        return $this->ok(['site' => $model->find($newId)], 'Site created.', 201);
    }

    public function update($id = null)
    {
        $model = new ProjectSiteModel();
        $existing = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$existing) {
            return $this->failMsg('Site not found.', 404);
        }

        $b = $this->jsonBody();
        $b['updated_by'] = $this->userId();
        $model->update((int) $id, $b);
        return $this->ok(['site' => $model->find((int) $id)], 'Site updated.');
    }

    public function delete($id = null)
    {
        $model = new ProjectSiteModel();
        $model->where('company_id', $this->companyId())->delete((int) $id);
        return $this->ok(['id' => (int) $id], 'Site deleted.');
    }

    public function dashboard($id = null)
    {
        $db = Database::connect();
        $site = $db->table('project_sites s')
            ->select('s.*, p.project_code, p.project_name, p.client_name, p.contract_value')
            ->join('projects p', 'p.id = s.project_id', 'left')
            ->where('s.id', (int) $id)
            ->where('s.company_id', $this->companyId())
            ->where('s.deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$site) {
            return $this->failMsg('Site not found.', 404);
        }

        $workOrders = $db->table('subcontract_work_orders w')
            ->select('w.*, sc.contractor_name')
            ->join('subcontractors sc', 'sc.id = w.subcontractor_id', 'left')
            ->where('w.company_id', $this->companyId())
            ->where('w.site_id', (int) $id)
            ->where('w.deleted_at', null)
            ->get()
            ->getResultArray();

        $dailyReports = $db->table('daily_site_reports')
            ->where('company_id', $this->companyId())
            ->where('site_id', (int) $id)
            ->where('deleted_at', null)
            ->orderBy('report_date', 'DESC')
            ->get()
            ->getResultArray();

        $attendance = $db->table('labour_attendance_entries')
            ->where('company_id', $this->companyId())
            ->where('site_id', (int) $id)
            ->where('deleted_at', null)
            ->orderBy('attendance_date', 'DESC')
            ->get()
            ->getResultArray();

        $materials = $db->table('daily_material_consumption')
            ->where('company_id', $this->companyId())
            ->where('site_id', (int) $id)
            ->where('deleted_at', null)
            ->orderBy('log_date', 'DESC')
            ->get()
            ->getResultArray();

        $expenses = $db->table('expense_bills')
            ->where('company_id', $this->companyId())
            ->where('site_id', (int) $id)
            ->where('deleted_at', null)
            ->orderBy('bill_date', 'DESC')
            ->get()
            ->getResultArray();

        $totalWorkforce = array_sum(array_map(fn($a) => (int) $a['headcount'], $attendance));
        $totalLabourCost = array_sum(array_map(fn($a) => (float) $a['total_cost'], $attendance));
        $totalExpense = array_sum(array_map(fn($e) => (float) $e['amount'], $expenses));
        $totalAwardedWo = array_sum(array_map(fn($w) => (float) $w['awarded_value'], $workOrders));

        return $this->ok([
            'site' => $site,
            'metrics' => [
                'progress_percentage' => (float) $site['progress_percentage'],
                'total_workforce'     => $totalWorkforce,
                'total_labour_cost'   => $totalLabourCost,
                'total_expense'       => $totalExpense,
                'total_awarded_wo'    => $totalAwardedWo,
                'dpr_count'           => count($dailyReports),
            ],
            'work_orders'   => $workOrders,
            'daily_reports' => $dailyReports,
            'attendance'    => $attendance,
            'materials'     => $materials,
            'expenses'      => $expenses,
        ], 'Site dashboard fetched.');
    }

    public function statusHistory($id = null)
    {
        $db = Database::connect();
        $history = $db->table('site_status_history')
            ->where('company_id', $this->companyId())
            ->where('site_id', (int) $id)
            ->orderBy('id', 'DESC')
            ->get()
            ->getResultArray();

        return $this->ok(['history' => $history], 'Site status history fetched.');
    }

    public function changeStatus($id = null)
    {
        $b = $this->jsonBody();
        $model = new ProjectSiteModel();
        $existing = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$existing) {
            return $this->failMsg('Site not found.', 404);
        }

        $toStatus = (int) ($b['to_status_id'] ?? $existing['site_status_id']);
        $model->update((int) $id, ['site_status_id' => $toStatus, 'updated_by' => $this->userId()]);

        $db = Database::connect();
        $db->table('site_status_history')->insert([
            'company_id'      => $this->companyId(),
            'site_id'         => (int) $id,
            'from_status_id'  => $existing['site_status_id'],
            'to_status_id'    => $toStatus,
            'remarks'         => $b['remarks'] ?? '',
            'changed_by_name' => $this->userName(),
        ]);

        return $this->ok(['id' => (int) $id, 'site_status_id' => $toStatus], 'Site status changed.');
    }

    private function ensureLabourLogsTable($db): void
    {
        if ($db->tableExists('site_daily_labour_logs')) {
            return;
        }
        if ($db->DBDriver === 'SQLite3') {
            $db->query("CREATE TABLE IF NOT EXISTS site_daily_labour_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                site_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                subcontractor_id INTEGER NOT NULL,
                log_date TEXT NOT NULL,
                items_json TEXT NOT NULL,
                total_amount REAL NOT NULL DEFAULT 0,
                filled_items_count INTEGER NOT NULL DEFAULT 0,
                created_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )");
        } else {
            $db->query("CREATE TABLE IF NOT EXISTS site_daily_labour_logs (
                id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                company_id BIGINT UNSIGNED NOT NULL,
                site_id BIGINT UNSIGNED NOT NULL,
                project_id BIGINT UNSIGNED NOT NULL,
                subcontractor_id BIGINT UNSIGNED NOT NULL,
                log_date DATE NOT NULL,
                items_json JSON NOT NULL,
                total_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
                filled_items_count INT NOT NULL DEFAULT 0,
                created_by BIGINT UNSIGNED NULL,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                deleted_at DATETIME NULL,
                INDEX idx_sdll_site_date (company_id, site_id, log_date)
            )");
        }
    }

    public function labourEntries($id = null)
    {
        $db = Database::connect();
        $this->ensureLabourLogsTable($db);

        $entries = $db->table('site_daily_labour_logs l')
            ->select('l.*, sc.contractor_name, sc.contractor_code, t.contractor_type_name')
            ->join('subcontractors sc', 'sc.id = l.subcontractor_id', 'left')
            ->join('subcontractors_contractor_type_masters t', 't.id = sc.contractor_type_id', 'left')
            ->where('l.company_id', $this->companyId())
            ->where('l.site_id', (int) $id)
            ->where('l.deleted_at', null)
            ->orderBy('l.log_date', 'DESC')
            ->orderBy('l.id', 'DESC')
            ->get()
            ->getResultArray();

        foreach ($entries as &$e) {
            $e['items'] = json_decode($e['items_json'] ?? '[]', true) ?: [];
            unset($e['items_json']);
        }

        return $this->ok(['entries' => $entries], 'Daily labour entries fetched.');
    }

    public function saveLabourEntry($id = null)
    {
        $db = Database::connect();
        $this->ensureLabourLogsTable($db);

        $site = $db->table('project_sites')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$site) {
            return $this->failMsg('Site not found.', 404);
        }

        $b = $this->jsonBody();
        $subId = (int) ($b['subcontractor_id'] ?? 0);
        $logDate = trim((string) ($b['log_date'] ?? date('Y-m-d')));
        $items = $b['items'] ?? [];

        if ($subId <= 0 || !is_array($items)) {
            return $this->failMsg('Subcontractor and items are required.', 422);
        }

        $filled = array_values(array_filter($items, fn($it) => (float) ($it['qty'] ?? 0) > 0));
        $totalAmount = array_sum(array_map(fn($it) => (float) ($it['qty'] ?? 0) * (float) ($it['rate'] ?? 0), $filled));

        $existing = $db->table('site_daily_labour_logs')
            ->where('company_id', $this->companyId())
            ->where('site_id', (int) $id)
            ->where('subcontractor_id', $subId)
            ->where('log_date', $logDate)
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        $payload = [
            'company_id'         => $this->companyId(),
            'site_id'            => (int) $id,
            'project_id'         => (int) $site['project_id'],
            'subcontractor_id'   => $subId,
            'log_date'           => $logDate,
            'items_json'         => json_encode($items),
            'total_amount'       => $totalAmount,
            'filled_items_count' => count($filled),
            'created_by'         => $this->userId(),
        ];

        if ($existing) {
            $db->table('site_daily_labour_logs')->where('id', $existing['id'])->update($payload);
            $entryId = $existing['id'];
        } else {
            $db->table('site_daily_labour_logs')->insert($payload);
            $entryId = $db->insertID();
        }

        return $this->ok(['id' => (int) $entryId, 'total_amount' => $totalAmount, 'filled_items_count' => count($filled)], 'Daily labour entry saved.', 201);
    }

    public function deleteLabourEntry($id = null, $entryId = null)
    {
        $db = Database::connect();
        $this->ensureLabourLogsTable($db);
        $db->table('site_daily_labour_logs')
            ->where('id', (int) $entryId)
            ->where('site_id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update(['deleted_at' => date('Y-m-d H:i:s')]);
        return $this->ok(['id' => (int) $entryId], 'Labour entry deleted.');
    }
}
