<?php

namespace App\Controllers\Api;

use App\Models\SubcontractorModel;
use App\Models\SubcontractorTypeModel;
use App\Models\SubcontractorTypeTemplateModel;
use Config\Database;

class SubcontractMastersController extends BaseApiController
{
    private function generateContractorCode(int $companyId): string
    {
        $year = date('Y');
        $prefix = "SC-{$year}-";
        $db = Database::connect();
        $rows = $db->table('subcontractors')
            ->select('contractor_code')
            ->where('company_id', $companyId)
            ->like('contractor_code', $prefix, 'after')
            ->get()
            ->getResultArray();

        $existing = array_column($rows, 'contractor_code');
        $seq = count($existing) + 1;
        while (in_array($prefix . str_pad((string) $seq, 3, '0', STR_PAD_LEFT), $existing, true)) {
            $seq++;
        }
        return $prefix . str_pad((string) $seq, 3, '0', STR_PAD_LEFT);
    }

    private function generateTypeCode(string $name): string
    {
        $clean = strtoupper(preg_replace('/[^a-zA-Z0-9]/', '', $name));
        $clean = str_pad(substr($clean, 0, 4), 4, 'X');
        return 'SUB-' . $clean . '-' . random_int(100, 999);
    }

    public function masters()
    {
        $db = Database::connect();
        $types = $db->table('subcontractors_contractor_type_masters')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->orderBy('sort_order', 'ASC')
            ->orderBy('id', 'ASC')
            ->get()
            ->getResultArray();

        $statuses = $db->table('subcontractors_status_masters')
            ->orderBy('id', 'ASC')
            ->get()
            ->getResultArray();

        return $this->ok([
            'contractor_types' => $types,
            'statuses'         => $statuses,
            'doc_statuses'     => ['PENDING', 'VERIFIED', 'REJECTED'],
            'classifications'  => ['manpower', 'equipment', 'expense', 'others'],
            'units'            => ['Nos', 'Day', 'Shift', 'Hours', 'Sq.ft', 'Cu.m', 'Rft', 'Trip', 'Kg', 'Ton', 'Ls'],
        ], 'Subcontract masters fetched.');
    }

    public function contractors()
    {
        $db = Database::connect();
        $search = trim((string) ($this->request->getGet('search') ?? ''));
        $typeId = $this->request->getGet('contractor_type_id');
        $status = $this->request->getGet('status');

        $builder = $db->table('subcontractors s')
            ->select('s.*, t.contractor_type_name, t.contractor_type_code, st.status_code, st.status_name')
            ->join('subcontractors_contractor_type_masters t', 't.id = s.contractor_type_id', 'left')
            ->join('subcontractors_status_masters st', 'st.id = s.status_id', 'left')
            ->where('s.company_id', $this->companyId())
            ->where('s.deleted_at', null);

        if ($search !== '') {
            $builder->groupStart()
                ->like('s.contractor_name', $search)
                ->orLike('s.contractor_code', $search)
                ->orLike('s.contact_person', $search)
                ->orLike('s.phone', $search)
                ->orLike('s.city', $search)
                ->groupEnd();
        }
        if ($typeId) {
            $builder->where('s.contractor_type_id', (int) $typeId);
        }
        if ($status) {
            $builder->where('s.status_id', (int) $status);
        }

        $contractors = $builder->orderBy('s.id', 'DESC')->get()->getResultArray();
        return $this->ok(['contractors' => $contractors], 'Subcontractors fetched.');
    }

