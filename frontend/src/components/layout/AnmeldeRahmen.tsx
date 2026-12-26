import type {ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {Marke} from '@/components/Marke';
import {Stadion} from '@/components/stadion/Stadion';

const KAMERA = {horizont: 0.42, ausschnitt: 84};

/** Login and registration in front of the stadium */
export function AnmeldeRahmen({children}: {children: ReactNode}) {
    return (
        <div className="relative isolate bg-(--platz) flex min-h-screen flex-col items-center overflow-hidden px-4 pt-12 pb-10 sm:pt-24">
            <Stadion className="-z-10" kamera={KAMERA}/>
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[rgb(4_17_11/0.45)]"/>
            <Link to="/" className="auf-platz mb-8"><Marke/></Link>
            <div className="w-full max-w-md text-foreground">{children}</div>
        </div>
    );
}
