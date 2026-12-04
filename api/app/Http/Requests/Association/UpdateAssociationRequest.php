<?php

namespace App\Http\Requests\Association;

use Illuminate\Validation\Rules\Unique;

class UpdateAssociationRequest extends StoreAssociationRequest
{
    /**
     * Mismas reglas que al crear, pero todos los campos son opcionales
     * (actualización parcial).
     */
    public function rules(): array
    {
        return array_map(
            fn (array $rules) => ['sometimes', ...$rules],
            parent::rules(),
        );
    }

    protected function uniqueSlug(): Unique
    {
        return parent::uniqueSlug()->ignore($this->route('association'));
    }

    protected function uniquePublicSlug(): Unique
    {
        return parent::uniquePublicSlug()->ignore($this->route('association'));
    }
}
