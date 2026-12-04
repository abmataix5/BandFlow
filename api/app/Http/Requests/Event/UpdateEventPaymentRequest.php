<?php

namespace App\Http\Requests\Event;

/**
 * Solo los datos de cobro del acto (importe, transporte, coches, % de la
 * banda, forma de pago…). Lo usa la tesorería, que no puede editar el resto
 * del evento.
 */
class UpdateEventPaymentRequest extends UpdateEventRequest
{
    public const FIELDS = [
        'importe_cobrado', 'coste_transporte', 'num_coches', 'precio_coche', 'conductores', 'conductores.*',
        'porcentaje_banda', 'forma_pago', 'forma_pago_personalizado', 'pagado', 'cobrado_por_id', 'nota_cobro',
    ];

    public function rules(): array
    {
        return array_intersect_key(parent::rules(), array_flip(self::FIELDS));
    }
}
