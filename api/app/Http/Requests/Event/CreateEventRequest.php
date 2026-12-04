<?php

namespace App\Http\Requests\Event;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateEventRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'nombre'     => ['required', 'string', 'max:255'],
            'fecha_hora' => ['required', 'date'],
            'tipo'       => ['required', Rule::in(Event::TIPOS)],
            ...$this->detailRules(),
        ];
    }

    /**
     * Reglas comunes a la creación y la edición.
     *
     * @return array<string, list<mixed>>
     */
    protected function detailRules(): array
    {
        return [
            'lugar'                    => ['nullable', 'string', 'max:255'],
            'tipo_personalizado'       => ['nullable', 'required_if:tipo,personalizado', 'string', 'max:255'],
            'numero_musicos'           => ['nullable', 'integer', 'min:1'],
            'transporte'               => ['nullable', Rule::in(Event::TRANSPORTES)],
            'uniforme'                 => ['nullable', Rule::in(Event::UNIFORMES)],
            'uniforme_personalizado'   => ['nullable', 'required_if:uniforme,personalizado', 'string', 'max:255'],
            'repertorio'               => ['nullable', Rule::in(Event::REPERTORIOS)],
            'repertorio_personalizado' => ['nullable', 'required_if:repertorio,personalizado', 'string', 'max:20000'],
            // Repertorio de la biblioteca; si no es de la asociación se ignora (EventService).
            'repertoire_id'            => ['nullable', 'integer'],
            'descripcion'              => ['nullable', 'string', 'max:20000'],
            'tags'                     => ['nullable', 'array', 'max:20'],
            'tags.*'                   => ['string', 'max:100'],
            // Los IDs ajenos a la asociación se descartan en EventService::syncMembers.
            'members'                  => ['nullable', 'array'],
            'members.*.id'             => ['required_with:members', 'integer'],
            'members.*.estado'         => ['nullable', Rule::in(Event::ESTADOS)],
            'members.*.notas'          => ['nullable', 'string', 'max:2000'],
        ];
    }
}
