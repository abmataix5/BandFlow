<?php

namespace App\Http\Requests\Event;

use Illuminate\Foundation\Http\FormRequest;

class CreateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nombre' => ['required', 'string', 'max:255'],
            'fecha_hora' => ['required', 'date'],
            'lugar' => ['nullable', 'string', 'max:255'],
            'tipo' => ['required', 'in:ensayo,concierto,calle,personalizado'],
            'tipo_personalizado' => ['nullable', 'required_if:tipo,personalizado', 'string', 'max:255'],
            'numero_musicos' => ['nullable', 'integer', 'min:1'],
            'transporte' => ['nullable', 'in:bus,coche,sin'],
            'uniforme' => ['nullable', 'in:verano,chaqueta,completo,camiseta,personalizado'],
            'uniforme_personalizado' => ['nullable', 'required_if:uniforme,personalizado', 'string', 'max:255'],
            'repertorio' => ['nullable', 'in:completo,personalizado'],
            'repertorio_personalizado' => ['nullable', 'required_if:repertorio,personalizado', 'string'],
            'descripcion' => ['nullable', 'string'],
            'tags' => ['nullable', 'array'],
            'tags.*' => ['string', 'max:100'],
            'members' => ['nullable', 'array'],
            'members.*.id' => ['required_with:members', 'integer', 'exists:members,id'],
            'members.*.estado' => ['nullable', 'in:confirmado,pendiente,rechazado'],
            'members.*.notas' => ['nullable', 'string'],
        ];
    }
}
