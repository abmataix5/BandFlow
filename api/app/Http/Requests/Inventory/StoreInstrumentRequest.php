<?php

namespace App\Http\Requests\Inventory;

use App\Http\Requests\Concerns\HasCustomAttributes;
use App\Http\Requests\Concerns\InteractsWithAssociation;
use Illuminate\Foundation\Http\FormRequest;

class StoreInstrumentRequest extends FormRequest
{
    use HasCustomAttributes, InteractsWithAssociation;

    public function rules(): array
    {
        return [
            'name'                 => ['required', 'string', 'max:255'],
            'instrument_type_id'   => ['nullable', 'integer', 'exists:instruments,id'],
            'brand'                => ['nullable', 'string', 'max:255'],
            'number'               => ['nullable', 'string', 'max:100'],
            'serial_number'        => ['nullable', 'string', 'max:255'],
            'description'          => ['nullable', 'string', 'max:2000'],
            'purchase_year'        => ['nullable', 'integer', 'min:1800', 'max:2100'],
            'assigned_member_id'   => ['nullable', 'integer', $this->memberOfAssociation()],
            'assigned_custom_name' => ['nullable', 'string', 'max:255'],
            ...$this->customAttributeRules(),
        ];
    }

    public function messages(): array
    {
        return [
            'assigned_member_id.exists' => __('El miembro asignado no pertenece a esta asociación.'),
        ];
    }
}
