import {useState, useEffect, useCallback, useMemo, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {Loader2} from 'lucide-react';
import {Abschnitt, Feld} from '@/components/Abschnitt';
import {Datumsfeld} from '@/components/Datumsfeld';
import {KartenZahl} from '@/components/Karten';
import {Meldung} from '@/components/Meldung';
import {MiniBalken, MiniLinie} from '@/components/Mini';
import {Stadion} from '@/components/stadion/Stadion';
import {AppShell} from '@/components/layout/AppShell';
import {AktualisierenButton} from '@/components/layout/AktualisierenButton';
import {InstallBanner} from '@/components/pwa/InstallHinweis';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import {getBeobachtungen, notenVerlauf, type BeobachtungsDaten} from '@/lib/beobachtungen';
import {abstandText, zerlegeDatum} from '@/lib/datum';
import {fehlertext} from '@/lib/fehler';
import {getAllMatches, type MatchData} from '@/lib/matches';
import {anstossText, frueherZuerst, heuteIso, spielTitel} from '@/lib/spieleliste';
import {getSaisons, getSaison, summeKarten, type SaisonDetails} from '@/lib/saison';
import {getStatistik, monatsName, type Statistik} from '@/lib/statistik';

/** Class and team type on one line, without the parts DFBnet left empty */
function klasseText(match: MatchData): string {
    return [match.spiel_info.spielklasse, match.spiel_info.mannschaftsart].filter(Boolean).join(' · ');
}

/** Camera of the stage: the crew on the right, the text on the left stands clear */
const KAMERA = {horizont: 0.4, mitte: 0.66, ausschnitt: 74};
/** On phones the match is played below the text */
const KAMERA_SCHMAL = {horizont: 0.64, mitte: 0.5, ausschnitt: 66};

/** The stadium the page opens with; the boards show the next match */
function Buehne({match, children}: {match?: MatchData; children: ReactNode}) {
    const {heim_team: heim, gast_team: gast} = match?.spiel_info ?? {};
    return (
        <div className="auf-platz relative isolate -mt-14 overflow-hidden bg-(--platz) lg:-mt-16">
            <Stadion
                className="-z-10"
                kamera={KAMERA}
                schmal={KAMERA_SCHMAL}
                bande={heim && gast ? `${heim} – ${gast}` : undefined}
                ich={match?._eigene_rolle ?? undefined}
            />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(4_17_11/0.85),rgb(4_17_11/0.4)_55%,transparent_68%)] lg:bg-[linear-gradient(to_right,rgb(4_17_11/0.94),rgb(4_17_11/0.72)_34%,transparent_62%)]"/>
            <div className="app-rahmen flex min-h-[43rem] flex-col pt-24 pb-24 lg:min-h-[35rem] lg:justify-center lg:pt-20">
                {children}
            </div>
        </div>
    );
}

