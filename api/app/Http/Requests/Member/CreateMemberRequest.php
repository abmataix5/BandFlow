<?php

namespace App\Http\Requests\Member;

use Illuminate\Foundation\Http\FormRequest;

class CreateMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name'         => ['required', 'string', 'max:255'],
            'email'        => ['required', 'string', 'email', 'max:255'],
            'phone'        => ['nullable', 'string', 'max:50'],
            'role'         => ['nullable', 'in:admin,member'],
            'status'       => ['nullable', 'in:active,inactive,on_leave'],
            'stage_name'      => ['nullable', 'string', 'max:255'],
            'level'               => ['nullable', 'in:amateur,amateur_plus,profesional'],
            'payment_percentage'  => ['nullable', 'integer', 'min:0', 'max:100'],
            'membership_since'    => ['nullable', 'date'],
            'leave_until'     => ['nullable', 'date'],
            'instruments'  => ['nullable', 'array'],
            'instruments.*.id'         => ['required', 'integer', 'exists:instruments,id'],
            'instruments.*.is_primary' => ['nullable', 'boolean'],
        ];
    }
}
