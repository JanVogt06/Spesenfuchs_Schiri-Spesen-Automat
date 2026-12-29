import type {ReactNode} from 'react';
import {KartenZahl} from '@/components/Karten';
import {MiniLinie} from '@/components/Mini';
import {BERICHTE, MONATE, NOTEN_VERLAUF} from './beispiele';

const HOECHSTER_MONAT = Math.max(...MONATE.map((m) => m.spesen + m.fahrt));
const EINNAHMEN = MONATE.reduce((summe, m) => summe + m.spesen + m.fahrt, 0);

/** One line of the board: the figure, what it stands for, what it is made of */
function Reihe({zahl, titel, text, children}: {zahl: string; titel: string; text: string; children: ReactNode}) {
    return (
        <li className="grid items-center gap-x-12 gap-y-5 border-b py-9 lg:grid-cols-[5fr_3.3fr_4fr] lg:py-12">
            <p className="font-display text-[clamp(3.2rem,1.4rem+5.2vw,5.8rem)] leading-none font-extrabold tracking-[-0.045em] whitespace-nowrap tabular-nums">
                {zahl}
            </p>
            <div>
                <h3 className="text-xl font-semibold">{titel}</h3>
                <p className="mt-1 max-w-md text-muted-foreground">{text}</p>
            </div>
            <div className="min-w-0">{children}</div>
        </li>
    );
}

function Ergebnisse() {
    return (
        <ul className="space-y-3 text-sm">
            {BERICHTE.map((spiel) => (
                <li key={spiel.heim} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate">{spiel.heim} – {spiel.gast}</span>
                    <KartenZahl gelb={spiel.gelb} gelbrot={spiel.gelbrot} rot={spiel.rot} className="text-muted-foreground"/>
                    <span className="w-10 text-right font-display text-lg leading-none font-extrabold tabular-nums">{spiel.ergebnis}</span>
                </li>
            ))}
        </ul>
    );
}

function Monate() {
    return (
        <>
            <ul className="flex h-36 gap-3 text-center text-xs text-muted-foreground">
                {MONATE.map((monat) => (
                    <li key={monat.name} title={`${monat.name}: ${monat.spesen} € Spesen, ${monat.fahrt} € Fahrt`} className="flex flex-1 flex-col justify-end gap-0.5">
                        <span className="mb-0.5 font-medium text-foreground tabular-nums">{monat.spesen + monat.fahrt} €</span>
                        <span aria-hidden="true" className="rounded-t-xs bg-diagramm-fahrt" style={{height: `${(monat.fahrt / HOECHSTER_MONAT) * 65}%`}}/>
                        <span aria-hidden="true" className="bg-diagramm-spesen" style={{height: `${(monat.spesen / HOECHSTER_MONAT) * 65}%`}}/>
                        <span className="mt-1">{monat.name}</span>
                    </li>
                ))}
            </ul>
            <ul className="mt-3 flex gap-5 text-xs text-muted-foreground">
                <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-xs bg-diagramm-spesen"/>Spesen</li>
                <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-xs bg-diagramm-fahrt"/>Fahrt</li>
            </ul>
        </>
    );
}

/** The season in three figures, set like the statistics board after a match */
export function Saisontafel({erfassteSpiele}: {erfassteSpiele: number | null}) {
    return (
        <section aria-labelledby="saison" className="mx-auto w-full max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28 lg:pt-36 lg:pb-24">
            <h2 id="saison" className="max-w-3xl font-display text-[clamp(1.9rem,1rem+3.3vw,3.7rem)] leading-[1.03] font-extrabold text-balance">
                Und im Juni weißt du, was für eine Saison das war
            </h2>
            <ul className="mt-10 border-t-3 border-t-foreground lg:mt-20">
                <Reihe zahl="22" titel="Spiele geleitet" text="Mit Ergebnis, Karten und Spielverlauf aus dem Spielbericht.">
                    <Ergebnisse/>
                </Reihe>
                <Reihe
                    zahl={`${EINNAHMEN.toLocaleString('de-DE')} €`}
                    titel="Spesen und Fahrtkosten"
                    text="Monat für Monat, dazu eine Karte aller Plätze, auf denen du warst."
                >
                    <Monate/>
                </Reihe>
                <Reihe zahl="240,5" titel="Schnitt deiner Beobachtungen" text="Deine Noten als SR und SRA, Saison für Saison.">
                    <MiniLinie label="Schnitt als SR je Saison" werte={NOTEN_VERLAUF} className="h-24"/>
                </Reihe>
            </ul>
            <p className="mt-5 text-sm text-muted-foreground">
                Beispieldaten, Vereine frei erfunden.
                {erfassteSpiele !== null && <> Bisher hat Spesenfuchs {erfassteSpiele.toLocaleString('de-DE')} echte Spiele erfasst.</>}
            </p>
        </section>
    );
}
