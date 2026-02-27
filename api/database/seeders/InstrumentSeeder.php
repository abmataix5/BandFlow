<?php

namespace Database\Seeders;

use App\Models\Instrument;
use Illuminate\Database\Seeder;

class InstrumentSeeder extends Seeder
{
    public function run(): void
    {
        $instruments = [
            ['name' => 'Guitarra', 'family' => 'cuerda'],
            ['name' => 'Bajo', 'family' => 'cuerda'],
            ['name' => 'Batería', 'family' => 'percusión'],
            ['name' => 'Teclado', 'family' => 'teclado'],
            ['name' => 'Piano', 'family' => 'teclado'],
            ['name' => 'Saxofón', 'family' => 'viento'],
            ['name' => 'Trompeta', 'family' => 'viento'],
            ['name' => 'Trombón', 'family' => 'viento'],
            ['name' => 'Flauta', 'family' => 'viento'],
            ['name' => 'Clarinete', 'family' => 'viento'],
            ['name' => 'Violín', 'family' => 'cuerda'],
            ['name' => 'Violonchelo', 'family' => 'cuerda'],
            ['name' => 'Voz', 'family' => 'voz'],
        ];

        foreach ($instruments as $inst) {
            Instrument::firstOrCreate(
                ['name' => $inst['name']],
                ['family' => $inst['family']]
            );
        }
    }
}
