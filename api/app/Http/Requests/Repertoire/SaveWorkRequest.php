<?php

namespace App\Http\Requests\Repertoire;

use App\Models\Work;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveWorkRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'titulo'            => [$required, 'string', 'max:255'],
            'compositor'        => ['nullable', 'string', 'max:255'],
            'arreglista'        => ['nullable', 'string', 'max:255'],
            'genero'            => ['nullable', Rule::in(Work::GENEROS)],
            'duracion_segundos' => ['nullable', 'integer', 'min:1', 'max:36000'],
            'dificultad'        => ['nullable', 'integer', 'min:1', 'max:6'],
            'audio_url'         => ['nullable', 'url', 'max:500'],
            'notas'             => ['nullable', 'string', 'max:5000'],
        ];
    }
}
