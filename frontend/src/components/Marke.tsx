import {cn} from '@/lib/utils';

/** The mark: the referee whistle from the app icon */
export function Pfeife({className}: {className?: string}) {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
            <path
                fillRule="evenodd"
                d="M9 7h13v5.2h-6.3A6.7 6.7 0 1 1 9 7Zm0 4.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z"
            />
            <path d="M2.6 4.7 4 3.3l2.7 2.7-1.4 1.4z"/>
        </svg>
    );
}

/** Whistle and wordmark, the same in the header, on the login page and in the footer */
export function Marke({className}: {className?: string}) {
    return (
        <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap', className)}>
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
                <Pfeife className="size-4.5"/>
            </span>
            <span className="text-lg leading-none font-semibold tracking-tight">Spesenfuchs</span>
        </span>
    );
}
