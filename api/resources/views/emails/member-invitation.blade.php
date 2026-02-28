<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ __('passwords.invitation_subject', ['name' => $association->name]) }}</title>
    <style>
        body { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #0f172a; margin: 0; padding: 0; background: #f1f5f9; }
        .wrapper { max-width: 560px; margin: 0 auto; padding: 24px; }
        .card { background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(15, 23, 42, 0.08); }
        .header { background: linear-gradient(135deg, #0284c7 0%, #0c4a6e 100%); padding: 28px 32px; text-align: center; }
        .logo { max-height: 72px; max-width: 100%; display: block; margin: 0 auto; border-radius: 8px; }
        .header-title { font-size: 1.25rem; font-weight: 700; color: #ffffff; margin: 16px 0 0; letter-spacing: -0.02em; }
        .body { padding: 32px; }
        .title { font-size: 1.25rem; font-weight: 600; margin: 0 0 16px; color: #0f172a; }
        .text { margin: 0 0 20px; color: #64748b; font-size: 0.9375rem; line-height: 1.6; }
        .btn { display: inline-block; padding: 12px 24px; background: #0284c7; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 0.9375rem; }
        .btn:hover { background: #0ea5e9; }
        .footer { margin-top: 24px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 0.8125rem; color: #94a3b8; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="card">
            <div class="header">
                @if($logoUrl)
                    <img src="{{ $logoUrl }}" alt="{{ $association->name }}" class="logo" width="120" height="72">
                @endif
                <h2 class="header-title">{{ $association->name }}</h2>
            </div>
            <div class="body">
                <h1 class="title">{{ __('passwords.invitation_greeting', ['name' => $association->name]) }}</h1>
                <p class="text">{{ __('passwords.invitation_line1', ['name' => $association->name]) }}</p>
                <p class="text">{{ __('passwords.invitation_line2') }}</p>
                <p style="margin: 28px 0;">
                    <a href="{{ $resetUrl }}" class="btn">{{ __('passwords.email_action') }}</a>
                </p>
                <p class="footer">{{ __('passwords.email_line2') }}</p>
            </div>
        </div>
    </div>
</body>
</html>
