<?php

namespace App\Http\Requests\Inventory;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class UploadFileRequest extends FormRequest
{
    private const MAX_SIZE_KB = 20480;

    /**
     * Los adjuntos se sirven desde el disco público: solo se aceptan formatos
     * de documento/medios conocidos (nada de HTML, SVG o scripts ejecutables).
     */
    private const DOCUMENT_EXTENSIONS = [
        'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp',
        'txt', 'csv', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'heic',
        'mp3', 'wav', 'm4a', 'mp4', 'mov', 'zip',
    ];

    public function rules(): array
    {
        $file = $this->input('type') === 'photo'
            ? File::image()
            : File::types(self::DOCUMENT_EXTENSIONS);

        return [
            'type' => ['required', Rule::in(['photo', 'file'])],
            'file' => ['required', $file->max(self::MAX_SIZE_KB)],
        ];
    }
}
