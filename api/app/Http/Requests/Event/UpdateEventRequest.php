<?php

namespace App\Http\Requests\Event;

use App\Http\Requests\Concerns\InteractsWithAssociation;
use App\Models\Event;
use Closure;
use Illuminate\Validation\Rule;

class UpdateEventRequest extends CreateEventRequest
{
    use InteractsWithAssociation;

    public function rules(): array
    {
        return [
            'nombre'     => ['sometimes', 'required', 'string', 'max:255'],
            'fecha_hora' => ['sometimes', 'required', 'date'],
            'tipo'       => ['sometimes', 'required', Rule::in(Event::TIPOS)],
            ...$this->detailRules(),

            // Cobro (eventos de calle)
            'importe_cobrado'          => ['nullable', 'numeric', 'min:0'],
            'coste_transporte'         => ['nullable', 'numeric', 'min:0', $this->transportNotAboveIncome()],
            // Transporte en coche: el dinero de cada coche va íntegro a quien conduce.
            'num_coches'               => ['nullable', 'integer', 'min:0', 'max:50'],
            'precio_coche'             => ['nullable', 'numeric', 'min:0', 'max:9999'],
            'conductores'              => ['nullable', 'array', $this->driversWithinCars()],
            'conductores.*'            => ['integer', 'distinct', $this->memberOfAssociation()],
            'porcentaje_banda'         => ['nullable', 'numeric', 'min:0', 'max:100'],
            'forma_pago'               => ['nullable', Rule::in(Event::FORMAS_PAGO)],
            'forma_pago_personalizado' => ['nullable', 'required_if:forma_pago,personalizado', 'string', 'max:100'],
            'pagado'                   => ['nullable', 'boolean'],
            'cobrado_por_id'           => ['nullable', 'integer', $this->memberOfAssociation()],
            'nota_cobro'               => ['nullable', 'string', 'max:2000'],
        ];
    }

    private function transportNotAboveIncome(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $income = $this->input('importe_cobrado');

            if ($income !== null && $value !== null && (float) $value > (float) $income) {
                $fail(__('El coste de transporte no puede ser mayor que el importe cobrado.'));
            }
        };
    }

    /** No puede haber más conductores que coches, ni coches que superen el importe. */
    private function driversWithinCars(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            $cars = $this->input('num_coches');

            if ($cars !== null && is_array($value) && count($value) > (int) $cars) {
                $fail(__('Hay más conductores que coches.'));
            }

            $income = $this->input('importe_cobrado');
            $carsTotal = (int) $cars * (float) $this->input('precio_coche', 0);

            if ($income !== null && $carsTotal > (float) $income) {
                $fail(__('El dinero de los coches no puede ser mayor que el importe cobrado.'));
            }
        };
    }
}