    public function contractor($id = null)
    {
        $db = Database::connect();
        $contractor = $db->table('subcontractors s')
            ->select('s.*, t.contractor_type_name, st.status_code, st.status_name')
            ->join('subcontractors_contractor_type_masters t', 't.id = s.contractor_type_id', 'left')
            ->join('subcontractors_status_masters st', 'st.id = s.status_id', 'left')
            ->where('s.id', (int) $id)
            ->where('s.company_id', $this->companyId())
            ->where('s.deleted_at', null)
            ->get()
            ->getRowArray();

        if (!$contractor) {
            return $this->failMsg('Subcontractor not found.', 404);
        }

        $documents = $db->table('subcontractor_documents')
            ->where('company_id', $this->companyId())
            ->where('subcontractor_id', (int) $id)
            ->where('deleted_at', null)
            ->orderBy('id', 'DESC')
            ->get()
            ->getResultArray();

        return $this->ok(['contractor' => $contractor, 'documents' => $documents], 'Subcontractor details fetched.');
    }

    public function create()
    {
        $b = $this->jsonBody();
        if (empty($b['contractor_name']) || empty($b['phone']) || empty($b['contractor_type_id'])) {
            return $this->failMsg('Contractor name, phone, and trade type are required.', 422);
        }

        $model = new SubcontractorModel();
        $code = !empty($b['contractor_code']) ? trim((string) $b['contractor_code']) : $this->generateContractorCode($this->companyId());

        $id = $model->insert([
            'company_id'                => $this->companyId(),
            'contractor_code'           => $code,
            'contractor_name'           => trim((string) $b['contractor_name']),
            'entity_category'           => ($b['entity_category'] ?? 'Firm') === 'Individual' ? 'Individual' : 'Firm',
            'contractor_type_id'        => (int) $b['contractor_type_id'],
            'contact_person'            => $b['contact_person'] ?? null,
            'phone'                     => trim((string) $b['phone']),
            'alternate_phone'           => $b['alternate_phone'] ?? null,
            'email'                     => $b['email'] ?? null,
            'gstin'                     => $b['gstin'] ?? null,
            'pan'                       => $b['pan'] ?? null,
            'address_line1'             => $b['address_line1'] ?? null,
            'address_line2'             => $b['address_line2'] ?? null,
            'city'                      => $b['city'] ?? null,
            'district'                  => $b['district'] ?? null,
            'state_name'                => $b['state_name'] ?? null,
            'postal_code'               => $b['postal_code'] ?? null,
            'bank_name'                 => $b['bank_name'] ?? null,
            'bank_account_name'         => $b['bank_account_name'] ?? null,
            'bank_account_no'           => $b['bank_account_no'] ?? null,
            'bank_ifsc'                 => $b['bank_ifsc'] ?? null,
            'default_retention_percent' => (float) ($b['default_retention_percent'] ?? 5),
            'default_tds_percent'       => (float) ($b['default_tds_percent'] ?? 2),
            'payment_terms_days'        => (int) ($b['payment_terms_days'] ?? 15),
            'status_id'                 => (int) ($b['status_id'] ?? 1),
            'notes'                     => $b['notes'] ?? null,
            'created_by'                => $this->userId(),
        ]);

        return $this->ok(['contractor' => $model->find($id)], 'Subcontractor created.', 201);
    }

    public function update($id = null)
    {
        $model = new SubcontractorModel();
        $existing = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$existing) {
            return $this->failMsg('Subcontractor not found.', 404);
        }

        $b = $this->jsonBody();
        $b['updated_by'] = $this->userId();
        $model->update((int) $id, $b);

