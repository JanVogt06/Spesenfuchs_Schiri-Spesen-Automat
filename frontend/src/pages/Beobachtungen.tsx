import {useState, useCallback, useMemo} from 'react';
import {Meldung, Laden, Leer} from '@/components/Meldung';
import {fehlertext} from '@/lib/fehler';
import {Auswahl} from '@/components/Auswahl';
import {AppShell} from '@/components/layout/AppShell';
import {AktualisierenButton} from '@/components/layout/AktualisierenButton';
import {BeobachtungsKarte} from '@/components/beobachtungen/BeobachtungsKarte';
import {Notenverlauf} from '@/components/beobachtungen/Notenverlauf';
import {useBeimOeffnen} from '@/hooks/useBeimOeffnen';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import {angeboteneSaisons, getBeobachtungen, nachStaffel, type BeobachtungsDaten} from '@/lib/beobachtungen';

export function BeobachtungenPage() {
    const [daten, setDaten] = useState<BeobachtungsDaten | null>(null);
    const [gewaehlt, setGewaehlt] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [ladeFehler, setLadeFehler] = useState('');

    const saisons = useMemo(() => (daten ? angeboteneSaisons(daten) : []), [daten]);

    const loadDaten = useCallback(async () => {
        try {
            const neu = await getBeobachtungen();
            setDaten(neu);
            setLadeFehler('');

            // On first load the latest season; after a fetch keep the
            // selected one as long as it still exists.
            const liste = angeboteneSaisons(neu);
            setGewaehlt((bisher) => (bisher && liste.includes(bisher) ? bisher : liste[0] ?? null));
        } catch (err: unknown) {
            setLadeFehler(fehlertext(err, 'Die Beobachtungen konnten nicht geladen werden.'));
        } finally {
            setIsLoading(false);
        }
    }, []);

    // The observations are read along with the regular fetch
    const {run, isRunning, isStarting, error, startGeneration} = useScrapeRun(loadDaten);

    useBeimOeffnen(loadDaten);

    const anzahlJeSaison = useMemo(() => {
        const zaehler = new Map<string, number>();
        for (const b of daten?.beobachtungen ?? []) zaehler.set(b.saison, (zaehler.get(b.saison) ?? 0) + 1);
        return zaehler;
    }, [daten]);

    const inSaison = (daten?.beobachtungen ?? []).filter((b) => b.saison === gewaehlt);
    const alleHerren = (daten?.beobachtungen ?? []).filter((b) => b.quelle === 'herren');
    const herren = inSaison.filter((b) => b.quelle === 'herren');
    const portal = nachStaffel(inSaison.filter((b) => b.quelle === 'portal'));
    const herrenGelesen = !!daten?.saisons.some((s) => s.quelle === 'herren' && s.saison === gewaehlt);

    const displayError = error || ladeFehler;

    return (
        <AppShell
            titel="Beobachtungen"
            beschreibung="Deine Noten aus Schiri-Beobachtung und Schiri-Portal, je Saison und Rolle."
            actions={<AktualisierenButton run={run} laeuft={isStarting || isRunning} onClick={startGeneration}/>}
        >
            {displayError && (
                <Meldung art="fehler" className="mb-6">{displayError}</Meldung>
            )}

            {isRunning && (
                <Meldung art="laeuft" className="mb-6">
                    {run?.progress?.step || 'Aktualisierung läuft...'} Die Beobachtungen werden beim Abruf
                    mitgelesen und erscheinen hier automatisch.
                </Meldung>
            )}

            {isLoading ? (
                <Laden>Lade Beobachtungen...</Laden>
            ) : saisons.length === 0 ? (
                <Leer titel="Noch keine Beobachtungen">
                    Sie werden beim nächsten Abruf aus DFBnet mitgeladen – über den Button oben
                    oder automatisch in der Nacht.
                </Leer>
            ) : (
                <div className="space-y-4">
                    <Auswahl
                        label="Saison"
                        eintraege={saisons.map((s) => ({wert: s, label: s, anzahl: anzahlJeSaison.get(s) ?? 0}))}
                        gewaehlt={gewaehlt}
                        onWaehlen={setGewaehlt}
                    />

                    <BeobachtungsKarte
                        titel="Herren"
                        untertitel="Schiri-Beobachtung"
                        beobachtungen={herren}
                        gelesen={herrenGelesen || herren.length > 0}
                        mitSpielklassen
                    />

                    <div className="grid gap-4 empty:hidden lg:auto-cols-fr lg:grid-flow-col">
                        <Notenverlauf
                            titel="Verlauf als Schiedsrichter"
                            beobachtungen={alleHerren.filter((b) => b.rolle === 'SR')}
                            gewaehlt={gewaehlt}
                        />
                        <Notenverlauf
                            titel="Verlauf als Assistent"
                            beobachtungen={alleHerren.filter((b) => b.rolle === 'SRA1' || b.rolle === 'SRA2')}
                            gewaehlt={gewaehlt}
                        />
                    </div>

                    {portal.map((gruppe) => (
                        <BeobachtungsKarte
                            key={gruppe.staffel}
                            titel={gruppe.staffel}
                            untertitel="Schiri-Portal"
                            beobachtungen={gruppe.beobachtungen}
                            gelesen
                        />
                    ))}
                </div>
            )}
        </AppShell>
    );
}
