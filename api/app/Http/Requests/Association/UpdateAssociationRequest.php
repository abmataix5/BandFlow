<?php

namespace App\Http\Requests\Association;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAssociationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('year_born') && $this->year_born === '') {
            $this->merge(['year_born' => null]);
        }
    }

    public function rules(): array
    {
        $associationId = $this->route('idOrSlug');

        // Si el identificador es numérico es el ID; si no, buscamos el ID por slug
        if (! is_numeric($associationId)) {
            $association = \App\Models\Association::where('slug', $associationId)->first();
            $associationId = $association?->id;
        }

        return [
            'name'           => ['sometimes', 'required', 'string', 'max:255'],
            'slug'           => ['sometimes', 'nullable', 'string', 'max:255', 'unique:associations,slug,'.$associationId, 'regex:/^[a-z0-9\-]+$/'],
            'type'           => ['sometimes', 'nullable', 'string', 'max:100'],
            'description'    => ['sometimes', 'nullable', 'string', 'max:2000'],
            'year_born'      => ['sometimes', 'nullable', 'integer', 'min:1800', 'max:' . date('Y')],
            'location'       => ['sometimes', 'nullable', 'string', 'max:255'],
            'address_line_1' => ['sometimes', 'nullable', 'string', 'max:255'],
            'address_line_2' => ['sometimes', 'nullable', 'string', 'max:255'],
            'city'           => ['sometimes', 'nullable', 'string', 'max:100'],
            'state'          => ['sometimes', 'nullable', 'string', 'max:100'],
            'postal_code'    => ['sometimes', 'nullable', 'string', 'max:20'],
            'country'        => ['sometimes', 'nullable', 'string', 'max:100'],
            'phone'          => ['sometimes', 'nullable', 'string', 'max:50'],
            'email'          => ['sometimes', 'nullable', 'email', 'max:255'],
            'logo'           => ['sometimes', 'nullable', 'image', 'max:2048'],
        ];
    }
}
