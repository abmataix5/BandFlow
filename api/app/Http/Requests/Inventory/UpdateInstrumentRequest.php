<?php

namespace App\Http\Requests\Inventory;

class UpdateInstrumentRequest extends StoreInstrumentRequest
{
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'name' => ['sometimes', 'required', 'string', 'max:255'],
        ];
    }
}
