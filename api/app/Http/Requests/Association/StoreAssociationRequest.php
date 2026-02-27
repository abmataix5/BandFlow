<?php

namespace App\Http\Requests\Association;

use Illuminate\Foundation\Http\FormRequest;

class StoreAssociationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name'           => ['required', 'string', 'max:255'],
            'slug'           => ['nullable', 'string', 'max:255', 'unique:associations,slug', 'regex:/^[a-z0-9\-]+$/'],
            'type'           => ['nullable', 'string', 'max:100'],
            'description'    => ['nullable', 'string', 'max:2000'],
            'year_born'      => ['nullable', 'integer', 'min:1800', 'max:' . date('Y')],
            'location'       => ['nullable', 'string', 'max:255'],
            'address_line_1' => ['nullable', 'string', 'max:255'],
            'address_line_2' => ['nullable', 'string', 'max:255'],
            'city'           => ['nullable', 'string', 'max:100'],
            'state'          => ['nullable', 'string', 'max:100'],
            'postal_code'    => ['nullable', 'string', 'max:20'],
            'country'        => ['nullable', 'string', 'max:100'],
            'phone'          => ['nullable', 'string', 'max:50'],
            'email'          => ['nullable', 'email', 'max:255'],
            'logo'           => ['nullable', 'image', 'max:2048'],
        ];
    }
}
