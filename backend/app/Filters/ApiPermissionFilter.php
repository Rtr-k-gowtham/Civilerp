<?php

namespace App\Filters;

use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use CodeIgniter\Filters\FilterInterface;
use Config\Services;

class ApiPermissionFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        $user = $request->authUser ?? null;
        if (!$user) {
            return Services::response()
                ->setStatusCode(401)
                ->setJSON(['success' => false, 'message' => 'Authentication required.']);
        }

        if (($user['role'] ?? '') === 'superadmin') {
            return null;
        }

        $required = $arguments[0] ?? null;
        if (!$required) {
            return null;
        }

        $perms = $user['permissions'] ?? [];
        if (!in_array($required, $perms, true)) {
            return Services::response()
                ->setStatusCode(403)
                ->setJSON(['success' => false, 'message' => "Missing required permission: {$required}"]);
        }

        return null;
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
    }
}
