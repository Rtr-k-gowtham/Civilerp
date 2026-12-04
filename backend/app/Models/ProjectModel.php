<?php

namespace App\Models;

use CodeIgniter\Model;

class ProjectModel extends Model
{
    protected $table          = 'projects';
    protected $primaryKey     = 'id';
    protected $useSoftDeletes = true;
    protected $useTimestamps  = true;
    protected $allowedFields  = [
        'company_id', 'branch_id', 'client_id', 'client_name', 'project_type_id',
        'project_type_name', 'financial_year_id', 'project_code', 'project_name',
        'description', 'client_reference_no', 'work_order_no', 'work_order_date',
        'contract_date', 'planned_start_date', 'actual_start_date',
        'expected_completion_date', 'actual_completion_date', 'defect_liability_end_date',
        'contract_value', 'approved_budget', 'billing_method_id', 'billing_method_name',
        'retention_percentage', 'tax_percentage', 'currency_code',
        'project_manager_id', 'project_manager_name', 'site_engineer_id', 'site_engineer_name',
        'priority_id', 'project_status_id', 'progress_percentage', 'notes',
        'created_by', 'updated_by',
    ];
    protected array $casts = [
        'id' => 'integer',
        'company_id' => 'integer',
        'project_status_id' => 'integer',
        'contract_value' => 'float',
        'approved_budget' => 'float',
        'retention_percentage' => 'float',
        'tax_percentage' => 'float',
        'progress_percentage' => 'float',
    ];
}
