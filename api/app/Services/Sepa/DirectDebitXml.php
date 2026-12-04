<?php

namespace App\Services\Sepa;

use App\Models\Association;
use App\Models\Remesa;
use App\Models\RemesaRecibo;
use DOMDocument;
use DOMElement;

/**
 * Fichero de adeudos directos SEPA CORE (ISO 20022 pain.008.001.02), el
 * formato que admiten los bancos españoles (norma 19.14 XML). Un bloque
 * PmtInf por tipo de secuencia (FRST / RCUR).
 */
class DirectDebitXml
{
    private const NS = 'urn:iso:std:iso:20022:tech:xsd:pain.008.001.02';

    private DOMDocument $doc;

    public function build(Association $association, Remesa $remesa): string
    {
        $this->doc = new DOMDocument('1.0', 'UTF-8');
        $this->doc->formatOutput = true;

        $receipts = $remesa->recibos->where('estado', '!=', 'devuelto')->values();
        $document = $this->doc->createElementNS(self::NS, 'Document');
        $this->doc->appendChild($document);
        $root = $this->add($document, 'CstmrDrctDbtInitn');

        $creditorName = Sepa::text($association->name, 70);
        $creditorId = Sepa::normalizeIban($association->sepa_creditor_id);

        $header = $this->add($root, 'GrpHdr');
        $this->add($header, 'MsgId', $remesa->msg_id);
        $this->add($header, 'CreDtTm', now()->format('Y-m-d\TH:i:s'));
        $this->add($header, 'NbOfTxs', (string) $receipts->count());
        $this->add($header, 'CtrlSum', $this->amount($receipts->sum('importe')));
        $party = $this->add($header, 'InitgPty');
        $this->add($party, 'Nm', $creditorName);
        $this->add($this->add($this->add($this->add($party, 'Id'), 'OrgId'), 'Othr'), 'Id', $creditorId);

        foreach ($receipts->groupBy('secuencia') as $sequence => $group) {
            $info = $this->add($root, 'PmtInf');
            $this->add($info, 'PmtInfId', Sepa::text("{$remesa->msg_id}-{$sequence}", 35));
            $this->add($info, 'PmtMtd', 'DD');
            $this->add($info, 'BtchBookg', 'true');
            $this->add($info, 'NbOfTxs', (string) $group->count());
            $this->add($info, 'CtrlSum', $this->amount($group->sum('importe')));
            $type = $this->add($info, 'PmtTpInf');
            $this->add($this->add($type, 'SvcLvl'), 'Cd', 'SEPA');
            $this->add($this->add($type, 'LclInstrm'), 'Cd', 'CORE');
            $this->add($type, 'SeqTp', $sequence);
            $this->add($info, 'ReqdColltnDt', $remesa->fecha_cobro->format('Y-m-d'));
            $this->add($this->add($info, 'Cdtr'), 'Nm', $creditorName);
            $this->add($this->add($this->add($info, 'CdtrAcct'), 'Id'), 'IBAN', Sepa::normalizeIban($association->sepa_iban));
            $this->agent($this->add($info, 'CdtrAgt'), $association->sepa_bic);
            $this->add($info, 'ChrgBr', 'SLEV');
            $scheme = $this->add($this->add($this->add($info, 'CdtrSchmeId'), 'Id'), 'PrvtId');
            $other = $this->add($scheme, 'Othr');
            $this->add($other, 'Id', $creditorId);
            $this->add($this->add($other, 'SchmeNm'), 'Prtry', 'SEPA');

            foreach ($group as $receipt) {
                $this->transaction($info, $receipt, $remesa);
            }
        }

        return $this->doc->saveXML();
    }

    private function transaction(DOMElement $info, RemesaRecibo $receipt, Remesa $remesa): void
    {
        $tx = $this->add($info, 'DrctDbtTxInf');
        $this->add($this->add($tx, 'PmtId'), 'EndToEndId', $receipt->end_to_end_id);
        $this->add($tx, 'InstdAmt', $this->amount($receipt->importe))->setAttribute('Ccy', 'EUR');
        $mandate = $this->add($this->add($tx, 'DrctDbtTx'), 'MndtRltdInf');
        $this->add($mandate, 'MndtId', Sepa::text($receipt->mandato_ref, 35));
        $this->add($mandate, 'DtOfSgntr', $receipt->mandato_fecha->format('Y-m-d'));
        $this->agent($this->add($tx, 'DbtrAgt'), $receipt->bic);
        $this->add($this->add($tx, 'Dbtr'), 'Nm', Sepa::text($receipt->nombre, 70));
        $this->add($this->add($this->add($tx, 'DbtrAcct'), 'Id'), 'IBAN', Sepa::normalizeIban($receipt->iban));
        $this->add($this->add($tx, 'RmtInf'), 'Ustrd', Sepa::text($remesa->concepto, 140));
    }

    /** Entidad: con BIC si se conoce; si no, NOTPROVIDED (permitido en SEPA). */
    private function agent(DOMElement $parent, ?string $bic): void
    {
        $institution = $this->add($parent, 'FinInstnId');

        if ($bic && Sepa::isValidBic($bic)) {
            $this->add($institution, 'BIC', strtoupper($bic));
        } else {
            $this->add($this->add($institution, 'Othr'), 'Id', 'NOTPROVIDED');
        }
    }

    private function add(DOMElement $parent, string $name, ?string $value = null): DOMElement
    {
        $element = $this->doc->createElementNS(self::NS, $name);
        if ($value !== null) {
            $element->appendChild($this->doc->createTextNode($value));
        }
        $parent->appendChild($element);

        return $element;
    }

    private function amount(float|string $value): string
    {
        return number_format((float) $value, 2, '.', '');
    }
}
