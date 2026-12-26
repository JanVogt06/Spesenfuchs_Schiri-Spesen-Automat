import {useMemo, useState} from 'react';
import type {MatchData} from '@/lib/matches';
import {downloadMatchDocument, downloadMatchesAsZip, extractApiError} from '@/lib/matches';
import {MatchCard} from './MatchCard';
import {Auswahl} from '@/components/Auswahl';
import {Leer, Meldung} from '@/components/Meldung';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {heuteIso, nachMonat, passtZurSuche, teileSpiele} from '@/lib/spieleliste';
import {Download, Search} from 'lucide-react';

type Ansicht = 'kommend' | 'vergangen';

interface MatchListProps {
    matches: MatchData[];
    /** Reloads the matches after travel costs have been saved */
    onReload?: () => void;
}

export function MatchList({matches, onReload}: MatchListProps) {
    // Key "<matchId>:<format>": PDFs are now only created on click and
    // take seconds, so several downloads can run at the same time.
    // A single shared state would reset the other one each time.
    const [laufendeDownloads, setLaufendeDownloads] = useState<string[]>([]);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [isBulkDownloading, setIsBulkDownloading] = useState(false);
    const [bulkError, setBulkError] = useState('');
    const [suche, setSuche] = useState('');

    const heute = heuteIso();
    const {kommend, vergangen} = useMemo(
        () => teileSpiele(matches.filter((m) => passtZurSuche(m, suche)), heute),
        [matches, suche, heute],
    );
    // Until the first choice: without an upcoming assignment, go straight to the past matches
    const [gewaehlteAnsicht, setAnsicht] = useState<Ansicht | null>(null);
    const gibtKommende = useMemo(() => teileSpiele(matches, heute).kommend.length > 0, [matches, heute]);
    const ansicht: Ansicht = gewaehlteAnsicht ?? (gibtKommende ? 'kommend' : 'vergangen');
    const sichtbar = ansicht === 'kommend' ? kommend : vergangen;
    const gruppen = useMemo(() => nachMonat(sichtbar), [sichtbar]);

    // "Spiel 3" as a fallback title depends on the position in the whole list,
    // not on the one in the filtered list
    const position = useMemo(() => new Map(matches.map((m, i) => [m._id, i])), [matches]);

    const handleDownload = async (match: MatchData, fileFormat: 'docx' | 'pdf') => {
        // 'docx' means "the editable file" - for NOFV matches an Excel workbook
        const originalName = match._filename || `spiel_${match._id}.docx`;
        const filename = fileFormat === 'pdf' ? originalName.replace(/\.(docx|xlsx)$/i, '.pdf') : originalName;
        const key = `${match._id}:${fileFormat}`;

        setLaufendeDownloads(prev => [...prev, key]);
        setBulkError('');
        try {
            await downloadMatchDocument(match._id, fileFormat, filename);
        } catch (error) {
            console.error('Download failed:', error);
            setBulkError(await extractApiError(error, 'Download fehlgeschlagen.'));
        } finally {
            setLaufendeDownloads(prev => prev.filter(k => k !== key));
        }
    };

    const toggleSelected = (matchId: number) => {
        setSelectedIds(prev =>
            prev.includes(matchId) ? prev.filter(id => id !== matchId) : [...prev, matchId]
        );
    };

    const handleBulkDownload = async () => {
        setIsBulkDownloading(true);
        setBulkError('');
        try {
            await downloadMatchesAsZip(selectedIds, 'both');
            setSelectedIds([]);
        } catch (error) {
            console.error('Sammel-Download fehlgeschlagen:', error);
            setBulkError(await extractApiError(
                error, 'Sammel-Download fehlgeschlagen. Bitte erneut versuchen.'));
        } finally {
            setIsBulkDownloading(false);
        }
    };

    if (matches.length === 0) {
        return (
            <Leer titel="Noch keine Spiele">
                Hol die Ansetzungen über „Aktualisieren“ oben – oder warte auf den automatischen Abruf in der Nacht.
            </Leer>
        );
    }

    return (
        <div className="space-y-4">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Auswahl<Ansicht>
                    label="Zeitraum"
                    eintraege={[
                        {wert: 'kommend', label: 'Kommend', anzahl: kommend.length},
                        {wert: 'vergangen', label: 'Vergangen', anzahl: vergangen.length},
                    ]}
                    gewaehlt={ansicht}
                    onWaehlen={setAnsicht}
                />

                <div className="relative sm:w-80">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"/>
                    <Input
                        type="search"
                        value={suche}
                        onChange={(e) => setSuche(e.target.value)}
                        placeholder="Verein, Spielklasse oder Spielstätte"
                        aria-label="Spiele durchsuchen"
                        className="pl-9"
                    />
                </div>
            </div>

            {gruppen.length === 0 ? (
                <p className="flaeche px-5 py-8 text-sm">
                    {suche.trim()
                        ? `Keine ${ansicht === 'kommend' ? 'kommenden' : 'vergangenen'} Spiele zu „${suche.trim()}“.`
                        : ansicht === 'kommend'
                            ? 'Zurzeit steht keine kommende Ansetzung in deinem DFBnet-Konto.'
                            : 'Noch keine vergangenen Spiele.'}
                </p>
            ) : gruppen.map((gruppe) => (
                <section key={gruppe.schluessel} aria-label={gruppe.titel} className="pt-3">
                    <h2 className="mb-3 flex items-baseline gap-2.5 text-base font-semibold tracking-tight">
                        {gruppe.titel}
                        <span className="text-sm font-normal tracking-normal text-muted-foreground">
                            {gruppe.spiele.length} {gruppe.spiele.length === 1 ? 'Spiel' : 'Spiele'}
                        </span>
                    </h2>
                    <div className="space-y-2">
                        {gruppe.spiele.map((match) => (
                            <MatchCard
                                key={match._id}
                                match={match}
                                index={position.get(match._id) ?? 0}
                                onDownload={(fileFormat) => handleDownload(match, fileFormat)}
                                laufendeFormate={
                                    (['docx', 'pdf'] as const).filter(
                                        f => laufendeDownloads.includes(`${match._id}:${f}`))
                                }
                                selected={selectedIds.includes(match._id)}
                                onToggleSelected={() => toggleSelected(match._id)}
                                onSaved={onReload}
                            />
                        ))}
                    </div>
                </section>
            ))}

            {/* Stays in view while scrolling: the list is long, and a failed
                download would otherwise report far away from its button */}
            {(selectedIds.length > 0 || bulkError) && (
                <div className="sticky bottom-20 z-20 space-y-2 lg:bottom-4">
                    {bulkError && <Meldung art="fehler">{bulkError}</Meldung>}
                    {selectedIds.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-popover px-4 py-2.5 shadow-lg">
                            <span className="text-sm font-semibold">
                                {selectedIds.length} {selectedIds.length === 1 ? 'Spiel' : 'Spiele'} ausgewählt
                            </span>
                            <div className="flex items-center gap-2">
                                <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
                                    Auswahl aufheben
                                </Button>
                                <Button size="sm" onClick={handleBulkDownload} disabled={isBulkDownloading}>
                                    <Download className="size-3.5"/>
                                    {isBulkDownloading ? 'Erstelle ZIP...' : 'Als ZIP laden'}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
