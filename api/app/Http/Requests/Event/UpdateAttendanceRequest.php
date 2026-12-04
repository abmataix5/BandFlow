<?php

namespace App\Http\Requests\Event;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'members'           => ['required', 'array'],
            'members.*.id'      => ['required', 'integer'],
            // null = sin marcar (se puede deshacer una marca)
            'members.*.asistio' => ['present', 'nullable', 'boolean'],
            'members.*.notas'   => ['nullable', 'string', 'max:500'],
        ];
    }
}
