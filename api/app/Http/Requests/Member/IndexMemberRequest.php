<?php

namespace App\Http\Requests\Member;

use App\Models\Member;
use App\Services\MemberService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexMemberRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'name'          => ['nullable', 'string', 'max:255'],
            'instrument_id' => ['nullable', 'integer'],
            'tenure'        => ['nullable', Rule::in(['bronze', 'silver', 'gold', 'platinum'])],
            'status'        => ['nullable', Rule::in([Member::STATUS_ACTIVE, Member::STATUS_INACTIVE, Member::STATUS_ON_LEAVE])],
            'sort'          => ['nullable', Rule::in(MemberService::SORT_OPTIONS)],
            'per_page'      => ['nullable'], // número o "all"; el servicio lo normaliza
            'page'          => ['nullable', 'integer', 'min:1'],
        ];
    }
}
