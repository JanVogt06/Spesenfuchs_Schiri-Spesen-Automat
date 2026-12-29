import {useEffect, useRef, useState} from 'react';
import {Pause, Play} from 'lucide-react';
import {cn} from '@/lib/utils';
import {BILDER_JE_SEKUNDE, lage, messwert, STANDBILD, type Kamera} from './spur';
import standbild from './standbild.jpg';
import szeneAv1 from './szene-av1.mp4';
import szeneH264 from './szene.mp4';

const ANGEHALTEN = 'spielszene-angehalten';

/** Close to the referee, for the landing page: its text lies across the lower part of the clip */
const NAH: Kamera = {naeher: 1.16, mitte: 0.6};
const NAH_SCHMAL: Kamera = {mitte: 0.5, boden: 0.85};

interface SpielszeneProps {
    /** Share of the height at which the pitch begins, 0 = top, 1 = bottom */
    horizont?: number;
    /** The same below 1024 px, where the text takes the whole width and needs more room above */
    horizontSchmal?: number;
    /** Gradient that keeps the text in front readable; the labels stay above it */
    schleier: string;
    /** What is named in the picture; the offside line lies on the left, where some pages have their text */
    schilder?: 'alle' | 'schiri' | 'keine';
    /** The camera comes closer and stays on the referee */
    nah?: boolean;
    /** Position of the button that stops the clip */
    knopf?: string;
}

/** Motion is not wanted, or every megabyte counts */
function bewegungUnerwuenscht(): boolean {
    const {connection} = navigator as Navigator & {connection?: {saveData?: boolean}};
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!connection?.saveData;
}

/**
 * A counter-attack from a real match as backdrop. Offside line, the referee's
 * run and the ring at the feet are part of the clip, drawn onto the grass
 * behind the players; the labels lie on top as text and follow the values
 * measured in the clip. Decoration only: hidden from screen readers, at rest
 * while out of sight, a still picture for those who prefer reduced motion.
 */
