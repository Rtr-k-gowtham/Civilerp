-- CivilDesk ERP — Complete MySQL 8+ Database Schema
-- Multi-tenant (company_id) with soft-deletes (deleted_at)

CREATE DATABASE IF NOT EXISTS civildesk_erp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE civildesk_erp;

-- ============================================================
-- 0. COMPANIES & USERS (Multi-Tenancy & Auth)
-- ============================================================
CREATE TABLE IF NOT EXISTS companies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_code VARCHAR(32) NOT NULL UNIQUE,
  company_name VARCHAR(150) NOT NULL,
  gstin VARCHAR(20) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'admin',
  permissions JSON NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_users_company (company_id)
);

-- ============================================================
-- 1. SUBCONTRACTOR MASTERS & SUBCONTRACTORS
-- ============================================================
CREATE TABLE IF NOT EXISTS subcontractors_contractor_type_masters (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL DEFAULT 1,
  contractor_type_code VARCHAR(40) NOT NULL,
  contractor_type_name VARCHAR(120) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_sct_company (company_id)
);

CREATE TABLE IF NOT EXISTS subcontractors_status_masters (
  id TINYINT UNSIGNED PRIMARY KEY,
  status_code VARCHAR(30) NOT NULL,
  status_name VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS subcontractor_type_template_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  subcontractor_type_id BIGINT UNSIGNED NOT NULL,
  sort_order INT NOT NULL DEFAULT 1,
  item_description VARCHAR(255) NOT NULL,
  classification ENUM('manpower', 'equipment', 'expense', 'others') NOT NULL DEFAULT 'manpower',
  unit VARCHAR(30) NOT NULL DEFAULT 'Day',
  default_rate DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  maistry_scope TINYINT(1) NOT NULL DEFAULT 0,
  status TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_stti_company_type (company_id, subcontractor_type_id)
);

CREATE TABLE IF NOT EXISTS subcontractors (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  contractor_code VARCHAR(40) NOT NULL,
  contractor_name VARCHAR(180) NOT NULL,
  entity_category ENUM('Individual', 'Firm') NOT NULL DEFAULT 'Firm',
  contractor_type_id BIGINT UNSIGNED NOT NULL,
  contact_person VARCHAR(120) NULL,
  phone VARCHAR(30) NOT NULL,
  alternate_phone VARCHAR(30) NULL,
  email VARCHAR(150) NULL,
  gstin VARCHAR(20) NULL,
  pan VARCHAR(20) NULL,
  address_line1 VARCHAR(200) NULL,
  address_line2 VARCHAR(200) NULL,
  city VARCHAR(100) NULL,
  district VARCHAR(100) NULL,
  state_name VARCHAR(100) NULL,
  postal_code VARCHAR(20) NULL,
  bank_name VARCHAR(120) NULL,
  bank_account_name VARCHAR(150) NULL,
  bank_account_no VARCHAR(50) NULL,
  bank_ifsc VARCHAR(20) NULL,
  default_retention_percent DECIMAL(5,2) NOT NULL DEFAULT 5.00,
  default_tds_percent DECIMAL(5,2) NOT NULL DEFAULT 2.00,
  payment_terms_days INT NOT NULL DEFAULT 15,
  status_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  notes TEXT NULL,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_sc_company (company_id),
  INDEX idx_sc_code (company_id, contractor_code)
);

CREATE TABLE IF NOT EXISTS subcontractor_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  subcontractor_id BIGINT UNSIGNED NOT NULL,
  doc_type VARCHAR(80) NOT NULL,
  doc_number VARCHAR(80) NULL,
  file_name VARCHAR(255) NOT NULL,
  file_url VARCHAR(500) NULL,
  verification_status ENUM('PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  verified_by BIGINT UNSIGNED NULL,
  verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_sc_doc (company_id, subcontractor_id)
);

-- ============================================================
-- 2. PROJECTS & RELATED TABLES
-- ============================================================
CREATE TABLE IF NOT EXISTS projects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  branch_id BIGINT UNSIGNED NULL DEFAULT 1,
  client_id BIGINT UNSIGNED NULL,
  client_name VARCHAR(180) NULL,
  project_type_id BIGINT UNSIGNED NULL DEFAULT 1,
  project_type_name VARCHAR(80) NULL DEFAULT 'Commercial',
  financial_year_id BIGINT UNSIGNED NULL DEFAULT 1,
  project_code VARCHAR(40) NOT NULL,
  project_name VARCHAR(200) NOT NULL,
  description TEXT NULL,
  client_reference_no VARCHAR(80) NULL,
  work_order_no VARCHAR(80) NULL,
  work_order_date DATE NULL,
  contract_date DATE NULL,
  planned_start_date DATE NULL,
  actual_start_date DATE NULL,
  expected_completion_date DATE NULL,
  actual_completion_date DATE NULL,
  defect_liability_end_date DATE NULL,
  contract_value DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  approved_budget DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  billing_method_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  billing_method_name VARCHAR(60) NULL DEFAULT 'Milestone Based',
  retention_percentage DECIMAL(5,2) NOT NULL DEFAULT 5.00,
  tax_percentage DECIMAL(5,2) NOT NULL DEFAULT 18.00,
  currency_code VARCHAR(10) NOT NULL DEFAULT 'INR',
  project_manager_id BIGINT UNSIGNED NULL,
  project_manager_name VARCHAR(120) NULL,
  site_engineer_id BIGINT UNSIGNED NULL,
  site_engineer_name VARCHAR(120) NULL,
  priority_id TINYINT UNSIGNED NOT NULL DEFAULT 2,
  project_status_id TINYINT UNSIGNED NOT NULL DEFAULT 2,
  progress_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  notes TEXT NULL,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_proj_company (company_id)
);

