import type {ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {Marke} from '@/components/Marke';
import {Spielszene} from '@/components/spielszene/Spielszene';

/** Login and registration in front of the match */
export function AnmeldeRahmen({children}: {children: ReactNode}) {
    return (
        <div className="relative isolate bg-(--nacht) flex min-h-screen flex-col items-center overflow-hidden px-4 pt-12 pb-10 sm:pt-24">
            <Spielszene
                horizont={0.4}
                schilder="keine"
                knopf="right-4 bottom-4"
                schleier="bg-[rgb(3_11_7/0.25)]"
            />
            <Link to="/" className="auf-platz mb-8"><Marke/></Link>
            <div className="w-full max-w-md text-foreground">{children}</div>
        </div>
    );
}
