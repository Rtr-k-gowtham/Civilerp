<?php

namespace App\Controllers\Api;

use App\Libraries\DbBootstrap;
use App\Libraries\JwtService;
use Config\Database;

class AuthController extends BaseApiController
{
    public function health()
    {
        DbBootstrap::ensureInitialized();
        $db = Database::connect();
        return $this->ok([
            'driver'    => $db->DBDriver,
            'framework' => 'CodeIgniter 4',
            'timestamp' => date('c'),
        ], 'Civil ERP CI4 API is healthy.');
    }

    public function login()
    {
        DbBootstrap::ensureInitialized();
        $body = $this->jsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (!$email || !$password) {
            return $this->failMsg('Email and password are required.', 422);
        }

        $db = Database::connect();
        $user = $db->table('users')
            ->where('email', $email)
            ->where('is_active', 1)
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            return $this->failMsg('Invalid credentials.', 401);
        }

        $permissions = json_decode($user['permissions'] ?? '[]', true);
        if (!is_array($permissions)) {
            $permissions = [];
        }

        $company = $db->table('companies')
            ->select('id, company_code, company_name, gstin')
            ->where('id', $user['company_id'])
            ->get()
            ->getRowArray();

        $userPayload = [
            'id'          => (int) $user['id'],
            'company_id'  => (int) $user['company_id'],
            'name'        => $user['name'],
            'email'       => $user['email'],
            'role'        => $user['role'],
            'permissions' => $permissions,
        ];

        $token = JwtService::encode($userPayload);
        return $this->ok([
            'token'   => $token,
            'user'    => $userPayload,
            'company' => $company,
        ], 'Signed in successfully.');
    }

    public function me()
    {
        $db = Database::connect();
        $company = $db->table('companies')
            ->select('id, company_code, company_name, gstin')
            ->where('id', $this->companyId())
            ->get()
            ->getRowArray();

        return $this->ok([
            'user'    => $this->authUser(),
            'company' => $company,
        ], 'Profile fetched.');
    }

    public function changePassword()
    {
        $b = $this->jsonBody();
        $current = (string) ($b['current_password'] ?? '');
        $next = (string) ($b['new_password'] ?? '');

        if ($current === '' || strlen($next) < 6) {
            return $this->failMsg('Current password and a new password (min 6 chars) are required.', 422);
        }

        $db = Database::connect();
        $user = $db->table('users')
            ->where('id', $this->userId())
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$user || !password_verify($current, $user['password_hash'])) {
            return $this->failMsg('Current password is incorrect.', 422);
        }

        $db->table('users')->where('id', $this->userId())->update([
            'password_hash' => password_hash($next, PASSWORD_BCRYPT),
            'updated_at'    => date('Y-m-d H:i:s'),
        ]);

        return $this->ok([], 'Password changed successfully.');
    }
}
