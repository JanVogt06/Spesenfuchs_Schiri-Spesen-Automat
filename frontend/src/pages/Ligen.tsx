import {useState, useEffect} from 'react';
import {Meldung, Laden, Leer} from '@/components/Meldung';
import {fehlertext} from '@/lib/fehler';
import {kopfzeile} from '@/components/tabelle';
import {Auswahl} from '@/components/Auswahl';
import {AppShell} from '@/components/layout/AppShell';
import {getLigen, tordifferenz, type LigenAntwort, type Staffel} from '@/lib/ligen';

function abgeglichen(zeitpunkt: string | null): string {
    if (!zeitpunkt) return '';
    const datum = new Date(zeitpunkt);
    if (Number.isNaN(datum.getTime())) return '';
    return datum.toLocaleString('de-DE', {dateStyle: 'medium', timeStyle: 'short'});
}

function Tabelle({staffel}: {staffel: Staffel}) {
    if (staffel.tabelle.length === 0) {
        return (
            <p className="flaeche px-5 py-6 text-sm">
                Für diese Staffel liegt noch keine Tabelle vor.
            </p>
        );
    }

    return (
        <div className="flaeche overflow-x-auto">
            <table className="w-full text-sm">
                <thead>
                    <tr className={kopfzeile}>
                        <th className="w-10 px-3 py-2 text-right">#</th>
                        <th className="px-3 py-2 text-left">Mannschaft</th>
                        <th className="w-12 px-2 py-2 text-right">Sp</th>
                        <th className="hidden w-10 px-2 py-2 text-right sm:table-cell">S</th>
                        <th className="hidden w-10 px-2 py-2 text-right sm:table-cell">U</th>
                        <th className="hidden w-10 px-2 py-2 text-right sm:table-cell">N</th>
                        <th className="w-16 px-2 py-2 text-right">Tore</th>
                        <th className="hidden w-12 px-2 py-2 text-right sm:table-cell">Diff</th>
                        <th className="w-12 py-2 pr-4 pl-2 text-right sm:w-16 sm:pr-5">Pkt</th>
                    </tr>
                </thead>
                <tbody>
                    {staffel.tabelle.map((platz) => (
                        <tr key={platz.team_id} className="border-b last:border-0">
                            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                                {platz.platz}
                            </td>
                            <td className="px-3 py-2 font-semibold">{platz.mannschaft}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{platz.spiele}</td>
                            <td className="hidden px-2 py-2 text-right tabular-nums sm:table-cell">{platz.siege}</td>
                            <td className="hidden px-2 py-2 text-right tabular-nums sm:table-cell">{platz.unentschieden}</td>
                            <td className="hidden px-2 py-2 text-right tabular-nums sm:table-cell">{platz.niederlagen}</td>
                            <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                                {platz.tore}:{platz.gegentore}
                            </td>
                            <td className="hidden px-2 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">
                                {tordifferenz(platz)}
                            </td>
                            <td className="py-2 pr-4 pl-2 text-right font-semibold tabular-nums sm:pr-5">{platz.punkte}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function LigenPage() {
    const [daten, setDaten] = useState<LigenAntwort | null>(null);
    const [gewaehlt, setGewaehlt] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [ladeFehler, setLadeFehler] = useState('');

    useEffect(() => {
        getLigen()
            .then((antwort) => {
                setDaten(antwort);
                setGewaehlt(antwort.staffeln.length > 0 ? antwort.staffeln[0].staffel_id : null);
            })
            .catch((err: unknown) => setLadeFehler(fehlertext(err, 'Die Ligatabellen konnten nicht geladen werden.')))
            .finally(() => setIsLoading(false));
    }, []);

    const staffel = daten?.staffeln.find((eintrag) => eintrag.staffel_id === gewaehlt) ?? null;

    return (
        <AppShell
            titel="Ligen"
            beschreibung={(
                <>
                    Grundlage der Spesen bei Pokal- und Freundschaftsspielen im Herrenbereich.
                    {daten?.bestand.aktualisiert_at && (
                        <> Zuletzt abgeglichen am {abgeglichen(daten.bestand.aktualisiert_at)}.</>
                    )}
                </>
            )}
        >
            {ladeFehler && (
                <Meldung art="fehler" className="mb-6">{ladeFehler}</Meldung>
            )}

            {isLoading ? (
                <Laden>Lade Ligatabellen...</Laden>
            ) : !daten || daten.staffeln.length === 0 ? (
                <Leer titel="Noch keine Ligatabellen">
                    Sie werden in der Nacht von FUSSBALL.DE geholt. Als Ausgangspunkt dienen
                    eigene Ansetzungen aus Verbandsliga und Landesklasse – ohne solche bleiben
                    die Tabellen leer.
                </Leer>
            ) : (
                <div className="space-y-4">
                    <Auswahl
                        label="Staffel"
                        eintraege={daten.staffeln.map((s) => ({wert: s.staffel_id, label: s.anzeigename, anzahl: s.mannschaften}))}
                        gewaehlt={gewaehlt}
                        onWaehlen={setGewaehlt}
                    />

                    {staffel && <Tabelle staffel={staffel}/>}
                </div>
            )}
        </AppShell>
    );
}
