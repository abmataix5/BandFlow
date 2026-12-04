<?php

namespace Database\Seeders;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Member;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['email' => 'admin@flowband.com'],
            [
                'first_name'      => 'Administrador',
                'last_name'       => '',
                'phone'           => null,
                'password'        => Hash::make('password'),
            ]
        );

        // is_super_admin no es asignable en masa: se establece explícitamente.
        $admin->forceFill(['is_super_admin' => true])->save();

        // Asociación de ejemplo para el admin
        $association = Association::firstOrCreate(
            ['slug' => 'flowband-demo'],
            ['name' => 'FlowBand Demo']
        );

        if (! $association->associationUsers()->where('user_id', $admin->id)->exists()) {
            $au = AssociationUser::create([
                'association_id' => $association->id,
                'user_id'        => $admin->id,
                'role'           => AssociationUser::ROLE_OWNER,
                'status'         => AssociationUser::STATUS_ACTIVE,
                'joined_at'      => now(),
            ]);
            Member::create([
                'association_user_id' => $au->id,
                'status'              => Member::STATUS_ACTIVE,
            ]);
        }

        $this->call(InstrumentSeeder::class);
        $this->call(MemberSeeder::class);
        $this->call(EventSeeder::class);
        $this->call(InventorySeeder::class);
    }
}
