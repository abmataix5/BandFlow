<?php

namespace App\Http\Requests\Repertoire;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\File;

class UploadPartRequest extends FormRequest
{
    public const MAX_SIZE_KB = 25 * 1024;

    public function rules(): array
    {
        return [
            'file'          => ['required', File::types(['pdf', 'png', 'jpg', 'jpeg', 'webp'])->max(self::MAX_SIZE_KB)],
            'nombre'        => ['required', 'string', 'max:120'],
            'instrument_id' => ['nullable', 'integer', 'exists:instruments,id'],
        ];
    }
}
