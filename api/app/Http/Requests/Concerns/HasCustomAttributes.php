<?php

namespace App\Http\Requests\Concerns;

trait HasCustomAttributes
{
    /**
     * Atributos libres (etiqueta/valor) de instrumentos e ítems de inventario.
     *
     * @return array<string, list<string>>
     */
    protected function customAttributeRules(): array
    {
        return [
            'custom_attributes'         => ['nullable', 'array', 'max:50'],
            'custom_attributes.*.label' => ['required_with:custom_attributes', 'string', 'max:100'],
            'custom_attributes.*.value' => ['nullable', 'string', 'max:500'],
        ];
    }
}
