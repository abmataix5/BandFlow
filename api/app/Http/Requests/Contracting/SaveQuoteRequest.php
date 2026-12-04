<?php

namespace App\Http\Requests\Contracting;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveQuoteRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'titulo'              => [$required, 'string', 'max:255'],
            'client_id'           => ['nullable', 'integer'],
            'fecha_evento'        => ['nullable', 'date'],
            'lugar'               => ['nullable', 'string', 'max:255'],
            'tipo_evento'         => ['nullable', Rule::in(Event::TIPOS)],
            'num_musicos'         => ['nullable', 'integer', 'min:1', 'max:500'],
            'lineas'              => [$required, 'array', 'min:1', 'max:50'],
            'lineas.*.concepto'   => ['required', 'string', 'max:255'],
            'lineas.*.cantidad'   => ['required', 'numeric', 'min:0', 'max:100000'],
            'lineas.*.precio'     => ['required', 'numeric', 'min:0', 'max:1000000'],
            'iva_pct'             => ['nullable', 'numeric', 'min:0', 'max:100'],
            'condiciones'         => ['nullable', 'string', 'max:10000'],
            'notas'               => ['nullable', 'string', 'max:5000'],
            'valido_hasta'        => ['nullable', 'date'],
        ];
    }
}
