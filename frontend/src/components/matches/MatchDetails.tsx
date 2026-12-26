import type {ReactNode} from 'react';
import {Feld, Zwischentitel} from '@/components/Abschnitt';
import {FahrtkostenFormular} from '@/components/matches/FahrtkostenFormular';
import {MatchMap} from '@/components/matches/MatchMap';
import type {Fahrtkosten} from '@/hooks/useFahrtkosten';
import type {MatchData} from '@/lib/matches';
import {formatEuro} from '@/lib/spielberichte';

const FELDNAMEN: Record<string, string> = {
    spielklasse: 'Spielklasse',
    staffel: 'Staffel',
    mannschaftsart: 'Mannschaftsart',
    spieltag: 'Spieltag',
    rolle: 'Rolle',
    name: 'Name',
    telefon: 'Telefon',
    email: 'E-Mail',
    strasse: 'Straße',
    plz_ort: 'PLZ/Ort',
    adresse: 'Adresse',
    platz_typ: 'Platzart',
};

// Order of the match fields; whatever else DFBnet delivers follows behind
const SPIEL_ZUERST = ['spielklasse', 'staffel', 'mannschaftsart', 'spieltag'];
// Already in the title line of the card
const SPIEL_OHNE = ['heim_team', 'gast_team', 'anpfiff'];

function feldname(key: string): string {
    return FELDNAMEN[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
}

function Teil({titel, children}: {titel: string; children: ReactNode}) {
    return (
        <section>
            <Zwischentitel>{titel}</Zwischentitel>
            {children}
        </section>
    );
}

/** Colleagues' phone and e-mail to tap - on a phone this calls directly */
function Wert({feld, wert}: {feld: string; wert: string}) {
    const href = feld === 'telefon' ? `tel:${wert.replace(/[^\d+]/g, '')}`
        : feld === 'email' ? `mailto:${wert}` : null;
    if (!href) return wert;
    return <a href={href} className="font-semibold text-primary underline-offset-2 hover:underline">{wert}</a>;
}

function Felder({eintraege}: {eintraege: [string, unknown][]}) {
    return eintraege.map(([key, wert]) => (
        <Feld key={key} label={feldname(key)}><Wert feld={key} wert={String(wert)}/></Feld>
    ));
}

/** The unfolded part of a match card */
export function MatchDetails({match, fahrtkosten}: {match: MatchData; fahrtkosten: Fahrtkosten}) {
    const rang = (key: string) => {
        const stelle = SPIEL_ZUERST.indexOf(key);
        return stelle === -1 ? SPIEL_ZUERST.length : stelle;
    };
    const spielfelder = Object.entries(match.spiel_info ?? {})
        .filter(([key, wert]) => wert && !SPIEL_OHNE.includes(key) && !key.startsWith('_'))
        .sort(([a], [b]) => rang(a) - rang(b));
    const staette = Object.entries(match.spielstaette ?? {}).filter(([, wert]) => wert);
    const gespann = match.schiedsrichter ?? [];
    const spesen = match._spesen;
    const bericht = match._spielbericht;

    return (
        <div className="grid gap-x-10 gap-y-7 border-t p-4 sm:p-5 lg:grid-cols-[1.15fr_1fr]">
            <div className="space-y-7">
                <Teil titel="Fahrtkosten">
                    <FahrtkostenFormular matchId={match._id} fahrtkosten={fahrtkosten}/>
                </Teil>
                {/* The map swallows its clicks: dragging it must not select the
                    match for the bulk download. The card only exempts controls,
                    and Leaflet reacts to areas. */}
                <div onClick={(e) => e.stopPropagation()}>
                    <Teil titel="Anfahrt"><MatchMap matchId={match._id}/></Teil>
                </div>
            </div>

            <div className="space-y-7">
                {(spesen?.sr_formatted || spesen?.hinweis) && (
                    <Teil titel="Spesen nach TFV-Spesenordnung">
                        {spesen.sr_formatted ? (
                            <>
                                <Feld label="SR" zahl>{spesen.sr_formatted}</Feld>
                                {spesen.sra_formatted && (spesen.sra_count ?? 0) > 0 && (
                                    <Feld label="SRA" zahl>{spesen.sra_formatted}</Feld>
                                )}
                            </>
                        ) : <p className="text-sm text-muted-foreground">{spesen.hinweis}</p>}
                    </Teil>
                )}

                {/* The costs DFBnet lists in the match report - only the totals for
                    the whole crew. Display only: the share that was the user's own
                    travel costs cannot be derived from it. */}
                {bericht && (bericht.fahrtkosten !== null || bericht.spesen !== null) && (
                    <Teil titel="Laut DFBnet-Spielbericht, ganzes Gespann">
                        <Feld label="Fahrtkosten" zahl>{formatEuro(bericht.fahrtkosten)}</Feld>
                        <Feld label="Spesen" zahl>{formatEuro(bericht.spesen)}</Feld>
                    </Teil>
                )}

                {gespann.length > 0 && (
                    <Teil titel="Gespann">
                        <div className="divide-y divide-foreground/40">
                            {gespann.map((person, index) => (
                                <div key={index} className="py-1.5 first:pt-0">
                                    <Felder eintraege={Object.entries(person).filter(([, wert]) => wert)}/>
                                </div>
                            ))}
                        </div>
                    </Teil>
                )}

                {staette.length > 0 && <Teil titel="Spielstätte"><Felder eintraege={staette}/></Teil>}
                {spielfelder.length > 0 && <Teil titel="Spiel"><Felder eintraege={spielfelder}/></Teil>}
            </div>
        </div>
    );
}
