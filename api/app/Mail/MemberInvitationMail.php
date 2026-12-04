<?php

namespace App\Mail;

use App\Models\Association;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MemberInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $logoUrl;

    public function __construct(
        public User $user,
        public Association $association,
        public string $resetUrl
    ) {
        $this->logoUrl = $association->logo
            ? rtrim(config('app.url'), '/').'/storage/'.ltrim($association->logo, '/')
            : '';
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: __('passwords.invitation_subject', ['name' => $this->association->name]),
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.member-invitation',
        );
    }
}
