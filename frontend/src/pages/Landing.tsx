import {useEffect, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ChevronDown} from 'lucide-react';
import {Marke} from '@/components/Marke';
import {Spielszene} from '@/components/spielszene/Spielszene';
import weiterspielen from '@/components/spielszene/weiterspielen.jpg';
import {FAIRPLAY, FAQS, SPESENSAETZE, WEITERES} from '@/components/landing/inhalte';
import {Saisontafel} from '@/components/landing/Saisontafel';
import {Spieltag} from '@/components/landing/Spieltag';
import {kopfzeile} from '@/components/tabelle';
import {Button} from '@/components/ui/button';
import {api} from '@/lib/api';
import {isAuthenticated} from '@/lib/auth';
import {cn} from '@/lib/utils';

const MAIL = 'spesen-generator@jan-vogt.dev';

/** Inner frame of all sections so the edges line up */
const RAHMEN = 'mx-auto w-full max-w-6xl px-4 sm:px-6';

/** The header lies on the match scene without a surface of its own until the page has scrolled past the text */
function useUeberDerSzene(): boolean {
    const pruefen = () => window.scrollY < window.innerHeight * 0.6;
    const [darueber, setDarueber] = useState(pruefen);
    useEffect(() => {
        const beimScrollen = () => setDarueber(pruefen());
        window.addEventListener('scroll', beimScrollen, {passive: true});
        return () => window.removeEventListener('scroll', beimScrollen);
    }, []);
    return darueber;
}

function Kopfzeile({angemeldet}: {angemeldet: boolean}) {
    const frei = useUeberDerSzene();
    return (
        <header data-frei={frei} className="kopfleiste auf-platz sticky top-0 z-40">
            <div className={cn(RAHMEN, 'flex h-16 items-center justify-between gap-3')}>
                <Link to="/" aria-label="Spesenfuchs, Startseite" className="flex"><Marke/></Link>
                <nav aria-label="Zugang" className="flex items-center gap-1 sm:gap-2">
                    {angemeldet ? (
                        <Button asChild variant="secondary"><Link to="/dashboard">Zur Übersicht</Link></Button>
                    ) : (
                        <>
                            <Button asChild variant="ghost" className="px-3">
                                <Link to="/login">Anmelden</Link>
                            </Button>
                            {/* Too narrow for both on phones; the button to register is in the picture there */}
                            <Button asChild variant="secondary" className="hidden sm:inline-flex"><Link to="/register">Registrieren</Link></Button>
                        </>
                    )}
                </nav>
            </div>
        </header>
    );
}

/** Number of recorded matches; nothing is shown until - or unless - it arrives */
function useErfassteSpiele(): number | null {
    const [spiele, setSpiele] = useState<number | null>(null);
    useEffect(() => {
        api.get('/api/stats/public')
            .then((response) => {
                const anzahl = Number(response.data?.matches_total);
                if (Number.isFinite(anzahl) && anzahl > 0) setSpiele(anzahl);
            })
            .catch(() => undefined);
    }, []);
    return spiele;
}

function Aufruf({angemeldet, className}: {angemeldet: boolean; className?: string}) {
    return (
        <Button asChild size="lg" className={cn('h-13 px-7 font-semibold', className)}>
            {angemeldet
                ? <Link to="/dashboard">Zu deinen Ansetzungen</Link>
                : <Link to="/register">Kostenlos registrieren</Link>}
        </Button>
    );
}

