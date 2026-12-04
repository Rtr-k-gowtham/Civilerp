<?php

namespace App\Filters;

use App\Libraries\DbBootstrap;
use App\Libraries\JwtService;

use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use CodeIgniter\Filters\FilterInterface;
use Config\Services;

class ApiAuthFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        DbBootstrap::ensureInitialized();

        $header = $request->getHeaderLine('Authorization');
        if (!preg_match('/Bearer\s+(.+)/i', $header, $matches)) {
            return Services::response()
                ->setStatusCode(401)
                ->setJSON(['success' => false, 'message' => 'Authentication required.']);
        }

        $payload = JwtService::decode(trim($matches[1]));
        if (!$payload) {
            return Services::response()
                ->setStatusCode(401)
                ->setJSON(['success' => false, 'message' => 'Invalid or expired token.']);
        }

        // Store authenticated user context on request
        $request->authUser = $payload;
        return null;
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
    }
}
