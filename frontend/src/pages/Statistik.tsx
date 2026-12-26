import {useCallback, useState} from 'react';
import {Meldung} from '@/components/Meldung';
import {Auswahl} from '@/components/Auswahl';
import {AppShell} from '@/components/layout/AppShell';
import {AktualisierenButton} from '@/components/layout/AktualisierenButton';
import {SpesenStatistik} from '@/components/statistik/SpesenStatistik';
import {SpielstaettenKarte} from '@/components/statistik/SpielstaettenKarte';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import type {Statistik} from '@/lib/statistik';

/**
 * Own expenses and travel costs per season, and the map of every venue the
 * user has officiated at. Both used to sit at the bottom of the "Saison" tab,
 * where nobody found them.
 */
export function StatistikPage() {
    // null: the newest season with matches - the server decides
    const [gewaehlt, setGewaehlt] = useState<string | null>(null);
    const [saisons, setSaisons] = useState<string[]>([]);
    const [angezeigt, setAngezeigt] = useState<string | null>(null);
    // After a fetch from DFBnet both cards load again from scratch
    const [stand, setStand] = useState(0);

    const geladen = useCallback((statistik: Statistik) => {
        setSaisons(statistik.saisons);
        setAngezeigt(statistik.saison);
    }, []);
    const neuLaden = useCallback(() => setStand((s) => s + 1), []);
    const {run, isRunning, isStarting, error, startGeneration} = useScrapeRun(neuLaden);

    return (
        <AppShell
            titel="Statistik"
            beschreibung="Deine Spesen und Fahrtkosten je Saison und alle Plätze, an denen du schon im Einsatz warst."
            actions={<AktualisierenButton run={run} laeuft={isStarting || isRunning} onClick={startGeneration}/>}
        >
            {error && (
                <Meldung art="fehler" className="mb-6">{error}</Meldung>
            )}

            <div className="space-y-4">
                {saisons.length > 1 && (
                    <Auswahl
                        label="Saison"
                        eintraege={saisons.map((s) => ({wert: s, label: s}))}
                        gewaehlt={angezeigt}
                        onWaehlen={setGewaehlt}
                    />
                )}

                <SpesenStatistik key={`${gewaehlt ?? 'neueste'}#${stand}`} saison={gewaehlt} onGeladen={geladen}/>
                <SpielstaettenKarte key={stand} saison={angezeigt}/>
            </div>
        </AppShell>
    );
}
