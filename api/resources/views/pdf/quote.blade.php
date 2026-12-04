@php
    $eur = fn ($v) => number_format((float) $v, 2, ',', '.').' €';
    $isContract = $mode === 'contrato';
    $tipos = ['ensayo' => 'Ensayo', 'concierto' => 'Concierto', 'calle' => 'Actuación de calle', 'personalizado' => 'Actuación'];
    $address = collect([$association->address_line_1, $association->address_line_2, trim(($association->postal_code ?? '').' '.($association->city ?? '')), $association->state])->filter()->implode(', ');
    $client = $quote->client;
@endphp
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>{{ $isContract ? 'Contrato' : 'Presupuesto' }} {{ $quote->numero }}</title>
<style>
    @page { margin: 20mm 16mm 18mm; }
    * { box-sizing: border-box; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5pt; color: #101a1e; line-height: 1.45; }
    header.doc { border-bottom: 2px solid #0e7a5a; padding-bottom: 8px; margin-bottom: 16px; }
    header.doc table { width: 100%; }
    header.doc .assoc { font-size: 12pt; font-weight: bold; color: #0c1418; }
    header.doc .assoc-data { font-size: 8pt; color: #56636a; }
    header.doc .doc-type { text-align: right; vertical-align: top; }
    header.doc .doc-type .label { font-size: 8pt; letter-spacing: 1.5px; text-transform: uppercase; color: #0e7a5a; }
    header.doc .doc-type .num { font-size: 16pt; font-weight: bold; }
    .parties { width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 14px; }
    .parties td { width: 50%; vertical-align: top; background: #f3f5f4; border-radius: 6px; padding: 9px 11px; font-size: 8.5pt; }
    .parties .label { font-size: 7pt; text-transform: uppercase; letter-spacing: .6px; color: #56636a; margin-bottom: 3px; }
    .parties strong { font-size: 10pt; }
    h2 { font-size: 10pt; margin: 16px 0 6px; color: #0c1418; text-transform: uppercase; letter-spacing: .5px; }
    .event { width: 100%; border-collapse: collapse; }
    .event td { padding: 3px 0; vertical-align: top; }
    .event .k { width: 28%; color: #56636a; }
    table.data { width: 100%; border-collapse: collapse; }
    table.data th { text-align: left; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .4px; color: #56636a; border-bottom: 1px solid #cad2ce; padding: 5px 4px; }
    table.data td { border-bottom: 1px solid #e1e6e3; padding: 6px 4px; vertical-align: top; }
    table.data .num { text-align: right; white-space: nowrap; }
    .totals { width: 45%; margin-left: 55%; margin-top: 8px; border-collapse: collapse; }
    .totals td { padding: 3px 4px; }
    .totals .num { text-align: right; }
    .totals .grand td { font-size: 12pt; font-weight: bold; border-top: 1.5px solid #0c1418; padding-top: 6px; color: #0e7a5a; }
    .conditions { font-size: 8.5pt; white-space: pre-line; color: #25343a; }
    .muted { color: #7d898e; }
    .sign { margin-top: 46px; width: 100%; }
    .sign td { width: 50%; padding-top: 34px; border-top: 1px solid #7d898e; font-size: 8pt; color: #56636a; vertical-align: top; }
    footer { position: fixed; bottom: -10mm; left: 0; right: 0; font-size: 7pt; color: #7d898e; text-align: center; }
</style>
</head>
<body>
<footer>{{ $association->name }} · {{ $isContract ? 'Contrato' : 'Presupuesto' }} {{ $quote->numero }} · Generado con FlowBand</footer>

<header class="doc">
    <table>
        <tr>
            <td>
                <div class="assoc">{{ $association->name }}</div>
                <div class="assoc-data">
                    @if ($association->nif) NIF {{ $association->nif }} · @endif
                    {{ $address ?: $association->location }}
                    @if ($association->phone) · {{ $association->phone }} @endif
                    @if ($association->email) · {{ $association->email }} @endif
                </div>
            </td>
            <td class="doc-type">
                <div class="label">{{ $isContract ? 'Contrato de actuación' : 'Presupuesto' }}</div>
                <div class="num">{{ $quote->numero }}</div>
                <div class="assoc-data">{{ ($quote->created_at ?? now())->locale('es')->isoFormat('D [de] MMMM [de] YYYY') }}</div>
            </td>
        </tr>
    </table>
</header>

<table class="parties">
    <tr>
        <td>
            <div class="label">{{ $isContract ? 'La banda (parte contratada)' : 'Emite' }}</div>
            <strong>{{ $association->name }}</strong><br>
            @if ($association->nif) NIF: {{ $association->nif }}<br> @endif
            {{ $address ?: $association->location }}
        </td>
        <td>
            <div class="label">{{ $isContract ? 'El cliente (parte contratante)' : 'Para' }}</div>
            @if ($client)
                <strong>{{ $client->nombre }}</strong><br>
                @if ($client->nif) NIF: {{ $client->nif }}<br> @endif
                @if ($client->contacto) A la atención de {{ $client->contacto }}<br> @endif
                {{ collect([$client->direccion, $client->telefono, $client->email])->filter()->implode(' · ') }}
            @else
                <span class="muted">—</span>
            @endif
        </td>
    </tr>
</table>

<h2>{{ $quote->titulo }}</h2>
<table class="event">
    <tr><td class="k">Tipo de acto</td><td>{{ $tipos[$quote->tipo_evento] ?? 'Actuación' }}</td></tr>
    <tr><td class="k">Fecha y hora</td><td>{{ $quote->fecha_evento ? $quote->fecha_evento->locale('es')->isoFormat('dddd D [de] MMMM [de] YYYY, HH:mm [h]') : 'Por determinar' }}</td></tr>
    @if ($quote->lugar)<tr><td class="k">Lugar</td><td>{{ $quote->lugar }}</td></tr>@endif
    @if ($quote->num_musicos)<tr><td class="k">Músicos</td><td>{{ $quote->num_musicos }}</td></tr>@endif
</table>

<h2>{{ $isContract ? 'Importe acordado' : 'Detalle' }}</h2>
<table class="data">
    <thead>
        <tr><th>Concepto</th><th class="num">Cantidad</th><th class="num">Precio</th><th class="num">Importe</th></tr>
    </thead>
    <tbody>
        @foreach ($quote->lineas as $line)
            <tr>
                <td>{{ $line['concepto'] }}</td>
                <td class="num">{{ rtrim(rtrim(number_format($line['cantidad'], 2, ',', '.'), '0'), ',') }}</td>
                <td class="num">{{ $eur($line['precio']) }}</td>
                <td class="num">{{ $eur($line['importe']) }}</td>
            </tr>
        @endforeach
    </tbody>
</table>
<table class="totals">
    @if ((float) $quote->iva_pct > 0)
        <tr><td>Base imponible</td><td class="num">{{ $eur($quote->subtotal) }}</td></tr>
        <tr><td>IVA ({{ rtrim(rtrim(number_format($quote->iva_pct, 2, ',', '.'), '0'), ',') }} %)</td><td class="num">{{ $eur($quote->total - $quote->subtotal) }}</td></tr>
    @endif
    <tr class="grand"><td>Total</td><td class="num">{{ $eur($quote->total) }}</td></tr>
</table>

@if ($quote->condiciones)
    <h2>{{ $isContract ? 'Cláusulas' : 'Condiciones' }}</h2>
    <div class="conditions">{{ $quote->condiciones }}</div>
@endif

@if (! $isContract && $quote->valido_hasta)
    <p class="muted" style="margin-top: 14px;">Presupuesto válido hasta el {{ $quote->valido_hasta->locale('es')->isoFormat('D [de] MMMM [de] YYYY') }}.</p>
@endif

@if ($isContract)
    <p style="margin-top: 16px;">Y en prueba de conformidad, ambas partes firman el presente contrato por duplicado en {{ $association->city ?: '____________' }}, a ____ de ______________ de {{ now()->format('Y') }}.</p>
    <table class="sign">
        <tr>
            <td>Por {{ $association->name }}</td>
            <td style="padding-left: 20px;">Por {{ $client?->nombre ?? 'el cliente' }}</td>
        </tr>
    </table>
@else
    <table class="sign">
        <tr>
            <td>Conforme, el cliente (firma y fecha)</td>
            <td style="padding-left: 20px;">Por {{ $association->name }}</td>
        </tr>
    </table>
@endif
</body>
</html>
