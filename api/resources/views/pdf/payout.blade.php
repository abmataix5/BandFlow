@php
    $eur = fn ($v) => number_format((float) $v, 2, ',', '.').' €';
    $date = fn ($v) => \Illuminate\Support\Carbon::parse($v)->locale('es')->isoFormat('D MMM YYYY');
    $t = $payout['totales'];
    $first = collect($payout['actos'])->min('fecha_hora');
    $last = collect($payout['actos'])->max('fecha_hora');
    $period = $first ? ($date($first) === $date($last) ? $date($first) : $date($first).' – '.$date($last)) : '';
    $avisos = [
        'sin_importe' => 'sin importe',
        'no_cobrado' => 'pendiente de cobro',
        'sin_lista' => 'sin pasar lista',
        'sin_participantes' => 'sin participantes',
        'coches_sin_conductor' => 'coches sin conductor',
    ];
@endphp
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>{{ $payout['nombre'] }}</title>
<style>
    @page { margin: 22mm 16mm 18mm; }
    * { box-sizing: border-box; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5pt; color: #101a1e; }
    .page-break { page-break-before: always; }
    header.doc { border-bottom: 2px solid #0e7a5a; padding-bottom: 8px; margin-bottom: 14px; }
    header.doc .assoc { font-size: 8pt; letter-spacing: 1.5px; text-transform: uppercase; color: #56636a; }
    header.doc h1 { margin: 2px 0 0; font-size: 18pt; color: #0c1418; }
    header.doc .meta { margin-top: 3px; font-size: 8.5pt; color: #56636a; }
    h2 { font-size: 11pt; margin: 18px 0 6px; color: #0c1418; text-transform: uppercase; letter-spacing: .5px; }
    .kpis { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px; }
    .kpis td { width: 25%; background: #f3f5f4; border-radius: 6px; padding: 8px 10px; vertical-align: top; }
    .kpis .label { font-size: 7.5pt; color: #56636a; text-transform: uppercase; letter-spacing: .5px; }
    .kpis .value { font-size: 13pt; font-weight: bold; margin-top: 2px; }
    .kpis .accent .value { color: #0e7a5a; }
    table.data { width: 100%; border-collapse: collapse; }
    table.data th { text-align: left; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .4px; color: #56636a; border-bottom: 1px solid #cad2ce; padding: 5px 4px; }
    table.data td { border-bottom: 1px solid #e1e6e3; padding: 5px 4px; vertical-align: top; }
    table.data .num { text-align: right; white-space: nowrap; }
    table.data tfoot td { font-weight: bold; border-top: 1.5px solid #0c1418; border-bottom: none; }
    .muted { color: #7d898e; }
    .small { font-size: 7.5pt; }
    .warn { color: #94570a; font-size: 7.5pt; }
    .total-box { margin-top: 14px; padding: 12px 14px; background: #0c1418; color: #fff; border-radius: 6px; }
    .total-box .label { font-size: 8pt; text-transform: uppercase; letter-spacing: 1px; color: #5fe3b0; }
    .total-box .value { font-size: 20pt; font-weight: bold; }
    .sign { margin-top: 40px; width: 100%; }
    .sign td { width: 50%; padding-top: 30px; border-top: 1px solid #7d898e; font-size: 8pt; color: #56636a; }
    footer { position: fixed; bottom: -10mm; left: 0; right: 0; font-size: 7pt; color: #7d898e; text-align: center; }
</style>
</head>
<body>
<footer>{{ $association->name }} · {{ $payout['nombre'] }} · Generado el {{ now()->locale('es')->isoFormat('D MMM YYYY, HH:mm') }} con FlowBand</footer>

@unless ($onlyMember ?? false)
{{-- ── Resumen ─────────────────────────────────────────────── --}}
<header class="doc">
    <div class="assoc">{{ $association->name }} · Tesorería</div>
    <h1>{{ $payout['nombre'] }}</h1>
    <div class="meta">
        {{ $t['actos'] }} actos · {{ $t['musicos'] }} músicos{{ $period ? ' · '.$period : '' }}
        · {{ $payout['estado'] === 'pagada' ? 'Pagada el '.$date($payout['pagada_at']) : 'Borrador' }}
    </div>
</header>

<table class="kpis">
    <tr>
        <td><div class="label">Facturado</div><div class="value">{{ $eur($t['importe']) }}</div></td>
        <td><div class="label">Transporte</div><div class="value">{{ $eur($t['transporte']) }}</div></td>
        <td class="accent"><div class="label">A músicos</div><div class="value">{{ $eur($t['a_musicos']) }}</div></td>
        <td><div class="label">Beneficio banda</div><div class="value">{{ $eur($t['beneficio_banda']) }}</div></td>
    </tr>
</table>

<h2>Resumen por acto</h2>
<table class="data">
    <thead>
        <tr>
            <th>Acto</th>
            <th class="num">Importe</th>
            <th class="num">Transp.</th>
            <th class="num">Banda</th>
            <th class="num">Bote</th>
            <th class="num">Músicos</th>
            <th class="num">Cuota</th>
            <th class="num">Sobrante</th>
        </tr>
    </thead>
    <tbody>
    @foreach ($payout['actos'] as $acto)
        <tr>
            <td>
                <strong>{{ $acto['nombre'] }}</strong><br>
                <span class="muted small">{{ $date($acto['fecha_hora']) }} · banda {{ rtrim(rtrim(number_format($acto['porcentaje_banda'], 2, ',', ''), '0'), ',') }} %</span>
                @if (count($acto['avisos']))
                    <br><span class="warn">⚠ {{ collect($acto['avisos'])->map(fn ($a) => $avisos[$a] ?? $a)->join(', ') }}</span>
                @endif
            </td>
            <td class="num">{{ $eur($acto['importe']) }}</td>
            <td class="num">{{ $eur($acto['transporte']) }}</td>
            <td class="num">{{ $eur($acto['banda']) }}</td>
            <td class="num">{{ $eur($acto['bote']) }}</td>
            <td class="num">{{ $acto['participantes'] }}</td>
            <td class="num">{{ $eur($acto['cuota']) }}</td>
            <td class="num">{{ $eur($acto['sobrante']) }}</td>
        </tr>
    @endforeach
    </tbody>
    <tfoot>
        <tr>
            <td>Total</td>
            <td class="num">{{ $eur($t['importe']) }}</td>
            <td class="num">{{ $eur($t['transporte']) }}</td>
            <td class="num">{{ $eur($t['banda']) }}</td>
            <td class="num">{{ $eur(collect($payout['actos'])->sum('bote')) }}</td>
            <td></td>
            <td></td>
            <td class="num">{{ $eur($t['sobrante']) }}</td>
        </tr>
    </tfoot>
</table>
<p class="muted small">
    Bote = importe − transporte − parte de la banda. Cuota = bote ÷ músicos; cada músico cobra su % de la cuota.
    El sobrante (lo que no se reparte por los %) es beneficio de la banda. El dinero de los coches va íntegro a cada conductor.
</p>

<h2>Total por músico</h2>
<table class="data">
    <thead>
        <tr>
            <th>Músico</th>
            <th class="num">Actos</th>
            <th class="num">Reparto</th>
            <th class="num">Coche</th>
            <th class="num">Total</th>
        </tr>
    </thead>
    <tbody>
    @foreach ($payout['musicos'] as $musico)
        <tr>
            <td>{{ $musico['nombre'] }}@if ($musico['pagado']) <span class="muted small">· pagado</span>@endif</td>
            <td class="num">{{ $musico['num_actos'] }}</td>
            <td class="num">{{ $eur($musico['reparto']) }}</td>
            <td class="num">{{ $musico['coche'] > 0 ? $eur($musico['coche']) : '—' }}</td>
            <td class="num"><strong>{{ $eur($musico['total']) }}</strong></td>
        </tr>
    @endforeach
    </tbody>
    <tfoot>
        <tr>
            <td>Total</td>
            <td></td>
            <td class="num">{{ $eur(collect($payout['musicos'])->sum('reparto')) }}</td>
            <td class="num">{{ $eur($t['coches']) }}</td>
            <td class="num">{{ $eur($t['a_musicos']) }}</td>
        </tr>
    </tfoot>
</table>

@endunless

{{-- ── Una hoja por músico ─────────────────────────────────── --}}
@foreach ($payout['musicos'] as $musico)
    @if (! ($onlyMember ?? false) || ! $loop->first)
        <div class="page-break"></div>
    @endif
    <header class="doc">
        <div class="assoc">{{ $association->name }} · {{ $payout['nombre'] }}</div>
        <h1>{{ $musico['nombre'] }}</h1>
        <div class="meta">{{ $musico['num_actos'] }} {{ $musico['num_actos'] === 1 ? 'acto' : 'actos' }}{{ $period ? ' · '.$period : '' }}</div>
    </header>

    <table class="data">
        <thead>
            <tr>
                <th>Fecha</th>
                <th>Acto</th>
                <th class="num">Cuota</th>
                <th class="num">% cobro</th>
                <th class="num">Reparto</th>
                <th class="num">Coche</th>
                <th class="num">Total</th>
            </tr>
        </thead>
        <tbody>
        @foreach ($musico['actos'] as $acto)
            <tr>
                <td class="muted">{{ $date($acto['fecha_hora']) }}</td>
                <td>{{ $acto['evento'] }}@unless ($acto['participa'])<br><span class="muted small">Solo conductor</span>@endunless</td>
                <td class="num">{{ $acto['participa'] ? $eur($acto['cuota']) : '—' }}</td>
                <td class="num">{{ $acto['participa'] ? $acto['porcentaje'].' %' : '—' }}</td>
                <td class="num">{{ $eur($acto['reparto']) }}</td>
                <td class="num">{{ $acto['coche'] > 0 ? $eur($acto['coche']) : '—' }}</td>
                <td class="num"><strong>{{ $eur($acto['total']) }}</strong></td>
            </tr>
        @endforeach
        </tbody>
        <tfoot>
            <tr>
                <td colspan="4">Total</td>
                <td class="num">{{ $eur($musico['reparto']) }}</td>
                <td class="num">{{ $musico['coche'] > 0 ? $eur($musico['coche']) : '—' }}</td>
                <td class="num">{{ $eur($musico['total']) }}</td>
            </tr>
        </tfoot>
    </table>

    <div class="total-box">
        <div class="label">Total a cobrar</div>
        <div class="value">{{ $eur($musico['total']) }}</div>
    </div>

    <table class="sign">
        <tr>
            <td>Recibí: {{ $musico['nombre'] }}</td>
            <td style="padding-left: 20px;">Fecha</td>
        </tr>
    </table>
@endforeach
</body>
</html>
