<?php

namespace Database\Seeders;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Instrument;
use App\Models\Member;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class MemberSeeder extends Seeder
{
    /** Asociación destino. Sin indicar, se usa la asociación de demostración. */
    public ?Association $association = null;

    public function run(): void
    {
        $association = $this->association ?? Association::where('slug', 'flowband-demo')->first();
        if (! $association) {
            $this->command->warn('Association not found. Run DatabaseSeeder first.');

            return;
        }

        $instruments = Instrument::orderBy('family')->orderBy('name')->get()->keyBy('name');
        if ($instruments->isEmpty()) {
            $this->command->warn('No instruments found. Run InstrumentSeeder first.');

            return;
        }

        $membersData = $this->getMembersData();
        // La demo conserva sus emails de siempre; el resto usa un dominio .test propio.
        $domain = $association->slug === 'flowband-demo' ? 'flowband-demo.com' : $association->slug.'.test';
        $created = 0;

        foreach ($membersData as $i => $data) {
            $email = 'miembro'.($i + 1).'@'.$domain;
            if (User::where('email', $email)->exists()) {
                continue;
            }

            $user = User::create([
                'first_name' => $data['first_name'],
                'last_name'  => $data['last_name'],
                'email'     => $email,
                'phone'     => $data['phone'] ?? null,
                'password'  => Hash::make('password'),
            ]);

            $au = AssociationUser::create([
                'association_id' => $association->id,
                'user_id'        => $user->id,
                'role'           => $data['role'] ?? AssociationUser::ROLE_MEMBER,
                'status'         => AssociationUser::STATUS_ACTIVE,
                'joined_at'      => now()->subMonths(rand(1, 60)),
            ]);

            $member = Member::create([
                'association_user_id' => $au->id,
                'status'              => $data['status'] ?? Member::STATUS_ACTIVE,
                'level'               => $data['level'] ?? null,
                'payment_percentage'  => $data['payment_percentage'] ?? 100,
                'membership_since'    => $au->joined_at,
                'stage_name'          => $data['stage_name'] ?? null,
            ]);

            foreach ($data['instruments'] as $j => $instName) {
                $inst = $instruments->get($instName);
                if ($inst) {
                    $member->instruments()->attach($inst->id, ['is_primary' => $j === 0]);
                }
            }
            $created++;
        }

        $this->command->info("Miembros de ejemplo creados: {$created}.");
    }

    private function getMembersData(): array
    {
        return [
            ['first_name' => 'Carlos', 'last_name' => 'García López', 'instruments' => ['Violín'], 'level' => 'profesional'],
            ['first_name' => 'María', 'last_name' => 'Martínez Ruiz', 'instruments' => ['Violín'], 'level' => 'amateur_plus', 'role' => AssociationUser::ROLE_ADMIN],
            ['first_name' => 'Antonio', 'last_name' => 'Fernández Sánchez', 'instruments' => ['Viola'], 'level' => 'profesional'],
            ['first_name' => 'Laura', 'last_name' => 'González Pérez', 'instruments' => ['Viola'], 'level' => 'amateur', 'status' => Member::STATUS_ON_LEAVE],
            ['first_name' => 'David', 'last_name' => 'Rodríguez Torres', 'instruments' => ['Violonchelo'], 'level' => 'profesional'],
            ['first_name' => 'Elena', 'last_name' => 'López Hernández', 'instruments' => ['Violonchelo'], 'level' => 'amateur_plus'],
            ['first_name' => 'Pablo', 'last_name' => 'Sánchez Gómez', 'instruments' => ['Contrabajo'], 'level' => 'profesional'],
            ['first_name' => 'Ana', 'last_name' => 'Ramírez Díaz', 'instruments' => ['Contrabajo'], 'level' => 'amateur'],
            ['first_name' => 'Sofía', 'last_name' => 'Torres Moreno', 'instruments' => ['Arpa'], 'level' => 'amateur_plus'],
            ['first_name' => 'Javier', 'last_name' => 'Flores Castro', 'instruments' => ['Flauta'], 'level' => 'profesional'],
            ['first_name' => 'Carmen', 'last_name' => 'Ruiz Ortega', 'instruments' => ['Flauta'], 'level' => 'amateur_plus'],
            ['first_name' => 'Miguel', 'last_name' => 'Vargas Reyes', 'instruments' => ['Oboe'], 'level' => 'profesional'],
            ['first_name' => 'Isabel', 'last_name' => 'Molina Jiménez', 'instruments' => ['Oboe'], 'level' => 'amateur', 'status' => Member::STATUS_INACTIVE],
            ['first_name' => 'Roberto', 'last_name' => 'Serrano Navarro', 'instruments' => ['Clarinete'], 'level' => 'profesional'],
            ['first_name' => 'Patricia', 'last_name' => 'Romero Bravo', 'instruments' => ['Clarinete'], 'level' => 'amateur_plus'],
            ['first_name' => 'Francisco', 'last_name' => 'Rubio Marín', 'instruments' => ['Fagot'], 'level' => 'amateur_plus'],
            ['first_name' => 'Rosa', 'last_name' => 'Núñez Iglesias', 'instruments' => ['Saxofón soprano', 'Saxofón alto'], 'level' => 'profesional'],
            ['first_name' => 'Alberto', 'last_name' => 'Domínguez Cabrera', 'instruments' => ['Saxofón tenor'], 'level' => 'amateur_plus'],
            ['first_name' => 'Teresa', 'last_name' => 'Gil Peña', 'instruments' => ['Saxofón barítono'], 'level' => 'amateur'],
            ['first_name' => 'Daniel', 'last_name' => 'Ramos Cortés', 'instruments' => ['Trompeta'], 'level' => 'profesional'],
            ['first_name' => 'Lucía', 'last_name' => 'Santos Vega', 'instruments' => ['Trompeta'], 'level' => 'amateur_plus'],
            ['first_name' => 'Andrés', 'last_name' => 'Castro Márquez', 'instruments' => ['Trompa'], 'level' => 'profesional'],
            ['first_name' => 'Nuria', 'last_name' => 'Prieto Delgado', 'instruments' => ['Trompa'], 'level' => 'amateur', 'status' => Member::STATUS_ON_LEAVE],
            ['first_name' => 'Jorge', 'last_name' => 'Caballero Fuentes', 'instruments' => ['Trombón tenor'], 'level' => 'profesional'],
            ['first_name' => 'Marta', 'last_name' => 'Herrera Campos', 'instruments' => ['Trombón tenor'], 'level' => 'amateur_plus'],
            ['first_name' => 'Raúl', 'last_name' => 'Lorenzo Cruz', 'instruments' => ['Trombón bajo'], 'level' => 'amateur_plus'],
            ['first_name' => 'Cristina', 'last_name' => 'Soto Nieto', 'instruments' => ['Bombardino'], 'level' => 'amateur'],
            ['first_name' => 'Víctor', 'last_name' => 'Méndez Aguilar', 'instruments' => ['Tuba'], 'level' => 'profesional'],
            ['first_name' => 'Paula', 'last_name' => 'Reyes Ponce', 'instruments' => ['Tuba'], 'level' => 'amateur_plus'],
            ['first_name' => 'Óscar', 'last_name' => 'Cabrera Vidal', 'instruments' => ['Timbales', 'Caja'], 'level' => 'profesional'],
            ['first_name' => 'Silvia', 'last_name' => 'León Montes', 'instruments' => ['Caja'], 'level' => 'amateur_plus'],
            ['first_name' => 'Héctor', 'last_name' => 'Campos Ferrer', 'instruments' => ['Bombo', 'Platillos'], 'level' => 'amateur'],
            ['first_name' => 'Claudia', 'last_name' => 'Vega Soto', 'instruments' => ['Xilófono'], 'level' => 'amateur_plus'],
            ['first_name' => 'Iván', 'last_name' => 'Nieto Ríos', 'instruments' => ['Marimba'], 'level' => 'profesional'],
            ['first_name' => 'Adriana', 'last_name' => 'Aguilar Mora', 'instruments' => ['Piano'], 'level' => 'profesional'],
            ['first_name' => 'Eduardo', 'last_name' => 'Ferrer Pons', 'instruments' => ['Piano'], 'level' => 'amateur_plus'],
            ['first_name' => 'Beatriz', 'last_name' => 'Mora León', 'instruments' => ['Órgano'], 'level' => 'amateur', 'status' => Member::STATUS_INACTIVE],
        ];
    }
}
