<?php

namespace App\Controllers\Api;

use Config\Database;

class ClientsController extends BaseApiController
{
    public static function ensureAndSeed($db, int $companyId): void
    {
        if (!$db->tableExists('clients')) {
            if ($db->DBDriver === 'SQLite3') {
                $db->query("CREATE TABLE IF NOT EXISTS clients (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    company_id INTEGER NOT NULL,
                    client_code TEXT NOT NULL,
                    client_name TEXT NOT NULL,
                    company_name TEXT,
                    contact_person TEXT,
                    phone TEXT,
                    email TEXT,
                    gstin TEXT,
                    pan TEXT,
                    address_line1 TEXT,
                    city TEXT,
                    state_name TEXT,
                    postal_code TEXT,
                    status_id INTEGER NOT NULL DEFAULT 1,
                    notes TEXT,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    deleted_at TEXT
                )");
            } else {
                $db->query("CREATE TABLE IF NOT EXISTS clients (
                    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                    company_id BIGINT UNSIGNED NOT NULL,
                    client_code VARCHAR(40) NOT NULL,
                    client_name VARCHAR(180) NOT NULL,
                    company_name VARCHAR(180) NULL,
                    contact_person VARCHAR(120) NULL,
                    phone VARCHAR(30) NULL,
                    email VARCHAR(150) NULL,
                    gstin VARCHAR(20) NULL,
                    pan VARCHAR(20) NULL,
                    address_line1 VARCHAR(200) NULL,
                    city VARCHAR(100) NULL,
                    state_name VARCHAR(100) NULL,
                    postal_code VARCHAR(20) NULL,
                    status_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
                    notes TEXT NULL,
                    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    deleted_at DATETIME NULL,
                    INDEX idx_clients_company (company_id)
                )");
            }
        }

        $count = $db->table('clients')->where('company_id', $companyId)->where('deleted_at', null)->countAllResults();
        if ($count > 0) {
            return;
        }

        $db->table('clients')->insertBatch([
            [
                'company_id'     => $companyId,
                'client_code'    => 'CLI-2026-001',
                'client_name'    => 'Prestige Skyline Towers',
                'company_name'   => 'Prestige Skyline Infra Pvt Ltd',
                'contact_person' => 'Raghavendra Rao',
                'phone'          => '9845001122',
                'email'          => 'projects@prestigeskyline.in',
                'gstin'          => '29AABCP1122F1Z4',
                'city'           => 'Bengaluru',
                'state_name'     => 'Karnataka',
                'status_id'      => 1,
            ],
            [
                'company_id'     => $companyId,
                'client_code'    => 'CLI-2026-002',
                'client_name'    => 'Kaveri Metro Authority',
                'company_name'   => 'Kaveri Metro Rail Corp',
                'contact_person' => 'Meenakshi Sundaram',
                'phone'          => '9845003344',
                'email'          => 'civil@kaverimetro.gov.in',
                'gstin'          => '29AAACK3344M1Z8',
                'city'           => 'Bengaluru',
                'state_name'     => 'Karnataka',
                'status_id'      => 1,
            ],
            [
                'company_id'     => $companyId,
                'client_code'    => 'CLI-2026-003',
                'client_name'    => 'GreenValley Residences',
                'company_name'   => 'GreenValley Developers LLP',
                'contact_person' => 'Suresh Babu',
                'phone'          => '9886005566',
                'email'          => 'procurement@greenvalley.co.in',
                'gstin'          => '29AADFG5566L1Z2',
                'city'           => 'Bengaluru',
                'state_name'     => 'Karnataka',
                'status_id'      => 1,
            ],
        ]);
    }

    private function generateCode($db): string
    {
        $year = date('Y');
        $prefix = "CLI-{$year}-";
        $rows = $db->table('clients')
            ->select('client_code')
            ->where('company_id', $this->companyId())
            ->like('client_code', $prefix, 'after')
            ->get()
            ->getResultArray();
        $existing = array_column($rows, 'client_code');
        $seq = count($existing) + 1;
        while (in_array($prefix . str_pad((string) $seq, 3, '0', STR_PAD_LEFT), $existing, true)) {
            $seq++;
        }
        return $prefix . str_pad((string) $seq, 3, '0', STR_PAD_LEFT);
    }

