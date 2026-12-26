import {useState, useEffect, useCallback, useMemo} from 'react';
import {Link} from 'react-router-dom';
import {Badge} from '@/components/ui/badge';
import {Card} from '@/components/ui/card';
import {Abschnitt, Feld} from '@/components/Abschnitt';
import {Datumsfeld} from '@/components/Datumsfeld';
import {KartenZahl} from '@/components/Karten';
import {Laden, Meldung} from '@/components/Meldung';
import {Spielfeld} from '@/components/Spielfeld';
import {AppShell} from '@/components/layout/AppShell';
import {AktualisierenButton} from '@/components/layout/AktualisierenButton';
import {InstallBanner} from '@/components/pwa/InstallHinweis';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import {abstandText, zerlegeDatum} from '@/lib/datum';
import {fehlertext} from '@/lib/fehler';
import {getAllMatches, type MatchData} from '@/lib/matches';
import {anstossText, frueherZuerst, heuteIso, spielTitel} from '@/lib/spieleliste';
import {getSaisons, getSaison, summeKarten, type SaisonDetails} from '@/lib/saison';

/** Class and team type on one line, without the parts DFBnet left empty */
function klasseText(match: MatchData): string {
    return [match.spiel_info.spielklasse, match.spiel_info.mannschaftsart].filter(Boolean).join(' · ');
}

/** The one match that counts right now: when, who against whom, where, in which role */
function NaechstesSpiel({match, heute}: {match: MatchData; heute: string}) {
    const info = match.spiel_info;
    const datum = zerlegeDatum(match._datum);
    const zeit = anstossText(match);
    const klasse = klasseText(match);

    return (
        <section aria-label="Nächstes Spiel" className="platz auf-platz relative isolate overflow-hidden rounded-lg p-5 sm:p-7">
            {/* Right half of the pitch, clear of the club names */}
            <Spielfeld className="pointer-events-none absolute top-1/2 right-0 -z-10 h-[90%] -translate-y-1/2 translate-x-[68%] text-white/20 sm:h-[150%] sm:translate-x-1/2"/>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="text-muted-foreground">
                    {datum && <time dateTime={match._datum} className="font-medium text-foreground">{datum.lang}</time>}
                    {zeit && <>, <span className="font-medium text-foreground tabular-nums">{zeit}</span> Uhr</>}
                </p>
                <Badge variant="secondary" className="px-2.5 py-1 text-sm">{abstandText(match._datum, heute)}</Badge>
            </div>
            <h2 className="mt-4 text-2xl leading-tight font-semibold tracking-tight break-words sm:text-4xl">
                {info.heim_team && info.gast_team ? (
                    <>
                        <span className="block">{info.heim_team}</span>
                        <span className="sr-only"> gegen </span>
                        <span className="block">{info.gast_team}</span>
                    </>
                ) : 'Turnier'}
            </h2>
            <dl className="mt-6 flex flex-col gap-x-12 gap-y-3 border-t pt-5 text-sm sm:flex-row sm:flex-wrap">
                {match._eigene_rolle && (
                    <div>
                        <dt className="text-muted-foreground">Deine Rolle</dt>
                        <dd className="mt-0.5 font-medium">{match._eigene_rolle}</dd>
                    </div>
                )}
                {klasse && (
                    <div className="min-w-0">
                        <dt className="text-muted-foreground">Spielklasse</dt>
                        <dd className="mt-0.5 font-medium break-words">{klasse}</dd>
                    </div>
                )}
                {match.spielstaette?.name && (
                    <div className="min-w-0">
                        <dt className="text-muted-foreground">Spielstätte</dt>
                        <dd className="mt-0.5 font-medium break-words">{match.spielstaette.name}</dd>
                    </div>
                )}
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

/** Matches and cards of the running season in figures, below it roles and courses */
function SaisonStand({saison}: {saison: SaisonDetails}) {
    const {spiele, lehrgaenge} = saison;
    const gelb = summeKarten(spiele, 'heim_gelb') + summeKarten(spiele, 'gast_gelb');
    const gelbrot = summeKarten(spiele, 'heim_gelbrot') + summeKarten(spiele, 'gast_gelbrot');
    const rot = summeKarten(spiele, 'heim_rot') + summeKarten(spiele, 'gast_rot');
    const schnitt = spiele.length > 0
        ? ((gelb + gelbrot + rot) / spiele.length)
            .toLocaleString('de-DE', {minimumFractionDigits: 1, maximumFractionDigits: 1})
        : '–';

    return (
        <>
            <dl className="mb-3 flex gap-10">
                <div>
                    <dd className="text-3xl font-semibold tracking-tight tabular-nums">{spiele.length}</dd>
                    <dt className="mt-0.5 text-sm text-muted-foreground">{spiele.length === 1 ? 'Spiel' : 'Spiele'}</dt>
                </div>
                <div>
                    <dd className="text-3xl font-semibold tracking-tight tabular-nums">{schnitt}</dd>
                    <dt className="mt-0.5 text-sm text-muted-foreground">Karten je Spiel</dt>
                </div>
            </dl>
            {gelb + gelbrot + rot > 0 && (
                <Feld label="Karten" zahl><KartenZahl gelb={gelb} gelbrot={gelbrot} rot={rot}/></Feld>
            )}
            {saison.einsaetze
                .filter((e) => e.geleitet && e.geleitet !== '-')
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
    const [isLoading, setIsLoading] = useState(true);
    const [ladeFehler, setLadeFehler] = useState('');

    const loadAlles = useCallback(async () => {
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

            {isLoading ? (
                <Laden>Lade Übersicht...</Laden>
            ) : (
                <div className="space-y-4">
                    {naechstes ? (
                        <NaechstesSpiel match={naechstes} heute={heute}/>
                    ) : (
                        <Card className="px-5 py-6">
                            <p>Zurzeit steht keine kommende Ansetzung in deinem DFBnet-Konto.</p>
                        </Card>
                    )}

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
