<?php

namespace App\Http\Requests\Contracting;

use App\Models\Client;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveClientRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'nombre'    => [$required, 'string', 'max:255'],
            'tipo'      => ['sometimes', Rule::in(Client::TIPOS)],
            'nif'       => ['nullable', 'string', 'max:20'],
            'contacto'  => ['nullable', 'string', 'max:255'],
            'email'     => ['nullable', 'email', 'max:255'],
            'telefono'  => ['nullable', 'string', 'max:40'],
            'direccion' => ['nullable', 'string', 'max:255'],
            'notas'     => ['nullable', 'string', 'max:5000'],
        ];
    }
}
