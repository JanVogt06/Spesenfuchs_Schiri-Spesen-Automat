import {useState, type ReactNode} from 'react';
import {Auswahl} from '@/components/Auswahl';
import {Datumsfeld} from '@/components/Datumsfeld';
import {KartenZahl} from '@/components/Karten';
import {MiniLinie} from '@/components/Mini';
import {Musterabrechnung} from './Musterabrechnung';

/*
  A look into the application before signing up. Clubs and people are made up,
  the figures are what a season in DFBnet really looks like: a grade around 240
  as referee and around 60 as assistant, about 50 matches a season, two to three
  yellow cards a match.
*/
const SPIELE = [
    {datum: '2026-09-12', zeit: '15:00', titel: 'FC Beispielstadt – SV Musterdorf', info: 'SR · Kreisoberliga · Herren', ort: 'Sportplatz Am Wald', geld: 'SR 30,00 €, SRA 25,00 €'},
    {datum: '2026-09-19', zeit: '14:00', titel: 'SpVgg Eichenfeld – 1. FC Steinbach', info: 'SRA 1 · Landesklasse · Herren', ort: 'Stadion der Freundschaft', geld: 'SR 40,00 €, SRA 30,00 €'},
    {datum: '2026-09-27', zeit: '10:30', titel: 'SG Oberes Tal – TSV Blau-Weiß', info: 'SR · Verbandsliga · A-Junioren', ort: 'Kunstrasenplatz Süd', geld: 'SR 25,00 €, SRA 20,00 €'},
];

const BERICHTE = [
    {heim: 'VfB Wiesental', gast: 'SC Auenheim', info: 'SR · Kreisoberliga', ergebnis: '1:2', gelb: 4, gelbrot: 0, rot: 0},
    {heim: 'SpVgg Eichenfeld', gast: 'SV Musterdorf', info: 'SRA 2 · Landesklasse', ergebnis: '3:1', gelb: 3, gelbrot: 1, rot: 0},
    {heim: 'FC Beispielstadt', gast: '1. FC Steinbach', info: 'SR · Kreisoberliga', ergebnis: '1:1', gelb: 2, gelbrot: 0, rot: 0},
];

const MONATE = [
    {name: 'Aug.', spesen: 145, fahrt: 68},
    {name: 'Sept.', spesen: 210, fahrt: 97},
    {name: 'Okt.', spesen: 185, fahrt: 112},
    {name: 'Nov.', spesen: 160, fahrt: 74},
];
const HOECHSTER_MONAT = Math.max(...MONATE.map((m) => m.spesen + m.fahrt));

const NOTEN = [
    {spiel: 'FC Beispielstadt – SV Musterdorf', info: 'SR · Kreisoberliga', note: '241'},
    {spiel: 'VfB Wiesental – SC Auenheim', info: 'SR · Kreisoberliga', note: '240'},
    {spiel: 'SpVgg Eichenfeld – 1. FC Steinbach', info: 'SRA 1 · Landesklasse', note: '61'},
];
const NOTEN_VERLAUF = [
    {text: '22/23: 237,8', wert: 237.8}, {text: '23/24: 238,6', wert: 238.6}, {text: '24/25: 239,5', wert: 239.5},
    {text: '25/26: 238,8', wert: 238.8}, {text: '26/27: 240,5', wert: 240.5},
];

function Zahl({label, zusatz, children}: {label: string; zusatz?: string; children: ReactNode}) {
    return (
        <div>
            <dd className="font-display text-3xl leading-none font-extrabold tabular-nums sm:text-5xl">{children}</dd>
            <dt className="mt-2 text-sm font-medium">{label}</dt>
            {zusatz && <dd className="text-sm text-muted-foreground">{zusatz}</dd>}
        </div>
    );
}

/** Figures on the left, what they are made of on the right */
function Zweispaltig({zahlen, children}: {zahlen: ReactNode; children: ReactNode}) {
    return (
        <div className="grid gap-x-14 gap-y-7 lg:grid-cols-[1fr_1.5fr] lg:items-center">
            <div>{zahlen}</div>
            <div className="min-w-0">{children}</div>
        </div>
    );
}

const zahlenreihe = 'flex flex-wrap gap-x-10 gap-y-6';

function Ansetzungen() {
    return (
        <ul className="divide-y">
            {SPIELE.map((spiel) => (
                <li key={spiel.datum} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0 sm:gap-6">
                    <Datumsfeld iso={spiel.datum} uhrzeit={spiel.zeit}/>
                    <div className="min-w-0 flex-1 text-sm">
                        <p className="text-base leading-snug font-semibold sm:text-lg">{spiel.titel}</p>
                        <p className="mt-0.5 text-muted-foreground">{spiel.info}</p>
                        <p className="text-muted-foreground">{spiel.ort}</p>
                    </div>
                    <p className="hidden text-sm font-medium tabular-nums md:block">{spiel.geld}</p>
                </li>
            ))}
        </ul>
    );
}

