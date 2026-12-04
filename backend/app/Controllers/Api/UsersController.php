<?php

namespace App\Controllers\Api;

use Config\Database;

class UsersController extends BaseApiController
{
    private array $rolePresets = [
        'superadmin' => [
            'subcontractors.view', 'subcontractors.manage',
            'site.view', 'site.create', 'site.update', 'site.delete',
            'project.view', 'project.create', 'project.update', 'project.delete', 'project.change_status',
            'report.view', 'users.manage',
        ],
        'admin' => [
            'subcontractors.view', 'subcontractors.manage',
            'site.view', 'site.create', 'site.update', 'site.delete',
            'project.view', 'project.create', 'project.update', 'project.delete', 'project.change_status',
            'report.view', 'users.manage',
        ],
        'project_manager' => [
            'subcontractors.view', 'subcontractors.manage',
            'site.view', 'site.create', 'site.update',
            'project.view', 'project.create', 'project.update', 'project.change_status',
            'report.view',
        ],
        'site_engineer' => [
            'subcontractors.view',
            'site.view', 'site.update',
            'project.view',
            'report.view',
        ],
        'supervisor' => [
            'subcontractors.view',
            'site.view',
            'project.view',
        ],
    ];

    public function masters()
    {
        $db = Database::connect();
        RolesController::ensureAndSeed($db, $this->companyId());
        $rows = $db->table('role_permissions')
            ->where('company_id', $this->companyId())
            ->orderBy('id', 'ASC')
            ->get()
            ->getResultArray();

        $roles = [];
        $presets = [];
        foreach ($rows as $r) {
            $roles[] = ['code' => $r['role_code'], 'label' => $r['role_label']];
            $presets[$r['role_code']] = json_decode($r['permissions'] ?? '[]', true) ?: [];
        }

        return $this->ok([
            'roles'        => $roles,
            'role_presets' => $presets,
        ], 'User masters fetched.');
    }

    public function index()
    {
        $db = Database::connect();
        $search = trim((string) ($this->request->getGet('search') ?? ''));
        $role = trim((string) ($this->request->getGet('role') ?? ''));

        $builder = $db->table('users')
            ->select('id, company_id, name, email, role, permissions, is_active, created_at, updated_at')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null);

        if ($search !== '') {
            $builder->groupStart()
                ->like('name', $search)
                ->orLike('email', $search)
                ->orLike('role', $search)
                ->groupEnd();
        }
        if ($role !== '') {
            $builder->where('role', $role);
        }

        $users = $builder->orderBy('id', 'DESC')->get()->getResultArray();
        foreach ($users as &$u) {
            $perms = json_decode($u['permissions'] ?? '[]', true);
            $u['permissions'] = is_array($perms) ? $perms : [];
            $u['is_active'] = (int) $u['is_active'];
        }

        return $this->ok(['users' => $users], 'Users fetched.');
    }

    public function create()
    {
        $b = $this->jsonBody();
        $name = trim((string) ($b['name'] ?? ''));
        $email = strtolower(trim((string) ($b['email'] ?? '')));
        $password = (string) ($b['password'] ?? '');
        $role = trim((string) ($b['role'] ?? 'site_engineer'));

        if ($name === '' || $email === '' || strlen($password) < 6) {
            return $this->failMsg('Name, valid email, and password (min 6 characters) are required.', 422);
        }

        $db = Database::connect();
        $exists = $db->table('users')->where('email', $email)->where('deleted_at', null)->get()->getRowArray();
        if ($exists) {
            return $this->failMsg('A user with this email already exists.', 409);
        }

        $perms = $b['permissions'] ?? ($this->rolePresets[$role] ?? $this->rolePresets['supervisor']);
        if (!is_array($perms)) {
            $perms = $this->rolePresets[$role] ?? [];
        }

        $db->table('users')->insert([
            'company_id'    => $this->companyId(),
            'name'          => $name,
            'email'         => $email,
            'password_hash' => password_hash($password, PASSWORD_BCRYPT),
            'role'          => $role,
            'permissions'   => json_encode(array_values($perms)),
            'is_active'     => isset($b['is_active']) ? ($b['is_active'] ? 1 : 0) : 1,
        ]);

        $id = $db->insertID();
        $user = $db->table('users')
            ->select('id, company_id, name, email, role, permissions, is_active, created_at')
            ->where('id', $id)
            ->get()
            ->getRowArray();
        $user['permissions'] = json_decode($user['permissions'] ?? '[]', true) ?: [];

        return $this->ok(['user' => $user], 'User created.', 201);
    }

    public function update($id = null)
    {
        $db = Database::connect();
        $existing = $db->table('users')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$existing) {
            return $this->failMsg('User not found.', 404);
        }

        $b = $this->jsonBody();
        $role = trim((string) ($b['role'] ?? $existing['role']));
        $perms = $b['permissions'] ?? json_decode($existing['permissions'] ?? '[]', true);
        if (!is_array($perms)) {
            $perms = $this->rolePresets[$role] ?? [];
        }

        $updateData = [
            'name'        => trim((string) ($b['name'] ?? $existing['name'])),
            'email'       => strtolower(trim((string) ($b['email'] ?? $existing['email']))),
            'role'        => $role,
            'permissions' => json_encode(array_values($perms)),
            'is_active'   => isset($b['is_active']) ? ($b['is_active'] ? 1 : 0) : (int) $existing['is_active'],
            'updated_at'  => date('Y-m-d H:i:s'),
        ];

        $db->table('users')->where('id', (int) $id)->update($updateData);
        $updated = $db->table('users')
            ->select('id, company_id, name, email, role, permissions, is_active, created_at, updated_at')
            ->where('id', (int) $id)
            ->get()
            ->getRowArray();
        $updated['permissions'] = json_decode($updated['permissions'] ?? '[]', true) ?: [];

        return $this->ok(['user' => $updated], 'User updated.');
    }

    public function delete($id = null)
    {
        if ((int) $id === $this->userId()) {
            return $this->failMsg('You cannot delete your own active account.', 422);
        }
        $db = Database::connect();
        $db->table('users')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update(['deleted_at' => date('Y-m-d H:i:s'), 'is_active' => 0]);

        return $this->ok(['id' => (int) $id], 'User deleted.');
    }

    public function toggleStatus($id = null)
    {
        if ((int) $id === $this->userId()) {
            return $this->failMsg('You cannot deactivate your own active account.', 422);
        }
        $db = Database::connect();
        $existing = $db->table('users')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$existing) {
            return $this->failMsg('User not found.', 404);
        }

        $next = ((int) $existing['is_active'] === 1) ? 0 : 1;
        $db->table('users')->where('id', (int) $id)->update(['is_active' => $next, 'updated_at' => date('Y-m-d H:i:s')]);
        return $this->ok(['id' => (int) $id, 'is_active' => $next], 'User status updated.');
    }

    public function resetPassword($id = null)
    {
        $b = $this->jsonBody();
        $newPassword = (string) ($b['new_password'] ?? '');
        if (strlen($newPassword) < 6) {
            return $this->failMsg('New password must be at least 6 characters.', 422);
        }

        $db = Database::connect();
        $existing = $db->table('users')
            ->where('id', (int) $id)
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$existing) {
            return $this->failMsg('User not found.', 404);
        }

        $db->table('users')->where('id', (int) $id)->update([
            'password_hash' => password_hash($newPassword, PASSWORD_BCRYPT),
            'updated_at'    => date('Y-m-d H:i:s'),
        ]);

        return $this->ok(['id' => (int) $id], 'Password reset successfully.');
    }
}
