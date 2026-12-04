<?php

namespace App\Libraries;

use Config\Database;

class DbBootstrap
{
    private static bool $checked = false;

    public static function ensureInitialized(): void
    {
        if (self::$checked) {
            return;
        }
        self::$checked = true;

        $db = Database::connect();
        $driver = $db->DBDriver;

        if ($driver === 'SQLite3') {
            $tables = $db->query("SELECT name FROM sqlite_master WHERE type='table' AND name='companies'")->getResultArray();
            if (empty($tables)) {
                self::initSqliteSchema($db);
                self::seedData($db);
            }
        } else {
            // MySQLi: check if companies has data; tables should be created via database/schema.sql
            $exists = $db->tableExists('companies');
            if ($exists && $db->table('companies')->countAllResults() === 0) {
                self::seedData($db);
            }
        }
    }

    private static function initSqliteSchema($db): void
    {
        $statements = [
            "CREATE TABLE IF NOT EXISTS companies (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_code TEXT NOT NULL UNIQUE,
                company_name TEXT NOT NULL,
                gstin TEXT,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            )",
            "CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'admin',
                permissions TEXT,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS subcontractors_contractor_type_masters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL DEFAULT 1,
                contractor_type_code TEXT NOT NULL,
                contractor_type_name TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS subcontractors_status_masters (
                id INTEGER PRIMARY KEY,
                status_code TEXT NOT NULL,
                status_name TEXT NOT NULL
            )",
            "CREATE TABLE IF NOT EXISTS subcontractor_type_template_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                subcontractor_type_id INTEGER NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 1,
                item_description TEXT NOT NULL,
                classification TEXT NOT NULL DEFAULT 'manpower',
                unit TEXT NOT NULL DEFAULT 'Day',
                default_rate REAL NOT NULL DEFAULT 0,
                maistry_scope INTEGER NOT NULL DEFAULT 0,
                status INTEGER NOT NULL DEFAULT 1,
                created_by INTEGER,
                updated_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS subcontractors (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                contractor_code TEXT NOT NULL,
                contractor_name TEXT NOT NULL,
                entity_category TEXT NOT NULL DEFAULT 'Firm',
                contractor_type_id INTEGER NOT NULL,
                contact_person TEXT,
                phone TEXT NOT NULL,
                alternate_phone TEXT,
                email TEXT,
                gstin TEXT,
                pan TEXT,
                address_line1 TEXT,
                address_line2 TEXT,
                city TEXT,
                district TEXT,
                state_name TEXT,
                postal_code TEXT,
                bank_name TEXT,
                bank_account_name TEXT,
                bank_account_no TEXT,
                bank_ifsc TEXT,
                default_retention_percent REAL NOT NULL DEFAULT 5,
                default_tds_percent REAL NOT NULL DEFAULT 2,
                payment_terms_days INTEGER NOT NULL DEFAULT 15,
                status_id INTEGER NOT NULL DEFAULT 1,
                notes TEXT,
                created_by INTEGER,
                updated_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS subcontractor_documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                subcontractor_id INTEGER NOT NULL,
                doc_type TEXT NOT NULL,
                doc_number TEXT,
                file_name TEXT NOT NULL,
                file_url TEXT,
                verification_status TEXT NOT NULL DEFAULT 'PENDING',
                verified_by INTEGER,
                verified_at TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                branch_id INTEGER DEFAULT 1,
                client_id INTEGER,
                client_name TEXT,
                project_type_id INTEGER DEFAULT 1,
                project_type_name TEXT DEFAULT 'Commercial',
                financial_year_id INTEGER DEFAULT 1,
                project_code TEXT NOT NULL,
                project_name TEXT NOT NULL,
                description TEXT,
                client_reference_no TEXT,
                work_order_no TEXT,
                work_order_date TEXT,
                contract_date TEXT,
                planned_start_date TEXT,
                actual_start_date TEXT,
                expected_completion_date TEXT,
                actual_completion_date TEXT,
                defect_liability_end_date TEXT,
                contract_value REAL NOT NULL DEFAULT 0,
                approved_budget REAL NOT NULL DEFAULT 0,
                billing_method_id INTEGER NOT NULL DEFAULT 1,
                billing_method_name TEXT DEFAULT 'Milestone Based',
                retention_percentage REAL NOT NULL DEFAULT 5,
                tax_percentage REAL NOT NULL DEFAULT 18,
                currency_code TEXT NOT NULL DEFAULT 'INR',
                project_manager_id INTEGER,
                project_manager_name TEXT,
                site_engineer_id INTEGER,
                site_engineer_name TEXT,
                priority_id INTEGER NOT NULL DEFAULT 2,
                project_status_id INTEGER NOT NULL DEFAULT 2,
                progress_percentage REAL NOT NULL DEFAULT 0,
                notes TEXT,
                created_by INTEGER,
                updated_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS project_status_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                from_status_id INTEGER,
                to_status_id INTEGER NOT NULL,
                remarks TEXT,
                changed_by INTEGER,
                changed_by_name TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )",
            "CREATE TABLE IF NOT EXISTS project_team_members (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                member_name TEXT NOT NULL,
                role_title TEXT NOT NULL,
                phone TEXT,
                email TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS project_milestones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                due_date TEXT,
                billing_percentage REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'PENDING',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS project_sites (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                site_code TEXT NOT NULL,
                site_name TEXT NOT NULL,
                site_type_id INTEGER NOT NULL DEFAULT 1,
                site_status_id INTEGER NOT NULL DEFAULT 2,
                is_primary INTEGER NOT NULL DEFAULT 0,
                address_line1 TEXT,
                address_line2 TEXT,
                landmark TEXT,
                city TEXT,
                district TEXT,
                state_name TEXT,
                state_code TEXT,
                country_code TEXT NOT NULL DEFAULT 'IN',
                postal_code TEXT,
                latitude REAL,
                longitude REAL,
                geofence_radius_m INTEGER NOT NULL DEFAULT 250,
                contact_name TEXT,
                contact_phone TEXT,
                site_engineer_id INTEGER,
                site_engineer_name TEXT,
                supervisor_id INTEGER,
                supervisor_name TEXT,
                planned_start_date TEXT,
                actual_start_date TEXT,
                expected_end_date TEXT,
                actual_end_date TEXT,
                progress_percentage REAL NOT NULL DEFAULT 0,
                notes TEXT,
                created_by INTEGER,
                updated_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS site_status_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                site_id INTEGER NOT NULL,
                from_status_id INTEGER,
                to_status_id INTEGER NOT NULL,
                remarks TEXT,
                changed_by_name TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )",
            "CREATE TABLE IF NOT EXISTS subcontract_work_orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                site_id INTEGER,
                subcontractor_id INTEGER NOT NULL,
                wo_number TEXT NOT NULL,
                work_title TEXT NOT NULL,
                awarded_value REAL NOT NULL DEFAULT 0,
                certified_value REAL NOT NULL DEFAULT 0,
                paid_value REAL NOT NULL DEFAULT 0,
                progress_pct REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'ACTIVE',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS daily_site_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                site_id INTEGER NOT NULL,
                report_date TEXT NOT NULL,
                weather TEXT DEFAULT 'Clear',
                workforce_count INTEGER NOT NULL DEFAULT 0,
                work_summary TEXT NOT NULL,
                safety_incidents INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'SUBMITTED',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS labour_attendance_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                site_id INTEGER NOT NULL,
                attendance_date TEXT NOT NULL,
                trade_name TEXT NOT NULL,
                headcount INTEGER NOT NULL DEFAULT 0,
                daily_wage REAL NOT NULL DEFAULT 0,
                total_cost REAL NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS daily_material_consumption (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                site_id INTEGER NOT NULL,
                log_date TEXT NOT NULL,
                material_name TEXT NOT NULL,
                unit TEXT NOT NULL,
                opening_qty REAL NOT NULL DEFAULT 0,
                received_qty REAL NOT NULL DEFAULT 0,
                consumed_qty REAL NOT NULL DEFAULT 0,
                unit_rate REAL NOT NULL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
            "CREATE TABLE IF NOT EXISTS expense_bills (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                project_id INTEGER NOT NULL,
                site_id INTEGER,
                bill_no TEXT NOT NULL,
                bill_date TEXT NOT NULL,
                category TEXT NOT NULL,
                vendor_name TEXT NOT NULL,
                amount REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'APPROVED',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                deleted_at TEXT
            )",
        ];

