@php
    $dur = function ($s) {
        if (! $s) return '—';
        return sprintf('%d:%02d', intdiv($s, 60), $s % 60);
    };
    $total = $repertoire->works->sum('duracion_segundos');
    $generos = [
        'pasodoble' => 'Pasodoble', 'marcha_mora' => 'Marcha mora', 'marcha_cristiana' => 'Marcha cristiana',
        'marcha_procesional' => 'Marcha procesional', 'marcha' => 'Marcha', 'sinfonica' => 'Sinfónica',
        'banda_sonora' => 'Banda sonora', 'zarzuela' => 'Zarzuela', 'pop' => 'Pop / moderna', 'himno' => 'Himno', 'otro' => 'Otro',
    ];
@endphp
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Repertorio · {{ $repertoire->nombre }}</title>
<style>
    @page { margin: 22mm 16mm 18mm; }
    * { box-sizing: border-box; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5pt; color: #101a1e; }
    header.doc { border-bottom: 2px solid #0e7a5a; padding-bottom: 8px; margin-bottom: 14px; }
    header.doc .assoc { font-size: 8pt; letter-spacing: 1.5px; text-transform: uppercase; color: #56636a; }
    header.doc h1 { margin: 2px 0 0; font-size: 18pt; color: #0c1418; }
    header.doc .meta { margin-top: 3px; font-size: 8.5pt; color: #56636a; }
    .box { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    .box td { padding: 4px 6px; border: 1px solid #e1e6e3; font-size: 8.5pt; vertical-align: top; }
    .box .label { width: 28%; background: #f3f5f4; color: #56636a; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .4px; }
    table.data { width: 100%; border-collapse: collapse; }
    table.data th { text-align: left; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .4px; color: #56636a; border-bottom: 1px solid #cad2ce; padding: 5px 4px; }
    table.data td { border-bottom: 1px solid #e1e6e3; padding: 6px 4px; vertical-align: top; }
    table.data .num { text-align: right; white-space: nowrap; }
    table.data tfoot td { font-weight: bold; border-top: 1.5px solid #0c1418; border-bottom: none; }
    .muted { color: #7d898e; }
    .sign { margin-top: 46px; width: 100%; }
    .sign td { width: 50%; padding-top: 30px; border-top: 1px solid #7d898e; font-size: 8pt; color: #56636a; }
    footer { position: fixed; bottom: -10mm; left: 0; right: 0; font-size: 7pt; color: #7d898e; text-align: center; }
</style>
</head>
<body>
<footer>{{ $association->name }} · Repertorio «{{ $repertoire->nombre }}» · Generado el {{ now()->locale('es')->isoFormat('D MMM YYYY, HH:mm') }} con FlowBand</footer>

<header class="doc">
    <div class="assoc">{{ $association->name }} · Relación de obras interpretadas</div>
    <h1>{{ $repertoire->nombre }}</h1>
    <div class="meta">{{ $repertoire->works->count() }} obras · duración total {{ $dur($total) }}</div>
</header>

<table class="box">
    <tr><td class="label">Entidad intérprete</td><td>{{ $association->name }}</td></tr>
    @if ($association->city || $association->location)
        <tr><td class="label">Localidad</td><td>{{ $association->city ?: $association->location }}</td></tr>
    @endif
    @if ($event)
        <tr><td class="label">Acto</td><td>{{ $event->nombre }}</td></tr>
        <tr><td class="label">Fecha y hora</td><td>{{ $event->fecha_hora->locale('es')->isoFormat('dddd D [de] MMMM [de] YYYY, HH:mm') }}</td></tr>
        @if ($event->lugar)<tr><td class="label">Lugar</td><td>{{ $event->lugar }}</td></tr>@endif
    @else
        <tr><td class="label">Acto / fecha / lugar</td><td>&nbsp;</td></tr>
    @endif
</table>

<table class="data">
    <thead>
        <tr>
            <th style="width: 5%">#</th>
            <th style="width: 33%">Título</th>
            <th style="width: 22%">Compositor</th>
            <th style="width: 20%">Arreglista</th>
            <th style="width: 12%">Género</th>
            <th class="num" style="width: 8%">Duración</th>
        </tr>
    </thead>
    <tbody>
        @foreach ($repertoire->works as $i => $work)
            <tr>
                <td class="muted">{{ $i + 1 }}</td>
                <td><strong>{{ $work->titulo }}</strong></td>
                <td>{{ $work->compositor ?: '—' }}</td>
                <td>{{ $work->arreglista ?: '—' }}</td>
                <td>{{ $generos[$work->genero] ?? '—' }}</td>
                <td class="num">{{ $dur($work->duracion_segundos) }}</td>
            </tr>
        @endforeach
    </tbody>
    <tfoot>
        <tr><td colspan="5">Duración total</td><td class="num">{{ $dur($total) }}</td></tr>
    </tfoot>
</table>

<table class="sign">
    <tr>
        <td>Firma del director / responsable</td>
        <td style="padding-left: 20px;">Sello de la entidad</td>
    </tr>
</table>
</body>
</html>
