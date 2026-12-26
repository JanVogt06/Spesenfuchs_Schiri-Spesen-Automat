import type {ReactNode} from 'react';
import {CircleAlert, CircleCheck, Info, Loader2} from 'lucide-react';
import {cn} from '@/lib/utils';

const ARTEN = {
    fehler: {icon: CircleAlert, flaeche: 'bg-[color-mix(in_oklab,var(--destructive)_10%,var(--card))]', farbe: 'text-destructive'},
    laeuft: {icon: Loader2, flaeche: 'bg-secondary', farbe: 'text-muted-foreground animate-spin'},
    erfolg: {icon: CircleCheck, flaeche: 'bg-[color-mix(in_oklab,var(--success)_10%,var(--card))]', farbe: 'text-success'},
    hinweis: {icon: Info, flaeche: 'bg-secondary', farbe: 'text-muted-foreground'},
} as const;

/** Notice in the page. Icon and tint say what kind it is, the text stays in the normal colour. */
export function Meldung({art, titel, children, className}: {
    art: keyof typeof ARTEN;
    titel?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    const {icon: Icon, flaeche, farbe} = ARTEN[art];
    return (
        <div className={cn('flex items-start gap-3 rounded-md px-4 py-3 text-sm', flaeche, className)}>
            <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', farbe)}/>
            <div className="min-w-0 flex-1 break-words">
                {titel && <p className="font-semibold">{titel}</p>}
                {children}
            </div>
        </div>
    );
}

/** While the content of a page is still on its way */
export function Laden({children}: {children: ReactNode}) {
    return (
        <p className="flaeche flex items-center gap-2.5 px-5 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin"/>
            {children}
        </p>
    );
}

/** A page without data yet: says what will be here and how it gets here */
export function Leer({titel, children}: {titel: string; children: ReactNode}) {
    return (
        <div className="flaeche px-5 py-8 sm:px-8 sm:py-10">
            <p className="text-lg font-semibold tracking-tight">{titel}</p>
            <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">{children}</p>
        </div>
    );
}
