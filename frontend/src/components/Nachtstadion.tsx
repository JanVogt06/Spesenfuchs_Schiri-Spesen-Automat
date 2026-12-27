import {cn} from '@/lib/utils';
import stadion from './stadion.webp';

/**
 * The empty stadium of the match scene, behind the title of a page. Centre
 * circle and halfway line are moved to the right, out of the lines of text,
 * and the picture fades to dark on the left. Where the text fills the whole
 * width, on phones or with `gleichmaessig`, an even veil lies over it.
 */
export function Nachtstadion({gleichmaessig}: {gleichmaessig?: boolean}) {
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden select-none">
            <img
                src={stadion}
                alt=""
                className={cn(
                    'absolute inset-y-0 left-0 h-full w-[190%] max-w-none object-cover object-[50%_35%]',
                    !gleichmaessig && 'sm:-left-[4%] sm:w-[152%]',
                )}
            />
            <div className={cn(
                'absolute inset-0 bg-(--nacht)/45',
                !gleichmaessig && 'sm:bg-transparent sm:bg-linear-to-r sm:from-(--nacht)/85 sm:via-(--nacht)/45 sm:to-transparent',
            )}/>
        </div>
    );
}
