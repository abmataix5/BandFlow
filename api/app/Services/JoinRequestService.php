<?php

namespace App\Services;

use App\Models\Association;
use App\Models\AssociationJoinRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class JoinRequestService
{
    public function __construct(private MemberService $memberService) {}

    public function create(User $user, string $slug): AssociationJoinRequest
    {
        $association = Association::where('slug', Str::lower(trim($slug)))->firstOrFail();

        if ($association->associationUsers()->where('user_id', $user->id)->exists()) {
            abort(422, __('Ya perteneces a esta asociación.'));
        }

        $existing = $association->joinRequests()->where('user_id', $user->id)->first();

        if ($existing?->isPending()) {
            abort(422, __('Ya tienes una solicitud pendiente para esta asociación.'));
        }

        // Una solicitud rechazada (o de una etapa anterior) se reabre.
        return AssociationJoinRequest::updateOrCreate(
            ['association_id' => $association->id, 'user_id' => $user->id],
            ['status' => AssociationJoinRequest::STATUS_PENDING],
        );
    }

    /**
     * @return Collection<int, AssociationJoinRequest>
     */
    public function list(Association $association, bool $includeProcessed = false): Collection
    {
        return $association->joinRequests()
            ->with('user:id,first_name,last_name,email')
            ->when(! $includeProcessed, fn ($q) => $q->where('status', AssociationJoinRequest::STATUS_PENDING))
            ->latest()
            ->get();
    }

    public function accept(Association $association, int $requestId): AssociationJoinRequest
    {
        return DB::transaction(function () use ($association, $requestId) {
            $joinRequest = $this->findPending($association, $requestId);
            $joinRequest->update(['status' => AssociationJoinRequest::STATUS_ACCEPTED]);

            $this->memberService->attach($association, $joinRequest->user);

            return $joinRequest;
        });
    }

    public function reject(Association $association, int $requestId): AssociationJoinRequest
    {
        $joinRequest = $this->findPending($association, $requestId);
        $joinRequest->update(['status' => AssociationJoinRequest::STATUS_REJECTED]);

        return $joinRequest;
    }

    private function findPending(Association $association, int $requestId): AssociationJoinRequest
    {
        return $association->pendingJoinRequests()
            ->with('user')
            ->lockForUpdate()
            ->findOrFail($requestId);
    }
}
