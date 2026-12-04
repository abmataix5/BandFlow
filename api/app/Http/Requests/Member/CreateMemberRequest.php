<?php

namespace App\Http\Requests\Member;

use App\Models\AssociationUser;
use App\Models\Member;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateMemberRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'name'  => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'role'  => ['nullable', Rule::in([AssociationUser::ROLE_ADMIN, AssociationUser::ROLE_TREASURER, AssociationUser::ROLE_MEMBER])],
            ...$this->profileRules(),
        ];
    }

    /**
     * Reglas comunes a la creación y la edición de la ficha de miembro.
     *
     * @return array<string, list<mixed>>
     */
    protected function profileRules(): array
    {
        return [
            'phone'                    => ['nullable', 'string', 'max:50'],
            'status'                   => ['nullable', Rule::in([Member::STATUS_ACTIVE, Member::STATUS_INACTIVE, Member::STATUS_ON_LEAVE])],
            'stage_name'               => ['nullable', 'string', 'max:255'],
            'level'                    => ['nullable', Rule::in([Member::LEVEL_AMATEUR, Member::LEVEL_AMATEUR_PLUS, Member::LEVEL_PROFESIONAL])],
            'payment_percentage'       => ['nullable', 'integer', 'min:0', 'max:100'],
            'membership_since'         => ['nullable', 'date'],
            'leave_until'              => ['nullable', 'date'],
            'instruments'              => ['nullable', 'array'],
            'instruments.*.id'         => ['required', 'integer', 'exists:instruments,id'],
            'instruments.*.is_primary' => ['nullable', 'boolean'],
        ];
    }
}
