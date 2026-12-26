import {useState, useEffect} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Meldung} from '@/components/Meldung';
import {fehlertext} from '@/lib/fehler';
import {AppShell} from '@/components/layout/AppShell';
import {getBugReportStatus, sendeBugReport, type BugReportStatus} from '@/lib/bugreport';
import {Loader2, Send} from 'lucide-react';

const BEREICHE = ['Übersicht', 'Spiele', 'Saison', 'Statistik', 'Beobachtungen', 'Ligen', 'Stammdaten', 'Einstellungen', 'Sonstiges'];

export function BugReportPage() {
    const [status, setStatus] = useState<BugReportStatus | null>(null);
    const [titel, setTitel] = useState('');
    const [bereich, setBereich] = useState('');
    const [beschreibung, setBeschreibung] = useState('');
    const [schritte, setSchritte] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [fehler, setFehler] = useState('');
    const [gesendet, setGesendet] = useState(false);

    useEffect(() => {
        getBugReportStatus()
            .then(setStatus)
            .catch(() => setStatus({verfuegbar: false, empfaenger: ''}));
    }, []);

    const absendbar = titel.trim().length > 0 && beschreibung.trim().length > 0 && !isSending;

    async function absenden(event: React.FormEvent) {
        event.preventDefault();
        if (!absendbar) return;

        setIsSending(true);
        setFehler('');

        try {
            await sendeBugReport({titel, beschreibung, bereich, schritte});
            setGesendet(true);
            setTitel('');
            setBereich('');
            setBeschreibung('');
            setSchritte('');
        } catch (err: unknown) {
            setFehler(fehlertext(err, 'Der Fehlerbericht konnte nicht gesendet werden.'));
        } finally {
            setIsSending(false);
        }
    }

    return (
        <AppShell
            titel="Fehler melden"
            beschreibung={(
                <>
                    Etwas stimmt nicht? Dieser Bericht geht direkt an die Entwicklung
                    {status?.empfaenger ? ` (${status.empfaenger})` : ''}. Die eigene
                    Mailadresse wird als Absender mitgeschickt, damit eine Rückfrage möglich ist.
                </>
            )}
        >
            <div className="w-full max-w-2xl space-y-6">
                {status && !status.verfuegbar && (
                    <Meldung art="fehler">
                            Auf diesem Server ist kein Postausgang eingerichtet, Berichte können
                            deshalb nicht versendet werden. Nötig sind SMTP_HOST, SMTP_USER und
                            SMTP_PASSWORD in <code className="font-mono">data/.env</code>.
                        </Meldung>
                )}

                <form onSubmit={absenden} className="flaeche space-y-5 p-4 sm:p-6">
                    <div className="space-y-2">
                        <Label htmlFor="titel">Worum geht es? *</Label>
                        <Input
                            id="titel"
                            value={titel}
                            onChange={(e) => setTitel(e.target.value)}
                            onFocus={() => setGesendet(false)}
                            placeholder="Kurz in einem Satz"
                            maxLength={150}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="bereich">Wo in der Anwendung?</Label>
                        <select
                            id="bereich"
                            value={bereich}
                            onChange={(e) => setBereich(e.target.value)}
                            className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-1 text-base"
                        >
                            <option value="">Keine Angabe</option>
                            {BEREICHE.map((eintrag) => (
                                <option key={eintrag} value={eintrag}>{eintrag}</option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="beschreibung">Was ist passiert? *</Label>
                        <textarea
                            id="beschreibung"
                            value={beschreibung}
                            onChange={(e) => setBeschreibung(e.target.value)}
                            onFocus={() => setGesendet(false)}
                            rows={5}
                            maxLength={5000}
                            required
                            placeholder="Was war zu sehen, und was wäre zu erwarten gewesen?"
                            className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-base"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="schritte">Wie lässt es sich nachstellen?</Label>
                        <textarea
                            id="schritte"
                            value={schritte}
                            onChange={(e) => setSchritte(e.target.value)}
                            rows={4}
                            maxLength={5000}
                            placeholder="Betroffenes Spiel, angeklickte Schaltflächen, Reihenfolge …"
                            className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-base"
                        />
                    </div>

                    {/* Feedback belongs right at the button. When it sat above
                        the form, it appeared outside the viewport after submitting -
                        and sending can take over twenty seconds before a
                        timeout kicks in. */}
                    {fehler && (
                        <Meldung art="fehler">{fehler}</Meldung>
                    )}

                    {gesendet && (
                        <Meldung art="erfolg">
                                Danke – der Bericht ist unterwegs. Für einen weiteren einfach das
                                Formular erneut ausfüllen.
                            </Meldung>
                    )}

                    <div className="flex items-center gap-3">
                        <Button type="submit" disabled={!absendbar || (status ? !status.verfuegbar : false)}>
                            {isSending ? <Loader2 className="size-4 animate-spin"/> : <Send className="size-4"/>}
                            Bericht senden
                        </Button>
                        <span className="text-sm text-muted-foreground">
                            {isSending
                                ? 'Wird gesendet – das kann bis zu 20 Sekunden dauern'
                                : 'Felder mit * sind nötig'}
                        </span>
                    </div>
                </form>
            </div>
        </AppShell>
    );
}