    public function index()
    {
        $db = Database::connect();
        self::ensureAndSeed($db, $this->companyId());

        $search = trim((string) ($this->request->getGet('search') ?? ''));
        $status = $this->request->getGet('status_id');

        $builder = $db->table('clients')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null);

        if ($search !== '') {
            $builder->groupStart()
                ->like('client_name', $search)
                ->orLike('client_code', $search)
                ->orLike('contact_person', $search)
                ->orLike('phone', $search)
                ->orLike('city', $search)
                ->groupEnd();
        }
        if ($status) {
            $builder->where('status_id', (int) $status);
        }

        $clients = $builder->orderBy('id', 'DESC')->get()->getResultArray();
        return $this->ok(['clients' => $clients], 'Clients fetched.');
    }

    public function create()
    {
        $b = $this->jsonBody();
        if (empty($b['client_name'])) {
            return $this->failMsg('Client name is required.', 422);
        }
        $db = Database::connect();
        self::ensureAndSeed($db, $this->companyId());

        $code = !empty($b['client_code']) ? trim((string) $b['client_code']) : $this->generateCode($db);
        $db->table('clients')->insert([
            'company_id'     => $this->companyId(),
            'client_code'    => $code,
            'client_name'    => trim((string) $b['client_name']),
            'company_name'   => $b['company_name'] ?? null,
            'contact_person' => $b['contact_person'] ?? null,
            'phone'          => $b['phone'] ?? null,
            'email'          => $b['email'] ?? null,
            'gstin'          => $b['gstin'] ?? null,
            'pan'            => $b['pan'] ?? null,
            'address_line1'  => $b['address_line1'] ?? null,
            'city'           => $b['city'] ?? null,
            'state_name'     => $b['state_name'] ?? null,
            'postal_code'    => $b['postal_code'] ?? null,
            'status_id'      => (int) ($b['status_id'] ?? 1),
            'notes'          => $b['notes'] ?? null,
        ]);

        $id = $db->insertID();
        $client = $db->table('clients')->where('id', $id)->get()->getRowArray();
        return $this->ok(['client' => $client], 'Client created.', 201);
    }

    public function update($id = null)
    {
        $db = Database::connect();
        $existing = $db->table('clients')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$existing) {
            return $this->failMsg('Client not found.', 404);
        }

        $b = $this->jsonBody();
        $db->table('clients')->where('id', (int) $id)->update([
            'client_name'    => $b['client_name'] ?? $existing['client_name'],
            'company_name'   => $b['company_name'] ?? $existing['company_name'],
            'contact_person' => $b['contact_person'] ?? $existing['contact_person'],
            'phone'          => $b['phone'] ?? $existing['phone'],
            'email'          => $b['email'] ?? $existing['email'],
            'gstin'          => $b['gstin'] ?? $existing['gstin'],
            'pan'            => $b['pan'] ?? $existing['pan'],
            'address_line1'  => $b['address_line1'] ?? $existing['address_line1'],
            'city'           => $b['city'] ?? $existing['city'],
            'state_name'     => $b['state_name'] ?? $existing['state_name'],
            'postal_code'    => $b['postal_code'] ?? $existing['postal_code'],
            'status_id'      => isset($b['status_id']) ? (int) $b['status_id'] : (int) $existing['status_id'],
            'notes'          => $b['notes'] ?? $existing['notes'],
            'updated_at'     => date('Y-m-d H:i:s'),
        ]);

        $updated = $db->table('clients')->where('id', (int) $id)->get()->getRowArray();
        return $this->ok(['client' => $updated], 'Client updated.');
    }

    public function delete($id = null)
    {
        $db = Database::connect();
        $db->table('clients')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update(['deleted_at' => date('Y-m-d H:i:s')]);
        return $this->ok(['id' => (int) $id], 'Client deleted.');
    }

    public function toggleStatus($id = null)
    {
        $db = Database::connect();
        $existing = $db->table('clients')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();
        if (!$existing) {
            return $this->failMsg('Client not found.', 404);
        }
        $next = ((int) $existing['status_id'] === 1) ? 2 : 1;
        $db->table('clients')->where('id', (int) $id)->update(['status_id' => $next]);
        return $this->ok(['id' => (int) $id, 'status_id' => $next], 'Client status updated.');
    }
}
