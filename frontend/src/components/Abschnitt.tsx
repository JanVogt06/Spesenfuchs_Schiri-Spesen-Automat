import type {ReactNode} from 'react';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {cn} from '@/lib/utils';

interface AbschnittProps {
    titel: ReactNode;
    /** Quiet addition right behind the title */
    zusatz?: ReactNode;
    /** Right edge of the title line: a count, a link to more */
    rechts?: ReactNode;
    children: ReactNode;
    className?: string;
    /** Tables bring their own spacing and run up to the edge */
    randlos?: boolean;
    /** Next to a taller block the rows share the height instead of leaving a gap below */
    gefuellt?: boolean;
}

/** A block of a page: title line, content */
export function Abschnitt({titel, zusatz, rechts, children, className, randlos, gefuellt}: AbschnittProps) {
    return (
        <Card className={cn('gap-0 overflow-hidden py-0', className)}>
            <CardHeader className="flex flex-row items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
                    <CardTitle className="min-w-0 break-words">{titel}</CardTitle>
                    {zusatz && <span className="text-sm text-muted-foreground">{zusatz}</span>}
                </div>
                {rechts && <div className="shrink-0 text-sm text-muted-foreground">{rechts}</div>}
            </CardHeader>
            <CardContent className={cn(
                randlos ? 'px-0 pt-2' : 'px-4 pt-3 pb-4 sm:px-5 sm:pb-5',
                gefuellt && 'flex flex-1 flex-col *:flex-1 *:content-center',
            )}>{children}</CardContent>
        </Card>
    );
}

/** Heading inside a block */
export function Zwischentitel({children, className}: {children: ReactNode; className?: string}) {
    return <h4 className={cn('mb-1.5 text-sm font-semibold', className)}>{children}</h4>;
}

/** Label and value on one line */
export function Feld({label, children, zahl}: {label: ReactNode; children: ReactNode; zahl?: boolean}) {
    return (
        <div className={cn(
            'grid gap-3 border-b py-2 text-sm last:border-b-0',
            zahl ? 'grid-cols-[1fr_auto]' : 'grid-cols-[7.5rem_1fr] sm:grid-cols-[9rem_1fr]',
        )}>
            <span className="min-w-0 break-words text-muted-foreground">{label}</span>
            <span className={cn('min-w-0 break-words', zahl && 'text-right font-mono font-medium')}>{children}</span>
        </div>
    );
}
