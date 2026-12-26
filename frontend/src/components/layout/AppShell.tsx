import {useState, useEffect, useLayoutEffect, type CSSProperties, type ReactNode} from 'react';
import {useNavigate, useLocation, Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {logout} from '@/lib/auth';
import {
    Settings, LogOut, LayoutDashboard, IdCard, Trophy, CalendarDays, ChartColumn, Table2, Bug, Ellipsis, ClipboardCheck,
} from 'lucide-react';
import {cn} from '@/lib/utils';
import {useDfbLoginStatus} from '@/hooks/useDfbLoginStatus';
import {DfbLoginHinweis} from '@/components/layout/DfbLoginHinweis';
import {Marke} from '@/components/Marke';
import {SpielfeldEbene} from '@/components/Spielfeld';

interface AppShellProps {
    children: ReactNode;
    /** Page heading; also appears in the browser tab */
    titel?: string;
    /** Takes the place of the green band with the heading: full width, below the header */
    buehne?: ReactNode;
    /** One line below the heading saying what the page is for */
    beschreibung?: ReactNode;
    /** Optional action elements on the right of the navbar (e.g. the refresh button) */
    actions?: ReactNode;
}

interface NavItem {
    label: string;
    /** Shorter label for the narrow tab bar on phones */
    kurz?: string;
    path: string;
    icon: typeof LayoutDashboard;
}

// The main tabs: in the header and, on phones, directly in the tab bar
const hauptItems: NavItem[] = [
    {label: 'Übersicht', path: '/dashboard', icon: LayoutDashboard},
    {label: 'Spiele', path: '/spiele', icon: CalendarDays},
    {label: 'Saison', path: '/saison', icon: Trophy},
    {label: 'Statistik', path: '/statistik', icon: ChartColumn},
    {label: 'Beobachtungen', kurz: 'Noten', path: '/beobachtungen', icon: ClipboardCheck},
];

// ... and those that sit behind "Mehr" at both widths
const mehrItems: NavItem[] = [
    {label: 'Ligen', path: '/ligen', icon: Table2},
    {label: 'Stammdaten', path: '/stammdaten', icon: IdCard},
    {label: 'Einstellungen', path: '/settings', icon: Settings},
    {label: 'Fehler melden', path: '/fehler-melden', icon: Bug},
];

// Tabs in the header
const reiterClass = 'inline-flex h-9 cursor-pointer items-center rounded-md px-3 text-sm font-medium transition-colors';
const reiterAktiv = 'bg-secondary text-foreground';
const reiterInaktiv = 'text-muted-foreground hover:text-foreground';

// The same on phones, where the tabs hang at the bottom
const leisteClass = 'flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium';
const leisteAktiv = 'text-primary';
const leisteInaktiv = 'text-muted-foreground';

/** Red dot on a tab that needs attention */
function Warnpunkt({className}: {className?: string}) {
    return (
        <span
            aria-hidden="true"
            className={cn('absolute size-2 rounded-full bg-destructive ring-2 ring-card', className)}
        />
    );
}

/**
 * viewport-fit=cover while the application is open: only then does the
 * iPhone report its safe-area insets, and the tab bar moves above the
 * home indicator. Header and content keep clear of them via .app-rahmen.
 */
function useSichereRaender() {
    useLayoutEffect(() => {
        const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
        const vorher = viewport?.content;
        if (viewport && !viewport.content.includes('viewport-fit')) {
            viewport.content = `${viewport.content}, viewport-fit=cover`;
        }
        return () => {
            if (viewport && vorher !== undefined) viewport.content = vorher;
        };
    }, []);
}

/** Page title in the browser tab and the app switcher while the page is open */
function useDokumentTitel(titel?: string) {
    useEffect(() => {
        if (!titel) return;
        const vorher = document.title;
        document.title = `${titel} · Spesenfuchs`;
        return () => {
            document.title = vorher;
        };
    }, [titel]);
}

export function AppShell({children, titel, beschreibung, buehne, actions}: AppShellProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const [mehrOffen, setMehrOffen] = useState(false);
    // Where the desktop menu opens: under the tab it belongs to
    const [mehrLinks, setMehrLinks] = useState(0);
    const dfbAbgelehntSeit = useDfbLoginStatus();
    useSichereRaender();
    useDokumentTitel(titel);

    useEffect(() => {
        if (!mehrOffen) return;
        const schliessen = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMehrOffen(false);
        };
        window.addEventListener('keydown', schliessen);
        return () => window.removeEventListener('keydown', schliessen);
    }, [mehrOffen]);

    const gehZu = (path: string) => {
        setMehrOffen(false);
        navigate(path);
    };

    // Which tab lights up: a match report belongs to the list it was opened
    // from, everything else outside the main tabs belongs to "Mehr"
    const aktiverPfad = location.pathname.startsWith('/spielbericht/')
        ? (new URLSearchParams(location.search).get('von') === 'saison' ? '/saison' : '/spiele')
        : location.pathname;
    const hauptIndex = hauptItems.findIndex((item) => item.path === aktiverPfad);
    const aufMehrSeite = hauptIndex === -1;
    const mehrMarkiert = mehrOffen || aufMehrSeite;

    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            <header className="kopfleiste auf-platz app-rahmen sticky top-0 z-40 flex h-14 items-center gap-3 lg:h-16">
                <Link to="/dashboard" className="flex shrink-0 items-center">
                    <Marke/>
                </Link>

                <nav aria-label="Hauptreiter" className="ml-6 hidden items-center gap-1 lg:flex">
                    {hauptItems.map((item, index) => {
                        const isActive = index === hauptIndex;
                        return (
                            <button
                                key={item.path}
                                type="button"
                                onClick={() => gehZu(item.path)}
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(reiterClass, isActive ? reiterAktiv : reiterInaktiv)}
                            >
                                {item.label}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={(e) => {
                            setMehrLinks(e.currentTarget.getBoundingClientRect().left);
                            setMehrOffen((offen) => !offen);
                        }}
                        aria-expanded={mehrOffen}
                        aria-controls="mehr-menue"
                        className={cn(reiterClass, mehrMarkiert ? reiterAktiv : reiterInaktiv)}
                    >
                        <span className="relative">
                            Mehr
                            {dfbAbgelehntSeit && <Warnpunkt className="-top-0.5 -right-2.5"/>}
                        </span>
                    </button>
                </nav>

                <div className="ml-auto flex items-center gap-2">
                    {actions}
                </div>
            </header>

            {buehne ? (
                <>
                    <h1 className="sr-only">{titel}</h1>
                    {buehne}
                </>
            ) : (
                <div className="platz auf-platz relative isolate -mt-14 overflow-hidden lg:-mt-16">
                    <SpielfeldEbene className="-z-10 h-[130%]"/>
                    <div className="app-rahmen pt-22 pb-24 sm:pt-26 sm:pb-28 lg:pt-28">
                        {titel && <h1 className="font-display text-4xl leading-none font-extrabold break-words sm:text-6xl">{titel}</h1>}
                        {beschreibung && (
                            <p className="mt-3 max-w-2xl text-muted-foreground">{beschreibung}</p>
                        )}
                    </div>
                </div>
            )}

            <main className="app-rahmen app-unten relative z-10 -mt-16 w-full flex-1 sm:-mt-18">
                {dfbAbgelehntSeit && <DfbLoginHinweis abgelehntSeit={dfbAbgelehntSeit}/>}
                {children}
            </main>

            {/* "Mehr" opens above the tab bar on phones, on desktop
                below the header, under the tab it belongs to */}
            {mehrOffen && (
                <div className="fixed inset-0 z-40">
                    <button
                        type="button"
                        className="absolute inset-0 bg-black/40 animate-in fade-in duration-200 lg:bg-transparent"
                        onClick={() => setMehrOffen(false)}
                        aria-label="Menü schließen"
                        tabIndex={-1}
                    />
                    <nav
                        id="mehr-menue"
                        aria-label="Weitere Seiten"
                        className="absolute inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:top-15 lg:bottom-auto lg:left-(--mehr-links) lg:right-auto"
                        style={{'--mehr-links': `${mehrLinks}px`} as CSSProperties}
                    >
                        <div className="rounded-t-lg border-t bg-popover p-2 lg:w-60 lg:rounded-lg lg:border lg:p-1.5 lg:shadow-lg">
                            {mehrItems.map((item) => {
                                const isActive = location.pathname === item.path;
                                return (
                                    <Button
                                        key={item.path}
                                        variant="ghost"
                                        onClick={() => gehZu(item.path)}
                                        aria-current={isActive ? 'page' : undefined}
                                        className={cn(
                                            'h-11 w-full justify-start text-foreground lg:h-9',
                                            isActive && 'bg-secondary text-primary hover:text-primary'
                                        )}
                                    >
                                        <span className="relative">
                                            <item.icon className="size-4"/>
                                            {dfbAbgelehntSeit && item.path === '/settings' && (
                                                <Warnpunkt className="-top-1 -right-1"/>
                                            )}
                                        </span>
                                        {item.label}
                                    </Button>
                                );
                            })}
                            <div className="my-1 border-t"/>
                            <Button
                                variant="ghost"
                                onClick={logout}
                                className="h-11 w-full justify-start text-foreground lg:h-9"
                            >
                                <LogOut className="size-4"/>
                                Abmelden
                            </Button>
                        </div>
                    </nav>
                </div>
            )}

            {/* Tab bar on phones, flush with the edge of the screen */}
            <nav
                aria-label="Hauptnavigation"
                className="fixed inset-x-0 bottom-0 z-50 border-t bg-card pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden"
            >
                <div className="mx-auto flex max-w-xl">
                    {hauptItems.map((item, index) => {
                        const isActive = !mehrOffen && index === hauptIndex;
                        return (
                            <button
                                key={item.path}
                                type="button"
                                onClick={() => gehZu(item.path)}
                                aria-current={index === hauptIndex ? 'page' : undefined}
                                className={cn(leisteClass, isActive ? leisteAktiv : leisteInaktiv)}
                            >
                                <item.icon className="size-5"/>
                                {item.kurz ?? item.label}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={() => setMehrOffen((offen) => !offen)}
                        aria-expanded={mehrOffen}
                        aria-controls="mehr-menue"
                        className={cn(leisteClass, mehrMarkiert ? leisteAktiv : leisteInaktiv)}
                    >
                        <span className="relative">
                            <Ellipsis className="size-5"/>
                            {dfbAbgelehntSeit && <Warnpunkt className="-top-0.5 -right-1"/>}
                        </span>
                        Mehr
                    </button>
                </div>
            </nav>
        </div>
    );
}
