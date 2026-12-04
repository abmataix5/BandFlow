<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $memberName }} · {{ $event->nombre }}</title>
    <style>
        body { font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #0c1418; margin: 0; padding: 0; background: #f3f5f4; }
        .wrapper { max-width: 560px; margin: 0 auto; padding: 24px; }
        .card { background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #e3e8e6; }
        .header { background: #0c1418; padding: 20px 28px; color: #ffffff; font-weight: 700; }
        .body { padding: 28px; }
        .tag { display: inline-block; padding: 2px 10px; border-radius: 999px; background: #fdecee; color: #c2364a; font-size: 12px; font-weight: 700; }
        .title { font-size: 20px; font-weight: 700; margin: 12px 0 4px; }
        .muted { color: #5b6b66; font-size: 14px; margin: 0 0 16px; }
        .quote { margin: 16px 0; padding: 12px 16px; border-left: 3px solid #c2364a; background: #faf7f7; color: #0c1418; font-size: 14px; }
        .btn { display: inline-block; padding: 12px 22px; background: #0e7a5a; color: #ffffff !important; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 15px; }
        .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e3e8e6; font-size: 12px; color: #8a9893; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="card">
            <div class="header">{{ $association->name }}</div>
            <div class="body">
                <span class="tag">{{ __('Baja en un acto') }}</span>
                <h1 class="title">{{ __(':name no puede ir', ['name' => $memberName]) }}</h1>
                <p class="muted">
                    {{ $event->nombre }} · {{ $event->fecha_hora->locale(app()->getLocale())->isoFormat('dddd D [de] MMMM, HH:mm') }}
                    @if($event->lugar) · {{ $event->lugar }} @endif
                </p>
                @if($motivo)
                    <div class="quote">“{{ $motivo }}”</div>
                @endif
                <p style="margin: 24px 0;">
                    <a href="{{ $manageUrl }}" class="btn">{{ __('Gestionar la convocatoria') }}</a>
                </p>
                <p class="footer">{{ __('El aviso también aparece en la campana del panel hasta que lo marquéis como gestionado.') }}</p>
            </div>
        </div>
    </div>
</body>
</html>
