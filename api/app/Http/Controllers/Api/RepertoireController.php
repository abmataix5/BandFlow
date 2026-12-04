<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Repertoire\SaveRepertoireRequest;
use App\Http\Requests\Repertoire\SaveWorkRequest;
use App\Http\Requests\Repertoire\UploadPartRequest;
use App\Models\Association;
use App\Models\Work;
use App\Models\WorkPart;
use App\Services\RepertoireService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/** Biblioteca de obras, particellas y repertorios. */
class RepertoireController extends Controller
{
    public function __construct(private RepertoireService $repertoire) {}

    // ─── Obras ─────────────────────────────────────────────────────────────

    public function works(Request $request, Association $association): JsonResponse
    {
        $filters = $request->validate([
            'q'      => ['nullable', 'string', 'max:100'],
            'genero' => ['nullable', Rule::in(Work::GENEROS)],
        ]);
        $visible = $this->repertoire->visibleInstrumentIds($association, $request->user());

        $works = $association->works()
            ->with('parts.instrument')
            ->when($filters['q'] ?? null, fn ($q, $term) => $q->where(fn ($q) => $q
                ->where('titulo', 'like', "%{$term}%")
                ->orWhere('compositor', 'like', "%{$term}%")
                ->orWhere('arreglista', 'like', "%{$term}%")))
            ->when($filters['genero'] ?? null, fn ($q, $genero) => $q->where('genero', $genero))
            ->orderBy('titulo')
            ->get();

        return $this->success([
            'works'   => $works->map(fn (Work $w) => $this->repertoire->workToApi($w, $visible))->values(),
            'generos' => Work::GENEROS,
        ]);
    }

    public function showWork(Request $request, Association $association, int $workId): JsonResponse
    {
        $work = $association->works()->with('parts.instrument')->findOrFail($workId);

        return $this->success(['work' => $this->repertoire->workToApi($work, $this->repertoire->visibleInstrumentIds($association, $request->user()))]);
    }

    public function storeWork(SaveWorkRequest $request, Association $association): JsonResponse
    {
        $work = $association->works()->create($request->validated());

        return $this->created(['work' => $this->repertoire->workToApi($work->load('parts'), null)]);
    }

    public function updateWork(SaveWorkRequest $request, Association $association, int $workId): JsonResponse
    {
        $work = $association->works()->findOrFail($workId);
        $work->update($request->validated());

        return $this->success(['work' => $this->repertoire->workToApi($work->load('parts.instrument'), null)]);
    }

    public function destroyWork(Association $association, int $workId): JsonResponse
    {
        $this->repertoire->deleteWork($association->works()->findOrFail($workId));

        return $this->success(message: 'Work deleted.');
    }

    // ─── Particellas ───────────────────────────────────────────────────────

    public function storePart(UploadPartRequest $request, Association $association, int $workId): JsonResponse
    {
        $work = $association->works()->findOrFail($workId);
        $this->repertoire->storePart($work, $request->file('file'), $request->validated('instrument_id'), $request->validated('nombre'));

        return $this->created(['work' => $this->repertoire->workToApi($work->load('parts.instrument'), null)]);
    }

    public function destroyPart(Association $association, int $partId): JsonResponse
    {
        $this->repertoire->deletePart($this->findPart($association, $partId));

        return $this->success(message: 'Part deleted.');
    }

    /** Ver (inline) o descargar (?download=1) una particella. */
    public function downloadPart(Request $request, Association $association, int $partId): Response
    {
        $part = $this->findPart($association, $partId);

        if (! $this->repertoire->canSeePart($part, $this->repertoire->visibleInstrumentIds($association, $request->user()))) {
            abort(403, __('Esta particella no es de tu instrumento.'));
        }

        $disk = Storage::disk(WorkPart::DISK);
        abort_unless($disk->exists($part->path), 404);

        $extension = pathinfo($part->original_name, PATHINFO_EXTENSION) ?: 'pdf';
        $filename = Str::slug($part->work->titulo.' '.$part->nombre).'.'.$extension;

        return $request->boolean('download')
            ? $disk->download($part->path, $filename)
            : $disk->response($part->path, $filename, ['Content-Type' => $part->mime]);
    }

    // ─── Repertorios ───────────────────────────────────────────────────────

    public function repertoires(Request $request, Association $association): JsonResponse
    {
        $repertoires = $association->repertoires()->with(['works', 'events'])->orderByDesc('updated_at')->get();

        return $this->success([
            'repertoires' => $repertoires->map(fn ($r) => $this->repertoire->repertoireToApi($r, null, false))->values(),
        ]);
    }

    public function showRepertoire(Request $request, Association $association, int $repertoireId): JsonResponse
    {
        $repertoire = $association->repertoires()->with(['works.parts.instrument', 'events'])->findOrFail($repertoireId);
        $visible = $this->repertoire->visibleInstrumentIds($association, $request->user());

        return $this->success(['repertoire' => $this->repertoire->repertoireToApi($repertoire, $visible)]);
    }

    public function storeRepertoire(SaveRepertoireRequest $request, Association $association): JsonResponse
    {
        $repertoire = $this->repertoire->saveRepertoire($association, $request->safe()->except('obras'), $request->validated('obras') ?? []);

        return $this->created(['repertoire' => $this->repertoire->repertoireToApi($repertoire->load('events'), null, false)]);
    }

    public function updateRepertoire(SaveRepertoireRequest $request, Association $association, int $repertoireId): JsonResponse
    {
        $repertoire = $association->repertoires()->with('works')->findOrFail($repertoireId);
        $workIds = $request->has('obras') ? ($request->validated('obras') ?? []) : $repertoire->works->pluck('id')->all();
        $repertoire = $this->repertoire->saveRepertoire($association, $request->safe()->except('obras'), $workIds, $repertoire);

        return $this->success(['repertoire' => $this->repertoire->repertoireToApi($repertoire->load('events'), null, false)]);
    }

    public function destroyRepertoire(Association $association, int $repertoireId): JsonResponse
    {
        $association->repertoires()->findOrFail($repertoireId)->delete();

        return $this->success(message: 'Repertoire deleted.');
    }

    /** Relación de obras para la SGAE (PDF). Con ?event=ID incluye fecha y lugar del acto. */
    public function sgae(Request $request, Association $association, int $repertoireId): Response
    {
        $repertoire = $association->repertoires()->with('works')->findOrFail($repertoireId);
        $event = $request->integer('event')
            ? $association->events()->where('repertoire_id', $repertoire->id)->find($request->integer('event'))
            : $repertoire->events()->orderBy('fecha_hora')->first();

        return Pdf::loadView('pdf.sgae', compact('association', 'repertoire', 'event'))
            ->setPaper('a4')
            ->download('sgae-'.Str::slug($repertoire->nombre).'.pdf');
    }

    private function findPart(Association $association, int $partId): WorkPart
    {
        return WorkPart::with('work')
            ->whereHas('work', fn ($q) => $q->where('association_id', $association->id))
            ->findOrFail($partId);
    }
}
