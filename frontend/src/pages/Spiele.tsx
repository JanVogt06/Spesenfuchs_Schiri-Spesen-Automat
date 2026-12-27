import {useState, useCallback} from 'react';
import {Meldung, Laden} from '@/components/Meldung';
import {AppShell} from '@/components/layout/AppShell';
import {AktualisierenButton} from '@/components/layout/AktualisierenButton';
import {MatchList} from '@/components/matches/MatchList';
import {useBeimOeffnen} from '@/hooks/useBeimOeffnen';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import {getAllMatches, type MatchData} from '@/lib/matches';

export function SpielePage() {
    const [matches, setMatches] = useState<MatchData[]>([]);
    const [isLoadingMatches, setIsLoadingMatches] = useState(true);
    const [matchesError, setMatchesError] = useState('');

    const loadMatches = useCallback(async () => {
        try {
            setMatches(await getAllMatches());
            setMatchesError('');
        } catch (err: unknown) {
            setMatchesError((err as Error).message);
        } finally {
            setIsLoadingMatches(false);
        }
    }, []);

    // One running state instead of a list of sessions; reloads the matches
    // as soon as the running scrape is done
    const {run, isRunning, isStarting, error, startGeneration} = useScrapeRun(loadMatches);

    useBeimOeffnen(loadMatches);

    const displayError = error || matchesError;
    const istAnmeldefehler = run?.progress?.error_code === 'DFB_CREDENTIALS_INVALID';
    const fortschritt = run?.progress;
    const gesamt = fortschritt?.total ?? 0;

    return (
        <AppShell
            titel="Spiele"
            beschreibung="Deine Ansetzungen aus DFBnet mit Spesenabrechnung, Gespann, Spielstätte und Spielbericht."
            actions={<AktualisierenButton run={run} laeuft={isStarting || isRunning} onClick={startGeneration}/>}
        >
            {displayError && (
                <Meldung art="fehler" className="mb-6">{displayError}</Meldung>
            )}

            {isRunning && (
                <Meldung art="laeuft" className="mb-6" titel="Aktualisierung läuft">
                    <p className="text-muted-foreground">
                        Die Spiele werden aus DFBnet geladen. Sie erscheinen automatisch, sobald es fertig ist.
                    </p>
                    <p className="mt-2 flex items-center justify-between gap-3">
                        {fortschritt?.step || 'Initialisierung...'}
                        <span className="font-semibold tabular-nums">
                            {gesamt > 0 ? `${fortschritt?.current}/${gesamt}` : '…'}
                        </span>
                    </p>
                    <div className="mt-1.5 h-2 border border-input">
                        <div
                            className="h-full bg-primary transition-[width] duration-500"
                            style={{width: gesamt > 0 ? `${((fortschritt?.current ?? 0) / gesamt) * 100}%` : '3%'}}
                        />
                    </div>
                </Meldung>
            )}

            {isLoadingMatches ? (
                <Laden>Lade Spiele...</Laden>
            ) : (
                <div className="space-y-4">
                    {/* Rejected credentials are reported by the notice at the top of every page */}
                    {run?.status === 'failed' && !istAnmeldefehler && (
                        <Meldung art="fehler" titel="Letzte Aktualisierung fehlgeschlagen">
                            {run.progress?.error_message || 'Bei der Aktualisierung ist ein Fehler aufgetreten.'}
                        </Meldung>
                    )}

                    <MatchList matches={matches} onReload={loadMatches}/>
                </div>
            )}
        </AppShell>
    );
}
