import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Datumsfeld} from '@/components/Datumsfeld';
import {cn} from '@/lib/utils';
import {SPIEL} from './beispiele';
import {SPESENSAETZE} from './inhalte';
import {Laufweg} from './Laufweg';

const EURO_JE_KM = 0.3;
const KM_HOECHSTENS = 120;

const {sr, sra} = SPESENSAETZE.find((satz) => satz.klasse === SPIEL.klasse) ?? SPESENSAETZE[0];
const PERSONEN = [
    {rolle: 'SR', spesen: sr},
    {rolle: 'SRA 1', spesen: sra},
    {rolle: 'SRA 2', spesen: sra},
];

function betrag(wert: number): string {
    return wert.toLocaleString('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
}

/** One stop of the matchday: what happens when, and what it looks like in the application */
function Station({zeit, titel, text, gespiegelt = false, children}: {
    zeit: string;
    titel: string;
    text: string;
    gespiegelt?: boolean;
    children: ReactNode;
}) {
    return (
        <li data-station className={cn('grid items-center gap-x-20 gap-y-7', gespiegelt ? 'lg:grid-cols-[6fr_5fr]' : 'lg:grid-cols-[5fr_6fr]')}>
            <div className={cn('relative pl-11 lg:pl-16', gespiegelt && 'lg:order-2')}>
                <span data-halt aria-hidden="true" className="absolute top-3 left-3.5 lg:left-5"/>
                <p className="font-display text-[clamp(1.5rem,1rem+1.7vw,2.5rem)] leading-none font-extrabold text-(--gold)">{zeit}</p>
                <h3 className="mt-4 text-[clamp(1.25rem,1.1rem+0.7vw,1.7rem)] leading-tight font-semibold text-balance">{titel}</h3>
                <p className="mt-3 max-w-md text-pretty text-muted-foreground sm:text-lg">{text}</p>
            </div>
            <div className="min-w-0 pl-11 lg:pl-0">{children}</div>
        </li>
    );
}

function Ansetzung() {
    return (
        <div className="papier flex flex-wrap items-center gap-x-5 gap-y-4 rounded-lg p-5 sm:flex-nowrap sm:p-6">
            <Datumsfeld iso="2026-09-12" uhrzeit="15:00"/>
            <div className="min-w-0 flex-1 basis-40">
                <h4 className="text-lg leading-snug font-semibold">{SPIEL.heim} – {SPIEL.gast}</h4>
                <p className="mt-0.5 text-muted-foreground">SR · {SPIEL.klasse} · Herren</p>
                <p className="text-muted-foreground">Sportplatz Am Wald</p>
            </div>
            <dl className="flex w-full gap-x-6 border-t pt-3 tabular-nums sm:grid sm:w-auto sm:gap-1 sm:border-t-0 sm:pt-0">
                {[['SR', sr], ['SRA', sra]].map(([rolle, satz]) => (
                    <div key={rolle} className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{rolle}</dt>
                        <dd className="font-semibold">{satz} €</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

function Kilometer({km, onAendern}: {km: number[]; onAendern: (person: number, wert: number) => void}) {
    return (
        <div className="papier divide-y rounded-lg px-5 py-1.5 sm:px-7">
            {PERSONEN.map(({rolle}, i) => (
                <label key={rolle} className="grid grid-cols-[3.5rem_1fr_4rem] items-center gap-3 py-4 font-semibold sm:gap-5">
                    {rolle}
                    <input
                        type="range"
                        min={0}
                        max={KM_HOECHSTENS}
                        value={km[i]}
                        onChange={(e) => onAendern(i, Number(e.target.value))}
                        aria-label={`Kilometer ${rolle}`}
                        aria-valuetext={`${km[i]} Kilometer`}
                        className="h-7 w-full min-w-0 cursor-pointer accent-primary"
                    />
                    <span aria-hidden="true" className="text-right tabular-nums">{km[i]} km</span>
                </label>
            ))}
        </div>
    );
}

/** Writes itself as soon as it comes into view */
function Unterschrift() {
    const feld = useRef<HTMLDivElement>(null);
    const [geschrieben, setGeschrieben] = useState(() => typeof IntersectionObserver === 'undefined');

    useEffect(() => {
        const element = feld.current;
        if (!element || typeof IntersectionObserver === 'undefined') return;
        const sicht = new IntersectionObserver(([eintrag]) => {
            if (!eintrag.isIntersecting) return;
            setGeschrieben(true);
            sicht.disconnect();
        }, {threshold: 0.9});
        sicht.observe(element);
        return () => sicht.disconnect();
    }, []);

    return (
        <div ref={feld} className="mt-3 w-64 max-w-[75%]">
            <svg viewBox="0 0 260 70" aria-hidden="true" className="block w-full overflow-visible">
                <path
                    pathLength={1}
                    d="M8 48c14-30 26-44 31-38 7 8-20 48-13 49 8 1 18-31 25-30 6 1-5 21 1 23 7 2 12-18 18-17 5 1-2 14 3 15 8 2 13-34 25-42 8-5 10 4 3 18-6 13-16 24-11 27 6 3 15-17 22-16 6 1-2 14 4 15 9 1 14-14 22-14 7 0 3 11 11 11 12 0 17-10 30-11 14-1 24 3 42-2"
                    fill="none" stroke="#1d3f9e" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
                    strokeDasharray="1"
                    className={cn('transition-[stroke-dashoffset] delay-200 duration-[1900ms] ease-in-out motion-reduce:transition-none',
                        geschrieben ? '[stroke-dashoffset:0]' : '[stroke-dashoffset:1]')}
                />
            </svg>
            <p className="border-t border-foreground pt-1 text-xs text-muted-foreground">Unterschrift Schiedsrichter</p>
        </div>
    );
}

function Abrechnung({km}: {km: number[]}) {
    const zeilen = PERSONEN.map(({rolle, spesen}, i) => {
        const fahrt = km[i] * EURO_JE_KM;
        return {rolle, spesen, km: km[i], fahrt, summe: spesen + fahrt};
    });
    const gesamt = zeilen.reduce((summe, zeile) => summe + zeile.summe, 0);

    return (
        <div className="papier -ml-5 -rotate-[1.3deg] rounded-xs p-5 text-sm sm:ml-0 sm:p-9 sm:text-base lg:p-11">
            <div className="flex items-baseline justify-between gap-4 border-b-2 border-foreground pb-3">
                <h4 className="text-xl font-semibold tracking-tight">Spesenabrechnung</h4>
                <span className="text-sm text-muted-foreground">Muster</span>
            </div>
            <p className="pt-4 font-semibold">{SPIEL.heim} – {SPIEL.gast}</p>
            <p className="pb-4 text-sm text-muted-foreground">{SPIEL.klasse}, Herren, 12.09.2026, 15:00 Uhr</p>
            <table className="w-full tabular-nums">
                <thead>
                    <tr className="border-b text-right text-sm text-muted-foreground [&>th]:pb-2 [&>th]:font-normal">
                        <th className="text-left"><span className="sr-only">Rolle</span></th>
                        <th>Spesen</th>
                        <th>km</th>
                        <th>Fahrt</th>
                        <th>Summe</th>
                    </tr>
                </thead>
                <tbody>
                    {zeilen.map((zeile) => (
                        <tr key={zeile.rolle} className="border-b text-right [&>td]:py-2">
                            <th scope="row" className="text-left font-semibold whitespace-nowrap">{zeile.rolle}</th>
                            <td>{betrag(zeile.spesen)}</td>
                            <td>{zeile.km}</td>
                            <td>{betrag(zeile.fahrt)}</td>
                            <td className="font-semibold">{betrag(zeile.summe)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="flex items-baseline justify-between gap-4 pt-5" aria-live="polite">
                <span className="font-semibold">Gesamt</span>
                <span className="font-display text-[clamp(1.9rem,1.4rem+1.9vw,3rem)] leading-none font-extrabold tabular-nums">{betrag(gesamt)} €</span>
            </p>
            <Unterschrift/>
        </div>
    );
}

/**
 * A matchday with Spesenfuchs, told along the referee's path across the pitch.
 * The kilometres of the second stop count in the statement of the third.
 */
export function Spieltag() {
    const feld = useRef<HTMLElement>(null);
    const [km, setKm] = useState([42, 18, 0]);

    return (
        <section ref={feld} aria-labelledby="spieltag" className="spielfeld auf-platz relative overflow-hidden pt-24 pb-28 sm:pt-32 lg:pt-40 lg:pb-48">
            <Laufweg feld={feld}/>
            <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
                <div data-titel>
                    <h2 id="spieltag" className="max-w-3xl font-display text-[clamp(2rem,1rem+4vw,4.2rem)] leading-none font-extrabold text-balance">
                        Ein Spieltag ohne Schreibtisch
                    </h2>
                    <p className="mt-5 max-w-lg text-lg text-muted-foreground">
                        Einmal registrieren und den DFBnet-Zugang hinterlegen. Ab dann läuft es so:
                    </p>
                </div>
                <ol className="mt-28 space-y-24 lg:mt-40 lg:space-y-40">
                    <Station
                        zeit="Freitag, 3 Uhr"
                        titel="Die Ansetzung ist da, bevor du wach bist"
                        text="Jede Nacht holt Spesenfuchs deine Spiele aus DFBnet, mit Gespann, Spielstätte und dem richtigen Satz."
                    >
                        <Ansetzung/>
                    </Station>
                    <Station
                        gespiegelt
                        zeit="Samstag, 13:20"
                        titel="Kilometer eintragen, mehr nicht"
                        text="Drei Zahlen, den Rest rechnet Spesenfuchs. Probier es aus: Die Abrechnung unten rechnet mit."
                    >
                        <Kilometer km={km} onAendern={(person, wert) => setKm(km.map((alt, i) => (i === person ? wert : alt)))}/>
                    </Station>
                    <Station
                        zeit="Samstag, 16:52"
                        titel="Abpfiff. Abrechnung fertig."
                        text="Als Word oder PDF laden, unterschreiben, abgeben, noch bevor die Kabine leer ist."
                    >
                        <Abrechnung km={km}/>
                    </Station>
                </ol>
            </div>
        </section>
    );
}
