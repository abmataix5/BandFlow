<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Assistant\AssistantChatRequest;
use App\Models\Association;
use App\Services\Assistant\AssistantService;
use App\Services\Assistant\AssistantUnavailableException;
use Illuminate\Http\JsonResponse;

class AssistantController extends Controller
{
    public function __construct(private AssistantService $assistant) {}

    public function chat(AssistantChatRequest $request, Association $association): JsonResponse
    {
        if (! config('assistant.enabled')) {
            return $this->error('El asistente de IA no está activado.', 503);
        }

        $history = $request->history();

        if (end($history)['role'] !== 'user') {
            return $this->error('El último mensaje debe ser del usuario.', 422);
        }

        // Un modelo local en CPU puede tardar bastante en responder.
        set_time_limit(config('assistant.timeout') * (config('assistant.max_tool_rounds') + 1));

        try {
            $result = $this->assistant->ask($association, $request->user(), $history);
        } catch (AssistantUnavailableException $e) {
            report($e);

            return $this->error($e->getMessage(), 503);
        }

        return $this->success($result);
    }
}
