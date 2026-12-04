<?php

namespace App\Console\Commands;

use App\Models\Association;
use App\Models\AssociationJoinRequest;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Instrument;
use App\Models\InventoryCategory;
use App\Models\InventoryInstrument;
use App\Models\InventoryItem;
use App\Models\User;
use Database\Seeders\EventSeeder;
use Database\Seeders\InstrumentSeeder;
use Database\Seeders\InventorySeeder;
use Database\Seeders\MemberSeeder;
use Illuminate\Console\Command;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Rellena una asociación existente con datos de ejemplo para probar la app:
 * miembros, eventos con músicos y cobros, inventario y solicitudes de entrada.
 *
 * Solo añade: no borra ni modifica lo que ya tenga la asociación. Cada bloque
 * se salta si ya se generó antes, así que se puede ejecutar varias veces.
 */
class SeedDemoData extends Command
{
    protected $signature = 'flowband:demo-data
        {association : Slug de la asociación o email de su propietario}
        {--force : No pedir confirmación}';

    protected $description = 'Añade datos de ejemplo (miembros, eventos, inventario y solicitudes) a una asociación';

    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('Este comando no se puede ejecutar en producción.');

            return self::FAILURE;
        }

        $association = $this->resolveAssociation($this->argument('association'));
        if (! $association) {
            return self::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm("¿Añadir datos de ejemplo a «{$association->name}» ({$association->slug})?", true)) {
            $this->info('Operación cancelada.');

            return self::SUCCESS;
        }

        $this->fillAssociationDetails($association);

        if (Instrument::count() === 0) {
            $this->runSeeder(InstrumentSeeder::class, null);
        }

        $this->runSeeder(MemberSeeder::class, $association);

        if (Event::where('association_id', $association->id)->where('nombre', 'Concierto de Santa Cecilia')->exists()) {
            $this->line('Eventos de ejemplo: ya existían, se omiten.');
        } else {
            $this->runSeeder(EventSeeder::class, $association);
        }

        $hasInventory = InventoryInstrument::where('association_id', $association->id)->exists()
            || InventoryItem::where('association_id', $association->id)->exists()
            || InventoryCategory::where('association_id', $association->id)->exists();
        if ($hasInventory) {
            // El seeder de inventario vacía el de la asociación antes de crear el suyo.
            $this->line('Inventario: la asociación ya tiene datos, se omite para no borrarlos.');
        } else {
            $this->runSeeder(InventorySeeder::class, $association);
        }

        $this->seedJoinRequests($association);

        $this->newLine();
        $this->info("Listo. Los usuarios de ejemplo usan el dominio @{$association->slug}.test y la contraseña «password».");

        return self::SUCCESS;
    }

    private function resolveAssociation(string $value): ?Association
    {
        if (! str_contains($value, '@')) {
            $association = Association::where('slug', $value)->first();
            if (! $association) {
                $this->error("No existe ninguna asociación con el slug «{$value}».");
            }

            return $association;
        }

        $user = User::where('email', $value)->first();
        if (! $user) {
            $this->error("No existe ningún usuario con el email «{$value}».");

            return null;
        }

        $managed = $user->associations()
            ->wherePivotIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN])
            ->get();

        if ($managed->isEmpty()) {
            $this->error("{$value} no administra ninguna asociación.");

            return null;
        }

        if ($managed->count() === 1) {
            return $managed->first();
        }

        $slug = $this->choice('¿En qué asociación?', $managed->pluck('slug')->all());

        return $managed->firstWhere('slug', $slug);
    }

    /** Completa solo los campos de la ficha que estén vacíos. */
    private function fillAssociationDetails(Association $association): void
    {
        $defaults = [
            'type'           => 'Banda de música',
            'description'    => 'Sociedad musical con banda sinfónica, escuela de educandos y agrupación de calle.',
            'year_born'      => 1888,
            'location'       => 'Bocairent',
            'address_line_1' => 'Carrer de la Música, 12',
            'city'           => 'Bocairent',
            'state'          => 'Valencia',
            'postal_code'    => '46880',
            'country'        => 'España',
        ];

        $missing = array_filter(
            $defaults,
            fn ($field) => blank($association->{$field}),
            ARRAY_FILTER_USE_KEY
        );

        if ($missing) {
            $association->fill($missing)->save();
        }
        $this->line('Ficha de la asociación: '.count($missing).' campos vacíos completados.');
    }

    private function seedJoinRequests(Association $association): void
    {
        $domain = $association->slug.'.test';
        $requests = [
            ['Irene', 'Bellver Sanchis', 'solicitante1', AssociationJoinRequest::STATUS_PENDING, 'Hola, toco el clarinete desde hace 6 años y me gustaría entrar en la banda.'],
            ['Joan', 'Calabuig Ferri', 'solicitante2', AssociationJoinRequest::STATUS_PENDING, 'Soy percusionista, acabo de mudarme al pueblo.'],
            ['Marina', 'Vidal Ortiz', 'solicitante3', AssociationJoinRequest::STATUS_PENDING, null],
            ['Sergio', 'Mollà Gisbert', 'solicitante4', AssociationJoinRequest::STATUS_REJECTED, 'Me gustaría colaborar en los pasacalles.'],
        ];

        $created = 0;
        foreach ($requests as [$first, $last, $local, $status, $message]) {
            $user = User::firstOrCreate(
                ['email' => "{$local}@{$domain}"],
                ['first_name' => $first, 'last_name' => $last, 'password' => Hash::make('password')]
            );

            $request = AssociationJoinRequest::firstOrCreate(
                ['association_id' => $association->id, 'user_id' => $user->id],
                ['status' => $status, 'message' => $message]
            );
            $created += $request->wasRecentlyCreated ? 1 : 0;
        }

        // Una solicitud ya aceptada, de alguien que hoy es miembro.
        $acceptedUser = User::where('email', "miembro1@{$domain}")->first();
        if ($acceptedUser) {
            $request = AssociationJoinRequest::firstOrCreate(
                ['association_id' => $association->id, 'user_id' => $acceptedUser->id],
                ['status' => AssociationJoinRequest::STATUS_ACCEPTED, 'message' => 'Violinista, vengo del conservatorio.']
            );
            $created += $request->wasRecentlyCreated ? 1 : 0;
        }

        $this->line("Solicitudes de entrada creadas: {$created}.");
    }

    /** @param class-string<Seeder> $class */
    private function runSeeder(string $class, ?Association $association): void
    {
        $seeder = $this->laravel->make($class);
        if ($association && property_exists($seeder, 'association')) {
            $seeder->association = $association;
        }
        $seeder->setContainer($this->laravel)->setCommand($this)->__invoke();
    }
}
