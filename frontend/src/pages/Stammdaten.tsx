import {useState, useCallback} from 'react';
import {Meldung, Laden, Leer} from '@/components/Meldung';
import {AppShell} from '@/components/layout/AppShell';
import {AktualisierenButton} from '@/components/layout/AktualisierenButton';
import {StammdatenCard} from '@/components/stammdaten/StammdatenCard';
import {useBeimOeffnen} from '@/hooks/useBeimOeffnen';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import {getStammdaten, type Stammdaten} from '@/lib/stammdaten';

export function StammdatenPage() {
    const [daten, setDaten] = useState<Stammdaten | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [ladeFehler, setLadeFehler] = useState('');

    const loadStammdaten = useCallback(async () => {
        try {
            setDaten(await getStammdaten());
            setLadeFehler('');
        } catch (err: unknown) {
            const detail = (err as {response?: {data?: {error?: {message?: string}}}})
                ?.response?.data?.error?.message;
            setLadeFehler(detail || 'Die Stammdaten konnten nicht geladen werden.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    // The master data is read along with the regular fetch, so this page
    // hangs on the same run as the dashboard and reloads as soon as it is done
    const {run, isRunning, isStarting, error, startGeneration} = useScrapeRun(loadStammdaten);

    useBeimOeffnen(loadStammdaten);

    const displayError = error || ladeFehler;

    return (
        <AppShell
            titel="Stammdaten"
            beschreibung="Deine Angaben aus DFBnet. Die persönlichen Daten liegen verschlüsselt in der Datenbank."
            actions={<AktualisierenButton run={run} laeuft={isStarting || isRunning} onClick={startGeneration}/>}
        >
            {displayError && (
                <Meldung art="fehler" className="mb-6">{displayError}</Meldung>
            )}

            {isRunning && (
                <Meldung art="laeuft" className="mb-6">
                    {run?.progress?.step || 'Aktualisierung läuft...'} Die Stammdaten werden am Ende
                    des Abrufs mitgelesen und erscheinen hier automatisch.
                </Meldung>
            )}

            {isLoading ? (
                <Laden>Lade Stammdaten...</Laden>
            ) : daten ? (
                <StammdatenCard daten={daten}/>
            ) : (
                <Leer titel="Noch keine Stammdaten">
                    Sie werden beim nächsten Abruf aus DFBnet mitgeladen - über den Button oben
                    oder automatisch in der Nacht.
                </Leer>
            )}
        </AppShell>
    );
}
