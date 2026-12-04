<?php

namespace App\Mail;

use App\Models\Association;
use App\Models\Event;
use App\Models\Member;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Aviso a la dirección: un músico convocado no puede ir a un acto. */
class EventDeclinedMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $memberName;

    public string $manageUrl;

    public function __construct(
        public Association $association,
        public Event $event,
        public Member $member,
        public ?string $motivo,
    ) {
        $this->memberName = $member->associationUser?->user?->name ?? '—';
        $this->manageUrl = rtrim(config('app.frontend_url'), '/').'/admin/eventos/'.$event->id.'/asignar';
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: __(':name no puede ir a :event', ['name' => $this->memberName, 'event' => $this->event->nombre]),
        );
    }

    public function content(): Content
    {
        return new Content(view: 'emails.event-declined');
    }
}
