<?php

namespace Database\Seeders;

use App\Models\Instrument;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class InstrumentSeeder extends Seeder
{
    public function run(): void
    {
        $instruments = [
            // Cuerda
            ['name' => 'Violín', 'family' => 'cuerda'],
            ['name' => 'Viola', 'family' => 'cuerda'],
            ['name' => 'Violonchelo', 'family' => 'cuerda'],
            ['name' => 'Contrabajo', 'family' => 'cuerda'],
            ['name' => 'Arpa', 'family' => 'cuerda'],
            // Viento madera
            ['name' => 'Flauta', 'family' => 'viento_madera'],
            ['name' => 'Oboe', 'family' => 'viento_madera'],
            ['name' => 'Clarinete', 'family' => 'viento_madera'],
            ['name' => 'Fagot', 'family' => 'viento_madera'],
            ['name' => 'Saxofón soprano', 'family' => 'viento_madera'],
            ['name' => 'Saxofón alto', 'family' => 'viento_madera'],
            ['name' => 'Saxofón tenor', 'family' => 'viento_madera'],
            ['name' => 'Saxofón barítono', 'family' => 'viento_madera'],
            // Viento metal
            ['name' => 'Trompeta', 'family' => 'viento_metal'],
            ['name' => 'Trompa', 'family' => 'viento_metal'],
            ['name' => 'Trombón tenor', 'family' => 'viento_metal'],
            ['name' => 'Trombón bajo', 'family' => 'viento_metal'],
            ['name' => 'Bombardino', 'family' => 'viento_metal'],
            ['name' => 'Tuba', 'family' => 'viento_metal'],
            // Percusión
            ['name' => 'Timbales', 'family' => 'percusion'],
            ['name' => 'Caja', 'family' => 'percusion'],
            ['name' => 'Bombo', 'family' => 'percusion'],
            ['name' => 'Platillos', 'family' => 'percusion'],
            ['name' => 'Xilófono', 'family' => 'percusion'],
            ['name' => 'Marimba', 'family' => 'percusion'],
            // Teclado
            ['name' => 'Piano', 'family' => 'teclado'],
            ['name' => 'Órgano', 'family' => 'teclado'],
        ];

        Schema::disableForeignKeyConstraints();
        DB::table('member_instrument')->truncate();
        Instrument::query()->delete();
        Schema::enableForeignKeyConstraints();

        foreach ($instruments as $inst) {
            Instrument::create([
                'name'   => $inst['name'],
                'family' => $inst['family'],
            ]);
        }
    }
}
