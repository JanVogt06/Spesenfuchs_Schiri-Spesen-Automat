import {useState, type ReactNode} from 'react';
import {Auswahl} from '@/components/Auswahl';
import {Feld} from '@/components/Abschnitt';
import {Datumsfeld} from '@/components/Datumsfeld';
import {KartenZahl} from '@/components/Karten';
import {Musterabrechnung} from './Musterabrechnung';

/*
  A look into the application before signing up. Clubs, figures and grades are
  made up; the building blocks are those of the application itself.
*/
const SPIELE = [
    {datum: '2026-09-12', zeit: '15:00', titel: 'FC Beispielstadt – SV Musterdorf', info: 'SR · Kreisoberliga · Herren', ort: 'Sportplatz Am Wald'},
    {datum: '2026-09-19', zeit: '14:00', titel: 'SpVgg Eichenfeld – 1. FC Steinbach', info: 'SRA 1 · Landesklasse · Herren', ort: 'Stadion der Freundschaft'},
    {datum: '2026-09-27', zeit: '10:30', titel: 'SG Oberes Tal – TSV Blau-Weiß', info: 'SR · Verbandsliga · A-Junioren', ort: 'Kunstrasenplatz Süd'},
];

const BERICHTE = [
    {titel: 'VfB Wiesental – SC Auenheim', info: 'SR · Kreisoberliga', ergebnis: '1:2', gelb: 4, gelbrot: 0, rot: 0},
    {titel: 'SpVgg Eichenfeld – SV Musterdorf', info: 'SRA 2 · Landesklasse', ergebnis: '3:1', gelb: 3, gelbrot: 1, rot: 0},
    {titel: 'FC Beispielstadt – 1. FC Steinbach', info: 'SR · Kreisoberliga', ergebnis: '0:0', gelb: 2, gelbrot: 0, rot: 1},
];

const MONATE = [
    {name: 'Aug.', spesen: 110, fahrt: 48},
    {name: 'Sept.', spesen: 155, fahrt: 71},
    {name: 'Okt.', spesen: 180, fahrt: 96},
    {name: 'Nov.', spesen: 95, fahrt: 39},
];
const HOECHSTER_MONAT = Math.max(...MONATE.map((m) => m.spesen + m.fahrt));

function Zahl({label, children}: {label: string; children: ReactNode}) {
    return (
        <div>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">{children}</dd>
        </div>
    );
}

function Ansetzungen() {
    return (
        <ul>
            {SPIELE.map((spiel) => (
                <li key={spiel.datum} className="flex gap-4 border-b py-4 first:pt-0 last:border-b-0 last:pb-0">
                    <Datumsfeld iso={spiel.datum} uhrzeit={spiel.zeit}/>
                    <div className="min-w-0 self-center text-sm">
                        <p className="text-base leading-snug font-semibold">{spiel.titel}</p>
                        <p className="mt-0.5 text-muted-foreground">{spiel.info}</p>
                        <p className="text-muted-foreground">{spiel.ort}</p>
                    </div>
                </li>
            ))}
        </ul>
    );
}

function Saison() {
    return (
        <>
            <dl className="mb-4 flex gap-10">
                <Zahl label="Spiele">14</Zahl>
                <Zahl label="Karten je Spiel">3,3</Zahl>
                <Zahl label="Lehrabende">4</Zahl>
            </dl>
            <ul>
                {BERICHTE.map((spiel) => (
                    <li key={spiel.titel} className="flex items-start justify-between gap-4 border-t py-3 last:pb-0">
                        <div className="min-w-0 text-sm">
                            <p className="font-semibold">{spiel.titel}</p>
                            <p className="mt-0.5 text-muted-foreground">{spiel.info}</p>
                            <KartenZahl gelb={spiel.gelb} gelbrot={spiel.gelbrot} rot={spiel.rot} className="mt-1"/>
                        </div>
                        <span className="text-lg font-semibold tabular-nums">{spiel.ergebnis}</span>
                    </li>
                ))}
            </ul>
        </>
    );
}

function Statistik() {
    return (
        <>
            <dl className="mb-6 flex gap-10">
                <Zahl label="Spesen">540 €</Zahl>
                <Zahl label="Fahrtkosten">254 €</Zahl>
            </dl>
            <ul className="space-y-3 text-sm">
                {MONATE.map((monat) => (
                    <li key={monat.name} className="grid grid-cols-[3rem_1fr_3.5rem] items-center gap-3">
                        <span className="text-muted-foreground">{monat.name}</span>
                        <span aria-hidden="true" className="flex h-4 gap-0.5">
                            <span className="rounded-l-xs bg-diagramm-spesen" style={{width: `${monat.spesen / HOECHSTER_MONAT * 100}%`}}/>
                            <span className="rounded-r-xs bg-diagramm-fahrt" style={{width: `${monat.fahrt / HOECHSTER_MONAT * 100}%`}}/>
                        </span>
                        <span className="text-right font-medium tabular-nums">{monat.spesen + monat.fahrt} €</span>
                    </li>
                ))}
            </ul>
            <p className="mt-5 text-sm text-muted-foreground">
                Dazu eine Karte mit allen Plätzen, an denen du schon gepfiffen hast.
            </p>
        </>
    );
}

function Beobachtungen() {
    return (
        <>
            <dl className="mb-4 flex gap-10">
                <Zahl label="Schnitt als SR">8,45</Zahl>
                <Zahl label="Schnitt als SRA">8,40</Zahl>
            </dl>
            <Feld label="FC Beispielstadt – SV Musterdorf" zahl>8,5</Feld>
            <Feld label="VfB Wiesental – SC Auenheim" zahl>8,4</Feld>
            <Feld label="SpVgg Eichenfeld – 1. FC Steinbach (SRA)" zahl>8,4</Feld>
            <p className="mt-5 text-sm text-muted-foreground">
                Noten aus Schiri-Beobachtung und Schiri-Portal, getrennt nach Saison und Rolle.
            </p>
        </>
    );
}

const ANSICHTEN = {
    ansetzungen: {label: 'Ansetzungen', inhalt: Ansetzungen},
    abrechnung: {label: 'Abrechnung', inhalt: Musterabrechnung},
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
            <div className="flex flex-wrap items-center justify-between gap-2 border-b p-3 sm:px-5">
                <Auswahl label="Vorschau wählen" eintraege={EINTRAEGE} gewaehlt={ansicht} onWaehlen={setAnsicht}/>
            </div>
            {/* As high as the tallest view, so that the page does not jump when switching */}
            <div className="min-h-[28.5rem] p-5 sm:p-6"><Inhalt/></div>
            <p className="border-t px-5 py-3 text-xs text-muted-foreground sm:px-6">Beispieldaten, Vereine frei erfunden</p>
        </div>
    );
}
