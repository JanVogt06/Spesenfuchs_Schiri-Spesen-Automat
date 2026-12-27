import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Check, ChevronDown, Download} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {MatchDetails} from '@/components/matches/MatchDetails';
import {Spielzeile} from '@/components/matches/Spielzeile';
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

/** The fees of the match, the user's own in front; keeps its place while the amount is open */
function Satz({spesen, rolle}: {spesen: MatchData['_spesen']; rolle?: string | null}) {
    const saetze = spesen?.sr_formatted
        ? [
            {name: 'SR', betrag: spesen.sr_formatted, eigener: !rolle?.startsWith('SRA')},
            ...((spesen.sra_count ?? 0) > 0 && spesen.sra_formatted
                ? [{name: 'SRA', betrag: spesen.sra_formatted, eigener: !!rolle?.startsWith('SRA')}]
                : []),
        ]
        : [];
    return (
        <div className="flex items-baseline gap-x-4 text-sm tabular-nums max-sm:w-full max-sm:border-t max-sm:pt-3 lg:w-28 lg:flex-col lg:items-end">
            {saetze.length > 0 ? saetze.map((satz) => (
                <p key={satz.name} className={satz.eigener ? 'font-semibold' : 'text-muted-foreground'}>
                    <span className="font-normal text-muted-foreground">{satz.name}</span> {satz.betrag}
                </p>
            )) : (
                <p className="text-muted-foreground" title={spesen?.hinweis ?? undefined}>Betrag offen</p>
            )}
        </div>
    );
}

export function MatchCard({
    match, index, onDownload, laufendeFormate, selected, onToggleSelected, onSaved,
}: MatchCardProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const fahrtkosten = useFahrtkosten(match, onSaved);

    const titel = spielTitel(match, `Spiel ${index + 1}`);
    const info = match.spiel_info ?? {};
    const ort = match.spielstaette?.name;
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
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-5 lg:flex-nowrap lg:gap-x-6">
                <div className="flex w-full min-w-0 items-center gap-4 lg:w-auto lg:flex-1">
                    <Spielzeile
                        iso={match._datum}
                        uhrzeit={anstossText(match)}
                        heim={info.heim_team}
                        gast={info.gast_team}
                        titel={titel}
                        info={[match._eigene_rolle, info.spielklasse, info.mannschaftsart].filter(Boolean).join(' · ')
                            || anpfiffText(info.anpfiff)}
                        ort={match._missing_since ? (
                            <span title="Dieses Spiel stand beim letzten Abruf nicht mehr in deiner DFBnet-Ansetzung.">
                                <span className="font-semibold text-destructive">Nicht mehr angesetzt</span>
                                {ort && ` · ${ort}`}
                            </span>
                        ) : ort}
                    />
                </div>

                <Satz spesen={match._spesen} rolle={match._eigene_rolle}/>

                <div className="flex shrink-0 items-center gap-2 max-lg:ml-auto max-sm:w-full">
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
                        className="min-w-20"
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
                        className="min-w-18"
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
