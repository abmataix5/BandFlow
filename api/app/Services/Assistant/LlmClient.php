<?php

namespace App\Services\Assistant;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/**
 * Cliente mínimo para la API de Claude en su modo compatible con OpenAI
 * (POST /chat/completions con "tools").
 */
class LlmClient
{
    /**
     * @param  list<array<string, mixed>>  $messages
     * @param  list<array<string, mixed>>  $tools
     * @return array<string, mixed> El mensaje del asistente (role, content, tool_calls…).
     *
     * @throws AssistantUnavailableException
     */
    public function chat(array $messages, array $tools = []): array
    {
        $payload = [
            'model'       => config('assistant.model'),
            'messages'    => $messages,
            'max_tokens'  => config('assistant.max_tokens'),
            'stream'      => false,
        ];

        if ($tools !== []) {
            $payload['tools'] = $tools;
        }

        try {
            $response = Http::timeout(config('assistant.timeout'))
                ->connectTimeout(5)
                ->acceptJson()
                ->when(config('assistant.api_key'), fn ($http, $key) => $http->withToken($key))
                ->post(config('assistant.base_url').'/chat/completions', $payload);
        } catch (ConnectionException $e) {
            throw new AssistantUnavailableException('No se ha podido conectar con el modelo de IA.', previous: $e);
        }

        if (in_array($response->status(), [401, 403], true)) {
            throw new AssistantUnavailableException('La clave de la API de IA falta o no es válida. Revisa AI_API_KEY en el .env de la raíz.');
        }

        if ($response->failed()) {
            $detail = $response->json('error.message') ?? $response->json('error') ?? $response->body();

            throw new AssistantUnavailableException(
                'El modelo de IA ha devuelto un error: '.(is_string($detail) ? mb_substr($detail, 0, 300) : 'desconocido'),
            );
        }

        $message = $response->json('choices.0.message');

        if (! is_array($message)) {
            throw new AssistantUnavailableException('Respuesta inesperada del modelo de IA.');
        }

        return $message;
    }
}
