<?php

namespace App\Models;

use CodeIgniter\Model;

class ProjectSiteModel extends Model
{
    protected $table          = 'project_sites';
    protected $primaryKey     = 'id';
    protected $useSoftDeletes = true;
    protected $useTimestamps  = true;
    protected $allowedFields  = [
        'company_id', 'project_id', 'client_id', 'client_name', 'site_code', 'site_name', 'site_type_id',
        'site_status_id', 'is_primary', 'address_line1', 'address_line2', 'landmark',
        'city', 'district', 'state_name', 'state_code', 'country_code', 'postal_code',
        'latitude', 'longitude', 'geofence_radius_m', 'contract_value', 'contact_name', 'contact_phone',
        'site_engineer_id', 'site_engineer_name', 'project_manager_name', 'supervisor_id', 'supervisor_name',
        'planned_start_date', 'actual_start_date', 'expected_end_date', 'actual_end_date',
        'progress_percentage', 'notes', 'created_by', 'updated_by',
    ];
    protected array $casts = [
        'id' => 'integer',
        'company_id' => 'integer',
        'project_id' => 'integer',
        'site_type_id' => 'integer',
        'site_status_id' => 'integer',
        'is_primary' => 'integer',
        'latitude' => '?float',
        'longitude' => '?float',
        'geofence_radius_m' => 'integer',
        'progress_percentage' => 'float',
    ];
}
