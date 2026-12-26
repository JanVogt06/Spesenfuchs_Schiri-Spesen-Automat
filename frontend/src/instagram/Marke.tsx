/*
 * Brand and pitch of the posts up to v1.13.2. The website has looked different
 * since then; the posts keep the look they were published with.
 */

/**
 * Pitch markings in original dimensions (105 x 68 meters). The stroke width
 * deliberately scales along: in the tilted plane the near lines become
 * wider than the far ones, as on a real pitch. As a watermark the filled
 * dots would be disturbing - they look like blotches there.
 */
export function Spielfeld({className, proportional, ohnePunkte}: {
    className?: string;
    proportional?: boolean;
    ohnePunkte?: boolean;
}) {
    return (
        <svg
            viewBox="0 0 105 68"
            preserveAspectRatio={proportional ? undefined : 'none'}
            aria-hidden
            className={className}
            fill="none"
            stroke="currentColor"
            strokeWidth="0.3"
        >
            <rect x="0.2" y="0.2" width="104.6" height="67.6"/>
            <line x1="52.5" y1="0.2" x2="52.5" y2="67.8"/>
            <circle cx="52.5" cy="34" r="9.15"/>
            {/* Penalty area, goal area and penalty arc, left */}
            <rect x="0.2" y="13.84" width="16.5" height="40.32"/>
            <rect x="0.2" y="24.84" width="5.5" height="18.32"/>
            <path d="M16.7 26.69 A 9.15 9.15 0 0 1 16.7 41.31"/>
            {/* the same markings mirrored, right */}
            <rect x="88.3" y="13.84" width="16.5" height="40.32"/>
            <rect x="99.3" y="24.84" width="5.5" height="18.32"/>
            <path d="M88.3 41.31 A 9.15 9.15 0 0 1 88.3 26.69"/>
            {/* Kick-off and penalty spots */}
            {!ohnePunkte && (
                <g fill="currentColor" stroke="none">
                    <circle cx="52.5" cy="34" r="0.5"/>
                    <circle cx="11" cy="34" r="0.5"/>
                    <circle cx="94" cy="34" r="0.5"/>
                </g>
            )}
            {/* Corner arcs */}
            <path d="M1.2 0.2 A 1 1 0 0 1 0.2 1.2"/>
            <path d="M0.2 66.8 A 1 1 0 0 1 1.2 67.8"/>
            <path d="M103.8 67.8 A 1 1 0 0 1 104.8 66.8"/>
            <path d="M104.8 1.2 A 1 1 0 0 1 103.8 0.2"/>
        </svg>
    );
}

/** The mark: a referee whistle, fitting for kick-off and final whistle */
function Pfeife({className}: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className={className}
        >
            <path d="M9 8h12v4h-6.34A6 6 0 1 1 9 8z"/>
            <circle cx="9" cy="14" r="1.6"/>
            <path d="M3.5 6.5 5.6 8.6"/>
        </svg>
    );
}

/** Mark and wordmark, identical at top and bottom */
export function Marke({hell}: { hell: boolean }) {
    return (
        <span className="flex items-center gap-2.5">
            <span
                className={`grid size-8 place-items-center rounded-lg transition-colors ${
                    hell ? 'bg-flutlicht/15 text-flutlicht' : 'bg-primary text-primary-foreground'
                }`}
            >
                <Pfeife className="size-[1.1rem]"/>
            </span>
            <span
                className={`text-[15px] font-semibold tracking-tight whitespace-nowrap transition-colors ${
                    hell ? 'text-white' : 'text-foreground'
                }`}
            >
                Spesen<span className={hell ? 'text-flutlicht' : 'text-primary'}>fuchs</span>
            </span>
        </span>
    );
}
