import {Abschnitt} from '@/components/Abschnitt';
import {formatDatum} from '@/lib/datum';
import {formatSchnitt, inPunkten, saisonSchnitte, type Beobachtung} from '@/lib/beobachtungen';
import {cn} from '@/lib/utils';

/** More seasons would leave too little room for each on a phone */
const MAX_SAISONS = 5;

/** Share of the season that has passed on a day, 1 July = 0 */
function anteil(datum: string): number {
    const [jahr, monat, tag] = datum.split('-').map(Number);
    if (!jahr || !monat || !tag) return 0.5;
    const start = Date.UTC(monat >= 7 ? jahr : jahr - 1, 6, 1);
    return Math.min(1, Math.max(0, (Date.UTC(jahr, monat - 1, tag) - start) / (365 * 86_400_000)));
}

/** Round limits around the grades, and the lines in between */
function skala(noten: number[]): {min: number; max: number; linien: number[]} {
    const spanne = Math.max(...noten) - Math.min(...noten);
    const schritt = spanne > 12 ? 5 : 2;
    const min = Math.floor((Math.min(...noten) - 0.5) / schritt) * schritt;
    const max = Math.ceil((Math.max(...noten) + 0.5) / schritt) * schritt;
    return {min, max, linien: Array.from({length: (max - min) / schritt + 1}, (_, i) => min + i * schritt)};
}

/**
 * Every grade of the last seasons as a dot, with the average of each season.
 * One picture per role: a referee is graded around 240, an assistant around 60.
 */
export function Notenverlauf({titel, beobachtungen, gewaehlt}: {
    titel: string; beobachtungen: Beobachtung[]; gewaehlt: string | null;
}) {
    const punkte = beobachtungen.filter(inPunkten);
    const saisons = saisonSchnitte(punkte).slice(-MAX_SAISONS);
    const gezeigt = punkte.filter((b) => saisons.some((s) => s.saison === b.saison));
    if (saisons.length < 2) return null;

    const {min, max, linien} = skala(gezeigt.map((b) => b.note));
    const hoehe = (note: number) => `${((max - note) / (max - min)) * 100}%`;
    const breite = 100 / saisons.length;

    return (
        <Abschnitt titel={titel} zusatz="Punkte: einzelne Noten, Linie: Schnitt der Saison">
            <figure className="pl-9">
                <div className="relative h-52">
                    {linien.map((wert) => (
                        <div key={wert} className="absolute inset-x-0 border-t" style={{top: hoehe(wert)}}>
                            <span className="absolute -left-9 w-7 -translate-y-1/2 text-right text-xs text-muted-foreground tabular-nums">{wert}</span>
                        </div>
                    ))}
                    {saisons.map((s, i) => (
                        <div
                            key={s.saison}
                            className={cn('absolute z-10 h-0.5 rounded-full', s.saison === gewaehlt ? 'bg-foreground' : 'bg-foreground/45')}
                            style={{left: `${(i + 0.08) * breite}%`, width: `${0.84 * breite}%`, top: `calc(${hoehe(s.schnitt)} - 1px)`}}
                        />
                    ))}
                    {gezeigt.map((b) => {
                        const i = saisons.findIndex((s) => s.saison === b.saison);
                        const x = (i + 0.08 + anteil(b.datum) * 0.84) * breite;
                        return (
                            <span
                                key={b.id}
                                className="group/note absolute z-20 grid size-6 -translate-1/2 place-items-center hover:z-30"
                                style={{left: `${x}%`, top: hoehe(b.note)}}
                            >
                                <span className={cn('size-2.5 rounded-full ring-2 ring-card transition-transform group-hover/note:scale-150',
                                    b.saison === gewaehlt ? 'bg-primary' : 'bg-[color-mix(in_oklab,var(--primary)_45%,var(--card))]')}
                                />
                                <span className={cn(
                                    'pointer-events-none absolute bottom-full hidden w-max max-w-56 rounded-md border bg-popover px-3 py-2 text-xs shadow-lg group-hover/note:block',
                                    x > 60 ? 'right-0' : x < 40 ? 'left-0' : 'left-1/2 -translate-x-1/2',
                                )}>
                                    <span className="block text-base font-semibold tabular-nums">{b.note_text || b.note}</span>
                                    <span className="block">{b.heim} – {b.gast}</span>
                                    <span className="block text-muted-foreground">{formatDatum(b.datum)} · {b.staffel}</span>
                                </span>
                            </span>
                        );
                    })}
                </div>
                <figcaption className="mt-3 flex text-center text-sm">
                    {saisons.map((s) => (
                        <span key={s.saison} className="flex-1">
                            <span className={cn('block', s.saison === gewaehlt ? 'font-semibold' : 'text-muted-foreground')}>{s.saison}</span>
                            <span className="block font-semibold tabular-nums">{formatSchnitt(s.schnitt)}</span>
                        </span>
                    ))}
                </figcaption>
            </figure>
        </Abschnitt>
    );
}
