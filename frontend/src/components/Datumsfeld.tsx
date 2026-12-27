import {cn} from '@/lib/utils';
import {zerlegeDatum} from '@/lib/datum';

/**
 * Weekday, day and month in a small tile, the kick-off below. It stands at
 * the left of every match and is what a fixture list is scanned by. Always
 * equally high, even if DFBnet has no date or time yet.
 */
export function Datumsfeld({iso, uhrzeit, className}: {iso?: string; uhrzeit?: string; className?: string}) {
    const datum = zerlegeDatum(iso);
    return (
        <div className={cn('w-14 shrink-0 text-center leading-none', className)}>
            <div className="grid h-19 place-items-center rounded-md bg-primary/8 dark:bg-primary/12">
                {datum ? (
                    <time dateTime={iso} aria-label={datum.lang} className="flex flex-col items-center">
                        <span className="text-xs font-medium text-primary">{datum.wochentag}</span>
                        <span className="my-1 font-display text-2xl leading-none font-extrabold tabular-nums">{datum.tag}</span>
                        <span className="text-xs text-muted-foreground">{datum.monat}</span>
                    </time>
                ) : (
                    <span className="text-xs text-muted-foreground">ohne Datum</span>
                )}
            </div>
            <span className="mt-1.5 block text-sm leading-none font-medium tabular-nums">{uhrzeit || '–'}</span>
        </div>
    );
}