function Hero({angemeldet}: {angemeldet: boolean}) {
    return (
        // The header lies on top of the scene, hence the negative margin
        <section className="auf-platz relative isolate -mt-16 flex h-svh max-h-[67.5rem] min-h-[40rem] flex-col justify-end overflow-hidden bg-(--nacht)">
            <Spielszene
                nah
                horizont={0.27}
                horizontSchmal={0.25}
                knopf="top-20 right-4 sm:right-6"
                schleier="bg-[linear-gradient(to_bottom,rgb(6_14_9/0.6),transparent_16%),linear-gradient(to_top,var(--nacht)_3%,rgb(6_14_9/0.9)_34%,rgb(6_14_9/0.3)_54%,transparent_66%)] lg:bg-[linear-gradient(to_bottom,rgb(6_14_9/0.55),transparent_16%),linear-gradient(to_top,var(--nacht)_2%,rgb(6_14_9/0.86)_24%,rgb(6_14_9/0.35)_46%,transparent_62%)]"
            />
            <div className={cn(RAHMEN, 'pb-[clamp(2rem,6vh,4.5rem)]')}>
                <h1 className="font-display text-[clamp(2.1rem,0.4rem+7vw,6.4rem)] leading-[0.95] font-extrabold">
                    Abpfiff für <span className="block">den Papierkram</span>
                </h1>
                <div className="mt-5 flex flex-col gap-x-14 gap-y-6 lg:mt-7 lg:flex-row lg:items-start lg:justify-between">
                    <p className="max-w-xl text-lg text-white/85 sm:text-xl">
                        Du leitest das Spiel. Spesenfuchs holt die Ansetzung aus DFBnet, kennt Satz und Gespann und
                        schreibt die Abrechnung.
                    </p>
                    <div className="grid shrink-0 gap-2 sm:w-fit">
                        <Aufruf angemeldet={angemeldet}/>
                        <p className="text-center text-sm text-white/70">Für alle Schiedsrichter in Thüringen</p>
                    </div>
                </div>
            </div>
        </section>
    );
}

function Bereich({titel, text, children, id}: {titel: string; text?: ReactNode; children: ReactNode; id: string}) {
    return (
        <section aria-labelledby={id} className={RAHMEN}>
            <div className="grid gap-x-16 gap-y-8 border-t py-14 sm:py-20 lg:grid-cols-[1fr_1.9fr]">
                <div>
                    <h2 id={id} className="font-display text-3xl leading-[1.05] font-extrabold text-balance sm:text-[2.7rem]">{titel}</h2>
                    {text && <div className="mt-3 max-w-sm text-muted-foreground">{text}</div>}
                </div>
                <div className="min-w-0">{children}</div>
            </div>
        </section>
    );
}

