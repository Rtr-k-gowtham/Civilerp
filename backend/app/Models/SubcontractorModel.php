<?php

namespace App\Models;

use CodeIgniter\Model;

class SubcontractorModel extends Model
{
    protected $table            = 'subcontractors';
    protected $primaryKey       = 'id';
    protected $useSoftDeletes   = true;
    protected $useTimestamps    = true;
    protected $allowedFields    = [
        'company_id', 'contractor_code', 'contractor_name', 'entity_category',
        'contractor_type_id', 'contact_person', 'phone', 'alternate_phone', 'email',
        'gstin', 'pan', 'address_line1', 'address_line2', 'city', 'district',
        'state_name', 'postal_code', 'bank_name', 'bank_account_name',
        'bank_account_no', 'bank_ifsc', 'default_retention_percent',
        'default_tds_percent', 'payment_terms_days', 'status_id', 'notes',
        'created_by', 'updated_by',
    ];
    protected array $casts = [
        'id' => 'integer',
        'company_id' => 'integer',
        'contractor_type_id' => 'integer',
        'status_id' => 'integer',
        'default_retention_percent' => 'float',
        'default_tds_percent' => 'float',
        'payment_terms_days' => 'integer',
    ];
}
