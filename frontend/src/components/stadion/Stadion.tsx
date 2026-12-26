import {useEffect, useRef} from 'react';
import {cn} from '@/lib/utils';
import {LAENGE, neuesSpiel, schritt, type CrewRolle} from './spiel';
import {merkeSpuren, neueSpuren} from './spuren';
import {zeichne, type Kamera} from './zeichnen';

const KAMERA: Kamera = {hoehe: 30, abstand: 34, neigung: 0.44, drehung: -0.2, ausschnitt: 96, horizont: 0.42, mitte: 0.5, folgen: 0.2};

interface StadionProps {
    className?: string;
    /** The own place on the crew: highlighted, and the camera follows it */
    ich?: string;
    kamera?: Partial<Kamera>;
    /** Changes to it below 640 px, where text and picture lie above instead of beside each other */
    schmal?: Partial<Kamera>;
}

/**
 * A match at night, drawn as a long exposure: passes, runs and the offside line
 * as light on the pitch, the way of the referee crew brightest. Pure decoration:
 * hidden from screen readers, at rest while out of sight, and a still picture
 * for those who prefer reduced motion.
 */
export function Stadion({className, ich, kamera, schmal}: StadionProps) {
    const leinwand = useRef<HTMLCanvasElement>(null);
    // Refs, so that a new object identity does not restart the match
    const einstellung = useRef({ich, kamera, schmal});
    useEffect(() => {
        einstellung.current = {ich, kamera, schmal};
    });

    useEffect(() => {
        const canvas = leinwand.current;
        if (!canvas || typeof ResizeObserver === 'undefined') return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const schrift = getComputedStyle(canvas).fontFamily;
        const spiel = neuesSpiel();
        const spuren = neueSpuren(spiel);
        const weiter = (dt: number) => {
            schritt(spiel, dt);
            merkeSpuren(spuren, spiel);
        };
        // Not from kick-off: the first picture already shows a passage of play
        for (let i = 0; i < 11 * 30; i++) weiter(1 / 30);

        let breite = 0;
        let hoehe = 0;
        let blick = LAENGE / 2;
        let bildNummer = 0;
        let letzte = 0;
        let sichtbar = true;

        const aufnahme = (): Kamera => {
            const {kamera: weit, schmal: eng} = einstellung.current;
            const k = {...KAMERA, ...weit, ...(breite < 640 ? eng : null)};
            // A narrow picture shows less of the pitch, otherwise the players would be specks
            return {
                ...k,
                ausschnitt: k.ausschnitt * Math.min(1, 0.42 + breite / 1700),
                // The camera drifts, barely noticeable, which gives the plane its depth
                drehung: k.drehung + Math.sin(spiel.zeit * 0.07) * 0.06,
            };
        };
        const ziel = () => {
            const {ich: rolle} = einstellung.current;
            const figur = rolle && spiel.figuren.find((f) => f.rolle === rolle);
            const punkt = figur ? figur.x * 0.75 + spiel.ball.x * 0.25 : spiel.ball.x;
            return LAENGE / 2 + (punkt - LAENGE / 2) * aufnahme().folgen;
        };
        const malen = () => {
            const {ich: rolle} = einstellung.current;
            zeichne(ctx, spiel, spuren, {
                breite, hoehe, blick, ich: rolle as CrewRolle | undefined, schrift,
                kamera: aufnahme(),
            });
        };
        const takt = (jetzt: number) => {
            // After a pause the match goes on where it stopped
            const dt = Math.min(0.05, (jetzt - letzte) / 1000 || 0);
            letzte = jetzt;
            weiter(dt);
            blick += (ziel() - blick) * Math.min(1, dt * 0.9);
            malen();
            bildNummer = requestAnimationFrame(takt);
        };
        const starten = () => {
            cancelAnimationFrame(bildNummer);
            if (!ruhig && sichtbar && breite > 0) bildNummer = requestAnimationFrame(takt);
        };

        const groesse = new ResizeObserver(([eintrag]) => {
            ({width: breite, height: hoehe} = eintrag.contentRect);
            if (!breite || !hoehe) return;
            const dichte = Math.min(2, window.devicePixelRatio || 1);
            canvas.width = Math.round(breite * dichte);
            canvas.height = Math.round(hoehe * dichte);
            ctx.setTransform(dichte, 0, 0, dichte, 0, 0);
            blick = ziel();
            malen();
            starten();
        });
        const sicht = new IntersectionObserver(([eintrag]) => {
            sichtbar = eintrag.isIntersecting;
            starten();
        });
        groesse.observe(canvas);
        sicht.observe(canvas);
        return () => {
            cancelAnimationFrame(bildNummer);
            groesse.disconnect();
            sicht.disconnect();
        };
    }, []);

    return <canvas ref={leinwand} aria-hidden="true" className={cn('pointer-events-none absolute inset-0 size-full', className)}/>;
}
