<?php

namespace App\Models;

use CodeIgniter\Model;

class SubcontractorTypeModel extends Model
{
    protected $table          = 'subcontractors_contractor_type_masters';
    protected $primaryKey     = 'id';
    protected $useSoftDeletes = true;
    protected $useTimestamps  = true;
    protected $allowedFields  = [
        'company_id', 'contractor_type_code', 'contractor_type_name', 'sort_order', 'is_active',
    ];
    protected array $casts = [
        'id' => 'integer',
        'company_id' => 'integer',
        'sort_order' => 'integer',
        'is_active' => 'integer',
    ];
}
