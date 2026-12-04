<?php

namespace App\Http\Requests\Inventory;

class UpdateItemRequest extends StoreItemRequest
{
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'name'        => ['sometimes', 'required', 'string', 'max:255'],
            'category_id' => ['nullable', 'integer'],
        ];
    }
}
