import {cn} from '@/lib/utils';

interface Wert {
    /** What the mark stands for, shown on hover: "Okt.: 6 Spiele" */
    text: string;
    wert: number;
}

/** Small columns inside a tile, the most recent one highlighted */
export function MiniBalken({werte, label, className}: {werte: Wert[]; label: string; className?: string}) {
    const maximum = Math.max(...werte.map((w) => w.wert), 1);
    return (
        <div role="img" aria-label={`${label}: ${werte.map((w) => w.text).join(', ')}`} className={cn('flex h-12 items-end gap-0.5', className)}>
            {werte.map((w, i) => (
                // The whole column reacts to the pointer, not just the bar
                <span key={w.text} title={w.text} className="group/balken flex h-full min-w-0 max-w-7 flex-1 items-end">
                    <span
                        className={cn('w-full rounded-t-xs transition-colors group-hover/balken:bg-primary',
                            i === werte.length - 1 ? 'bg-primary' : 'bg-primary/35')}
                        style={{height: `${Math.max(4, (w.wert / maximum) * 100)}%`}}
                    />
                </span>
            ))}
        </div>
    );
}

/** Course of a value inside a tile; the last point is the one the tile names */
export function MiniLinie({werte, label, className}: {werte: Wert[]; label: string; className?: string}) {
    const zahlen = werte.map((w) => w.wert);
    const min = Math.min(...zahlen);
    const spanne = Math.max(...zahlen) - min || 1;
    const punkte = werte.map((w, i) => ({
        ...w,
        x: werte.length > 1 ? (i / (werte.length - 1)) * 100 : 50,
        y: 85 - ((w.wert - min) / spanne) * 70,
    }));
    return (
        <div role="img" aria-label={`${label}: ${werte.map((w) => w.text).join(', ')}`} className={cn('relative mx-1.5 h-12', className)}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible text-primary">
                <polyline
                    points={punkte.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            {punkte.map((p, i) => (
                <span
                    key={p.text}
                    title={p.text}
                    className="group/punkt absolute grid size-6 -translate-1/2 place-items-center"
                    style={{left: `${p.x}%`, top: `${p.y}%`}}
                >
                    <span className={cn('rounded-full bg-primary ring-2 ring-card', i === punkte.length - 1 ? 'size-2.5' : 'size-1.5 group-hover/punkt:size-2.5')}/>
                </span>
            ))}
        </div>
    );
}
