<?php

namespace Database\Seeders;

use App\Models\Association;
use App\Models\Event;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class EventSeeder extends Seeder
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

        $members = $association->members()->where('members.status', 'active')->with('associationUser.user')->get();

        if ($members->count() < 5) {
            $this->command->warn('Need at least 5 members. Run MemberSeeder first.');

            return;
        }

        $memberIds = $members->pluck('id')->toArray();
        $adminMember = $members->first(fn ($m) => in_array($m->associationUser?->role ?? '', ['owner', 'admin']));
        $cobradoPorId = $adminMember?->id ?? $members->first()->id;

        $eventsData = $this->getEventsData();

        foreach ($eventsData as $data) {
            $event = Event::create([
                'association_id'         => $association->id,
                'nombre'                 => $data['nombre'],
                'fecha_hora'             => $data['fecha_hora'],
                'lugar'                  => $data['lugar'],
                'tipo'                   => $data['tipo'],
                'tipo_personalizado'     => $data['tipo_personalizado'] ?? null,
                'numero_musicos'         => $data['numero_musicos'] ?? null,
                'transporte'             => $data['transporte'] ?? null,
                'uniforme'                => $data['uniforme'] ?? null,
                'uniforme_personalizado'  => $data['uniforme_personalizado'] ?? null,
                'repertorio'             => $data['repertorio'] ?? null,
                'repertorio_personalizado' => $data['repertorio_personalizado'] ?? null,
                'descripcion'             => $data['descripcion'] ?? null,
                'tags'                    => $data['tags'] ?? null,
                'importe_cobrado'         => $data['importe_cobrado'] ?? null,
                'coste_transporte'        => $data['coste_transporte'] ?? null,
                'num_coches'              => $data['num_coches'] ?? null,
                'precio_coche'            => $data['precio_coche'] ?? null,
                'porcentaje_banda'        => $data['porcentaje_banda'] ?? null,
                'forma_pago'              => $data['forma_pago'] ?? null,
                'forma_pago_personalizado' => $data['forma_pago_personalizado'] ?? null,
                'pagado'                  => $data['pagado'] ?? false,
                'cobrado_por_id'          => ($data['importe_cobrado'] ?? null) ? ($data['cobrado_por_id'] ?? $cobradoPorId) : null,
                'nota_cobro'              => $data['nota_cobro'] ?? null,
            ]);

            $assignedCount = $data['asignados'] ?? rand(4, min(12, count($memberIds)));
            $shuffled = $memberIds;
            shuffle($shuffled);
            $assignedIds = array_slice($shuffled, 0, $assignedCount);

            $estadosPredef = $data['estados'] ?? [];
            foreach ($assignedIds as $i => $memberId) {
                $estado = $estadosPredef[$i] ?? (rand(0, 10) > 1 ? 'confirmado' : (rand(0, 1) ? 'pendiente' : 'rechazado'));
                // La asistencia solo se registra en actos que ya han pasado.
                $asistio = $estado === 'confirmado' && $data['fecha_hora']->isPast()
                    ? (rand(0, 10) > 1)
                    : null;

                $event->members()->attach($memberId, [
                    'estado'    => $estado,
                    'notas'     => rand(0, 5) === 0 ? 'Nota de prueba para el músico' : null,
                    'asistio'   => $asistio,
                    // Los primeros convocados conducen los coches del acto.
                    'conductor' => $i < ($data['conductores'] ?? 0),
                ]);
            }
        }

        $this->command->info('Eventos de ejemplo creados: '.count($eventsData).'.');
    }

    private function getEventsData(): array
    {
        $now = Carbon::now();
        $base = $now->copy()->subMonth()->startOfMonth();

        return [
            // --- CALLE (con cobros) ---
            [
                'nombre'            => 'Pasacalles Fiestas del Pilar',
                'fecha_hora'        => $base->copy()->addDays(5)->setTime(11, 0),
                'lugar'             => 'Plaza del Pilar, Zaragoza',
                'tipo'              => 'calle',
                'numero_musicos'     => 25,
                'transporte'        => 'bus',
                'uniforme'          => 'verano',
                'repertorio'        => 'completo',
                'importe_cobrado'    => 1200.00,
                'coste_transporte'   => 180.00,
                'porcentaje_banda'   => 10.00,
                'forma_pago'        => 'transferencia',
                'pagado'            => true,
                'cobrado_por_id'     => null, // se asigna en run
                'nota_cobro'        => 'Cobro recibido el día 15. Factura emitida.',
                'tags'              => ['entrada', 'todo_el_dia'],
                'asignados'         => 10,
                'estados'           => array_fill(0, 10, 'confirmado'),
            ],
            [
                'nombre'            => 'Actuación Boda Castillo de Valderrobres',
                'fecha_hora'        => $base->copy()->addDays(12)->setTime(18, 30),
                'lugar'             => 'Castillo de Valderrobres, Teruel',
                'tipo'              => 'calle',
                'numero_musicos'     => 15,
                'transporte'        => 'coche',
                'uniforme'          => 'chaqueta',
                'repertorio'        => 'personalizado',
                'repertorio_personalizado' => 'Repertorio nupcial: Wagner, Mendelssohn',
                'importe_cobrado'    => 800.00,
                'num_coches'         => 3,
                'precio_coche'       => 40.00,
                'coste_transporte'   => 120.00,
                'conductores'        => 3,
                'porcentaje_banda'   => 15.00,
                'forma_pago'        => 'efectivo',
                'pagado'            => true,
                'cobrado_por_id'     => null,
                'nota_cobro'        => 'Entregado en mano por el novio.',
                'tags'              => ['dinar', 'postdinar'],
                'asignados'         => 8,
                'estados'           => array_fill(0, 8, 'confirmado'),
            ],
            [
                'nombre'            => 'Desfile Corpus Christi',
                'fecha_hora'        => $base->copy()->addDays(28)->setTime(10, 0),
                'lugar'             => 'Casco antiguo, Valencia',
                'tipo'              => 'calle',
                'numero_musicos'     => 30,
                'transporte'        => 'bus',
                'uniforme'          => 'completo',
                'repertorio'        => 'completo',
                'importe_cobrado'    => 1500.00,
                'coste_transporte'   => 200.00,
                'porcentaje_banda'   => 12.00,
                'forma_pago'        => 'transferencia',
                'pagado'            => false,
                'cobrado_por_id'     => null,
                'nota_cobro'        => 'Pendiente de factura. Cobro previsto en 15 días.',
                'asignados'         => 12,
                'estados'           => array_merge(array_fill(0, 10, 'confirmado'), ['pendiente', 'rechazado']),
            ],
            [
                'nombre'            => 'Feria de Abril - Pabellón',
                'fecha_hora'        => $base->copy()->addMonth()->addDays(8)->setTime(21, 0),
                'lugar'             => 'Real de la Feria, Sevilla',
                'tipo'              => 'calle',
                'numero_musicos'     => 20,
                'transporte'        => 'bus',
                'uniforme'          => 'verano',
                'repertorio'        => 'personalizado',
                'repertorio_personalizado' => 'Sevillanas y pasodobles',
                'tags'              => ['sopar', 'postsopar'],
                'importe_cobrado'    => 950.00,
                'coste_transporte'   => 95.00,
                'porcentaje_banda'   => 10.00,
                'forma_pago'        => 'transferencia',
                'pagado'            => true,
                'cobrado_por_id'     => null,
                'nota_cobro'        => null,
                'asignados'         => 9,
                'estados'           => array_fill(0, 9, 'confirmado'),
            ],

            // --- CONCIERTOS (sin cobro) ---
            [
                'nombre'            => 'Concierto de Santa Cecilia',
                'fecha_hora'        => $base->copy()->addMonth()->addDays(20)->setTime(19, 0),
                'lugar'             => 'Auditorio Municipal',
                'tipo'              => 'concierto',
                'numero_musicos'     => 35,
                'transporte'        => 'bus',
                'uniforme'          => 'completo',
                'repertorio'        => 'completo',
                'tags'              => ['entrada', 'todo_el_dia'],
                'asignados'         => 14,
            ],
            [
                'nombre'            => 'Concierto Benéfico Hospital Infantil',
                'fecha_hora'        => $base->copy()->addDays(18)->setTime(18, 0),
                'lugar'             => 'Sala de actos Hospital La Fe',
                'tipo'              => 'concierto',
                'numero_musicos'     => 28,
                'transporte'        => 'coche',
                'uniforme'          => 'chaqueta',
                'repertorio'        => 'personalizado',
                'repertorio_personalizado' => 'Programa infantil y navideño',
                'descripcion'       => 'Actuación solidaria. Entrada libre.',
                'tags'              => ['entrada'],
                'asignados'         => 11,
            ],
            [
                'nombre'            => 'Gala Aniversario 25 años',
                'fecha_hora'        => $base->copy()->addMonths(2)->addDays(3)->setTime(20, 30),
                'lugar'             => 'Teatro Principal',
                'tipo'              => 'concierto',
                'numero_musicos'     => 40,
                'transporte'        => 'bus',
                'uniforme'          => 'completo',
                'repertorio'        => 'completo',
                'asignados'         => 15,
            ],

            // --- ENSAYOS (sin cobro) ---
            [
                'nombre'            => 'Ensayo programa Santa Cecilia',
                'fecha_hora'        => $base->copy()->addDays(2)->setTime(18, 0),
                'lugar'             => 'Local de ensayo',
                'tipo'              => 'ensayo',
                'numero_musicos'     => 30,
                'transporte'        => 'sin',
                'uniforme'          => 'camiseta',
                'repertorio'        => 'personalizado',
                'repertorio_personalizado' => 'Pasodobles y obras del concierto de Santa Cecilia',
                'asignados'         => 12,
            ],
            [
                'nombre'            => 'Ensayos generales Gala',
                'fecha_hora'        => $base->copy()->addMonths(2)->addDays(1)->setTime(10, 0),
                'lugar'             => 'Teatro Principal - escenario',
                'tipo'              => 'ensayo',
                'numero_musicos'     => 40,
                'transporte'        => 'bus',
                'uniforme'          => 'camiseta',
                'repertorio'        => 'completo',
                'descripcion'       => 'Ensayos en el escenario con luces y sonido.',
                'tags'              => ['todo_el_dia'],
                'asignados'         => 14,
            ],
            [
                'nombre'            => 'Ensayos sección viento',
                'fecha_hora'        => $base->copy()->addDays(25)->setTime(17, 30),
                'lugar'             => 'Sala de ensayo A',
                'tipo'              => 'ensayo',
                'numero_musicos'     => 18,
                'transporte'        => 'sin',
                'uniforme'          => 'camiseta',
                'repertorio'        => 'personalizado',
                'repertorio_personalizado' => 'Fragmentos difíciles del programa',
                'asignados'         => 8,
            ],
        ];
    }
}
