import type {ReactNode} from 'react';
import {Datumsfeld} from '@/components/Datumsfeld';

interface SpielzeileProps {
    iso?: string;
    uhrzeit?: string;
    heim?: string;
    gast?: string;
    /** Instead of the pairing, for tournaments */
    titel?: string;
    /** Role, class, team type */
    info: string;
    ort?: ReactNode;
    /** Further lines below the venue */
    children?: ReactNode;
}

/**
 * Date and pairing of a match, the same everywhere a fixture is listed.
 *
 * Every text takes exactly its line, whatever it says: on phones one line per
 * team, from there on the pairing on a single one. Long names are cut off
 * instead of wrapping, so that all rows of a list are equally high - the full
 * text is in the tooltip and in the details.
 */
export function Spielzeile({iso, uhrzeit, heim, gast, titel, info, ort, children}: SpielzeileProps) {
    const paarung = heim && gast;
    return (
        <>
            <Datumsfeld iso={iso} uhrzeit={uhrzeit}/>
            <div className="min-w-0 flex-1 text-sm">
                <h3
                    title={paarung ? `${heim} – ${gast}` : titel}
                    className="min-h-[2lh] content-center text-base leading-snug font-semibold sm:min-h-0 sm:truncate"
                >
                    {paarung ? (
                        <>
                            <span className="block truncate sm:inline">{heim}</span>{' '}
                            <span className="sr-only sm:not-sr-only">–</span>{' '}
                            <span className="block truncate sm:inline">{gast}</span>
                        </>
                    ) : titel}
                </h3>
                <p className="mt-0.5 truncate text-muted-foreground" title={info}>{info || '–'}</p>
                <p className="truncate text-muted-foreground">{ort || 'Spielstätte offen'}</p>
                {children}
            </div>
        </>
    );
}
