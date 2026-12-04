<?php

namespace App\Models;

use CodeIgniter\Model;

class SubcontractorTypeTemplateModel extends Model
{
    protected $table          = 'subcontractor_type_template_items';
    protected $primaryKey     = 'id';
    protected $useSoftDeletes = true;
    protected $useTimestamps  = true;
    protected $allowedFields  = [
        'company_id', 'subcontractor_type_id', 'sort_order', 'item_description',
        'classification', 'unit', 'default_rate', 'maistry_scope', 'status',
        'created_by', 'updated_by',
    ];
    protected array $casts = [
        'id' => 'integer',
        'company_id' => 'integer',
        'subcontractor_type_id' => 'integer',
        'sort_order' => 'integer',
        'default_rate' => 'float',
        'maistry_scope' => 'integer',
        'status' => 'integer',
    ];
}
