<?php

namespace App\Http\Requests\Event;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexEventRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'per_page' => ['nullable', 'integer'],
            'page'     => ['nullable', 'integer', 'min:1'],
            'from'     => ['nullable', 'date'],
            'to'       => ['nullable', 'date'],
            'filter'   => ['nullable', Rule::in(['activos', 'pasados'])],
            'tipo'     => ['nullable', 'string', 'max:50'],
            'tipos'    => ['nullable'], // lista separada por comas o array
            'sort'     => ['nullable', Rule::in(['asc', 'desc'])],
        ];
    }
}