function Abrechnung() {
    return (
        <Zweispaltig zahlen={(
            <>
                <p className="font-display text-2xl leading-tight font-extrabold sm:text-3xl">Rechnet, sobald die Ansetzung da ist</p>
                <p className="mt-3 text-muted-foreground">
                    Gespann, Spielklasse und Satz kommen aus DFBnet. Du trägst die Kilometer ein und lädst Word oder PDF.
                </p>
            </>
        )}>
            <Musterabrechnung/>
        </Zweispaltig>
    );
}

function Saison() {
    return (
        <Zweispaltig zahlen={(
            <dl className={zahlenreihe}>
                <Zahl label="Spiele" zusatz="Saison 26/27">22</Zahl>
                <Zahl label="Karten je Spiel">2,9</Zahl>
                <Zahl label="Lehrabende">4</Zahl>
            </dl>
        )}>
            <ul className="divide-y">
                {BERICHTE.map((spiel) => (
                    <li key={spiel.heim} className="grid grid-cols-[1fr_auto] items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                            <p className="font-semibold">{spiel.heim} – {spiel.gast}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                                {spiel.info}<KartenZahl gelb={spiel.gelb} gelbrot={spiel.gelbrot} rot={spiel.rot}/>
                            </p>
                        </div>
                        <span className="font-display text-2xl font-extrabold tabular-nums">{spiel.ergebnis}</span>
                    </li>
                ))}
            </ul>
        </Zweispaltig>
    );
}

function Statistik() {
    return (
        <Zweispaltig zahlen={(
            <dl className={zahlenreihe}>
                <Zahl label="Spesen">700 €</Zahl>
                <Zahl label="Fahrtkosten">351 €</Zahl>
            </dl>
        )}>
            <ul className="space-y-3 text-sm">
                {MONATE.map((monat) => (
                    <li key={monat.name} className="grid grid-cols-[3rem_1fr_3.5rem] items-center gap-3">
                        <span className="text-muted-foreground">{monat.name}</span>
                        <span aria-hidden="true" className="flex h-7 gap-0.5">
                            <span className="bg-diagramm-spesen" style={{width: `${monat.spesen / HOECHSTER_MONAT * 100}%`}}/>
                            <span className="rounded-r-xs bg-diagramm-fahrt" style={{width: `${monat.fahrt / HOECHSTER_MONAT * 100}%`}}/>
                        </span>
                        <span className="text-right font-medium tabular-nums">{monat.spesen + monat.fahrt} €</span>
                    </li>
                ))}
            </ul>
            <ul className="mt-5 flex gap-5 text-sm text-muted-foreground">
                <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-xs bg-diagramm-spesen"/>Spesen</li>
                <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-xs bg-diagramm-fahrt"/>Fahrt</li>
            </ul>
        </Zweispaltig>
    );
}

function Beobachtungen() {
    return (
        <Zweispaltig zahlen={(
            <>
                <dl className={zahlenreihe}>
                    <Zahl label="Schnitt als SR" zusatz="aus 4 Beobachtungen">240,5</Zahl>
                    <Zahl label="Schnitt als SRA" zusatz="aus 2 Beobachtungen">60,5</Zahl>
                </dl>
                <MiniLinie label="Schnitt als SR je Saison" werte={NOTEN_VERLAUF} className="mt-6 max-w-sm"/>
            </>
        )}>
            <ul className="divide-y">
                {NOTEN.map((note) => (
                    <li key={note.spiel} className="grid grid-cols-[1fr_auto] items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                            <p className="font-semibold">{note.spiel}</p>
                            <p className="mt-0.5 text-sm text-muted-foreground">{note.info}</p>
                        </div>
                        <span className="font-display text-2xl font-extrabold tabular-nums">{note.note}</span>
                    </li>
                ))}
            </ul>
        </Zweispaltig>
    );
}

const ANSICHTEN = {
    ansetzungen: {label: 'Ansetzungen', inhalt: Ansetzungen},
    abrechnung: {label: 'Abrechnung', inhalt: Abrechnung},
    saison: {label: 'Saison', inhalt: Saison},
    statistik: {label: 'Statistik', inhalt: Statistik},
    beobachtungen: {label: 'Noten', inhalt: Beobachtungen},
} as const;

type Ansicht = keyof typeof ANSICHTEN;

const EINTRAEGE = (Object.keys(ANSICHTEN) as Ansicht[]).map((wert) => ({wert, label: ANSICHTEN[wert].label}));

export function Vorschau() {
    const [ansicht, setAnsicht] = useState<Ansicht>('ansetzungen');
    const Inhalt = ANSICHTEN[ansicht].inhalt;

    return (
        <div className="flaeche w-full min-w-0 text-foreground">
            <div className="border-b p-3 sm:px-6 sm:py-4">
                <Auswahl label="Vorschau wählen" eintraege={EINTRAEGE} gewaehlt={ansicht} onWaehlen={setAnsicht}/>
            </div>
            {/* As high as the tallest view, so that the page does not jump when switching; on phones the views differ too much */}
            <div className="p-5 sm:p-8 lg:grid lg:min-h-[29rem] lg:content-center"><Inhalt/></div>
            <p className="border-t px-5 py-3 text-xs text-muted-foreground sm:px-8">Beispieldaten, Vereine frei erfunden</p>
        </div>
    );
}
