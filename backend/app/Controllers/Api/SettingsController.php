<?php

namespace App\Controllers\Api;

use Config\Database;
use Config\Services;

class SettingsController extends BaseApiController
{
    private function ensureTable($db): void
    {
        if ($db->tableExists('company_settings')) {
            return;
        }
        if ($db->DBDriver === 'SQLite3') {
            $db->query("CREATE TABLE IF NOT EXISTS company_settings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                setting_group TEXT NOT NULL DEFAULT 'email',
                smtp_host TEXT,
                smtp_port INTEGER DEFAULT 587,
                smtp_encryption TEXT DEFAULT 'tls',
                smtp_user TEXT,
                smtp_password TEXT,
                from_name TEXT,
                from_email TEXT,
                is_enabled INTEGER NOT NULL DEFAULT 0,
                updated_by INTEGER,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            )");
        } else {
            $db->query("CREATE TABLE IF NOT EXISTS company_settings (
                id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                company_id BIGINT UNSIGNED NOT NULL,
                setting_group VARCHAR(50) NOT NULL DEFAULT 'email',
                smtp_host VARCHAR(180) NULL,
                smtp_port INT NOT NULL DEFAULT 587,
                smtp_encryption VARCHAR(20) NOT NULL DEFAULT 'tls',
                smtp_user VARCHAR(180) NULL,
                smtp_password VARCHAR(255) NULL,
                from_name VARCHAR(150) NULL,
                from_email VARCHAR(150) NULL,
                is_enabled TINYINT(1) NOT NULL DEFAULT 0,
                updated_by BIGINT UNSIGNED NULL,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_cs_company_group (company_id, setting_group)
            )");
        }
    }

    public function getEmail()
    {
        $db = Database::connect();
        $this->ensureTable($db);

        $row = $db->table('company_settings')
            ->where('company_id', $this->companyId())
            ->where('setting_group', 'email')
            ->get()
            ->getRowArray();

        if (!$row) {
            $row = [
                'smtp_host'       => '',
                'smtp_port'       => 587,
                'smtp_encryption' => 'tls',
                'smtp_user'       => '',
                'has_password'    => false,
                'from_name'       => 'Civil ERP',
                'from_email'      => '',
                'is_enabled'      => 0,
            ];
        } else {
            $row['has_password'] = !empty($row['smtp_password']);
            $row['smtp_password'] = '';
            $row['smtp_port'] = (int) $row['smtp_port'];
            $row['is_enabled'] = (int) $row['is_enabled'];
        }

        return $this->ok(['email_settings' => $row], 'Email settings fetched.');
    }

    public function saveEmail()
    {
        $db = Database::connect();
        $this->ensureTable($db);
        $b = $this->jsonBody();

        $existing = $db->table('company_settings')
            ->where('company_id', $this->companyId())
            ->where('setting_group', 'email')
            ->get()
            ->getRowArray();

        $payload = [
            'company_id'      => $this->companyId(),
            'setting_group'   => 'email',
            'smtp_host'       => trim((string) ($b['smtp_host'] ?? '')),
            'smtp_port'       => (int) ($b['smtp_port'] ?? 587),
            'smtp_encryption' => trim((string) ($b['smtp_encryption'] ?? 'tls')),
            'smtp_user'       => trim((string) ($b['smtp_user'] ?? '')),
            'from_name'       => trim((string) ($b['from_name'] ?? 'Civil ERP')),
            'from_email'      => trim((string) ($b['from_email'] ?? '')),
            'is_enabled'      => !empty($b['is_enabled']) ? 1 : 0,
            'updated_by'      => $this->userId(),
            'updated_at'      => date('Y-m-d H:i:s'),
        ];

        if (!empty($b['smtp_password'])) {
            $payload['smtp_password'] = (string) $b['smtp_password'];
        } elseif ($existing) {
            $payload['smtp_password'] = $existing['smtp_password'];
        }

        if ($existing) {
            $db->table('company_settings')->where('id', $existing['id'])->update($payload);
        } else {
            $db->table('company_settings')->insert($payload);
        }

        return $this->ok(['saved' => true], 'Email settings saved.');
    }

    public function testEmail()
    {
        $db = Database::connect();
        $this->ensureTable($db);
        $b = $this->jsonBody();
        $to = trim((string) ($b['test_email'] ?? ''));

        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            return $this->failMsg('Please provide a valid recipient email address.', 422);
        }

        $cfg = $db->table('company_settings')
            ->where('company_id', $this->companyId())
            ->where('setting_group', 'email')
            ->get()
            ->getRowArray();

        if (!$cfg || empty($cfg['smtp_host']) || empty($cfg['smtp_user'])) {
            return $this->failMsg('Save your SMTP Host and Username before sending a test email.', 422);
        }

        try {
            $email = Services::email();
            $email->initialize([
                'protocol'   => 'smtp',
                'SMTPHost'   => $cfg['smtp_host'],
                'SMTPUser'   => $cfg['smtp_user'],
                'SMTPPass'   => $cfg['smtp_password'] ?? '',
                'SMTPPort'   => (int) ($cfg['smtp_port'] ?: 587),
                'SMTPCrypto' => ($cfg['smtp_encryption'] === 'none') ? '' : ($cfg['smtp_encryption'] ?: 'tls'),
                'mailType'   => 'html',
                'SMTPTimeout'=> 10,
            ]);
            $email->setFrom($cfg['from_email'] ?: $cfg['smtp_user'], $cfg['from_name'] ?: 'Civil ERP');
            $email->setTo($to);
            $email->setSubject('Civil ERP — SMTP Test Email');
            $email->setMessage('<p>Your Civil ERP SMTP email configuration is working.</p>');

            if (!$email->send(false)) {
                return $this->failMsg('SMTP send failed: ' . strip_tags($email->printDebugger(['headers'])), 422);
            }

            return $this->ok(['sent_to' => $to], "Test email sent to {$to}.");
        } catch (\Throwable $e) {
            return $this->failMsg('SMTP error: ' . $e->getMessage(), 422);
        }
    }
}
