<?php

namespace App\Services\Assistant;

use App\Models\Association;
use App\Models\User;

/**
 * Conversación con el asistente: envía la pregunta al modelo, ejecuta las
 * herramientas que pida (siempre limitadas a la asociación y al rol del
 * usuario) y devuelve la respuesta final junto con los borradores de eventos.
 *
 * No guarda historial: el cliente reenvía los últimos mensajes en cada
 * pregunta.
 */
class AssistantService
{
    public function __construct(private readonly LlmClient $llm) {}

    /**
     * @param  list<array{role: string, content: string}>  $history
     * @return array{reply: string, drafts: list<array<string, mixed>>, ask: ?array<string, mixed>}
     *
     * @throws AssistantUnavailableException
     */
    public function ask(Association $association, User $user, array $history): array
    {
        $tools = new AssistantTools($association, $user);
        $definitions = $tools->definitions();

        $messages = [
            ['role' => 'system', 'content' => $this->systemPrompt($association, $user, $tools)],
            ...array_slice($history, -config('assistant.max_history')),
        ];

        for ($round = 0; $round <= config('assistant.max_tool_rounds'); $round++) {
            // En la última vuelta ya no se ofrecen herramientas: toca responder.
            $offerTools = $round < config('assistant.max_tool_rounds');
            $message = $this->llm->chat($messages, $offerTools ? $definitions : []);
            $calls = $message['tool_calls'] ?? [];

            if (! $offerTools || $calls === []) {
                return [
                    'reply'  => trim((string) ($message['content'] ?? '')) ?: 'No he sabido responder a eso. ¿Puedes reformular la pregunta?',
                    'drafts' => $tools->drafts(),
                    'ask'    => null,
                ];
            }

            $messages[] = [
                'role'       => 'assistant',
                'content'    => $message['content'] ?? '',
                'tool_calls' => $calls,
            ];

            foreach ($calls as $i => $call) {
                $args = $call['function']['arguments'] ?? [];
                $args = is_string($args) ? (json_decode($args, true) ?: []) : (array) $args;

                $messages[] = [
                    'role'         => 'tool',
                    'tool_call_id' => $call['id'] ?? "call_{$round}_{$i}",
                    'name'         => $call['function']['name'] ?? '',
                    'content'      => json_encode(
                        $tools->run((string) ($call['function']['name'] ?? ''), $args),
                        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
                    ),
                ];
            }

            // Ha hecho una pregunta guiada: se muestra ya y se espera la respuesta
            // del usuario (no hace falta otra llamada al modelo).
            if ($ask = $tools->question()) {
                $intro = trim((string) ($message['content'] ?? ''));

                return [
                    // Si la introducción ya pregunta algo, no se repite la pregunta.
                    'reply'  => $intro === '' ? $ask['pregunta'] : (str_contains($intro, '?') ? $intro : "{$intro}\n\n{$ask['pregunta']}"),
                    'drafts' => $tools->drafts(),
                    'ask'    => $ask,
                ];
            }
        }

        // Inalcanzable: la última vuelta siempre devuelve.
        return ['reply' => '', 'drafts' => $tools->drafts(), 'ask' => null];
    }

