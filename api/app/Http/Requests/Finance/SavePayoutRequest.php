<?php

namespace App\Http\Requests\Finance;

use Illuminate\Foundation\Http\FormRequest;

/** Crear o editar una paga. Al crearla, el nombre y los actos son obligatorios. */
class SavePayoutRequest extends FormRequest
{
    public function rules(): array
    {
        $creating = $this->isMethod('post');

        return [
            'nombre'      => [$creating ? 'required' : 'sometimes', 'string', 'max:120'],
            'notas'       => ['nullable', 'string', 'max:2000'],
            'event_ids'   => [$creating ? 'required' : 'sometimes', 'array', 'min:1'],
            'event_ids.*' => ['integer', 'distinct'],
        ];
    }

    public function messages(): array
    {
        return [
            'event_ids.required' => __('Selecciona al menos un acto.'),
            'event_ids.min'      => __('Selecciona al menos un acto.'),
        ];
    }
}
