import {cn} from '@/lib/utils';

const FARBEN = {
    gelb: 'bg-[#f5c518]',
    rot: 'bg-[#d0392e]',
    gelbrot: 'bg-[linear-gradient(135deg,#f5c518_50%,#d0392e_50%)]',
} as const;

const NAMEN = {gelb: 'Gelbe Karten', gelbrot: 'Gelb-Rote Karten', rot: 'Rote Karten'} as const;

export type Kartenart = keyof typeof FARBEN;

/** A single card as drawn in the match report */
export function Karte({art, className}: {art: Kartenart; className?: string}) {
    return <span aria-hidden="true" className={cn('karte', FARBEN[art], className)}/>;
}

/** Cards of one team, only the ones that were shown: "2 yellow, 1 red" */
export function KartenZahl({gelb, gelbrot, rot, className}: {
    gelb: number | null;
    gelbrot: number | null;
    rot: number | null;
    className?: string;
}) {
    const gezeigt = ([['gelb', gelb], ['gelbrot', gelbrot], ['rot', rot]] as [Kartenart, number | null][])
        .filter(([, anzahl]) => anzahl);
    if (gezeigt.length === 0) return null;
    return (
        <span className={cn('inline-flex items-center gap-2 tabular-nums', className)}>
            {gezeigt.map(([art, anzahl]) => (
                <span key={art} title={`${anzahl} ${NAMEN[art]}`} className="inline-flex items-center gap-1">
                    <Karte art={art}/>
                    {anzahl}
                    <span className="sr-only">{NAMEN[art]}</span>
                </span>
            ))}
        </span>
    );
}
