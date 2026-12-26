import {Abschnitt, Feld} from '@/components/Abschnitt';
import {kopfzeile, summenzeile} from '@/components/tabelle';
import type {SaisonEinsatz, SaisonLehrgaenge} from '@/lib/saison';

interface SaisonBilanzProps {
    einsaetze: SaisonEinsatz[];
    lehrgaenge: SaisonLehrgaenge | null;
}

const LEHRGANG_NAMEN: Record<keyof Omit<SaisonLehrgaenge, 'scraped_at'>, string> = {
    lehrabend: 'Lehrabend',
    lehrabend_online: 'Lehrabend (online)',
    leistungspruefung: 'Leistungsprüfung',
};

/** DFBnet writes "-" for "nothing recorded" - that stays as it is */
function wert(text: string): string {
    return text && text.trim() ? text : '–';
}

export function SaisonBilanz({einsaetze, lehrgaenge}: SaisonBilanzProps) {
    const zeilen = einsaetze.filter((e) => e.rolle !== 'Summe');
    const summe = einsaetze.find((e) => e.rolle === 'Summe');

    return (
        <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
            <Abschnitt titel="Anrechenbare Einsätze" randlos>
                {zeilen.length === 0 ? (
                    <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">
                        Für diese Saison ist keine Einsatzbilanz gespeichert.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className={kopfzeile}>
                                    <th className="px-4 py-2 text-left sm:px-5">Rolle</th>
                                    <th className="px-2 py-2 text-right sm:px-3">Geleitet</th>
                                    <th className="px-2 py-2 text-right sm:px-3">
                                        {/* On phones the full column names do not fit side by side */}
                                        <abbr title="Zurückgegeben" className="no-underline sm:hidden">Zurück</abbr>
                                        <span className="hidden sm:inline">Zurückgegeben</span>
                                    </th>
                                    <th className="px-4 py-2 text-right sm:px-5">
                                        <abbr title="Nicht angetreten" className="no-underline sm:hidden">Nicht ang.</abbr>
                                        <span className="hidden sm:inline">Nicht angetreten</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {zeilen.map((zeile) => (
                                    <tr key={zeile.rolle} className="border-b last:border-0">
                                        <td className="px-4 py-2 sm:px-5">{zeile.rolle}</td>
                                        <td className="px-2 py-2 text-right font-mono sm:px-3">{wert(zeile.geleitet)}</td>
                                        <td className="px-2 py-2 text-right font-mono sm:px-3">{wert(zeile.zurueckgegeben)}</td>
                                        <td className="px-4 py-2 text-right font-mono sm:px-5">{wert(zeile.nicht_angetreten)}</td>
                                    </tr>
                                ))}
                                {summe && (
                                    <tr className={summenzeile}>
                                        <td className="px-4 py-2 sm:px-5">Summe</td>
                                        <td className="px-2 py-2 text-right font-mono sm:px-3">{wert(summe.geleitet)}</td>
                                        <td className="px-2 py-2 text-right font-mono sm:px-3">{wert(summe.zurueckgegeben)}</td>
                                        <td className="px-4 py-2 text-right font-mono sm:px-5">{wert(summe.nicht_angetreten)}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </Abschnitt>

            <Abschnitt titel="Lehrabende und Prüfungen">
                {lehrgaenge ? (
                    (Object.keys(LEHRGANG_NAMEN) as (keyof typeof LEHRGANG_NAMEN)[]).map((feld) => (
                        <Feld key={feld} label={LEHRGANG_NAMEN[feld]} zahl>{wert(lehrgaenge[feld])}</Feld>
                    ))
                ) : (
                    <p className="text-sm text-muted-foreground">Für diese Saison ist nichts gespeichert.</p>
                )}
            </Abschnitt>
        </div>
    );
}