        foreach ($statements as $sql) {
            $db->query($sql);
        }
    }

    private static function seedData($db): void
    {
        $db->table('companies')->insert([
            'id' => 1,
            'company_code' => 'CD-INFRA',
            'company_name' => 'CivilDesk InfraBuild Pvt. Ltd.',
            'gstin' => '29AABCC1234F1Z5',
            'is_active' => 1,
        ]);

        $db->table('users')->insert([
            'id' => 1,
            'company_id' => 1,
            'name' => 'Arjun Mehta (Project Director)',
            'email' => 'admin@civildesk.in',
            'password_hash' => password_hash('admin123', PASSWORD_BCRYPT),
            'role' => 'superadmin',
            'permissions' => json_encode([
                'subcontractors.view', 'subcontractors.manage',
                'site.view', 'site.create', 'site.update', 'site.delete',
                'project.view', 'project.create', 'project.update', 'project.delete', 'project.change_status',
                'report.view',
            ]),
            'is_active' => 1,
        ]);

        $db->table('subcontractors_status_masters')->insertBatch([
            ['id' => 1, 'status_code' => 'ACTIVE', 'status_name' => 'Active'],
            ['id' => 2, 'status_code' => 'INACTIVE', 'status_name' => 'Inactive'],
            ['id' => 3, 'status_code' => 'BLACKLISTED', 'status_name' => 'Blacklisted'],
        ]);

        $db->table('subcontractors_contractor_type_masters')->insertBatch([
            ['id' => 1, 'company_id' => 1, 'contractor_type_code' => 'SUB-MAIS', 'contractor_type_name' => 'Maistry & Masonry', 'sort_order' => 1, 'is_active' => 1],
            ['id' => 2, 'company_id' => 1, 'contractor_type_code' => 'SUB-CARP', 'contractor_type_name' => 'Carpenter & Formwork', 'sort_order' => 2, 'is_active' => 1],
            ['id' => 3, 'company_id' => 1, 'contractor_type_code' => 'SUB-CENT', 'contractor_type_name' => 'Centering & Shuttering', 'sort_order' => 3, 'is_active' => 1],
            ['id' => 4, 'company_id' => 1, 'contractor_type_code' => 'SUB-BAR', 'contractor_type_name' => 'Bar Bending & Steel', 'sort_order' => 4, 'is_active' => 1],
            ['id' => 5, 'company_id' => 1, 'contractor_type_code' => 'SUB-MEP', 'contractor_type_name' => 'MEP & Electrical', 'sort_order' => 5, 'is_active' => 1],
        ]);

        $db->table('subcontractor_type_template_items')->insertBatch([
            ['company_id' => 1, 'subcontractor_type_id' => 1, 'sort_order' => 1, 'item_description' => 'Head Mason (1st Class)', 'classification' => 'manpower', 'unit' => 'Day', 'default_rate' => 1100, 'maistry_scope' => 1, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 1, 'sort_order' => 2, 'item_description' => 'Assistant Mason', 'classification' => 'manpower', 'unit' => 'Day', 'default_rate' => 850, 'maistry_scope' => 1, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 1, 'sort_order' => 3, 'item_description' => 'Male / Female Helper (Mazdoor)', 'classification' => 'manpower', 'unit' => 'Day', 'default_rate' => 650, 'maistry_scope' => 1, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 1, 'sort_order' => 4, 'item_description' => 'Concrete Mixer Machine Hire', 'classification' => 'equipment', 'unit' => 'Shift', 'default_rate' => 1800, 'maistry_scope' => 0, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 2, 'sort_order' => 1, 'item_description' => 'Senior Shuttering Carpenter', 'classification' => 'manpower', 'unit' => 'Day', 'default_rate' => 1150, 'maistry_scope' => 1, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 2, 'sort_order' => 2, 'item_description' => 'Ply & Batten Cutting', 'classification' => 'manpower', 'unit' => 'Sq.ft', 'default_rate' => 42, 'maistry_scope' => 0, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 3, 'sort_order' => 1, 'item_description' => 'Slab Centering Erection & Deshuttering', 'classification' => 'manpower', 'unit' => 'Sq.ft', 'default_rate' => 55, 'maistry_scope' => 1, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 4, 'sort_order' => 1, 'item_description' => 'Bar Bender (TMT Fabrication)', 'classification' => 'manpower', 'unit' => 'Kg', 'default_rate' => 8.5, 'maistry_scope' => 1, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 4, 'sort_order' => 2, 'item_description' => 'Binding Wire & Consumables', 'classification' => 'expense', 'unit' => 'Kg', 'default_rate' => 95, 'maistry_scope' => 0, 'status' => 1],
            ['company_id' => 1, 'subcontractor_type_id' => 5, 'sort_order' => 1, 'item_description' => 'Licensed Site Electrician', 'classification' => 'manpower', 'unit' => 'Day', 'default_rate' => 1200, 'maistry_scope' => 0, 'status' => 1],
        ]);

        $db->table('subcontractors')->insertBatch([
            ['company_id' => 1, 'contractor_code' => 'SC-2026-001', 'contractor_name' => 'Sri Murugan Civil Works', 'entity_category' => 'Firm', 'contractor_type_id' => 1, 'contact_person' => 'Karthik Raja', 'phone' => '9845011223', 'email' => 'murugan.works@gmail.com', 'gstin' => '29AABFM4421K1Z2', 'pan' => 'AABFM4421K', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'bank_name' => 'HDFC Bank', 'bank_account_no' => '50200044112233', 'bank_ifsc' => 'HDFC0000142', 'default_retention_percent' => 5, 'default_tds_percent' => 2, 'payment_terms_days' => 15, 'status_id' => 1, 'notes' => 'Primary masonry & plastering partner'],
            ['company_id' => 1, 'contractor_code' => 'SC-2026-002', 'contractor_name' => 'Ramesh Yadav (Maistry)', 'entity_category' => 'Individual', 'contractor_type_id' => 4, 'contact_person' => 'Ramesh Yadav', 'phone' => '9900123456', 'email' => 'ramesh.steel@yahoo.com', 'gstin' => null, 'pan' => 'ABCPY8812L', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'bank_name' => 'SBI', 'bank_account_no' => '33011223344', 'bank_ifsc' => 'SBIN0004421', 'default_retention_percent' => 5, 'default_tds_percent' => 1, 'payment_terms_days' => 7, 'status_id' => 1, 'notes' => 'TMT bar bending specialist team of 22'],
            ['company_id' => 1, 'contractor_code' => 'SC-2026-003', 'contractor_name' => 'Apex Formwork & Centering LLP', 'entity_category' => 'Firm', 'contractor_type_id' => 3, 'contact_person' => 'Suresh Nair', 'phone' => '9880234567', 'email' => 'billing@apexformwork.in', 'gstin' => '29AADCA7712M1Z9', 'pan' => 'AADCA7712M', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'bank_name' => 'ICICI Bank', 'bank_account_no' => '000405012345', 'bank_ifsc' => 'ICIC0000004', 'default_retention_percent' => 5, 'default_tds_percent' => 2, 'payment_terms_days' => 30, 'status_id' => 1, 'notes' => 'High-rise aluform & centering'],
            ['company_id' => 1, 'contractor_code' => 'SC-2026-004', 'contractor_name' => 'VoltEdge MEP Solutions', 'entity_category' => 'Firm', 'contractor_type_id' => 5, 'contact_person' => 'Prakash Kulkarni', 'phone' => '9740098765', 'email' => 'prakash@voltedge.co.in', 'gstin' => '29AAFCV9012R1Z1', 'pan' => 'AAFCV9012R', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'bank_name' => 'Axis Bank', 'bank_account_no' => '9180200334455', 'bank_ifsc' => 'UTIB0000112', 'default_retention_percent' => 5, 'default_tds_percent' => 2, 'payment_terms_days' => 21, 'status_id' => 2, 'notes' => 'Currently on hold pending renewal'],
        ]);

        $db->table('subcontractor_documents')->insertBatch([
            ['company_id' => 1, 'subcontractor_id' => 1, 'doc_type' => 'GST Certificate', 'doc_number' => '29AABFM4421K1Z2', 'file_name' => 'murugan_gst_2026.pdf', 'verification_status' => 'VERIFIED'],
            ['company_id' => 1, 'subcontractor_id' => 2, 'doc_type' => 'PAN Card', 'doc_number' => 'ABCPY8812L', 'file_name' => 'ramesh_pan.jpg', 'verification_status' => 'PENDING'],
        ]);

        $db->table('projects')->insertBatch([
            ['id' => 1, 'company_id' => 1, 'client_name' => 'Prestige Skyline Towers', 'project_type_name' => 'Commercial', 'project_code' => 'PRJ-2026-01', 'project_name' => 'Skyline Tech Park Phase II', 'description' => 'G+14 Commercial IT Tower with double basement', 'work_order_no' => 'WO/PST/2026/089', 'planned_start_date' => '2026-02-01', 'expected_completion_date' => '2027-06-30', 'contract_value' => 185000000, 'approved_budget' => 158000000, 'billing_method_name' => 'Milestone Based', 'retention_percentage' => 5, 'tax_percentage' => 18, 'project_manager_name' => 'Arjun Mehta', 'site_engineer_name' => 'Vikram Rao', 'project_status_id' => 2, 'progress_percentage' => 46.5],
            ['id' => 2, 'company_id' => 1, 'client_name' => 'Kaveri Metro Authority', 'project_type_name' => 'Infrastructure', 'project_code' => 'PRJ-2026-02', 'project_name' => 'Elevated Viaduct & Station P-14', 'description' => 'Precast segmental viaduct and concourse slab', 'work_order_no' => 'WO/KMA/2026/112', 'planned_start_date' => '2026-03-01', 'expected_completion_date' => '2027-12-31', 'contract_value' => 320000000, 'approved_budget' => 280000000, 'billing_method_name' => 'BOQ Measurement', 'retention_percentage' => 5, 'tax_percentage' => 18, 'project_manager_name' => 'Neha Sharma', 'site_engineer_name' => 'Deepak Verma', 'project_status_id' => 2, 'progress_percentage' => 28.0],
            ['id' => 3, 'company_id' => 1, 'client_name' => 'GreenValley Residences', 'project_type_name' => 'Residential', 'project_code' => 'PRJ-2025-09', 'project_name' => 'GreenValley Villa Enclave', 'description' => '48 Luxury RCC Villas with Clubhouse', 'work_order_no' => 'WO/GVR/2025/044', 'planned_start_date' => '2025-07-10', 'expected_completion_date' => '2026-11-30', 'contract_value' => 95000000, 'approved_budget' => 82000000, 'billing_method_name' => 'Milestone Based', 'retention_percentage' => 5, 'tax_percentage' => 18, 'project_manager_name' => 'Arjun Mehta', 'site_engineer_name' => 'Rohan Hegde', 'project_status_id' => 2, 'progress_percentage' => 78.2],
        ]);

        $db->table('project_status_history')->insert([
            'company_id' => 1, 'project_id' => 1, 'from_status_id' => 1, 'to_status_id' => 2, 'remarks' => 'Mobilization completed and excavation started', 'changed_by_name' => 'Arjun Mehta',
        ]);

        $db->table('project_team_members')->insertBatch([
            ['company_id' => 1, 'project_id' => 1, 'member_name' => 'Vikram Rao', 'role_title' => 'Lead Site Engineer', 'phone' => '9845112233', 'email' => 'vikram@civildesk.in'],
            ['company_id' => 1, 'project_id' => 1, 'member_name' => 'Ananya Iyer', 'role_title' => 'QS & Billing Engineer', 'phone' => '9845223344', 'email' => 'ananya@civildesk.in'],
        ]);

        $db->table('project_milestones')->insertBatch([
            ['company_id' => 1, 'project_id' => 1, 'title' => 'Basement & Plinth Beam Completion', 'due_date' => '2026-05-15', 'billing_percentage' => 20, 'status' => 'COMPLETED'],
            ['company_id' => 1, 'project_id' => 1, 'title' => '5th Floor Slab Casting', 'due_date' => '2026-09-30', 'billing_percentage' => 25, 'status' => 'IN_PROGRESS'],
        ]);

        $db->table('project_sites')->insertBatch([
            ['id' => 1, 'company_id' => 1, 'project_id' => 1, 'site_code' => 'SITE-SKY-A', 'site_name' => 'Skyline Tower A (Main)', 'site_type_id' => 1, 'site_status_id' => 2, 'is_primary' => 1, 'address_line1' => 'Plot 12, Outer Ring Road', 'landmark' => 'Bellandur', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'postal_code' => '560103', 'latitude' => 12.9279, 'longitude' => 77.6762, 'geofence_radius_m' => 300, 'contact_name' => 'Vikram Rao', 'contact_phone' => '9845112233', 'site_engineer_name' => 'Vikram Rao', 'supervisor_name' => 'Manoj Kumar', 'planned_start_date' => '2026-02-01', 'expected_end_date' => '2027-06-30', 'progress_percentage' => 52.0],
            ['id' => 2, 'company_id' => 1, 'project_id' => 1, 'site_code' => 'SITE-SKY-B', 'site_name' => 'Skyline MLCP & Utility Block', 'site_type_id' => 2, 'site_status_id' => 2, 'is_primary' => 0, 'address_line1' => 'Plot 13, Outer Ring Road', 'landmark' => 'Bellandur', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'postal_code' => '560103', 'latitude' => 12.9291, 'longitude' => 77.6780, 'geofence_radius_m' => 200, 'contact_name' => 'Sandeep Joshi', 'contact_phone' => '9845334455', 'site_engineer_name' => 'Vikram Rao', 'supervisor_name' => 'Sandeep Joshi', 'planned_start_date' => '2026-03-15', 'expected_end_date' => '2027-04-30', 'progress_percentage' => 38.5],
            ['id' => 3, 'company_id' => 1, 'project_id' => 2, 'site_code' => 'SITE-KMA-14', 'site_name' => 'Metro Station P-14 Pier Zone', 'site_type_id' => 3, 'site_status_id' => 2, 'is_primary' => 1, 'address_line1' => 'Hebbal Flyover Junction', 'landmark' => 'Hebbal', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'postal_code' => '560024', 'latitude' => 13.0358, 'longitude' => 77.5970, 'geofence_radius_m' => 500, 'contact_name' => 'Deepak Verma', 'contact_phone' => '9845667788', 'site_engineer_name' => 'Deepak Verma', 'supervisor_name' => 'Imran Ali', 'planned_start_date' => '2026-03-01', 'expected_end_date' => '2027-12-31', 'progress_percentage' => 28.0],
            ['id' => 4, 'company_id' => 1, 'project_id' => 3, 'site_code' => 'SITE-GVR-01', 'site_name' => 'GreenValley North Cluster', 'site_type_id' => 1, 'site_status_id' => 2, 'is_primary' => 1, 'address_line1' => 'Sarjapur-Attibele Rd', 'landmark' => 'Sarjapur', 'city' => 'Bengaluru', 'state_name' => 'Karnataka', 'postal_code' => '562125', 'latitude' => 12.8615, 'longitude' => 77.7852, 'geofence_radius_m' => 400, 'contact_name' => 'Rohan Hegde', 'contact_phone' => '9845990011', 'site_engineer_name' => 'Rohan Hegde', 'supervisor_name' => 'Kiran Gowda', 'planned_start_date' => '2025-07-10', 'expected_end_date' => '2026-11-30', 'progress_percentage' => 78.2],
        ]);

        $db->table('subcontract_work_orders')->insertBatch([
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'subcontractor_id' => 1, 'wo_number' => 'WO-SC-001', 'work_title' => 'Tower A Blockwork & Plastering', 'awarded_value' => 14500000, 'certified_value' => 8200000, 'paid_value' => 7400000, 'progress_pct' => 56.5, 'status' => 'ACTIVE'],
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'subcontractor_id' => 2, 'wo_number' => 'WO-SC-002', 'work_title' => 'Tower A TMT Reinforcement', 'awarded_value' => 9800000, 'certified_value' => 6100000, 'paid_value' => 5800000, 'progress_pct' => 62.2, 'status' => 'ACTIVE'],
            ['company_id' => 1, 'project_id' => 2, 'site_id' => 3, 'subcontractor_id' => 3, 'wo_number' => 'WO-SC-003', 'work_title' => 'Pier Cap Heavy Shuttering', 'awarded_value' => 22000000, 'certified_value' => 7500000, 'paid_value' => 6200000, 'progress_pct' => 34.1, 'status' => 'ACTIVE'],
            ['company_id' => 1, 'project_id' => 3, 'site_id' => 4, 'subcontractor_id' => 1, 'wo_number' => 'WO-SC-004', 'work_title' => 'Villa Cluster Finishing Works', 'awarded_value' => 11200000, 'certified_value' => 9400000, 'paid_value' => 8900000, 'progress_pct' => 83.9, 'status' => 'ACTIVE'],
        ]);

        $db->table('daily_site_reports')->insertBatch([
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'report_date' => '2026-12-01', 'weather' => 'Clear', 'workforce_count' => 142, 'work_summary' => '7th floor column concreting (M40 grade - 48 Cu.m) completed; 5th floor AAC blockwork in progress.', 'safety_incidents' => 0, 'status' => 'APPROVED'],
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 2, 'report_date' => '2026-12-01', 'weather' => 'Clear', 'workforce_count' => 64, 'work_summary' => 'MLCP ramp formwork alignment and rebar inspection cleared by PMC.', 'safety_incidents' => 0, 'status' => 'SUBMITTED'],
            ['company_id' => 1, 'project_id' => 2, 'site_id' => 3, 'report_date' => '2026-12-01', 'weather' => 'Partly Cloudy', 'workforce_count' => 98, 'work_summary' => 'Pier P-14 pile cap curing and temporary staging erection.', 'safety_incidents' => 0, 'status' => 'APPROVED'],
        ]);

        $db->table('labour_attendance_entries')->insertBatch([
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'attendance_date' => '2026-12-01', 'trade_name' => 'Mason (1st Class)', 'headcount' => 34, 'daily_wage' => 1100, 'total_cost' => 37400],
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'attendance_date' => '2026-12-01', 'trade_name' => 'Bar Bender', 'headcount' => 28, 'daily_wage' => 1050, 'total_cost' => 29400],
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'attendance_date' => '2026-12-01', 'trade_name' => 'Mazdoor / Helper', 'headcount' => 80, 'daily_wage' => 650, 'total_cost' => 52000],
            ['company_id' => 1, 'project_id' => 2, 'site_id' => 3, 'attendance_date' => '2026-12-01', 'trade_name' => 'Shuttering Carpenter', 'headcount' => 42, 'daily_wage' => 1150, 'total_cost' => 48300],
        ]);

        $db->table('daily_material_consumption')->insertBatch([
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'log_date' => '2026-12-01', 'material_name' => 'OPC 53 Grade Cement', 'unit' => 'Bags', 'opening_qty' => 1200, 'received_qty' => 500, 'consumed_qty' => 420, 'unit_rate' => 395],
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'log_date' => '2026-12-01', 'material_name' => 'Fe550D TMT Steel (16mm)', 'unit' => 'MT', 'opening_qty' => 45.5, 'received_qty' => 12.0, 'consumed_qty' => 8.4, 'unit_rate' => 62500],
            ['company_id' => 1, 'project_id' => 2, 'site_id' => 3, 'log_date' => '2026-12-01', 'material_name' => 'M40 Ready Mix Concrete', 'unit' => 'Cu.m', 'opening_qty' => 0, 'received_qty' => 65, 'consumed_qty' => 65, 'unit_rate' => 5800],
        ]);

        $db->table('expense_bills')->insertBatch([
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'bill_no' => 'EXP-2026-411', 'bill_date' => '2026-11-28', 'category' => 'Equipment Hire', 'vendor_name' => 'Atlas Cranes Pvt Ltd', 'amount' => 185000, 'status' => 'APPROVED'],
            ['company_id' => 1, 'project_id' => 1, 'site_id' => 1, 'bill_no' => 'EXP-2026-412', 'bill_date' => '2026-11-30', 'category' => 'Diesel & Fuel', 'vendor_name' => 'HPCL Fleet Card', 'amount' => 64200, 'status' => 'PAID'],
            ['company_id' => 1, 'project_id' => 2, 'site_id' => 3, 'bill_no' => 'EXP-2026-415', 'bill_date' => '2026-12-01', 'category' => 'Safety & PPE', 'vendor_name' => 'SafeGuard Industrial', 'amount' => 42800, 'status' => 'PENDING'],
        ]);
    }
}
