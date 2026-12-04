<?php

/*
|--------------------------------------------------------------------------
| Asistente de IA
|--------------------------------------------------------------------------
|
| Batutín usa Claude a través de su API compatible con OpenAI
| (POST {base_url}/chat/completions con "tools"). El modelo se cambia con
| AI_MODEL, sin tocar código.
|
*/

return [
    'enabled' => (bool) env('AI_ENABLED', true),

    'base_url' => rtrim((string) env('AI_BASE_URL', 'https://api.anthropic.com/v1'), '/'),

    'api_key' => env('AI_API_KEY'),

    'model' => env('AI_MODEL', 'claude-haiku-5-5'),

    // Segundos máximos por llamada al modelo.
    'timeout' => (int) env('AI_TIMEOUT', 60),

    // Límite de tokens de cada respuesta (incluye el razonamiento interno).
    'max_tokens' => (int) env('AI_MAX_TOKENS', 4096),

    // Rondas máximas de herramientas por pregunta (evita bucles infinitos).
    'max_tool_rounds' => (int) env('AI_MAX_TOOL_ROUNDS', 4),

    // Mensajes de historial que se reenvían al modelo en cada pregunta
    // (el flujo guiado de crear un evento ronda los 20).
    'max_history' => (int) env('AI_MAX_HISTORY', 30),

    // Mensajes por minuto y usuario (en el flujo guiado se pulsa rápido).
    'rate_limit' => (int) env('AI_RATE_LIMIT', 30),
];