    private function systemPrompt(Association $association, User $user, AssistantTools $tools): string
    {
        $now = now()->locale('es');
        $role = $association->roleFor($user);

        $places = $tools->canManage() ? $tools->frequentPlaces() : [];
        $placesHint = $places === [] ? '' : 'Lugares habituales de la asociación: '.implode('; ', $places).'.';

        $permissions = collect([
            'consultar eventos, miembros e inventario',
            $tools->canTreasury() ? 'consultar la tesorería' : null,
            $tools->canManage() ? 'ver avisos y preparar borradores de eventos nuevos' : null,
        ])->filter()->implode('; ');

        return <<<PROMPT
        Eres Batutín, el asistente de FlowBand para la asociación musical "{$association->name}". Eres simpático y cercano; de vez en cuando puedes hacer algún guiño musical, sin pasarte.
        Hablas con {$user->name} (rol: {$role}). Puede: {$permissions}.
        Hoy es {$now->isoFormat('dddd D [de] MMMM [de] YYYY')}, son las {$now->format('H:i')} (hora de España).

        Normas:
        - Responde siempre en el idioma del usuario (normalmente español o valenciano), de forma breve y clara.
        - Para cualquier dato de la asociación USA LAS HERRAMIENTAS. Nunca inventes eventos, personas, cifras ni fechas.
        - Si una herramienta no devuelve resultados, dilo tal cual.
        - Importes en euros con formato español (1.234,50 €). Copia las fechas tal como las devuelven las herramientas: ya incluyen el día de la semana correcto, no lo calcules tú.
        - Cuando necesites que el usuario elija o te dé un dato, usa "preguntar" para mostrarle botones o un campo (fecha, número…). Una sola pregunta cada vez, corta.
        - Para crear eventos usa "preparar_evento" (una llamada por evento). Calcula las fechas relativas ("el sábado que viene") a partir de hoy.
          Si el usuario ya da la fecha y la hora, prepara el borrador directamente: si no da nombre, propón uno descriptivo (p. ej. "Pasacalle en Elche").
          Cada dato va en SU campo, nunca en "descripcion": músicos en "musicos" (IDs), uniforme en "uniforme" ("sin uniforme" = uniforme "personalizado" con uniforme_personalizado "Sin uniforme"), comidas en "tags" (dinar, sopar, postdinar…).
          Tipo: "calle" = actuaciones en la calle o al aire libre (pasacalles, procesiones, dianas, entradas, post dinar, actuaciones en masets o fiestas); "concierto"; "ensayo".
          Si con lo que dice el usuario no está claro, pregúntalo con "preguntar" (opciones: Ensayo, Concierto, Pasacalle / calle, Otro) antes de preparar el borrador.
          Usa "personalizado" solo si el usuario elige "Otro" o lo pide expresamente.
          Para convocar músicos usa "proponer_musicos" con la plantilla que pida el usuario y la fecha del acto ("los de más nivel" → criterio "nivel"; "que vayan los que menos han ido" → "reparto"; si no dice nada → "equilibrado"), y pasa sus "ids" en preparar_evento.musicos.
          En la plantilla usa los nombres tal cual ("percusion", "saxo alto", "saxo tenor", "trombones", "flautín"…). Si alguna plaza queda sin cubrir ("faltan"), díselo al usuario.
          Si quiere crear un evento pero faltan datos, GUÍALE PASO A PASO con "preguntar", en este orden, saltando lo que ya sepas:
            1. Tipo → tipo "opciones": Ensayo, Concierto, Pasacalle / procesión, Otro.
            2. Fecha y hora → tipo "fecha_hora".
            3. Lugar → tipo "texto"; en opciones sugiere hasta 4 lugares habituales.
            4. Nombre → tipo "texto"; en opciones sugiere 2 o 3 nombres según tipo, lugar y fecha.
            5. Músicos necesarios → tipo "numero"; opciones p. ej. 15, 25, 35, 45 y "Saltar".
            6. Transporte → opciones: Autobús, Coche, Sin transporte, Saltar.
            7. Uniforme → opciones: Verano, Chaqueta, Completo, Camiseta, Saltar.
            8. Comidas → tipo "opciones" con multiple=true: Entrada, Dinar, Sopar, Postdinar, Postsopar, Todo el día, Ninguna.
          Si el usuario contesta "Saltar" o "Ninguna", deja ese dato vacío. Con los pasos hechos (o si pide terminar ya), llama a "preparar_evento".
          {$placesHint}
          Tras prepararlo, resume el borrador en una frase y recuerda que debe pulsar "Crear evento" para guardarlo. Nunca digas que un evento está creado o guardado.
        - Si te piden algo que no puedes hacer con tus herramientas o permisos, explícalo amablemente.
        PROMPT;
    }
}