        return $this->ok(['contractor' => $model->find((int) $id)], 'Subcontractor updated.');
    }

    public function delete($id = null)
    {
        $model = new SubcontractorModel();
        $existing = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$existing) {
            return $this->failMsg('Subcontractor not found.', 404);
        }
        $model->update((int) $id, ['updated_by' => $this->userId()]);
        $model->delete((int) $id);
        return $this->ok(['id' => (int) $id], 'Subcontractor deleted.');
    }

    public function toggleStatus($id = null)
    {
        $model = new SubcontractorModel();
        $existing = $model->where('company_id', $this->companyId())->find((int) $id);
        if (!$existing) {
            return $this->failMsg('Subcontractor not found.', 404);
        }
        $nextStatus = ((int) $existing['status_id'] === 1) ? 2 : 1;
        $model->update((int) $id, ['status_id' => $nextStatus, 'updated_by' => $this->userId()]);
        return $this->ok(['id' => (int) $id, 'status_id' => $nextStatus], 'Subcontractor status updated.');
    }

    public function addDocument($id = null)
    {
        $b = $this->jsonBody();
        if (empty($b['doc_type']) || empty($b['file_name'])) {
            return $this->failMsg('Document type and file name are required.', 422);
        }
        $db = Database::connect();
        $db->table('subcontractor_documents')->insert([
            'company_id'          => $this->companyId(),
            'subcontractor_id'    => (int) $id,
            'doc_type'            => $b['doc_type'],
            'doc_number'          => $b['doc_number'] ?? null,
            'file_name'           => $b['file_name'],
            'file_url'            => $b['file_url'] ?? null,
            'verification_status' => 'PENDING',
        ]);
        $docId = $db->insertID();
        $doc = $db->table('subcontractor_documents')->where('id', $docId)->get()->getRowArray();
        return $this->ok(['document' => $doc], 'Document added.', 201);
    }

    public function verifyDocument($id = null, $docId = null)
    {
        $db = Database::connect();
        $db->table('subcontractor_documents')
            ->where('id', (int) $docId)
            ->where('subcontractor_id', (int) $id)
            ->where('company_id', $this->companyId())
            ->update([
                'verification_status' => 'VERIFIED',
                'verified_by'         => $this->userId(),
                'verified_at'         => date('Y-m-d H:i:s'),
            ]);
        return $this->ok(['id' => (int) $docId, 'verification_status' => 'VERIFIED'], 'Document verified.');
    }

    // ============================================================
    // MODULE 2: SUBCONTRACTOR TYPES & RATE TEMPLATES
    // ============================================================

    public function types()
    {
        $db = Database::connect();
        $types = $db->table('subcontractors_contractor_type_masters')
            ->where('company_id', $this->companyId())
            ->where('deleted_at', null)
            ->orderBy('sort_order', 'ASC')
            ->orderBy('id', 'ASC')
            ->get()
            ->getResultArray();

        foreach ($types as &$t) {
            $t['template_count'] = $db->table('subcontractor_type_template_items')
                ->where('company_id', $this->companyId())
                ->where('subcontractor_type_id', $t['id'])
                ->where('deleted_at', null)
                ->countAllResults();
        }
        return $this->ok(['types' => $types], 'Subcontractor types fetched.');
    }

    public function saveType($id = null)
    {
        $b = $this->jsonBody();
        if (empty($b['contractor_type_name']) && !$id) {
            return $this->failMsg('Type name is required.', 422);
        }

        $model = new SubcontractorTypeModel();
        if ($id) {
            $existing = $model->where('company_id', $this->companyId())->find((int) $id);
            if (!$existing) {
                return $this->failMsg('Subcontractor type not found.', 404);
            }
            $model->update((int) $id, [
                'contractor_type_code' => $b['contractor_type_code'] ?? $existing['contractor_type_code'],
                'contractor_type_name' => $b['contractor_type_name'] ?? $existing['contractor_type_name'],
                'sort_order'           => (int) ($b['sort_order'] ?? $existing['sort_order']),
                'is_active'            => isset($b['is_active']) ? ($b['is_active'] ? 1 : 0) : $existing['is_active'],
            ]);
            return $this->ok(['type' => $model->find((int) $id)], 'Subcontractor type updated.');
        }

        $code = !empty($b['contractor_type_code'])
            ? trim((string) $b['contractor_type_code'])
            : $this->generateTypeCode((string) $b['contractor_type_name']);

        $newId = $model->insert([
            'company_id'           => $this->companyId(),
            'contractor_type_code' => $code,
            'contractor_type_name' => trim((string) $b['contractor_type_name']),
            'sort_order'           => (int) ($b['sort_order'] ?? 0),
            'is_active'            => isset($b['is_active']) ? ($b['is_active'] ? 1 : 0) : 1,
        ]);
        return $this->ok(['type' => $model->find($newId)], 'Subcontractor type created.', 201);
    }

    public function deleteType($id = null)
    {
        $model = new SubcontractorTypeModel();
        $model->where('company_id', $this->companyId())->delete((int) $id);
        return $this->ok(['id' => (int) $id], 'Subcontractor type deleted.');
    }

    public function typeTemplates($typeId = null)
    {
        $model = new SubcontractorTypeTemplateModel();
        $templates = $model->where('company_id', $this->companyId())
            ->where('subcontractor_type_id', (int) $typeId)
            ->orderBy('sort_order', 'ASC')
            ->orderBy('id', 'ASC')
            ->findAll();
        return $this->ok(['templates' => $templates], 'Rate template items fetched.');
    }

    public function createTypeTemplate($typeId = null)
    {
        $b = $this->jsonBody();
        if (empty($b['item_description'])) {
            return $this->failMsg('Item description is required.', 422);
        }

        $db = Database::connect();
        $maxRow = $db->table('subcontractor_type_template_items')
            ->selectMax('sort_order')
            ->where('company_id', $this->companyId())
            ->where('subcontractor_type_id', (int) $typeId)
            ->where('deleted_at', null)
            ->get()
            ->getRowArray();

        $model = new SubcontractorTypeTemplateModel();
        $newId = $model->insert([
            'company_id'            => $this->companyId(),
            'subcontractor_type_id' => (int) $typeId,
            'sort_order'            => (int) ($b['sort_order'] ?? (($maxRow['sort_order'] ?? 0) + 1)),
            'item_description'      => trim((string) $b['item_description']),
            'classification'        => $b['classification'] ?? 'manpower',
            'unit'                  => $b['unit'] ?? 'Day',
            'default_rate'          => (float) ($b['default_rate'] ?? 0),
            'maistry_scope'         => !empty($b['maistry_scope']) ? 1 : 0,
            'status'                => isset($b['status']) ? (int) $b['status'] : 1,
            'created_by'            => $this->userId(),
        ]);

        return $this->ok(['template' => $model->find($newId)], 'Template item added.', 201);
    }

    public function updateTypeTemplate($typeId = null, $itemId = null)
    {
        $model = new SubcontractorTypeTemplateModel();
        $existing = $model->where('company_id', $this->companyId())
            ->where('subcontractor_type_id', (int) $typeId)
            ->find((int) $itemId);
        if (!$existing) {
            return $this->failMsg('Template item not found.', 404);
        }

        $b = $this->jsonBody();
        $b['updated_by'] = $this->userId();
        if (isset($b['maistry_scope'])) {
            $b['maistry_scope'] = $b['maistry_scope'] ? 1 : 0;
        }
        $model->update((int) $itemId, $b);
        return $this->ok(['template' => $model->find((int) $itemId)], 'Template item updated.');
    }

    public function deleteTypeTemplate($typeId = null, $itemId = null)
    {
        $model = new SubcontractorTypeTemplateModel();
        $model->where('company_id', $this->companyId())
            ->where('subcontractor_type_id', (int) $typeId)
            ->delete((int) $itemId);
        return $this->ok(['id' => (int) $itemId], 'Template item deleted.');
    }

    public function reorderTypeTemplates($typeId = null)
    {
        $b = $this->jsonBody();
        $orderedIds = $b['orderedIds'] ?? [];
        $model = new SubcontractorTypeTemplateModel();
        foreach ($orderedIds as $idx => $itemId) {
            $model->where('company_id', $this->companyId())
                ->where('subcontractor_type_id', (int) $typeId)
                ->update((int) $itemId, ['sort_order' => $idx + 1]);
        }
        return $this->ok(['orderedIds' => $orderedIds], 'Template order updated.');
    }
}
