<?php

namespace Tests;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Member;
use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Str;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    /**
     * Red de seguridad: RefreshDatabase ejecuta migrate:fresh, así que los tests
     * solo pueden arrancar contra SQLite en memoria. Si el entorno apunta a otra
     * base de datos (p. ej. la de desarrollo) se aborta antes de tocar nada.
     */
    protected function setUpTraits()
    {
        $connection = config('database.default');
        $database = config("database.connections.{$connection}.database");

        if ($connection !== 'sqlite' || $database !== ':memory:') {
            throw new RuntimeException(
                "Los tests deben ejecutarse sobre SQLite en memoria; conexión actual: [{$connection}:{$database}]. "
                .'Revisa phpunit.xml y las variables de entorno.'
            );
        }

        return parent::setUpTraits();
    }

    protected function createAssociation(array $attributes = []): Association
    {
        $name = $attributes['name'] ?? 'Banda '.Str::random(6);

        return Association::create($attributes + [
            'name'        => $name,
            'slug'        => Str::slug($name),
            'invite_code' => Str::upper(Str::random(6)),
        ]);
    }

    /**
     * Crea un usuario y lo da de alta en la asociación con el rol indicado.
     */
    protected function createMember(Association $association, string $role = AssociationUser::ROLE_MEMBER, array $userAttributes = []): Member
    {
        $user = User::factory()->create($userAttributes);

        $associationUser = AssociationUser::create([
            'association_id' => $association->id,
            'user_id'        => $user->id,
            'role'           => $role,
            'status'         => AssociationUser::STATUS_ACTIVE,
            'joined_at'      => now(),
        ]);

        return Member::create([
            'association_user_id' => $associationUser->id,
            'status'              => Member::STATUS_ACTIVE,
        ])->load('associationUser.user');
    }

    protected function userOf(Member $member): User
    {
        return $member->associationUser->user;
    }
}
