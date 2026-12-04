<?php

namespace App\Http\Requests\Association;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;

class StoreAssociationRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        // Los formularios multipart envían "" para los campos vacíos.
        if ($this->input('year_born') === '') {
            $this->merge(['year_born' => null]);
        }
    }

    public function rules(): array
    {
        return [
            'name'           => ['required', 'string', 'max:255'],
            'slug'           => ['nullable', 'string', 'max:255', 'regex:/^[a-z0-9\-]+$/', $this->uniqueSlug()],
            'type'           => ['nullable', 'string', 'max:100'],
            'description'    => ['nullable', 'string', 'max:2000'],
            'year_born'      => ['nullable', 'integer', 'min:1800', 'max:'.date('Y')],
            'location'       => ['nullable', 'string', 'max:255'],
            'address_line_1' => ['nullable', 'string', 'max:255'],
            'address_line_2' => ['nullable', 'string', 'max:255'],
            'city'           => ['nullable', 'string', 'max:100'],
            'state'          => ['nullable', 'string', 'max:100'],
            'postal_code'    => ['nullable', 'string', 'max:20'],
            'country'        => ['nullable', 'string', 'max:100'],
            'phone'          => ['nullable', 'string', 'max:50'],
            'email'          => ['nullable', 'email', 'max:255'],
            'nif'            => ['nullable', 'string', 'max:20'],
            'logo'           => ['nullable', 'image', 'max:2048'],
            // Página pública de actos: /agenda/{public_slug}
            'public_slug'    => ['nullable', 'string', 'min:3', 'max:80', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $this->uniquePublicSlug()],
            'public_events'  => ['nullable', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'public_slug.regex'  => __('Solo letras minúsculas, números y guiones (p. ej. banda-bocairent).'),
            'public_slug.unique' => __('Esa dirección ya la usa otra asociación.'),
        ];
    }

    protected function uniqueSlug(): Unique
    {
        return Rule::unique('associations', 'slug');
    }

    protected function uniquePublicSlug(): Unique
    {
        return Rule::unique('associations', 'public_slug');
    }
}
