import type {ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {Marke} from '@/components/Marke';
import {SpielfeldEbene} from '@/components/Spielfeld';

/** Login and registration: the form lies on the pitch */
export function AnmeldeRahmen({children}: {children: ReactNode}) {
    return (
        <div className="platz relative isolate flex min-h-screen flex-col items-center overflow-hidden px-4 pt-12 pb-10 sm:pt-24">
            <SpielfeldEbene className="-z-10 h-2/3"/>
            <Link to="/" className="auf-platz mb-8"><Marke/></Link>
            <div className="w-full max-w-md text-foreground">{children}</div>
        </div>
    );
}
