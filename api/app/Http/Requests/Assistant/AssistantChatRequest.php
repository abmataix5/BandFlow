<?php

namespace App\Http\Requests\Assistant;

use Illuminate\Foundation\Http\FormRequest;

class AssistantChatRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            // Conversación hasta ahora; el último mensaje es la pregunta del usuario.
            'messages'           => ['required', 'array', 'min:1', 'max:40'],
            'messages.*.role'    => ['required', 'in:user,assistant'],
            'messages.*.content' => ['required', 'string', 'max:4000'],
        ];
    }

    /** @return list<array{role: string, content: string}> */
    public function history(): array
    {
        return array_map(
            fn (array $m) => ['role' => $m['role'], 'content' => $m['content']],
            array_values($this->validated('messages')),
        );
    }
}