export function Spielszene({horizont = 0.44, horizontSchmal, schleier, schilder = 'alle', nah = false, knopf}: SpielszeneProps) {
    const rahmen = useRef<HTMLDivElement>(null);
    const ebene = useRef<HTMLDivElement>(null);
    const video = useRef<HTMLVideoElement>(null);
    const schiri = useRef<HTMLDivElement>(null);
    const schiriText = useRef<HTMLSpanElement>(null);
    const tempo = useRef<HTMLSpanElement>(null);
    const linie = useRef<HTMLDivElement>(null);
    const [mitVideo] = useState(() => !bewegungUnerwuenscht());
    const [angehalten, setAngehalten] = useState(() => localStorage.getItem(ANGEHALTEN) === '1');
    const [laeuft, setLaeuft] = useState(false);

    useEffect(() => {
        const [aussen, innen, film] = [rahmen.current, ebene.current, video.current];
        if (!aussen || !innen || typeof ResizeObserver === 'undefined') return;

        let breite = 0;
        let hoehe = 0;
        let bildNummer = 0;
        let sichtbar = false;

        const setzen = () => {
            const wert = messwert(film && film.readyState > 0 ? film.currentTime : STANDBILD / BILDER_JE_SEKUNDE);
            const schmal = breite < 1024;
            const kamera = nah ? (schmal ? NAH_SCHMAL : NAH) : undefined;
            const l = lage(breite, hoehe, schmal ? horizontSchmal ?? horizont : horizont, wert.x, kamera);
            innen.style.width = `${l.breite}px`;
            innen.style.height = `${l.hoehe}px`;
            innen.style.transform = `translate3d(${l.links}px, ${l.oben}px, 0)`;
            const ort = (x: number, y: number) => `translate(${l.links + x * l.breite}px, ${l.oben + y * l.hoehe}px)`;
            if (schiri.current && schiriText.current && tempo.current) {
                schiri.current.style.transform = `${ort(wert.x, wert.y)} translate(-50%, -100%)`;
                schiriText.current.textContent = wert.weiterspielen ? 'Weiterspielen' : 'Schiedsrichter';
                tempo.current.textContent = `${wert.tempo} km/h`;
                tempo.current.hidden = wert.weiterspielen;
            }
            if (linie.current) {
                linie.current.style.opacity = String(wert.linie?.staerke ?? 0);
                if (wert.linie) linie.current.style.transform = `${ort(wert.linie.x, wert.linie.y)} translate(0.75rem, 0.5rem)`;
            }
        };
        const takt = () => {
            setzen();
            bildNummer = requestAnimationFrame(takt);
        };
        const schalten = () => {
            cancelAnimationFrame(bildNummer);
            if (!film) return;
            if (sichtbar && !angehalten) {
                // Browsers may refuse, for instance in low power mode: the picture stays
                film.play().then(() => setLaeuft(true)).catch(() => undefined);
                bildNummer = requestAnimationFrame(takt);
            } else {
                film.pause();
            }
        };

        const groesse = new ResizeObserver(([eintrag]) => {
            ({width: breite, height: hoehe} = eintrag.contentRect);
            setzen();
        });
        const sicht = new IntersectionObserver(([eintrag]) => {
            sichtbar = eintrag.isIntersecting;
            schalten();
        });
        groesse.observe(aussen);
        sicht.observe(aussen);
        return () => {
            cancelAnimationFrame(bildNummer);
            groesse.disconnect();
            sicht.disconnect();
        };
    }, [angehalten, horizont, horizontSchmal, nah]);

    const umschalten = () => {
        localStorage.setItem(ANGEHALTEN, angehalten ? '0' : '1');
        setAngehalten(!angehalten);
    };

    return (
        <>
            <div ref={rahmen} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-(--nacht) select-none">
                <div ref={ebene} className="absolute top-0 left-0 will-change-transform">
                    <img src={standbild} alt="" className="absolute inset-0 size-full"/>
                    {mitVideo && (
                        <video
                            ref={video}
                            muted
                            loop
                            playsInline
                            preload="auto"
                            // The clip starts where the still picture was taken, so the picture simply begins to move
                            onLoadedMetadata={(e) => {
                                e.currentTarget.currentTime = STANDBILD / BILDER_JE_SEKUNDE;
                            }}
                            className={cn('absolute inset-0 size-full', !laeuft && 'opacity-0')}
                        >
                            {/* The same picture at about half the size; browsers that cannot decode it take the second */}
                            <source src={szeneAv1} type='video/mp4; codecs="av01.0.08M.10"'/>
                            <source src={szeneH264} type="video/mp4"/>
                        </video>
                    )}
                </div>
                <div className={cn('absolute inset-0', schleier)}/>
                {schilder === 'alle' && (
                    <div ref={linie} className="absolute top-0 left-0 text-xs font-semibold whitespace-nowrap text-(--flutlicht) opacity-0 sm:text-sm">
                        Abseitslinie
                    </div>
                )}
                {schilder !== 'keine' && (
                    <div ref={schiri} className="absolute top-0 left-0 flex flex-col items-center">
                        <span className="flex items-baseline gap-2 rounded-full bg-(--gold) px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-(--nacht) sm:text-sm">
                            <span ref={schiriText}>Schiedsrichter</span>
                            <span ref={tempo} className="tabular-nums"/>
                        </span>
                        <span className="mb-1 h-3 w-px bg-(--gold)"/>
                    </div>
                )}
            </div>
            {mitVideo && knopf && (
                <button
                    type="button"
                    onClick={umschalten}
                    aria-label={angehalten ? 'Spielszene abspielen' : 'Spielszene anhalten'}
                    className={cn('absolute z-10 grid size-10 place-items-center rounded-full bg-black/35 text-white/80 transition-colors hover:bg-black/60 hover:text-white', knopf)}
                >
                    {angehalten ? <Play className="size-4"/> : <Pause className="size-4"/>}
                </button>
            )}
        </>
    );
}
