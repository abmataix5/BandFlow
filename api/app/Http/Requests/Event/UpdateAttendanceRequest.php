<?php

namespace App\Http\Requests\Event;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'members' => ['required', 'array'],
            'members.*.id' => ['required', 'integer'],
            'members.*.asistio' => ['required', 'boolean'],
            'members.*.notas' => ['nullable', 'string', 'max:500'],
        ];
    }
}