function Saetze() {
    return (
        <Bereich
            id="saetze"
            titel="Die Sätze stehen schon drin"
            text={(
                <p>
                    Spielklasse und Mannschaftsart kommen aus der Ansetzung, der Betrag aus §2 der
                    TFV-Spesenordnung, Stand 01.07.2025.
                </p>
            )}
        >
            <div className="flaeche px-5 py-2 sm:px-6">
                <table className="w-full tabular-nums">
                    <thead>
                        <tr className={cn(kopfzeile, '[&>th]:py-2.5')}>
                            <th className="text-left">Spielklasse</th>
                            <th className="text-right">SR</th>
                            <th className="text-right">SRA</th>
                        </tr>
                    </thead>
                    <tbody>
                        {SPESENSAETZE.map((satz) => (
                            <tr key={satz.klasse} className="border-b last:border-b-0 [&>td]:py-2.5">
                                <td>{satz.klasse}</td>
                                <td className="w-20 text-right font-medium whitespace-nowrap">{satz.sr},00 €</td>
                                <td className="w-20 text-right whitespace-nowrap">{satz.sra},00 €</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Bereich>
    );
}

/** Title and text in two columns */
function Punkte({eintraege}: {eintraege: {title: string; description: string}[]}) {
    return (
        <dl className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
            {eintraege.map((eintrag) => (
                <div key={eintrag.title}>
                    <dt className="text-lg font-semibold">{eintrag.title}</dt>
                    <dd className="mt-1.5 text-muted-foreground">{eintrag.description}</dd>
                </div>
            ))}
        </dl>
    );
}

function Fragen() {
    return (
        <Bereich
            id="fragen"
            titel="Fragen und Antworten"
            text={(
                <p>
                    Etwas offen geblieben oder einen Fehler gefunden? Schreib mir, ich antworte selbst:{' '}
                    <a href={`mailto:${MAIL}`} className="font-semibold break-words text-primary underline underline-offset-2 hover:no-underline">
                        {MAIL}
                    </a>
                </p>
            )}
        >
            <div className="flaeche">
                {FAQS.map((faq) => (
                    <details key={faq.question} name="fragen" className="group border-b last:border-b-0">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium sm:px-6 [&::-webkit-details-marker]:hidden">
                            {faq.question}
                            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"/>
                        </summary>
                        <div className="max-w-prose px-5 pb-5 text-muted-foreground sm:px-6">
                            {Array.isArray(faq.answer) ? (
                                <ul className="list-disc space-y-1.5 pl-5">
                                    {faq.answer.map((punkt) => <li key={punkt}>{punkt}</li>)}
                                </ul>
                            ) : <p>{faq.answer}</p>}
                        </div>
                    </details>
                ))}
            </div>
        </Bereich>
    );
}

/** The last picture of the scene: the referee waves play on */
function Abschluss({angemeldet}: {angemeldet: boolean}) {
    return (
        <footer className="auf-platz bg-(--nacht)">
            <div className="relative isolate flex min-h-[min(92svh,54rem)] flex-col justify-end overflow-hidden">
                <img
                    src={weiterspielen}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 -z-10 size-full origin-[68%_52%] scale-118 object-cover object-[62%_40%]"
                />
                <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,var(--nacht)_1%,rgb(6_14_9/0.62)_34%,transparent_62%)]"/>
                <div className={cn(RAHMEN, 'pb-14 sm:pb-20')}>
                    <h2 className="font-display text-[clamp(2.4rem,0.5rem+8.2vw,7.2rem)] leading-none font-extrabold">Weiterspielen.</h2>
                    <p className="mt-4 text-xl sm:text-2xl">Den Rest macht Spesenfuchs.</p>
                    <Aufruf angemeldet={angemeldet} className="mt-7"/>
                </div>
            </div>
            <div className={cn(RAHMEN, 'flex flex-wrap items-center justify-between gap-x-8 gap-y-3 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground')}>
                <p>© {new Date().getFullYear()} Jan Vogt. Für Schiedsrichter des Thüringer Fußball-Verbandes.</p>
                <p className="flex gap-6">
                    <Link to="/datenschutz" className="hover:text-foreground">Datenschutz</Link>
                    <a href={`mailto:${MAIL}`} className="hover:text-foreground">Kontakt</a>
                </p>
            </div>
        </footer>
    );
}

export function LandingPage() {
    const [angemeldet] = useState(isAuthenticated);
    const erfassteSpiele = useErfassteSpiele();

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Kopfzeile angemeldet={angemeldet}/>
            <main>
                <Hero angemeldet={angemeldet}/>
                <Spieltag/>
                <Saisontafel erfassteSpiele={erfassteSpiele}/>
                <Bereich id="weiteres" titel="Was sonst noch drinsteckt">
                    <Punkte eintraege={WEITERES}/>
                </Bereich>
                <Saetze/>
                <Bereich
                    id="fairplay"
                    titel="Fair zu deinen Daten"
                    text={(
                        <>
                            <p>Du gibst Spesenfuchs deinen DFBnet-Zugang. Dafür bekommst du klare Zusagen.</p>
                            <p className="mt-3">
                                <Link to="/datenschutz" className="font-semibold text-primary underline underline-offset-2 hover:no-underline">
                                    Datenschutzerklärung
                                </Link>
                            </p>
                        </>
                    )}
                >
                    <Punkte eintraege={FAIRPLAY}/>
                </Bereich>
                <Fragen/>
            </main>
            <Abschluss angemeldet={angemeldet}/>
        </div>
    );
}
