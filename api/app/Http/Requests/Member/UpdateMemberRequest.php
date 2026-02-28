<?php

namespace App\Http\Requests\Member;

use App\Models\Member;
use Illuminate\Foundation\Http\FormRequest;

class UpdateMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $member = $this->route('memberId') ? Member::with('associationUser')->find($this->route('memberId')) : null;
        $userId = $member?->associationUser?->user_id;

        return [
            'name'        => ['sometimes', 'required', 'string', 'max:255'],
            'first_name'  => ['sometimes', 'required', 'string', 'max:255'],
            'last_name'   => ['sometimes', 'nullable', 'string', 'max:255'],
            'email'       => ['sometimes', 'required', 'email', 'max:255', 'unique:users,email,'.$userId],
            'phone'       => ['sometimes', 'nullable', 'string', 'max:50'],
            'role'        => ['sometimes', 'required', 'in:admin,member,owner'],
            'status'      => ['sometimes', 'required', 'in:active,inactive,on_leave'],
            'stage_name'       => ['sometimes', 'nullable', 'string', 'max:255'],
            'level'               => ['sometimes', 'nullable', 'in:amateur,amateur_plus,profesional'],
            'payment_percentage'  => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100'],
            'membership_since'    => ['sometimes', 'nullable', 'date'],
            'leave_until'      => ['sometimes', 'nullable', 'date'],
            'instruments' => ['sometimes', 'array'],
            'instruments.*.id'         => ['required_with:instruments', 'exists:instruments,id'],
            'instruments.*.is_primary' => ['sometimes', 'boolean'],
        ];
    }
}
