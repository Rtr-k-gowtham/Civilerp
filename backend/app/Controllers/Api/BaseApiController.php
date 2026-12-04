<?php

namespace App\Controllers\Api;

use CodeIgniter\RESTful\ResourceController;

class BaseApiController extends ResourceController
{
    protected $format = 'json';

    protected function ok(array $data = [], string $message = 'Success.', int $status = 200)
    {
        return $this->response->setStatusCode($status)->setJSON([
            'success' => true,
            'message' => $message,
            'data'    => $data,
        ]);
    }

    protected function failMsg(string $message = 'Request failed.', int $status = 400, ?array $errors = null)
    {
        $payload = [
            'success' => false,
            'message' => $message,
        ];
        if ($errors !== null) {
            $payload['errors'] = $errors;
        }
        return $this->response->setStatusCode($status)->setJSON($payload);
    }

    protected function authUser(): array
    {
        return $this->request->authUser ?? [];
    }

    protected function companyId(): int
    {
        return (int) ($this->authUser()['company_id'] ?? 1);
    }

    protected function userId(): int
    {
        return (int) ($this->authUser()['id'] ?? 1);
    }

    protected function userName(): string
    {
        return (string) ($this->authUser()['name'] ?? 'Admin');
    }

    protected function jsonBody(): array
    {
        $data = $this->request->getJSON(true);
        return is_array($data) ? $data : ($this->request->getPost() ?: []);
    }
}
