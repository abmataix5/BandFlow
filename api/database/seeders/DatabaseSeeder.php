<?php

namespace Database\Seeders;

use App\Models\Association;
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
                'name' => 'Administrador',
                'phone' => null,
                'password' => Hash::make('password'),
                'role' => 'admin',
            ]
        );

        // Asociación de ejemplo para el admin
        $association = Association::firstOrCreate(
            ['slug' => 'flowband-demo'],
            ['name' => 'FlowBand Demo']
        );

        if (! $admin->associations()->where('associations.id', $association->id)->exists()) {
            $admin->associations()->attach($association->id, ['role' => 'admin', 'joined_at' => now()]);
        }

        $this->call(InstrumentSeeder::class);
    }
}
