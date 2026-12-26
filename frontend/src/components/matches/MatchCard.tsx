import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Check, ChevronDown, Download} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {Datumsfeld} from '@/components/Datumsfeld';
import {MatchDetails} from '@/components/matches/MatchDetails';
import {useFahrtkosten} from '@/hooks/useFahrtkosten';
import {anpfiffText} from '@/lib/datum';
import type {MatchData} from '@/lib/matches';
import {spielberichtPfad} from '@/lib/spielberichte';
import {anstossText, spielTitel} from '@/lib/spieleliste';
import {cn} from '@/lib/utils';

interface MatchCardProps {
    match: MatchData;
    index: number;
    onDownload: (fileFormat: 'docx' | 'pdf') => void;
    /** Formats whose download is currently running for this match */
    laufendeFormate: readonly ('docx' | 'pdf')[];
    selected?: boolean;
    onToggleSelected?: () => void;
    /** Called after a successful save so the list catches up */
    onSaved?: () => void;
}

export function MatchCard({
    match, index, onDownload, laufendeFormate, selected, onToggleSelected, onSaved,
}: MatchCardProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const fahrtkosten = useFahrtkosten(match, onSaved);

    const titel = spielTitel(match, `Spiel ${index + 1}`);
    const info = match.spiel_info ?? {};
    const spesen = match._spesen;
    const mitAssistenten = (spesen?.sra_count ?? 0) > 0;
    const bericht = match._spielbericht;

    /**
     * A click on the card selects it for the bulk download.
     *
     * Clicks on controls are excluded - otherwise every download,
     * every expand and every input in the kilometre field would also
     * toggle the selection.
     */
    const handleCardClick = (event: React.MouseEvent) => {
        if (!onToggleSelected) return;
        if ((event.target as HTMLElement).closest('button, a, input, select, textarea, label')) return;
        onToggleSelected();
    };

    const handleCardKey = (event: React.KeyboardEvent) => {
        if (!onToggleSelected) return;
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onToggleSelected();
    };

    return (
        <Card
            onClick={handleCardClick}
            onKeyDown={handleCardKey}
            role={onToggleSelected ? 'button' : undefined}
            tabIndex={onToggleSelected ? 0 : undefined}
            aria-pressed={onToggleSelected ? !!selected : undefined}
            aria-label={onToggleSelected ? `${titel} für den Sammel-Download auswählen` : undefined}
            className={cn(
                'group/spiel gap-0 overflow-hidden py-0 transition-colors',
                onToggleSelected && 'cursor-pointer hover:border-input',
                selected && 'border-primary ring-1 ring-primary hover:border-primary',
            )}
        >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap sm:px-5">
                <Datumsfeld iso={match._datum} uhrzeit={anstossText(match)}/>

                <div className="min-w-0 flex-1">
                    <h3 className="text-base leading-snug font-semibold break-words">{titel}</h3>
                    <p className="text-sm break-words text-muted-foreground">
                        {[match._eigene_rolle, info.spielklasse, info.mannschaftsart].filter(Boolean).join(' · ')
                            || anpfiffText(info.anpfiff)}
                    </p>
                    {match.spielstaette?.name && (
                        <p className="text-sm break-words text-muted-foreground">{match.spielstaette.name}</p>
                    )}
                    {spesen?.sr_formatted && (
                        <p className="mt-1 text-sm tabular-nums">
                            SR <span className="font-semibold">{spesen.sr_formatted}</span>
                            {mitAssistenten && spesen.sra_formatted && (
                                <>, SRA <span className="font-semibold">{spesen.sra_formatted}</span></>
                            )}
                        </p>
                    )}
                    {match._missing_since && (
                        <p
                            className="mt-1 text-sm font-semibold text-destructive"
                            title="Dieses Spiel stand beim letzten Abruf nicht mehr in deiner DFBnet-Ansetzung."
                        >
                            Nicht mehr angesetzt
                        </p>
                    )}
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
                    {bericht && (
                        <Button asChild size="sm" variant="outline">
                            <Link to={spielberichtPfad(bericht.id, 'spesen')} title="Spielbericht aus DFBnet öffnen">
                                Spielbericht
                            </Link>
                        </Button>
                    )}
                    <Button
                        onClick={() => onDownload('docx')}
                        disabled={laufendeFormate.includes('docx')}
                        size="sm"
                        variant="outline"
                    >
                        <Download className="size-3.5"/>
                        {laufendeFormate.includes('docx')
                            ? 'Lade...'
                            : match._filename?.endsWith('.xlsx') ? 'XLSX' : 'DOCX'}
                    </Button>
                    <Button
                        onClick={() => onDownload('pdf')}
                        disabled={laufendeFormate.includes('pdf')}
                        variant="outline"
                        size="sm"
                    >
                        <Download className="size-3.5"/>
                        {laufendeFormate.includes('pdf') ? 'Erstelle...' : 'PDF'}
                    </Button>
                    <Button
                        onClick={() => setIsExpanded(!isExpanded)}
                        variant="ghost"
                        size="icon-sm"
                        className="ml-auto sm:ml-0"
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? 'Details einklappen' : 'Details ausklappen'}
                    >
                        <ChevronDown className={cn('size-5 transition-transform', isExpanded && 'rotate-180')}/>
                    </Button>
                    {/* Shows that the row can be ticked; the row itself is the control */}
                    {onToggleSelected && (
                        <span
                            aria-hidden="true"
                            className={cn(
                                'grid size-5 shrink-0 place-items-center rounded-sm border border-input',
                                selected && 'border-primary bg-primary text-primary-foreground',
                            )}
                        >
                            {selected && <Check className="size-3.5" strokeWidth={3}/>}
                        </span>
                    )}
                </div>
            </div>

            {isExpanded && <MatchDetails match={match} fahrtkosten={fahrtkosten}/>}
        </Card>
    );
}
