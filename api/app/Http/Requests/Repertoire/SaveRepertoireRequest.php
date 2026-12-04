<?php

namespace App\Http\Requests\Repertoire;

use Illuminate\Foundation\Http\FormRequest;

class SaveRepertoireRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'nombre'      => [$required, 'string', 'max:255'],
            'descripcion' => ['nullable', 'string', 'max:5000'],
            'obras'       => ['sometimes', 'array', 'max:100'],
            'obras.*'     => ['integer'],
        ];
    }
}
