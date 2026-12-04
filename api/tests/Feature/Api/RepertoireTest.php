<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Instrument;
use App\Models\Member;
use App\Models\WorkPart;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RepertoireTest extends TestCase
{
    use RefreshDatabase;

    private Association $association;

    private Member $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(WorkPart::DISK);
        $this->association = $this->createAssociation();
        $this->admin = $this->createMember($this->association, AssociationUser::ROLE_ADMIN);
    }

    private function url(string $path = ''): string
    {
        return "/api/associations/{$this->association->slug}/repertoire{$path}";
    }

    private function createWork(array $data = []): int
    {
        return $this->actingAs($this->userOf($this->admin))
            ->postJson($this->url('/works'), $data + ['titulo' => 'Paquito el chocolatero', 'compositor' => 'Gustavo Pascual Falcó', 'genero' => 'pasodoble', 'duracion_segundos' => 180])
            ->assertCreated()->json('work.id');
    }

    private function uploadPart(int $workId, string $name, ?int $instrumentId): int
    {
        $this->actingAs($this->userOf($this->admin))
            ->post($this->url("/works/{$workId}/parts"), [
                'file' => UploadedFile::fake()->create("{$name}.pdf", 300, 'application/pdf'),
                'nombre' => $name,
                'instrument_id' => $instrumentId,
            ], ['Accept' => 'application/json'])
            ->assertCreated();

        return WorkPart::where('nombre', $name)->value('id');
    }

    public function test_musicians_only_see_and_download_their_own_parts(): void
    {
        $trumpet = Instrument::create(['name' => 'Trompeta', 'family' => 'viento_metal']);
        $clarinet = Instrument::create(['name' => 'Clarinete', 'family' => 'viento_madera']);
        $workId = $this->createWork();
        $trumpetPart = $this->uploadPart($workId, 'Trompeta 1ª', $trumpet->id);
        $clarinetPart = $this->uploadPart($workId, 'Clarinete 1º', $clarinet->id);
        $this->uploadPart($workId, 'Guion', null);

        $musician = $this->createMember($this->association);
        $musician->instruments()->attach($trumpet->id, ['is_primary' => true]);
        $this->actingAs($this->userOf($musician));

        $parts = $this->getJson($this->url("/works/{$workId}"))->assertOk()->json('work.particellas');
        $this->assertEqualsCanonicalizing(['Trompeta 1ª', 'Guion'], array_column($parts, 'nombre'));

        $this->get($this->url("/parts/{$trumpetPart}/file"))->assertOk();
        $this->get($this->url("/parts/{$trumpetPart}/file?download=1"))->assertOk()->assertDownload('paquito-el-chocolatero-trompeta-1a.pdf');
        $this->get($this->url("/parts/{$clarinetPart}/file"))->assertForbidden();

        // La dirección lo ve todo.
        $this->actingAs($this->userOf($this->admin))->getJson($this->url("/works/{$workId}"))->assertJsonCount(3, 'work.particellas');
    }

    public function test_musicians_cannot_edit_the_library(): void
    {
        $this->actingAs($this->userOf($this->createMember($this->association)))
            ->postJson($this->url('/works'), ['titulo' => 'X'])->assertForbidden();
    }

    public function test_repertoire_keeps_order_duration_and_links_to_events(): void
    {
        $a = $this->createWork(['titulo' => 'A', 'duracion_segundos' => 300]);
        $b = $this->createWork(['titulo' => 'B', 'duracion_segundos' => 240]);
        $c = $this->createWork(['titulo' => 'C', 'duracion_segundos' => null]);
        $foreignWork = $this->createAssociation()->works()->create(['titulo' => 'Ajena'])->id;

        $id = $this->postJson($this->url('/repertoires'), ['nombre' => 'Concierto 56', 'obras' => [$c, $a, $foreignWork, $b]])
            ->assertCreated()
            ->assertJsonPath('repertoire.num_obras', 3)
            ->assertJsonPath('repertoire.duracion_total', 540)
            ->json('repertoire.id');

        $this->getJson($this->url("/repertoires/{$id}"))->assertOk()
            ->assertJsonPath('repertoire.obras.0.titulo', 'C')
            ->assertJsonPath('repertoire.obras.2.titulo', 'B');

        $this->patchJson($this->url("/repertoires/{$id}"), ['obras' => [$b, $a]])->assertJsonPath('repertoire.num_obras', 2);
        $this->patchJson($this->url("/repertoires/{$id}"), ['nombre' => 'Concierto 57'])->assertJsonPath('repertoire.num_obras', 2);

        $event = $this->postJson("/api/associations/{$this->association->slug}/events", [
            'nombre' => 'Concierto de Santa Cecilia', 'fecha_hora' => now()->addWeek()->toIso8601String(), 'tipo' => 'concierto', 'repertoire_id' => $id,
        ])->assertCreated()->assertJsonPath('event.repertoire.nombre', 'Concierto 57');

        $foreignRepertoire = $this->createAssociation()->repertoires()->create(['nombre' => 'Ajeno'])->id;
        $this->patchJson("/api/associations/{$this->association->slug}/events/{$event->json('event.id')}", ['repertoire_id' => $foreignRepertoire])
            ->assertOk()->assertJsonPath('event.repertoire_id', null);
    }

    public function test_sgae_report_is_a_pdf(): void
    {
        $workId = $this->createWork();
        $id = $this->postJson($this->url('/repertoires'), ['nombre' => 'Concierto 56', 'obras' => [$workId]])->json('repertoire.id');
        $this->association->events()->create(['nombre' => 'Concierto', 'fecha_hora' => now()->addDay(), 'tipo' => Event::TIPO_CONCIERTO, 'repertoire_id' => $id]);

        $response = $this->get($this->url("/repertoires/{$id}/sgae"))->assertOk();
        $this->assertSame('application/pdf', $response->headers->get('content-type'));
    }

    public function test_deleting_a_work_removes_its_files(): void
    {
        $workId = $this->createWork();
        $partId = $this->uploadPart($workId, 'Tuba', null);
        $path = WorkPart::find($partId)->path;
        Storage::disk(WorkPart::DISK)->assertExists($path);

        $this->deleteJson($this->url("/works/{$workId}"))->assertOk();

        Storage::disk(WorkPart::DISK)->assertMissing($path);
        $this->assertDatabaseCount('work_parts', 0);
    }
}
