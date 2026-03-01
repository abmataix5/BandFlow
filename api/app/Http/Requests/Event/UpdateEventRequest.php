<?php

namespace App\Http\Requests\Event;

use Illuminate\Foundation\Http\FormRequest;

class UpdateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nombre' => ['sometimes', 'required', 'string', 'max:255'],
            'fecha_hora' => ['sometimes', 'required', 'date'],
            'lugar' => ['nullable', 'string', 'max:255'],
            'tipo' => ['sometimes', 'required', 'in:ensayo,concierto,calle,personalizado'],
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
            'importe_cobrado' => ['nullable', 'numeric', 'min:0'],
            'coste_transporte' => [
                'nullable',
                'numeric',
                'min:0',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    $importe = $this->input('importe_cobrado');
                    if ($importe !== null && $value !== null && (float) $value > (float) $importe) {
                        $fail(__('El coste de transporte no puede ser mayor que el importe cobrado.'));
                    }
                },
            ],
            'porcentaje_banda' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'forma_pago' => ['nullable', 'in:transferencia,efectivo,personalizado'],
            'forma_pago_personalizado' => ['nullable', 'required_if:forma_pago,personalizado', 'string', 'max:100'],
            'pagado' => ['nullable', 'boolean'],
            'cobrado_por_id' => ['nullable', 'integer', 'exists:members,id'],
            'nota_cobro' => ['nullable', 'string', 'max:2000'],
            'members' => ['nullable', 'array'],
            'members.*.id' => ['required_with:members', 'integer', 'exists:members,id'],
            'members.*.estado' => ['nullable', 'in:confirmado,pendiente,rechazado'],
            'members.*.notas' => ['nullable', 'string'],
        ];
    }
}
