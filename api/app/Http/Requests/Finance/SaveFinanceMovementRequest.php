<?php

namespace App\Http\Requests\Finance;

use App\Models\FinanceMovement;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Crear o editar un ingreso/gasto. Al editar, cada campo es opcional. */
class SaveFinanceMovementRequest extends FormRequest
{
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';
        $tipo = $this->input('tipo');

        return [
            'tipo'      => [$required, Rule::in(FinanceMovement::TIPOS)],
            'categoria' => [$required, 'string', Rule::in(FinanceMovement::CATEGORIAS[$tipo] ?? array_merge(...array_values(FinanceMovement::CATEGORIAS)))],
            'concepto'  => [$required, 'string', 'max:160'],
            'importe'   => [$required, 'numeric', 'min:0.01', 'max:9999999'],
            'fecha'     => [$required, 'date'],
            'metodo'    => ['nullable', Rule::in(FinanceMovement::METODOS)],
            'notas'     => ['nullable', 'string', 'max:2000'],
        ];
    }
}
