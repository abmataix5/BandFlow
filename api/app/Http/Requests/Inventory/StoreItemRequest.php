<?php

namespace App\Http\Requests\Inventory;

use App\Http\Requests\Concerns\HasCustomAttributes;
use Illuminate\Foundation\Http\FormRequest;

class StoreItemRequest extends FormRequest
{
    use HasCustomAttributes;

    public function rules(): array
    {
        return [
            'name'          => ['required', 'string', 'max:255'],
            'brand'         => ['nullable', 'string', 'max:255'],
            'description'   => ['nullable', 'string', 'max:2000'],
            'quantity'      => ['nullable', 'integer', 'min:1'],
            'serial_number' => ['nullable', 'string', 'max:255'],
            'purchase_year' => ['nullable', 'integer', 'min:1800', 'max:2100'],
            ...$this->customAttributeRules(),
        ];
    }
}