CREATE TABLE IF NOT EXISTS project_status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  from_status_id TINYINT UNSIGNED NULL,
  to_status_id TINYINT UNSIGNED NOT NULL,
  remarks VARCHAR(500) NULL,
  changed_by BIGINT UNSIGNED NULL,
  changed_by_name VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_psh_proj (company_id, project_id)
);

CREATE TABLE IF NOT EXISTS project_team_members (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  member_name VARCHAR(120) NOT NULL,
  role_title VARCHAR(100) NOT NULL,
  phone VARCHAR(30) NULL,
  email VARCHAR(150) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_ptm_proj (company_id, project_id)
);

CREATE TABLE IF NOT EXISTS project_milestones (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  due_date DATE NULL,
  billing_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  status ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_pm_proj (company_id, project_id)
);

-- ============================================================
-- 3. PROJECT SITES & SITE DASHBOARD DATA
-- ============================================================
CREATE TABLE IF NOT EXISTS project_sites (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_code VARCHAR(40) NOT NULL,
  site_name VARCHAR(200) NOT NULL,
  site_type_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  site_status_id TINYINT UNSIGNED NOT NULL DEFAULT 2,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  address_line1 VARCHAR(200) NULL,
  address_line2 VARCHAR(200) NULL,
  landmark VARCHAR(150) NULL,
  city VARCHAR(100) NULL,
  district VARCHAR(100) NULL,
  state_name VARCHAR(100) NULL,
  state_code VARCHAR(10) NULL,
  country_code VARCHAR(10) NOT NULL DEFAULT 'IN',
  postal_code VARCHAR(20) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  geofence_radius_m INT NOT NULL DEFAULT 250,
  contact_name VARCHAR(120) NULL,
  contact_phone VARCHAR(30) NULL,
  site_engineer_id BIGINT UNSIGNED NULL,
  site_engineer_name VARCHAR(120) NULL,
  supervisor_id BIGINT UNSIGNED NULL,
  supervisor_name VARCHAR(120) NULL,
  planned_start_date DATE NULL,
  actual_start_date DATE NULL,
  expected_end_date DATE NULL,
  actual_end_date DATE NULL,
  progress_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  notes TEXT NULL,
  created_by BIGINT UNSIGNED NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_sites_company (company_id),
  INDEX idx_sites_project (company_id, project_id)
);

CREATE TABLE IF NOT EXISTS site_status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NOT NULL,
  from_status_id TINYINT UNSIGNED NULL,
  to_status_id TINYINT UNSIGNED NOT NULL,
  remarks VARCHAR(500) NULL,
  changed_by_name VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 4. OPERATIONAL & REPORTS TABLES
-- ============================================================
CREATE TABLE IF NOT EXISTS subcontract_work_orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  subcontractor_id BIGINT UNSIGNED NOT NULL,
  wo_number VARCHAR(50) NOT NULL,
  work_title VARCHAR(200) NOT NULL,
  awarded_value DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  certified_value DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  paid_value DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  progress_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL
);

CREATE TABLE IF NOT EXISTS daily_site_reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NOT NULL,
  report_date DATE NOT NULL,
  weather VARCHAR(60) NULL DEFAULT 'Clear',
  workforce_count INT NOT NULL DEFAULT 0,
  work_summary TEXT NOT NULL,
  safety_incidents INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL
);

CREATE TABLE IF NOT EXISTS labour_attendance_entries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NOT NULL,
  attendance_date DATE NOT NULL,
  trade_name VARCHAR(80) NOT NULL,
  headcount INT NOT NULL DEFAULT 0,
  daily_wage DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL
);

CREATE TABLE IF NOT EXISTS daily_material_consumption (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NOT NULL,
  log_date DATE NOT NULL,
  material_name VARCHAR(120) NOT NULL,
  unit VARCHAR(30) NOT NULL,
  opening_qty DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  received_qty DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  consumed_qty DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  unit_rate DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL
);

CREATE TABLE IF NOT EXISTS expense_bills (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NOT NULL,
  site_id BIGINT UNSIGNED NULL,
  bill_no VARCHAR(50) NOT NULL,
  bill_date DATE NOT NULL,
  category VARCHAR(80) NOT NULL,
  vendor_name VARCHAR(150) NOT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'APPROVED',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL
);
