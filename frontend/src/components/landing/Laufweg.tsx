import {useEffect, useRef, useState, type RefObject} from 'react';
import {anteilBis, laufweg} from './weg';

/** At this share of the window height the referee runs along while scrolling */
const LAUFHOEHE = 0.58;

/** Points at which the height of the path is read */
const TEILE = 400;

/** Time in ms within which the referee makes up about two thirds of the distance */
const TRAEGHEIT = 130;

interface Plan {
    breite: number;
    hoehe: number;
    schmal: boolean;
    weg: string;
}

/** Reads the stops from the page: [data-halt] marks where the line passes, [data-station] what belongs to it */
function vermessen(feld: HTMLElement): Plan {
    const aussen = feld.getBoundingClientRect();
    const schmal = aussen.width < 1024;
    const halte = [...feld.querySelectorAll('[data-halt]')].map((punkt) => {
        const ort = punkt.getBoundingClientRect();
        const station = (punkt.closest('[data-station]') ?? punkt).getBoundingClientRect();
        return {x: ort.left - aussen.left, y: ort.top - aussen.top, unten: station.bottom - aussen.top};
    });
    const titel = feld.querySelector('[data-titel]')?.getBoundingClientRect();
    const ende = (halte.at(-1)?.unten ?? 0) - (schmal ? 10 : 50);
    return {
        breite: aussen.width,
        hoehe: aussen.height,
        schmal,
        weg: laufweg(aussen.width, titel ? titel.bottom - aussen.top : 0, halte, ende, schmal),
    };
}

/** Touchlines, halfway line, centre circle and one penalty area, seen from above */
function Linien({breite, hoehe}: Plan) {
    const rand = Math.max(24, (breite - 1330) / 2);
    const mitte = hoehe * 0.47;
    const unten = hoehe - 60;
    const strafraum = (halb: number, tiefe: number) =>
        `M${breite / 2 - halb} ${unten}v${-tiefe}h${2 * halb}v${tiefe}`;
    return (
        <g fill="none" stroke="rgb(255 255 255 / 0.17)" strokeWidth="3">
            <path d={`M${rand} 0V${unten}H${breite - rand}V0M${rand} ${mitte}H${breite - rand}`}/>
            <circle cx={breite / 2} cy={mitte} r={Math.min(breite * 0.19, 270)}/>
            <path d={strafraum(breite * 0.26, 270) + strafraum(breite * 0.12, 105)}/>
        </g>
    );
}

/**
 * The golden trail of the match scene goes on across the page: it grows while
 * scrolling, with the referee's ring at its head and the floodlight around it.
 * Decoration only. With reduced motion the whole path is simply there.
 */
export function Laufweg({feld}: {feld: RefObject<HTMLElement | null>}) {
    const [plan, setPlan] = useState<Plan | null>(null);
    const spur = useRef<SVGGElement>(null);
    const ring = useRef<SVGGElement>(null);
    const licht = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = feld.current;
        if (!element || typeof ResizeObserver === 'undefined') return;
        const groesse = new ResizeObserver(() => setPlan(vermessen(element)));
        groesse.observe(element);
        return () => groesse.disconnect();
    }, [feld]);

    useEffect(() => {
        const [element, gruppe, kopf, schein] = [feld.current, spur.current, ring.current, licht.current];
        const weg = gruppe?.querySelector('path');
        if (!plan || !element || !gruppe || !weg || !kopf || !schein) return;

        const laenge = weg.getTotalLength();
        const hoehen = Array.from({length: TEILE + 1}, (_, i) => weg.getPointAtLength((laenge * i) / TEILE).y);
        const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const ziel = () => (ruhig ? 1 : anteilBis(hoehen, window.innerHeight * LAUFHOEHE - element.getBoundingClientRect().top)) * laenge;

        const zeichnen = (stand: number) => {
            const ort = weg.getPointAtLength(stand);
            gruppe.style.strokeDashoffset = String(laenge - stand);
            kopf.setAttribute('transform', `translate(${ort.x} ${ort.y})`);
            schein.style.transform = `translate(${ort.x}px, ${ort.y}px)`;
        };

        let stand = ziel();
        let bild = 0;
        let zuletzt = 0;
        const takt = (jetzt: number) => {
            const rest = ziel() - stand;
            stand += rest * (1 - Math.exp(-(jetzt - zuletzt) / TRAEGHEIT));
            zuletzt = jetzt;
            zeichnen(stand);
            bild = Math.abs(rest) > 0.5 ? requestAnimationFrame(takt) : 0;
        };
        const loslaufen = () => {
            if (bild) return;
            zuletzt = performance.now();
            bild = requestAnimationFrame(takt);
        };

        gruppe.style.strokeDasharray = String(laenge);
        zeichnen(stand);
        window.addEventListener('scroll', loslaufen, {passive: true});
        return () => {
            window.removeEventListener('scroll', loslaufen);
            cancelAnimationFrame(bild);
        };
    }, [plan, feld]);

    if (!plan) return null;
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(transparent,black_12rem)]">
            <div
                ref={licht}
                className="absolute top-0 left-0 -m-[550px] size-[1100px] rounded-full bg-[radial-gradient(closest-side,rgb(70_205_120/0.34),rgb(50_170_95/0.14)_45%,transparent)] will-change-transform"
            />
            <svg viewBox={`0 0 ${plan.breite} ${plan.hoehe}`} className="absolute inset-0 size-full">
                {!plan.schmal && <Linien {...plan}/>}
                <g fill="none" stroke="var(--gold)" strokeLinecap="round" strokeLinejoin="round">
                    <path d={plan.weg} strokeWidth="4" strokeDasharray="2 14" opacity="0.18"/>
                    <g ref={spur}>
                        <path d={plan.weg} strokeWidth="4"/>
                        {/* The glow: a blur filter over a path this long would stutter while scrolling */}
                        {[8, 12, 16, 20, 24, 28].map((dicke) => <path key={dicke} d={plan.weg} strokeWidth={dicke} opacity="0.035"/>)}
                    </g>
                    <g ref={ring} strokeWidth="4">
                        <circle r="17" fill="var(--gold)" fillOpacity="0.22"/>
                        <circle r="25" strokeWidth="3" strokeDasharray="44 34.54" className="animate-[spin_7s_linear_infinite] motion-reduce:animate-none"/>
                    </g>
                </g>
            </svg>
        </div>
    );
}
