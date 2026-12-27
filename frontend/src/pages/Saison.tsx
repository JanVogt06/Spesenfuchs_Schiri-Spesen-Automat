import {useState, useEffect, useCallback} from 'react';
import {Meldung, Laden, Leer} from '@/components/Meldung';
import {fehlertext} from '@/lib/fehler';
import {Auswahl} from '@/components/Auswahl';
import {AppShell} from '@/components/layout/AppShell';
import {AktualisierenButton} from '@/components/layout/AktualisierenButton';
import {SaisonBilanz} from '@/components/saison/SaisonBilanz';
import {SaisonSpiele} from '@/components/saison/SaisonSpiele';
import {useBeimOeffnen} from '@/hooks/useBeimOeffnen';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import {getSaisons, getSaison, type SaisonUebersicht, type SaisonDetails} from '@/lib/saison';
import {cn} from '@/lib/utils';

export function SaisonPage() {
    const [saisons, setSaisons] = useState<SaisonUebersicht[]>([]);
    const [gewaehlt, setGewaehlt] = useState<string | null>(null);
    const [details, setDetails] = useState<SaisonDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    // The season whose details could not be loaded, so that the page stops waiting for them
    const [gescheitert, setGescheitert] = useState<string | null>(null);
    const [ladeFehler, setLadeFehler] = useState('');

    const loadSaisons = useCallback(async () => {
        try {
            const liste = await getSaisons();
            setSaisons(liste);
            setLadeFehler('');

            // On first load show the latest season; after a fetch keep the
            // selected one as long as it still exists.
            setGewaehlt((bisher) => {
                if (bisher && liste.some((s) => s.saison === bisher)) return bisher;
                return liste.length > 0 ? liste[0].saison : null;
            });
        } catch (err: unknown) {
            setLadeFehler(fehlertext(err, 'Die Saisons konnten nicht geladen werden.'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    // The season data is read along with the regular fetch, so the page
    // hangs on the same run as the dashboard
    const {run, isRunning, isStarting, error, startGeneration} = useScrapeRun(loadSaisons);

    useBeimOeffnen(loadSaisons);

    // Also after every fetch: it replaces the list, and the season shown may have new matches
    useEffect(() => {
        if (!gewaehlt) return;

        let abgebrochen = false;

        getSaison(gewaehlt)
            .then((daten) => {
                // A quick click on another season must not be overwritten by the
                // slower, older response.
                if (abgebrochen) return;
                setDetails(daten);
                setGescheitert(null);
                setLadeFehler('');
            })
            .catch((err: unknown) => {
                if (abgebrochen) return;
                setGescheitert(gewaehlt);
                setLadeFehler(fehlertext(err, 'Die Saison konnte nicht geladen werden.'));
            });

        return () => {
            abgebrochen = true;
        };
    }, [gewaehlt, saisons]);

    // Until the new season is there, the previous one stays visible, dimmed
    const passend = details?.saison === gewaehlt;
    const laedtDetails = !passend && gescheitert !== gewaehlt;

    const displayError = error || ladeFehler;

    return (
        <AppShell
            titel="Saison"
            beschreibung="Geleitete Spiele mit Ergebnis und Karten, dazu Einsatzbilanz und Lehrgänge – je Saison."
            actions={<AktualisierenButton run={run} laeuft={isStarting || isRunning} onClick={startGeneration}/>}
        >
            {displayError && (
                <Meldung art="fehler" className="mb-6">{displayError}</Meldung>
            )}

            {isRunning && (
                <Meldung art="laeuft" className="mb-6">
                    {run?.progress?.step || 'Aktualisierung läuft...'} Die Saisondaten werden am Ende
                    des Abrufs mitgelesen und erscheinen hier automatisch.
                </Meldung>
            )}

            {isLoading ? (
                <Laden>Lade Saisons...</Laden>
            ) : saisons.length === 0 ? (
                <Leer titel="Noch keine Saisondaten">
                    Sie werden beim nächsten Abruf aus DFBnet mitgeladen – über den Button oben
                    oder automatisch in der Nacht.
                </Leer>
            ) : (
                <div className="space-y-4">
                    <Auswahl
                        label="Saison"
                        eintraege={saisons.map((s) => ({wert: s.saison, label: s.saison, anzahl: s.spiele}))}
                        gewaehlt={gewaehlt}
                        onWaehlen={setGewaehlt}
                    />

                    {laedtDetails && !details ? (
                        <Laden>Lade Saison...</Laden>
                    ) : details && (passend || laedtDetails) ? (
                        <div className={cn('space-y-4', laedtDetails && 'opacity-60')}>
                            <SaisonBilanz einsaetze={details.einsaetze} lehrgaenge={details.lehrgaenge}/>
                            <SaisonSpiele spiele={details.spiele}/>
                        </div>
                    ) : null}
                </div>
            )}
        </AppShell>
    );
}
