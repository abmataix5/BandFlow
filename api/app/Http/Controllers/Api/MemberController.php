<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Member\CreateMemberRequest;
use App\Http\Requests\Member\IndexMemberRequest;
use App\Http\Requests\Member\UpdateMemberRequest;
use App\Http\Resources\MemberResource;
use App\Models\Association;
use App\Services\MemberService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MemberController extends Controller
{
    public function __construct(private MemberService $memberService) {}

    public function index(IndexMemberRequest $request, Association $association): JsonResponse
    {
        $members = $this->memberService->list($association, $request->validated());

        return $this->success([
            'summary'     => $this->memberService->summary($association),
            'instruments' => $this->memberService->instrumentFacets($association),
            'members'    => MemberResource::collection($members),
            'pagination' => $members instanceof LengthAwarePaginator ? $this->paginationMeta($members) : null,
        ]);
    }

    public function store(CreateMemberRequest $request, Association $association): JsonResponse
    {
        $member = $this->memberService->create($association, $request->validated());

        return $this->created(['member' => new MemberResource($member)], __('Miembro creado correctamente.'));
    }

    public function update(UpdateMemberRequest $request, Association $association): JsonResponse
    {
        $member = $this->memberService->update(
            $association,
            $request->member(),
            $request->validated(),
            $request->user(),
        );

        return $this->success(['member' => new MemberResource($member)], __('Miembro actualizado.'));
    }

    public function destroy(Request $request, Association $association, int $memberId): JsonResponse
    {
        $member = $association->members()->with('associationUser')->findOrFail($memberId);

        $this->memberService->remove($association, $member, $request->user());

        return $this->success([], __('Miembro eliminado.'));
    }
}
