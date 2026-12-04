<?php

namespace App\Http\Requests\Dues;

use App\Models\Socio;
use App\Services\Sepa\Sepa;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveSocioRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'nombre'        => [$required, 'string', 'max:255'],
            'apellidos'     => ['nullable', 'string', 'max:255'],
            'numero_socio'  => ['nullable', 'integer', 'min:1'],
            'dni'           => ['nullable', 'string', 'max:20'],
            'email'         => ['nullable', 'email', 'max:255'],
            'telefono'      => ['nullable', 'string', 'max:40'],
            'direccion'     => ['nullable', 'string', 'max:255'],
            'iban'          => ['nullable', 'string', 'max:42', $this->validIban()],
            'bic'           => ['nullable', 'string', 'max:11', fn (string $a, mixed $v, Closure $fail) => $v && ! Sepa::isValidBic($v) ? $fail(__('El BIC no es válido.')) : null],
            'cuota'         => [$required, 'numeric', 'min:0', 'max:99999'],
            'periodicidad'  => ['sometimes', Rule::in(array_keys(Socio::PERIODICIDADES))],
            'forma_pago'    => ['sometimes', Rule::in(Socio::FORMAS_PAGO)],
            'estado'        => ['sometimes', Rule::in(Socio::ESTADOS)],
            'fecha_alta'    => ['nullable', 'date'],
            'mandato_ref'   => ['nullable', 'string', 'max:35', 'regex:/^[A-Za-z0-9\-\/\?:\(\)\.,\'\+ ]+$/'],
            'mandato_fecha' => ['nullable', 'date', 'before_or_equal:today'],
            'notas'         => ['nullable', 'string', 'max:5000'],
        ];
    }

    private function validIban(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            if ($value && ! Sepa::isValidIban($value)) {
                $fail(__('El IBAN no es válido. Revisa los dígitos.'));
            }
        };
    }
}
