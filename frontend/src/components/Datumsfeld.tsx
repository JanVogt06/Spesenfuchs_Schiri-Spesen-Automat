import {cn} from '@/lib/utils';
import {zerlegeDatum} from '@/lib/datum';

/**
 * Weekday, day and month in a small tile, the kick-off below. It stands at
 * the left of every match and is what a fixture list is scanned by.
 */
export function Datumsfeld({iso, uhrzeit, className}: {iso?: string; uhrzeit?: string; className?: string}) {
    const datum = zerlegeDatum(iso);
    return (
        <div className={cn('flex w-14 shrink-0 flex-col items-center text-center leading-none', className)}>
            {datum ? (
                <time dateTime={iso} aria-label={datum.lang} className="flex w-full flex-col items-center rounded-md bg-muted py-2">
                    <span className="text-xs text-muted-foreground">{datum.wochentag}</span>
                    <span className="my-1 text-xl leading-none font-semibold tracking-tight tabular-nums">{datum.tag}</span>
                    <span className="text-xs text-muted-foreground">{datum.monat}</span>
                </time>
            ) : (
                <span className="text-xs text-muted-foreground">ohne Datum</span>
            )}
            {uhrzeit && <span className="mt-1.5 text-sm font-medium tabular-nums">{uhrzeit}</span>}
        </div>
    );
}
