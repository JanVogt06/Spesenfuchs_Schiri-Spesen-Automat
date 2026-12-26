import {useEffect, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ChevronDown} from 'lucide-react';
import {Marke} from '@/components/Marke';
import {Stadion} from '@/components/stadion/Stadion';
import {Vorschau} from '@/components/landing/Vorschau';
import {FAIRPLAY, FAQS, FUNKTIONEN, SCHRITTE, SPESENSAETZE} from '@/components/landing/inhalte';
import {kopfzeile} from '@/components/tabelle';
import {Button} from '@/components/ui/button';
import {api} from '@/lib/api';
import {isAuthenticated} from '@/lib/auth';
import {cn} from '@/lib/utils';

const MAIL = 'spesen-generator@jan-vogt.dev';

/** Inner frame of all sections so the edges line up */
const RAHMEN = 'mx-auto w-full max-w-6xl px-4 sm:px-6';

function Kopfzeile({angemeldet}: {angemeldet: boolean}) {
    return (
        <header className="kopfleiste auf-platz sticky top-0 z-40">
            <div className={cn(RAHMEN, 'flex h-16 items-center justify-between gap-3')}>
                <Link to="/" aria-label="Spesenfuchs, Startseite" className="flex"><Marke/></Link>
                <nav aria-label="Zugang" className="flex items-center gap-1 sm:gap-2">
                    {angemeldet ? (
                        <Button asChild><Link to="/dashboard">Zur Übersicht</Link></Button>
                    ) : (
                        <>
                            <Button asChild variant="ghost" className="px-3">
                                <Link to="/login">Anmelden</Link>
                            </Button>
                            <Button asChild className="px-3 sm:px-4"><Link to="/register">Registrieren</Link></Button>
                        </>
                    )}
                </nav>
            </div>
        </header>
    );
}

/** Horizon low enough that the headline stands in front of the stands, not of the match */
const KAMERA = {horizont: 0.56};
const KAMERA_SCHMAL = {horizont: 0.6, ausschnitt: 76};
/** Close to the touchline, for the end of the page */
const KAMERA_TIEF = {hoehe: 11, abstand: 17, neigung: 0.2, ausschnitt: 58, horizont: 0.52, mitte: 0.55};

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
        <Button asChild size="lg" className={className}>
            {angemeldet
                ? <Link to="/dashboard">Zu deinen Ansetzungen</Link>
                : <Link to="/register">Kostenlos registrieren</Link>}
        </Button>
    );
}

function Hero({angemeldet}: {angemeldet: boolean}) {
    const spiele = useErfassteSpiele();

    return (
        <>
            {/* The header lies on top of the stadium, hence the negative margin */}
            <section className="auf-platz relative isolate -mt-16 flex min-h-[44rem] flex-col overflow-hidden bg-(--platz) sm:h-[min(100svh,60rem)]">
                <Stadion className="-z-10" kamera={KAMERA} schmal={KAMERA_SCHMAL}/>
                {/* Keeps the text readable in front of the stands */}
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(4_17_11/0.45),rgb(4_17_11/0.62)_22%,rgb(4_17_11/0.5)_40%,transparent_58%)]"/>
                <div className={cn(RAHMEN, 'pt-28 sm:pt-32')}>
                    <h1 className="font-display text-[clamp(1.8rem,0.5rem+5.6vw,5.4rem)] leading-[0.98] font-extrabold">
                        Deine Schiri-Saison{' '}
                        <span className="block">an einem Ort</span>
                    </h1>
                    <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                        <p className="max-w-xl text-lg text-white/90">
                            Ansetzungen, fertige Spesenabrechnungen, Spielberichte, Statistik und Beobachtungen:
                            Spesenfuchs holt alles aus DFBnet und hält es von allein aktuell.
                        </p>
                        <div className="shrink-0"><Aufruf angemeldet={angemeldet}/></div>
                    </div>
                </div>
            </section>
            <section aria-label="Einblick in die Anwendung" className={cn(RAHMEN, 'relative -mt-24 pb-6 sm:-mt-36')}>
                <Vorschau/>
                <p className="mt-4 text-sm text-muted-foreground">
                    Kostenlos für alle Schiedsrichter in Thüringen.
                    {spiele !== null && <> Bisher {spiele.toLocaleString('de-DE')} Spiele erfasst.</>}
                </p>
            </section>
        </>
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

function Ablauf() {
    return (
        <Bereich id="ablauf" titel="So funktioniert es">
            <ol className="space-y-8">
                {SCHRITTE.map((schritt, i) => (
                    <li key={schritt.title} className="flex gap-4 sm:gap-5">
                        <span aria-hidden="true" className="w-10 shrink-0 font-display text-4xl leading-none font-extrabold text-primary tabular-nums sm:w-14 sm:text-5xl">
                            {i + 1}
                        </span>
                        <div className="pt-1">
                            <h3 className="text-lg font-semibold">{schritt.title}</h3>
                            <p className="mt-1 max-w-prose text-muted-foreground">{schritt.description}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{schritt.wann}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </Bereich>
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

function Abschluss({angemeldet}: {angemeldet: boolean}) {
    return (
        <footer className={cn(RAHMEN, 'pb-[max(1.5rem,env(safe-area-inset-bottom))]')}>
            <div className="platz auf-platz relative isolate overflow-hidden min-h-[34rem] rounded-xl px-6 py-12 sm:px-12 sm:py-14">
                <Stadion className="-z-10" kamera={KAMERA_TIEF}/>
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(4_17_11/0.8),rgb(4_17_11/0.4)_60%,transparent)]"/>
                <h2 className="max-w-xl font-display text-3xl leading-[1.02] font-extrabold sm:text-5xl">
                    Bereit für deine nächste Ansetzung
                </h2>
                <p className="mt-3 max-w-lg text-lg">
                    Registrieren und DFBnet-Zugang hinterlegen. Der nächste Abruf läuft nachts um 3 Uhr, oder
                    du startest ihn sofort selbst.
                </p>
                <Aufruf angemeldet={angemeldet} className="mt-7"/>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-sm text-muted-foreground">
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

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Kopfzeile angemeldet={angemeldet}/>
            <main>
                <Hero angemeldet={angemeldet}/>
                <Bereich
                    id="funktionen"
                    titel="Was drinsteckt"
                    text={<p>Von der Ansetzung bis zur Beobachtung, alles aus deinen DFBnet-Daten und ohne Abtippen.</p>}
                >
                    <Punkte eintraege={FUNKTIONEN}/>
                </Bereich>
                <Ablauf/>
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