/** The one match that counts right now: when, who against whom, where, in which role */
function NaechstesSpiel({match, heute}: {match: MatchData; heute: string}) {
    const info = match.spiel_info;
    const datum = zerlegeDatum(match._datum);
    const zeit = anstossText(match);
    const angaben = [
        {label: 'Deine Rolle', wert: match._eigene_rolle},
        {label: 'Spielklasse', wert: klasseText(match)},
        {label: 'Spielstätte', wert: match.spielstaette?.name},
    ].filter((angabe) => angabe.wert);

    return (
        <section aria-label="Nächstes Spiel" className="max-w-2xl">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-lg">
                <span className="rounded-full bg-(--flutlicht) px-3 py-0.5 text-base font-semibold text-(--platz)">
                    {abstandText(match._datum, heute)}
                </span>
                {datum && <time dateTime={match._datum}>{datum.lang}</time>}
                {zeit && <span><span className="font-semibold tabular-nums">{zeit}</span> Uhr</span>}
            </p>
            <h2 className="mt-5 font-display text-[clamp(1.9rem,1.3rem+2vw,3rem)] leading-[1.02] font-extrabold break-words">
                {info.heim_team && info.gast_team ? (
                    <>
                        <span className="block">{info.heim_team}</span>
                        <span className="sr-only"> gegen </span>
                        <span className="block">{info.gast_team}</span>
                    </>
                ) : 'Turnier'}
            </h2>
            <dl className="mt-7 flex flex-wrap gap-2">
                {angaben.map((angabe) => (
                    <div key={angabe.label} className="min-w-0 rounded-md border bg-black/45 px-3.5 py-2 backdrop-blur-sm">
                        <dt className="text-xs text-muted-foreground">{angabe.label}</dt>
                        <dd className="font-semibold break-words">{angabe.wert}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

function WeiteresSpiel({match}: {match: MatchData}) {
    return (
        <li className="flex gap-4 border-b py-3 first:pt-0 last:border-b-0 last:pb-0">
            <Datumsfeld iso={match._datum} uhrzeit={anstossText(match)}/>
            <div className="min-w-0 self-center text-sm">
                <p className="text-base leading-snug font-semibold break-words">{spielTitel(match, 'Turnier')}</p>
                <p className="text-muted-foreground">
                    {[match._eigene_rolle, klasseText(match)].filter(Boolean).join(' · ')}
                </p>
                {match.spielstaette?.name && (
                    <p className="break-words text-muted-foreground">{match.spielstaette.name}</p>
                )}
            </div>
        </li>
    );
}

const zahlText = (wert: number, stellen = 0) =>
    wert.toLocaleString('de-DE', {minimumFractionDigits: stellen, maximumFractionDigits: stellen});

const anzahlText = (n: number, einzahl: string, mehrzahl: string) => `${n} ${n === 1 ? einzahl : mehrzahl}`;

/** A figure of the season with its course; leads to the page with the details */
function Kachel({label, wert, zusatz, ziel, children}: {
    label: string; wert: string; zusatz?: string; ziel: string; children?: ReactNode;
}) {
    return (
        <Link to={ziel} className="flaeche group flex flex-col justify-between gap-4 p-4 transition-transform hover:-translate-y-0.5 motion-reduce:transform-none sm:p-5">
            <dl>
                <dd className="font-display text-3xl leading-none font-extrabold tabular-nums sm:text-[2.6rem]">{wert}</dd>
                <dt className="mt-2 text-sm font-medium">{label}</dt>
                {zusatz && <dd className="text-sm text-muted-foreground">{zusatz}</dd>}
            </dl>
            {children}
        </Link>
    );
}

/** The season so far in four figures; expenses and grades appear once they are loaded */
function SaisonKacheln({saison, statistik, beobachtungen}: {
    saison: SaisonDetails; statistik: Statistik | null; beobachtungen: BeobachtungsDaten | null;
}) {
    const {spiele} = saison;
    const karten = kartenSumme(spiele);
    const monate = useMemo(() => {
        const zaehler = new Map<string, number>();
        for (const {datum} of [...spiele].sort((a, b) => a.datum.localeCompare(b.datum))) {
            zaehler.set(datum.slice(0, 7), (zaehler.get(datum.slice(0, 7)) ?? 0) + 1);
        }
        return [...zaehler].map(([monat, anzahl]) => ({
            text: `${monatsName(monat)}: ${anzahlText(anzahl, 'Spiel', 'Spiele')}`, wert: anzahl,
        }));
    }, [spiele]);
    const noten = useMemo(() => notenVerlauf(beobachtungen?.beobachtungen ?? []), [beobachtungen]);
    const note = noten?.saisons.at(-1);
    const geschaetzt = (statistik?.fahrtkosten.geschaetzt ?? 0) > 0;

    return (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
            <Kachel ziel="/saison" label={spiele.length === 1 ? 'Spiel' : 'Spiele'} wert={String(spiele.length)} zusatz="in dieser Saison">
                {monate.length > 1 && <MiniBalken label="Spiele je Monat" werte={monate}/>}
            </Kachel>
            {statistik && statistik.spiele > 0 && (
                <Kachel
                    ziel="/statistik" label="Spesen und Fahrt" wert={`${zahlText(statistik.gesamt)} €`}
                    zusatz={geschaetzt ? 'Fahrt teils geschätzt' : `Ø ${zahlText(statistik.gesamt / statistik.spiele)} € je Spiel`}
                >
                    <MiniBalken
                        label="Spesen und Fahrtkosten je Monat"
                        werte={statistik.monate.map((m) => {
                            const summe = m.spesen + m.fahrt_erfasst + m.fahrt_geschaetzt;
                            return {text: `${monatsName(m.monat)}: ${zahlText(summe)} €`, wert: summe};
                        })}
                    />
                </Kachel>
            )}
            <Kachel ziel="/saison" label="Karten je Spiel" wert={spiele.length > 0 ? zahlText(karten.gesamt / spiele.length, 1) : '–'}>
                <KartenZahl gelb={karten.gelb} gelbrot={karten.gelbrot} rot={karten.rot} className="flex-wrap text-lg font-semibold"/>
            </Kachel>
            {noten && note && (
                <Kachel
                    ziel="/beobachtungen" label={`Note als ${noten.kurz}`} wert={zahlText(note.schnitt, 1)}
                    zusatz={`${anzahlText(note.anzahl, 'Beobachtung', 'Beobachtungen')} ${note.saison}`}
                >
                    {noten.saisons.length > 1 && (
                        <MiniLinie
                            label="Schnitt je Saison"
                            werte={noten.saisons.map((s) => ({text: `${s.saison}: ${zahlText(s.schnitt, 1)}`, wert: s.schnitt}))}
                        />
                    )}
                </Kachel>
            )}
        </div>
    );
}

function kartenSumme(spiele: SaisonDetails['spiele']) {
    const gelb = summeKarten(spiele, 'heim_gelb') + summeKarten(spiele, 'gast_gelb');
    const gelbrot = summeKarten(spiele, 'heim_gelbrot') + summeKarten(spiele, 'gast_gelbrot');
    const rot = summeKarten(spiele, 'heim_rot') + summeKarten(spiele, 'gast_rot');
    return {gelb, gelbrot, rot, gesamt: gelb + gelbrot + rot};
}

/** Appearances per role and the courses of the running season */
function SaisonStand({saison}: {saison: SaisonDetails}) {
    const {lehrgaenge} = saison;
    return (
        <>
            {saison.einsaetze
                .filter((e) => e.geleitet && e.geleitet !== '-' && e.rolle !== 'Summe')
                .map((e) => <Feld key={e.rolle} label={e.rolle} zahl>{e.geleitet}</Feld>)}
            {lehrgaenge && (
                <>
                    <Feld label="Lehrabende" zahl>{lehrgaenge.lehrabend || '–'}</Feld>
                    <Feld label="Leistungsprüfung" zahl>{lehrgaenge.leistungspruefung || '–'}</Feld>
                </>
            )}
        </>
    );
}

const mehrLink = 'font-medium text-primary underline-offset-4 hover:underline';

export function DashboardPage() {
    const [matches, setMatches] = useState<MatchData[]>([]);
    const [saison, setSaison] = useState<SaisonDetails | null>(null);
    const [statistik, setStatistik] = useState<Statistik | null>(null);
    const [beobachtungen, setBeobachtungen] = useState<BeobachtungsDaten | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [ladeFehler, setLadeFehler] = useState('');

    const loadAlles = useCallback(async () => {
        // Not awaited: the statistics may have to look up routes first, and the
        // page has enough to show without these two
        getStatistik(null).then(setStatistik).catch(() => setStatistik(null));
        getBeobachtungen().then(setBeobachtungen).catch(() => setBeobachtungen(null));

        try {
            // Both sources in parallel; the season data is optional, the
            // dashboard should show something even without it.
            const [spiele, saisons] = await Promise.all([
                getAllMatches(),
                getSaisons().catch(() => []),
            ]);
            setMatches(spiele);

            if (saisons.length > 0) {
                setSaison(await getSaison(saisons[0].saison).catch(() => null));
            } else {
                setSaison(null);
            }
            setLadeFehler('');
        } catch (err: unknown) {
            setLadeFehler(fehlertext(err, 'Die Übersicht konnte nicht geladen werden.'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    const {run, isRunning, isStarting, error, startGeneration} = useScrapeRun(loadAlles);

    useEffect(() => {
        loadAlles();
    }, [loadAlles]);

    const heute = heuteIso();

    const [naechstes, ...danach] = useMemo(
        () => matches
            .filter((m) => (m._datum || '') >= heute && !m._missing_since)
            .sort(frueherZuerst)
            .slice(0, 4),
        [matches, heute],
    );

    const displayError = error || ladeFehler;

    return (
        <AppShell
            titel="Übersicht"
            buehne={(
                <Buehne match={naechstes}>
                    {isLoading ? (
                        <p className="flex items-center gap-2.5"><Loader2 className="size-5 animate-spin"/>Lade Übersicht...</p>
                    ) : naechstes ? (
                        <NaechstesSpiel match={naechstes} heute={heute}/>
                    ) : (
                        <p className="max-w-lg font-display text-2xl leading-tight font-bold sm:text-3xl">
                            Zurzeit steht keine kommende Ansetzung in deinem DFBnet-Konto.
                        </p>
                    )}
                </Buehne>
            )}
            actions={<AktualisierenButton run={run} laeuft={isStarting || isRunning} onClick={startGeneration}/>}
        >
            <InstallBanner/>

            {displayError && <Meldung art="fehler" className="mb-6">{displayError}</Meldung>}

            {isRunning && (
                <Meldung art="laeuft" className="mb-6">
                    {run?.progress?.step || 'Aktualisierung läuft...'} Die Übersicht aktualisiert sich
                    automatisch, sobald der Abruf fertig ist.
                </Meldung>
            )}

            {!isLoading && (
                <div className="space-y-4">
                    {saison && <SaisonKacheln saison={saison} statistik={statistik} beobachtungen={beobachtungen}/>}

                    <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
                        <Abschnitt titel="Danach" rechts={<Link to="/spiele" className={mehrLink}>Alle Spiele</Link>}>
                            {danach.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Keine weitere Ansetzung.</p>
                            ) : (
                                <ul>{danach.map((match) => <WeiteresSpiel key={match._id} match={match}/>)}</ul>
                            )}
                        </Abschnitt>

                        <Abschnitt
                            titel={saison ? `Saison ${saison.saison}` : 'Saison'}
                            rechts={<Link to="/saison" className={mehrLink}>Details</Link>}
                        >
                            {saison ? <SaisonStand saison={saison}/> : (
                                <p className="text-sm text-muted-foreground">Noch keine Saisondaten abgerufen.</p>
                            )}
                        </Abschnitt>
                    </div>
                </div>
            )}
        </AppShell>
    );
}
