<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Repertoire;
use App\Models\User;
use App\Models\Work;
use App\Models\WorkPart;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Biblioteca de obras, particellas y repertorios.
 *
 * Cada músico solo ve las particellas de sus instrumentos (y las generales,
 * sin instrumento); la dirección las ve todas.
 */
class RepertoireService
{
    /**
     * IDs de instrumento cuyas particellas puede ver el usuario; null = todas.
     *
     * @return list<int>|null
     */
    public function visibleInstrumentIds(Association $association, User $user): ?array
    {
        if ($association->isManagedBy($user)) {
            return null;
        }

        return DB::table('member_instrument')
            ->join('members', 'members.id', '=', 'member_instrument.member_id')
            ->join('association_user', 'association_user.id', '=', 'members.association_user_id')
            ->where('association_user.association_id', $association->id)
            ->where('association_user.user_id', $user->id)
            ->pluck('member_instrument.instrument_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    public function canSeePart(WorkPart $part, ?array $visible): bool
    {
        return $visible === null || $part->instrument_id === null || in_array($part->instrument_id, $visible, true);
    }

    /** @return Collection<int, WorkPart> */
    public function visibleParts(Work $work, ?array $visible): Collection
    {
        return $work->parts->filter(fn (WorkPart $p) => $this->canSeePart($p, $visible))->values();
    }

    public function storePart(Work $work, UploadedFile $file, ?int $instrumentId, string $name): WorkPart
    {
        $path = $file->store("scores/{$work->association_id}/{$work->id}", WorkPart::DISK);

        return $work->parts()->create([
            'instrument_id' => $instrumentId,
            'nombre'        => $name,
            'path'          => $path,
            'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
            'mime'          => $file->getMimeType() ?: 'application/pdf',
            'size'          => $file->getSize(),
        ]);
    }

    public function deletePart(WorkPart $part): void
    {
        Storage::disk(WorkPart::DISK)->delete($part->path);
        $part->delete();
    }

    public function deleteWork(Work $work): void
    {
        Storage::disk(WorkPart::DISK)->deleteDirectory("scores/{$work->association_id}/{$work->id}");
        $work->delete();
    }

    /**
     * Guarda el repertorio y sus obras en el orden dado. Las obras que no
     * son de la asociación se descartan.
     *
     * @param  list<int>  $workIds
     */
    public function saveRepertoire(Association $association, array $data, array $workIds, ?Repertoire $repertoire = null): Repertoire
    {
        return DB::transaction(function () use ($association, $data, $workIds, $repertoire) {
            $repertoire ??= $association->repertoires()->make();
            $repertoire->fill($data)->save();

            $valid = $association->works()->whereIn('id', $workIds)->pluck('id')->flip();
            $sync = [];
            foreach (array_values(array_unique(array_map('intval', $workIds))) as $position => $id) {
                if ($valid->has($id)) {
                    $sync[$id] = ['orden' => $position];
                }
            }
            $repertoire->works()->sync($sync);

            return $repertoire->load('works');
        });
    }

    /** Duración total en segundos (las obras sin duración no suman). */
    public function totalSeconds(Repertoire $repertoire): int
    {
        return (int) $repertoire->works->sum('duracion_segundos');
    }

    public function workToApi(Work $work, ?array $visible): array
    {
        return [
            'id'                => $work->id,
            'titulo'            => $work->titulo,
            'compositor'        => $work->compositor,
            'arreglista'        => $work->arreglista,
            'genero'            => $work->genero,
            'duracion_segundos' => $work->duracion_segundos,
            'dificultad'        => $work->dificultad,
            'audio_url'         => $work->audio_url,
            'notas'             => $work->notas,
            'num_particellas'   => $work->parts->count(),
            'particellas'       => $this->visibleParts($work, $visible)->map(fn (WorkPart $p) => [
                'id'            => $p->id,
                'nombre'        => $p->nombre,
                'instrument_id' => $p->instrument_id,
                'instrumento'   => $p->instrument?->name,
                'original_name' => $p->original_name,
                'mime'          => $p->mime,
                'size'          => $p->size,
            ])->all(),
        ];
    }

    public function repertoireToApi(Repertoire $repertoire, ?array $visible, bool $withWorks = true): array
    {
        return [
            'id'              => $repertoire->id,
            'nombre'          => $repertoire->nombre,
            'descripcion'     => $repertoire->descripcion,
            'num_obras'       => $repertoire->works->count(),
            'duracion_total'  => $this->totalSeconds($repertoire),
            'eventos'         => $repertoire->relationLoaded('events')
                ? $repertoire->events->sortBy('fecha_hora')->map(fn ($e) => ['id' => $e->id, 'nombre' => $e->nombre, 'fecha_hora' => $e->fecha_hora->toIso8601String()])->values()->all()
                : [],
            'obras'           => $withWorks
                ? $repertoire->works->map(fn (Work $w) => $this->workToApi($w, $visible))->all()
                : $repertoire->works->map(fn (Work $w) => ['id' => $w->id, 'titulo' => $w->titulo])->all(),
        ];
    }
}
