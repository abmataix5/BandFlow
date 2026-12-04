<?php

namespace Database\Seeders;

use App\Models\Association;
use App\Models\Instrument;
use App\Models\InventoryCategory;
use App\Models\InventoryInstrument;
use App\Models\InventoryItem;
use Illuminate\Database\Seeder;

class InventorySeeder extends Seeder
{
    /** Asociación destino. Sin indicar, se usa la asociación de demostración. */
    public ?Association $association = null;

    public function run(): void
    {
        $association = $this->association ?? Association::where('slug', 'flowband-demo')->first();
        if (! $association) {
            $this->command->warn('No se encontró la asociación flowband-demo. Ejecuta DatabaseSeeder primero.');

            return;
        }

        // Clean existing inventory data for this association
        InventoryInstrument::where('association_id', $association->id)->forceDelete();
        InventoryItem::where('association_id', $association->id)->forceDelete();
        InventoryCategory::where('association_id', $association->id)->forceDelete();

        $memberIds = $association->members()->where('members.status', 'active')->pluck('members.id')->toArray();
        $types     = Instrument::all()->keyBy('name');

        // ─── 30 Instruments ───────────────────────────────────────────────────

        $instruments = [
            // Trompetas (6)
            ['Trompeta', 'Trompeta 1',  'Bach',   '001', '1998', 'Bach Stradivarius 180S37. Buenas condiciones generales.'],
            ['Trompeta', 'Trompeta 2',  'Bach',   '002', '2001', null],
            ['Trompeta', 'Trompeta 3',  'Yamaha', '003', '2005', 'Pistón 3 algo duro.'],
            ['Trompeta', 'Trompeta 4',  'Yamaha', '004', '2008', null],
            ['Trompeta', 'Trompeta 5',  'King',   '005', '2010', null],
            ['Trompeta', 'Trompeta Sib', 'Bach',  '006', '2015', 'Instrumento de reserva.'],
            // Trombones (4)
            ['Trombón tenor', 'Trombón 1', 'Yamaha', '010', '2003', null],
            ['Trombón tenor', 'Trombón 2', 'Bach',   '011', '2006', 'Corredera ligeramente doblada, funciona bien.'],
            ['Trombón tenor', 'Trombón 3', 'King',   '012', '2011', null],
            ['Trombón bajo',  'Trombón bajo 1', 'Conn', '013', '2000', null],
            // Clarinetes (5)
            ['Clarinete', 'Clarinete 1', 'Buffet', '020', '2002', 'Buffet Crampon R13. Excelente estado.'],
            ['Clarinete', 'Clarinete 2', 'Buffet', '021', '2004', null],
            ['Clarinete', 'Clarinete 3', 'Yamaha', '022', '2007', null],
            ['Clarinete', 'Clarinete 4', 'Selmer', '023', '2012', null],
            ['Clarinete', 'Clarinete bajo', 'Buffet', '024', '2009', 'Clarinete bajo en Si♭.'],
            // Saxofones (4)
            ['Saxofón alto',    'Sax alto 1',   'Yamaha', '030', '2005', null],
            ['Saxofón alto',    'Sax alto 2',   'Selmer', '031', '2010', 'Paris Reference 54.'],
            ['Saxofón tenor',   'Sax tenor 1',  'Yamaha', '032', '2008', null],
            ['Saxofón barítono', 'Sax barítono',  'Yanagisawa', '033', '2014', null],
            // Percusión (5)
            ['Timbales',  'Timbales orquestales', 'Ludwig', '040', '1995', 'Set de 4 timbales. Necesita nueva piel en el 23\'.'],
            ['Caja',      'Caja',          'Pearl',  '041', '2003', null],
            ['Bombo',     'Bombo 1',        'Yamaha', '042', '2006', null],
            ['Xilófono',  'Xilófono',       'Adams',  '043', '2008', 'Adams Professional 3.5 oct.'],
            ['Platillos',  'Platillos Hi-Hat', 'Zildjian', '044', '2001', 'Par de platillos de repuesto.'],
            // Viento metal (3)
            ['Tuba',       'Tuba 1',         'Miraphone', '050', '1997', '4 pistones en Si♭.'],
            ['Bombardino', 'Bombardino 1',    'Besson',   '051', '2004', null],
            ['Trompa',     'Trompa 1',        'Holton',   '052', '2007', null],
            // Otros (3)
            ['Flauta',   'Flauta 1', 'Pearl',  '060', '2009', null],
            ['Flauta',   'Flauta 2', 'Yamaha', '061', '2013', null],
            ['Fagot',    'Fagot 1',  'Buffet', '062', '2006', 'Buffet Crampon Prestige.'],
        ];

        $memberIdx = 0;
        foreach ($instruments as $i => [$typeName, $name, $brand, $number, $year, $desc]) {
            $typeModel = $types->get($typeName);
            // Assign alternately to members (half assigned, half free)
            $memberId = ($i % 3 === 0 && ! empty($memberIds))
                ? $memberIds[$memberIdx % count($memberIds)]
                : null;
            if ($i % 3 === 0) {
                $memberIdx++;
            }

            InventoryInstrument::create([
                'association_id'    => $association->id,
                'instrument_type_id'=> $typeModel?->id,
                'name'              => $name,
                'brand'             => $brand,
                'number'            => $number,
                'serial_number'     => 'SN-'.strtoupper($brand[0]).$year.'-'.str_pad($i + 1, 3, '0', STR_PAD_LEFT),
                'purchase_year'     => (int) $year,
                'description'       => $desc,
                'assigned_member_id'=> $memberId,
                'custom_attributes' => $i % 4 === 0 ? [['label' => 'Estado', 'value' => 'Bueno']] : [],
            ]);
        }

        // ─── Categories & 50 Items ────────────────────────────────────────────

        $cats = [];

        // Root: Aulas
        $aulas = InventoryCategory::create(['association_id' => $association->id, 'name' => 'Aulas', 'icon' => '🏫', 'sort_order' => 1]);
        $cats['mobiliario'] = InventoryCategory::create(['association_id' => $association->id, 'parent_id' => $aulas->id, 'name' => 'Mobiliario', 'icon' => '🪑', 'sort_order' => 1]);
        $cats['iluminacion'] = InventoryCategory::create(['association_id' => $association->id, 'parent_id' => $aulas->id, 'name' => 'Iluminación', 'icon' => '💡', 'sort_order' => 2]);

        // Root: Escenario
        $escenario = InventoryCategory::create(['association_id' => $association->id, 'name' => 'Escenario', 'icon' => '🎼', 'sort_order' => 2]);
        $cats['sonido'] = InventoryCategory::create(['association_id' => $association->id, 'parent_id' => $escenario->id, 'name' => 'Sonido', 'icon' => '🔊', 'sort_order' => 1]);
        $cats['video'] = InventoryCategory::create(['association_id' => $association->id, 'parent_id' => $escenario->id, 'name' => 'Vídeo y streaming', 'icon' => '📷', 'sort_order' => 2]);

        // Root: Almacén
        $almacen = InventoryCategory::create(['association_id' => $association->id, 'name' => 'Almacén', 'icon' => '📦', 'sort_order' => 3]);
        $cats['partituras'] = InventoryCategory::create(['association_id' => $association->id, 'parent_id' => $almacen->id, 'name' => 'Partituras y atriles', 'icon' => '🎵', 'sort_order' => 1]);
        $cats['material'] = InventoryCategory::create(['association_id' => $association->id, 'parent_id' => $almacen->id, 'name' => 'Material diverso', 'icon' => '🗃️', 'sort_order' => 2]);

        // Root: Uniformes (no children, direct items)
        $cats['uniformes'] = InventoryCategory::create(['association_id' => $association->id, 'name' => 'Uniformes', 'icon' => '👔', 'sort_order' => 4]);

        // ─── 50 items ─────────────────────────────────────────────────────────

        $items = [
            // Mobiliario (14 items)
            ['mobiliario', 'Silla plegable negra',      'Fold Pro',  50, null, 2018, [['label' => 'Color', 'value' => 'Negro']]],
            ['mobiliario', 'Silla plegable roja',       'Fold Pro',  20, null, 2018, [['label' => 'Color', 'value' => 'Rojo']]],
            ['mobiliario', 'Silla de director',         'König',      1, 'DIR-001', 2020, []],
            ['mobiliario', 'Mesa plegable grande',      'Lifetime',   8, null, 2017, [['label' => 'Dimensiones', 'value' => '180×75cm']]],
            ['mobiliario', 'Mesa plegable pequeña',     'Lifetime',   4, null, 2019, [['label' => 'Dimensiones', 'value' => '120×60cm']]],
            ['mobiliario', 'Atril orquestal negro',     'Hercules',  40, null, 2016, []],
            ['mobiliario', 'Atril de director',         'Wenger',     2, 'ATRD-001', 2015, []],
            ['mobiliario', 'Estantería metálica',       null,         6, null, 2014, [['label' => 'Altura', 'value' => '2m']]],
            ['mobiliario', 'Armario con llave',         'Racktime',   3, null, 2010, []],
            ['mobiliario', 'Banqueta de piano',         'Steinway',   2, null, 2005, []],
            ['mobiliario', 'Taburete alto regulable',   null,        10, null, 2021, []],
            ['mobiliario', 'Carrito portasillas',       'Wenger',     2, null, 2018, []],
            ['mobiliario', 'Carrito portaatries',       'Wenger',     1, null, 2018, []],
            ['mobiliario', 'Perchero de pie',           null,         5, null, 2019, []],

            // Iluminación (4 items)
            ['iluminacion', 'Foco LED escenario',       'Chauvet',   12, null, 2020, [['label' => 'Potencia', 'value' => '50W']]],
            ['iluminacion', 'Proyector LED multicolor', 'ADJ',        4, null, 2019, []],
            ['iluminacion', 'Cable DMX 10m',            null,        20, null, 2018, []],
            ['iluminacion', 'Controlador DMX',          'Chauvet',    1, 'DMX-001', 2019, []],

            // Sonido (8 items)
            ['sonido', 'Mezcladora Yamaha 16ch',       'Yamaha',      1, 'MG-16XU', 2021, []],
            ['sonido', 'Altavoz activo 15"',           'Mackie',      4, null, 2019, [['label' => 'Potencia', 'value' => '1000W']]],
            ['sonido', 'Micrófono de condensador',     'Shure',       6, null, 2018, []],
            ['sonido', 'Micrófono dinámico SM58',      'Shure',       8, null, 2015, []],
            ['sonido', 'Cable XLR 10m',                null,         20, null, 2015, []],
            ['sonido', 'Cable XLR 5m',                 null,         15, null, 2017, []],
            ['sonido', 'Pie de micrófono telescópico', null,          8, null, 2016, []],
            ['sonido', 'Auriculares monitor',          'AKG',         4, null, 2020, []],

            // Vídeo (4 items)
            ['video', 'Cámara de vídeo 4K',           'Sony',         1, 'FX3-001', 2022, []],
            ['video', 'Trípode profesional',           'Manfrotto',   2, null, 2021, []],
            ['video', 'Encoder streaming HD',          'Roland',      1, 'VR-4HD', 2021, []],
            ['video', 'Cable HDMI 10m',                null,          4, null, 2020, []],

            // Partituras y atriles (6 items)
            ['partituras', 'Carpeta portapartituras A3',  'Hamelin',   80, null, 2018, [['label' => 'Color', 'value' => 'Negro']]],
            ['partituras', 'Caja archivadora partituras', null,        30, null, 2015, []],
            ['partituras', 'Lápices HB',                  'Faber',    100, null, 2023, []],
            ['partituras', 'Gomas de borrar',             'Staedtler', 50, null, 2023, []],
            ['partituras', 'Bolígrafos rojos',            'Bic',       40, null, 2022, []],
            ['partituras', 'Bandas elásticas para partituras', null, 200, null, 2020, []],

            // Material diverso (6 items)
            ['material', 'Caja de herramientas',       'Stanley',     1, null, 2015, []],
            ['material', 'Limpiador de válvulas',      'Yamaha',     10, null, 2022, []],
            ['material', 'Aceite de pistones',         'Blue Juice', 12, null, 2022, []],
            ['material', 'Bayeta de limpieza',         null,         20, null, 2021, []],
            ['material', 'Cinta americana negra',      '3M',         15, null, 2023, []],
            ['material', 'Extensión eléctrica 10m',   null,          6, null, 2018, []],

            // Uniformes (8 items)
            ['uniformes', 'Chaqueta de concierto talla S',  null, 10, null, 2019, [['label' => 'Talla', 'value' => 'S']]],
            ['uniformes', 'Chaqueta de concierto talla M',  null, 15, null, 2019, [['label' => 'Talla', 'value' => 'M']]],
            ['uniformes', 'Chaqueta de concierto talla L',  null, 12, null, 2019, [['label' => 'Talla', 'value' => 'L']]],
            ['uniformes', 'Chaqueta de concierto talla XL', null,  8, null, 2019, [['label' => 'Talla', 'value' => 'XL']]],
            ['uniformes', 'Pantalón negro talla S',    null,         10, null, 2020, [['label' => 'Talla', 'value' => 'S']]],
            ['uniformes', 'Pantalón negro talla M',    null,         15, null, 2020, [['label' => 'Talla', 'value' => 'M']]],
            ['uniformes', 'Pantalón negro talla L',    null,         12, null, 2020, [['label' => 'Talla', 'value' => 'L']]],
            ['uniformes', 'Corbata banda',             null,         45, null, 2018, []],
        ];

        foreach ($items as [$catKey, $name, $brand, $qty, $serial, $year, $attrs]) {
            InventoryItem::create([
                'association_id'   => $association->id,
                'category_id'      => $cats[$catKey]->id,
                'name'             => $name,
                'brand'            => $brand,
                'quantity'         => $qty,
                'serial_number'    => $serial,
                'purchase_year'    => $year,
                'custom_attributes'=> $attrs,
            ]);
        }

        $this->command->info('✓ Inventario: 30 instrumentos y 50 ítems en 9 categorías creados.');
    }
}
