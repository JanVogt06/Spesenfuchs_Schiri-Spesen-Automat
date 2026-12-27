import {ChevronDown} from 'lucide-react';
import {Abschnitt} from '@/components/Abschnitt';
import {kopfzeile} from '@/components/tabelle';
import {formatDatum} from '@/lib/datum';
import {
    formatSchnitt,
    nachStaffel,
    ROLLEN_GRUPPEN,
    ROLLEN_NAMEN,
    schnitte,
    type Beobachtung,
} from '@/lib/beobachtungen';

interface BeobachtungsKarteProps {
    titel: string;
    untertitel: string;
    beobachtungen: Beobachtung[];
    /** false: the season has not yet been fetched for this source */
    gelesen: boolean;
    /** Additional averages per league (men only) */
    mitSpielklassen?: boolean;
}

function anzahlText(n: number): string {
    return `${n} ${n === 1 ? 'Beobachtung' : 'Beobachtungen'}`;
}

/** The averages per league - only useful if there is more than one */
function Spielklassen({beobachtungen}: {beobachtungen: Beobachtung[]}) {
    const staffeln = nachStaffel(beobachtungen).map((g) => ({...g, schnitte: schnitte(g.beobachtungen)}));
    const gruppen = ROLLEN_GRUPPEN.filter(({gruppe}) =>
        staffeln.some((s) => s.schnitte.some((x) => x.gruppe === gruppe))
    );

    return (
        <div className="overflow-x-auto border-t">
            <table className="w-full text-sm">
                <thead>
                    <tr className={kopfzeile}>
                        <th className="px-4 py-2 text-left sm:px-5">Spielklasse</th>
                        {gruppen.map(({gruppe, label}) => (
                            <th key={gruppe} className="px-3 py-2 text-right last:pr-4 sm:last:pr-5">{label}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {staffeln.map((s) => (
                        <tr key={s.staffel} className="border-b last:border-0">
                            <td className="px-4 py-2 sm:px-5">{s.staffel}</td>
                            {gruppen.map(({gruppe}) => {
                                const x = s.schnitte.find((y) => y.gruppe === gruppe);
                                return (
                                    <td key={gruppe} className="px-3 py-2 text-right last:pr-4 sm:last:pr-5 whitespace-nowrap">
                                        {x ? (
                                            <>
                                                <span className="font-mono">{formatSchnitt(x.schnitt)}</span>
                                                <span className="ml-1 text-xs text-muted-foreground">({x.anzahl})</span>
                                            </>
                                        ) : (
                                            <span className="text-muted-foreground">–</span>
                                        )}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Einzelliste({beobachtungen}: {beobachtungen: Beobachtung[]}) {
    return (
        <details className="group border-t">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold select-none sm:px-5 [&::-webkit-details-marker]:hidden">
                Einzelne Beobachtungen
                <span className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
                    {beobachtungen.length}
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180"/>
                </span>
            </summary>

            {/* Wide view: table */}
            <div className="hidden overflow-x-auto border-t lg:block">
                <table className="w-full text-sm">
                    <thead>
                        <tr className={kopfzeile}>
                            <th className="px-4 py-2 text-left sm:px-5">Datum</th>
                            <th className="px-4 py-2 text-left sm:px-5">Spielklasse</th>
                            <th className="px-4 py-2 text-left sm:px-5">Spiel</th>
                            <th className="px-3 py-2 text-center">Erg.</th>
                            <th className="px-4 py-2 text-left sm:px-5">Rolle</th>
                            <th className="px-4 py-2 text-left sm:px-5">Beobachter</th>
                            <th className="py-2 pr-4 pl-3 text-right sm:pr-5">Note</th>
                        </tr>
                    </thead>
                    <tbody>
                        {beobachtungen.map((b) => (
                            <tr key={b.id} className="border-b last:border-0 align-top">
                                <td className="px-4 py-2 whitespace-nowrap sm:px-5">
                                    {formatDatum(b.datum)}
                                    {b.uhrzeit && <span className="block text-xs text-muted-foreground">{b.uhrzeit}</span>}
                                </td>
                                <td className="px-4 py-2 sm:px-5">{b.staffel}</td>
                                <td className="px-4 py-2 sm:px-5">{b.heim} – {b.gast}</td>
                                <td className="px-3 py-2 text-center font-mono whitespace-nowrap">{b.ergebnis}</td>
                                <td className="px-4 py-2 whitespace-nowrap sm:px-5">{ROLLEN_NAMEN[b.rolle] ?? b.rolle}</td>
                                <td className="px-4 py-2 sm:px-5">{b.beobachter}</td>
                                <td className="py-2 pr-4 pl-3 text-right font-mono sm:pr-5">{b.note_text || b.note}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Narrow view: list */}
            <ul className="border-t lg:hidden">
                {beobachtungen.map((b) => (
                    <li key={b.id} className="flex items-start justify-between gap-3 border-b px-4 py-3 text-sm last:border-b-0">
                        <div className="min-w-0">
                            <p className="font-semibold break-words">{b.heim} – {b.gast}</p>
                            <p className="text-muted-foreground">
                                {[formatDatum(b.datum), b.staffel, b.ergebnis].filter(Boolean).join(' · ')}
                            </p>
                            <p className="text-muted-foreground">
                                {ROLLEN_NAMEN[b.rolle] ?? b.rolle}{b.beobachter && `, beobachtet von ${b.beobachter}`}
                            </p>
                        </div>
                        <span className="shrink-0 text-lg leading-snug font-semibold tabular-nums">
                            {b.note_text || b.note}
                        </span>
                    </li>
                ))}
            </ul>
        </details>
    );
}

export function BeobachtungsKarte({titel, untertitel, beobachtungen, gelesen, mitSpielklassen}: BeobachtungsKarteProps) {
    const werte = schnitte(beobachtungen);
    const mehrereKlassen = mitSpielklassen && nachStaffel(beobachtungen).length > 1;

    return (
        <Abschnitt
            titel={titel}
            zusatz={untertitel}
            rechts={beobachtungen.length > 0 && anzahlText(beobachtungen.length)}
            randlos
        >
            {beobachtungen.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground sm:p-5">
                    {gelesen
                        ? 'Keine Beobachtung in dieser Saison.'
                        : 'Diese Saison ist noch nicht abgerufen. Sie wird beim nächsten Abruf aus DFBnet mitgeladen.'}
                </p>
            ) : (
                <>
                    <dl className="flex flex-wrap gap-x-10 gap-y-4 p-4 sm:p-5">
                        {werte.map((x) => (
                            <div key={x.gruppe}>
                                <dt className="text-sm font-medium">{x.label}</dt>
                                <dd className="mt-1.5 font-display text-5xl leading-none font-extrabold tabular-nums">
                                    {formatSchnitt(x.schnitt)}
                                </dd>
                                <dd className="mt-1.5 text-sm text-muted-foreground">
                                    {x.anzahl === 1 ? 'eine Beobachtung' : `Schnitt aus ${x.anzahl}`}
                                </dd>
                            </div>
                        ))}
                    </dl>

                    {mehrereKlassen && <Spielklassen beobachtungen={beobachtungen}/>}

                    <Einzelliste beobachtungen={beobachtungen}/>
                </>
            )}
        </Abschnitt>
    );
}
