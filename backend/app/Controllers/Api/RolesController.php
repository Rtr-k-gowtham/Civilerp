<?php

namespace App\Controllers\Api;

use Config\Database;

class RolesController extends BaseApiController
{
    public const PERMISSION_GROUPS = [
        [
            'module' => 'Projects',
            'items'  => [
                ['key' => 'project.view', 'label' => 'View Projects'],
                ['key' => 'project.create', 'label' => 'Create Projects'],
                ['key' => 'project.update', 'label' => 'Edit Projects & Team'],
                ['key' => 'project.delete', 'label' => 'Delete Projects'],
                ['key' => 'project.change_status', 'label' => 'Change Project Status'],
            ],
        ],
        [
            'module' => 'Sites',
            'items'  => [
                ['key' => 'site.view', 'label' => 'View Sites & Dashboard'],
                ['key' => 'site.create', 'label' => 'Create Sites'],
                ['key' => 'site.update', 'label' => 'Edit Sites & Status'],
                ['key' => 'site.delete', 'label' => 'Delete Sites'],
            ],
        ],
        [
            'module' => 'Subcontractors',
            'items'  => [
                ['key' => 'subcontractors.view', 'label' => 'View Contractors & Rates'],
                ['key' => 'subcontractors.manage', 'label' => 'Manage Contractors, KYC & Templates'],
            ],
        ],
        [
            'module' => 'Reports',
            'items'  => [
                ['key' => 'report.view', 'label' => 'View & Export Reports'],
            ],
        ],
        [
            'module' => 'Administration',
            'items'  => [
                ['key' => 'users.manage', 'label' => 'Users, Roles & Settings'],
            ],
        ],
    ];

    public static function ensureAndSeed($db, int $companyId): void
    {
        if (!$db->tableExists('role_permissions')) {
            if ($db->DBDriver === 'SQLite3') {
                $db->query("CREATE TABLE IF NOT EXISTS role_permissions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    company_id INTEGER NOT NULL,
                    role_code TEXT NOT NULL,
                    role_label TEXT NOT NULL,
                    description TEXT,
                    permissions TEXT NOT NULL,
                    is_system INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                )");
            } else {
                $db->query("CREATE TABLE IF NOT EXISTS role_permissions (
                    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                    company_id BIGINT UNSIGNED NOT NULL,
                    role_code VARCHAR(60) NOT NULL,
                    role_label VARCHAR(120) NOT NULL,
                    description VARCHAR(255) NULL,
                    permissions JSON NOT NULL,
                    is_system TINYINT(1) NOT NULL DEFAULT 0,
                    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    INDEX idx_rp_company_code (company_id, role_code)
                )");
            }
        }

        $count = $db->table('role_permissions')->where('company_id', $companyId)->countAllResults();
        if ($count > 0) {
            return;
        }

        $allPerms = [
            'project.view', 'project.create', 'project.update', 'project.delete', 'project.change_status',
            'site.view', 'site.create', 'site.update', 'site.delete',
            'subcontractors.view', 'subcontractors.manage',
            'report.view', 'users.manage',
        ];

        $defaults = [
            ['superadmin', 'Super Admin', 'Unrestricted access across all modules', $allPerms, 1],
            ['admin', 'Admin', 'Full operational and user management access', $allPerms, 1],
            ['project_manager', 'Project Manager', 'Manages projects, sites, contractors & reports', [
                'project.view', 'project.create', 'project.update', 'project.change_status',
                'site.view', 'site.create', 'site.update',
                'subcontractors.view', 'subcontractors.manage', 'report.view',
            ], 1],
            ['site_engineer', 'Site Engineer', 'Field site updates, progress & contractor view', [
                'project.view', 'site.view', 'site.update', 'subcontractors.view', 'report.view',
            ], 1],
            ['supervisor', 'Supervisor', 'Read-only field tracking for sites & contractors', [
                'project.view', 'site.view', 'subcontractors.view',
            ], 1],
        ];

        foreach ($defaults as [$code, $label, $desc, $perms, $sys]) {
            $db->table('role_permissions')->insert([
                'company_id'  => $companyId,
                'role_code'   => $code,
                'role_label'  => $label,
                'description' => $desc,
                'permissions' => json_encode($perms),
                'is_system'   => $sys,
            ]);
        }
    }

    public function index()
    {
        $db = Database::connect();
        self::ensureAndSeed($db, $this->companyId());

        $roles = $db->table('role_permissions')
            ->where('company_id', $this->companyId())
            ->orderBy('id', 'ASC')
            ->get()
            ->getResultArray();

        foreach ($roles as &$r) {
            $r['permissions'] = json_decode($r['permissions'] ?? '[]', true) ?: [];
            $r['is_system'] = (int) $r['is_system'];
        }

        return $this->ok([
            'roles'             => $roles,
            'permission_groups' => self::PERMISSION_GROUPS,
        ], 'Roles matrix fetched.');
    }

    public function create()
    {
        $b = $this->jsonBody();
        $label = trim((string) ($b['role_label'] ?? ''));
        $code = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '_', trim((string) ($b['role_code'] ?? $label))));
        $code = trim($code, '_');

        if ($label === '' || $code === '') {
            return $this->failMsg('Role name is required.', 422);
        }

        $db = Database::connect();
        self::ensureAndSeed($db, $this->companyId());

        $exists = $db->table('role_permissions')
            ->where('company_id', $this->companyId())
            ->where('role_code', $code)
            ->get()
            ->getRowArray();

        if ($exists) {
            return $this->failMsg('A role with this code already exists.', 409);
        }

        $perms = is_array($b['permissions'] ?? null) ? $b['permissions'] : ['project.view', 'site.view'];
        $db->table('role_permissions')->insert([
            'company_id'  => $this->companyId(),
            'role_code'   => $code,
            'role_label'  => $label,
            'description' => trim((string) ($b['description'] ?? '')),
            'permissions' => json_encode(array_values($perms)),
            'is_system'   => 0,
        ]);

        return $this->ok(['role_code' => $code], 'Role created.', 201);
    }

    public function saveMatrix()
    {
        $b = $this->jsonBody();
        $updates = $b['roles'] ?? [];
        if (!is_array($updates)) {
            return $this->failMsg('Invalid matrix payload.', 422);
        }

        $db = Database::connect();
        self::ensureAndSeed($db, $this->companyId());

        foreach ($updates as $item) {
            $code = (string) ($item['role_code'] ?? '');
            if ($code === '' || $code === 'superadmin') {
                continue;
            }
            $perms = is_array($item['permissions'] ?? null) ? array_values($item['permissions']) : [];
            $db->table('role_permissions')
                ->where('company_id', $this->companyId())
                ->where('role_code', $code)
                ->update([
                    'permissions' => json_encode($perms),
                    'updated_at'  => date('Y-m-d H:i:s'),
                ]);

            // Sync updated permissions to existing users with this role
            $db->table('users')
                ->where('company_id', $this->companyId())
                ->where('role', $code)
                ->where('deleted_at', null)
                ->update(['permissions' => json_encode($perms)]);
        }

        return $this->ok(['saved' => true], 'Roles & permissions matrix saved.');
    }

    public function delete($code = null)
    {
        if (!$code || $code === 'superadmin' || $code === 'admin') {
            return $this->failMsg('System core roles cannot be deleted.', 422);
        }
        $db = Database::connect();
        $db->table('role_permissions')
            ->where('company_id', $this->companyId())
            ->where('role_code', (string) $code)
            ->where('is_system', 0)
            ->delete();

        return $this->ok(['role_code' => $code], 'Custom role deleted.');
    }
}
