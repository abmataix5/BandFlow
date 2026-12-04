<?php

namespace App\Http\Requests\Member;

use App\Http\Requests\Concerns\InteractsWithAssociation;
use App\Models\AssociationUser;
use App\Models\Member;
use Illuminate\Validation\Rule;

class UpdateMemberRequest extends CreateMemberRequest
{
    use InteractsWithAssociation;

    private ?Member $member = null;

    /**
     * Miembro de la ruta, siempre dentro de la asociación (404 si no pertenece).
     */
    public function member(): Member
    {
        return $this->member ??= $this->association()
            ->members()
            ->with('associationUser.user')
            ->findOrFail($this->route('memberId'));
    }

    protected function prepareForValidation(): void
    {
        // "" en fechas opcionales equivale a vaciar el campo.
        foreach (['membership_since', 'leave_until'] as $date) {
            if ($this->input($date) === '') {
                $this->merge([$date => null]);
            }
        }
    }

    public function rules(): array
    {
        $userId = $this->member()->associationUser->user_id;

        $optional = array_map(
            fn (array $rules) => ['sometimes', ...$rules],
            $this->profileRules(),
        );

        return [
            ...$optional,
            'status'     => ['sometimes', 'required', Rule::in([Member::STATUS_ACTIVE, Member::STATUS_INACTIVE, Member::STATUS_ON_LEAVE])],
            'name'       => ['sometimes', 'required', 'string', 'max:255'],
            'first_name' => ['sometimes', 'required', 'string', 'max:255'],
            'last_name'  => ['sometimes', 'nullable', 'string', 'max:255'],
            'email'      => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId)],
            'role'       => ['sometimes', 'required', Rule::in(AssociationUser::ASSIGNABLE_ROLES)],
        ];
    }
}
