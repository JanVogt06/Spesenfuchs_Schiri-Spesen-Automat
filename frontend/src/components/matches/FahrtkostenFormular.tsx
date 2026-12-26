import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {FahrtVorschlaege} from '@/components/matches/FahrtVorschlaege';
import {parseGermanNumber, type Fahrtkosten} from '@/hooks/useFahrtkosten';
import {formatEuro} from '@/lib/spielberichte';

const EURO_JE_KM = 0.3;

/** What the user fills in themselves stands there in pen blue */
const eingabeClass = 'tabular-nums';

export function FahrtkostenFormular({matchId, fahrtkosten}: {matchId: number; fahrtkosten: Fahrtkosten}) {
    const {rollen, eingaben, setze, uebernehmeKilometer, speichern, speichert, meldung, fehler} = fahrtkosten;

    // A person counts as recorded as soon as km or ÖVM is entered (even 0)
    const erfasst = rollen.map(({rolle}) =>
        eingaben[`${rolle}_km`].trim() !== '' || eingaben[`${rolle}_oevm`].trim() !== '');
    const teilweiseErfasst = erfasst.some(Boolean) && !erfasst.every(Boolean);

    return (
        <form
            className="space-y-4"
            onSubmit={(e) => {
                e.preventDefault();
                speichern();
            }}
        >
            <FahrtVorschlaege matchId={matchId} onUebernehmen={uebernehmeKilometer}/>

            <div className="grid grid-cols-[3.25rem_1fr_1fr] gap-x-3 gap-y-2">
                <span/>
                <span className="text-sm text-muted-foreground">Kilometer</span>
                <span className="text-sm text-muted-foreground">Bus und Bahn (€)</span>
                {rollen.map(({rolle, label}) => {
                    const km = parseGermanNumber(eingaben[`${rolle}_km`]);
                    return (
                        <div key={rolle} className="contents">
                            <span className="pt-2.5 text-sm font-semibold">{label}</span>
                            <div>
                                <Input
                                    value={eingaben[`${rolle}_km`]}
                                    onChange={(e) => setze(`${rolle}_km`, e.target.value)}
                                    placeholder="z.B. 42"
                                    aria-label={`Kilometer ${label}`}
                                    inputMode="decimal"
                                    className={eingabeClass}
                                />
                                {typeof km === 'number' && (
                                    <p className="mt-1 text-sm text-muted-foreground tabular-nums">= {formatEuro(km * EURO_JE_KM)}</p>
                                )}
                            </div>
                            <Input
                                value={eingaben[`${rolle}_oevm`]}
                                onChange={(e) => setze(`${rolle}_oevm`, e.target.value)}
                                placeholder="z.B. 7,50"
                                aria-label={`Öffentliche Verkehrsmittel ${label} in Euro`}
                                inputMode="decimal"
                                className={eingabeClass}
                            />
                        </div>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button type="submit" disabled={speichert}>{speichert ? 'Speichert...' : 'Speichern'}</Button>
                <p role="status" className="text-sm font-semibold text-success empty:hidden">{meldung}</p>
                {fehler && <p role="alert" className="text-sm font-semibold text-destructive">{fehler}</p>}
            </div>

            <p className="text-sm text-muted-foreground">
                {teilweiseErfasst && (
                    <strong className="text-foreground">Noch nicht für alle eingetragen. </strong>
                )}
                0,30 € je Kilometer. Die Gesamtsumme steht erst im Dokument, wenn für jede angesetzte Person
                etwas eingetragen ist – ohne Kosten eine 0.
            </p>
        </form>
    );
}
