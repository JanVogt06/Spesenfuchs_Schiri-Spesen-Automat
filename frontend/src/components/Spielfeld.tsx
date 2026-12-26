import {cn} from '@/lib/utils';

/**
 * Pitch markings in original dimensions (105 x 68 metres). The stroke scales
 * along: tilted into depth, the near lines become wider than the far ones.
 */
export function Spielfeld({className, gestreckt}: {className?: string; gestreckt?: boolean}) {
    return (
        <svg
            viewBox="0 0 105 68"
            preserveAspectRatio={gestreckt ? 'none' : undefined}
            aria-hidden="true"
            className={className}
            fill="none"
            stroke="currentColor"
            strokeWidth="0.3"
        >
            <rect x="0.2" y="0.2" width="104.6" height="67.6"/>
            <path d="M52.5 0.2v67.6"/>
            <circle cx="52.5" cy="34" r="9.15"/>
            {/* Penalty area, goal area and penalty arc, left and right */}
            <path d="M0.2 13.84h16.5v40.32H0.2M0.2 24.84h5.5v18.32H0.2M16.7 26.69a9.15 9.15 0 0 1 0 14.62"/>
            <path d="M104.8 13.84H88.3v40.32h16.5M104.8 24.84h-5.5v18.32h5.5M88.3 26.69a9.15 9.15 0 0 0 0 14.62"/>
            {/* Kick-off and penalty spots */}
            <g fill="currentColor" stroke="none">
                <circle cx="52.5" cy="34" r="0.5"/>
                <circle cx="11" cy="34" r="0.5"/>
                <circle cx="94" cy="34" r="0.5"/>
            </g>
        </svg>
    );
}

/** The pitch as a plane receding into the depth, at the bottom of a .platz */
export function SpielfeldEbene({className}: {className?: string}) {
    return (
        <div aria-hidden="true" className={cn('spielfeld-ebene pointer-events-none absolute inset-x-0 bottom-0', className)}>
            <div className="absolute inset-0">
                <Spielfeld gestreckt className="absolute inset-x-[6%] inset-y-[8%] h-[84%] w-[88%] text-white/30"/>
            </div>
        </div>
    );
}
