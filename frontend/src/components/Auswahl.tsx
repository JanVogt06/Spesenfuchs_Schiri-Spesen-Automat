import type {ReactNode} from 'react';
import {cn} from '@/lib/utils';

export interface AuswahlEintrag<T> {
    wert: T;
    label: ReactNode;
    /** Small count behind the label */
    anzahl?: number;
}

interface AuswahlProps<T> {
    /** Name of the group for screen readers */
    label: string;
    eintraege: AuswahlEintrag<T>[];
    gewaehlt: T | null;
    onWaehlen: (wert: T) => void;
    className?: string;
}

/** One of several, side by side; the chosen one is filled */
export function Auswahl<T extends string | boolean>({label, eintraege, gewaehlt, onWaehlen, className}: AuswahlProps<T>) {
    return (
        <div role="group" aria-label={label} className={cn('inline-flex max-w-full flex-wrap gap-0.5 rounded-md border bg-card p-1 shadow-(--schatten)', className)}>
            {eintraege.map((eintrag) => {
                const aktiv = eintrag.wert === gewaehlt;
                return (
                    <button
                        key={String(eintrag.wert)}
                        type="button"
                        aria-pressed={aktiv}
                        onClick={() => onWaehlen(eintrag.wert)}
                        className={cn(
                            'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-sm px-3 text-sm font-medium transition-colors sm:min-h-8',
                            aktiv ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                        )}
                    >
                        {eintrag.label}
                        {eintrag.anzahl !== undefined && (
                            <span className="font-normal tabular-nums opacity-80">{eintrag.anzahl}</span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
