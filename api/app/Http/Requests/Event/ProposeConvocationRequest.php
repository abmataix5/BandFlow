<?php

namespace App\Http\Requests\Event;

use App\Services\ConvocationPlanner;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProposeConvocationRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'plantilla'               => ['required', 'array', 'min:1', 'max:40'],
            'plantilla.*.instrumento' => ['required', 'string', 'max:60'],
            'plantilla.*.cantidad'    => ['required', 'integer', 'min:1', 'max:150'],
            'criterio'                => ['nullable', Rule::in(ConvocationPlanner::CRITERIA)],
        ];
    }
}
