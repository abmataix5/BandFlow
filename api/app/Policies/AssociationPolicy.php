<?php

namespace App\Policies;

use App\Models\Association;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class AssociationPolicy
{
    /**
     * Cualquier miembro puede consultar los datos de su asociación.
     */
    public function view(User $user, Association $association): bool
    {
        return $association->roleFor($user) !== null;
    }

    /**
     * Solo propietarios y administradores pueden modificar la asociación
     * y sus recursos (miembros, eventos, inventario, solicitudes).
     */
    /**
     * Tesorería: cobros, pagas, ingresos y gastos. Además de la gestión,
     * también el tesorero.
     */
    public function treasury(User $user, Association $association): Response
    {
        return $association->handlesTreasury($user)
            ? Response::allow()
            : Response::deny(__('No tienes permiso para la tesorería.'));
    }

    public function manage(User $user, Association $association): Response
    {
        return $association->isManagedBy($user)
            ? Response::allow()
            : Response::deny(__('No tienes permiso para realizar esta acción.'));
    }
}
