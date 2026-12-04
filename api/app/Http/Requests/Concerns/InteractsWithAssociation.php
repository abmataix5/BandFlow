<?php

namespace App\Http\Requests\Concerns;

use App\Models\Association;
use App\Models\AssociationUser;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

/**
 * Para Form Requests de rutas anidadas bajo /associations/{association}.
 */
trait InteractsWithAssociation
{
    protected function association(): Association
    {
        return $this->route('association');
    }

    /**
     * El ID debe ser un miembro de la asociación de la ruta (no de cualquier otra).
     */
    protected function memberOfAssociation(): Exists
    {
        $associationId = $this->association()->id;

        return Rule::exists('members', 'id')->where(fn ($query) => $query->whereIn(
            'association_user_id',
            AssociationUser::query()->where('association_id', $associationId)->select('id'),
        ));
    }
}
