import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {apiFehler, apiGet, apiPost, apiZuruecksetzen, getRouten} from '@/test/apiMock';
import type {MatchData} from '@/lib/matches';
import type {SaisonDetails, SaisonSpiel} from '@/lib/saison';
import type {ScrapeRun} from '@/hooks/useScrapeRun';
import {DashboardPage} from './Dashboard';

vi.mock('@/lib/api', async () => (await import('@/test/apiMock')).apiModul);

function Ort() {
    return <output data-testid="ort">{useLocation().pathname}</output>;
}

let naechsteId = 1;

function match(datum: string | undefined, teil: Partial<MatchData> = {}, info: MatchData['spiel_info'] = {}): MatchData {
    const id = naechsteId++;
    return {
        _id: id,
        _datum: datum,
        spiel_info: {heim_team: `Heim ${id}`, gast_team: `Gast ${id}`, spielklasse: 'Kreisliga A', mannschaftsart: 'Herren', ...info},
        schiedsrichter: [],
        spielstaette: {},
        ...teil,
    };
}

function saisonSpiel(karten: Partial<SaisonSpiel> = {}): SaisonSpiel {
    return {
        id: naechsteId++, saison: '26/27', datum: '2026-09-01', uhrzeit: '15:00', liga: 'Kreisliga A',
        heim: 'A', gast: 'B', ergebnis: '1:1',
        heim_gelb: null, heim_gelbrot: null, heim_rot: null, gast_gelb: null, gast_gelbrot: null, gast_rot: null,
        eigene_rolle: 'SR', gespann: [],
        ...karten,
    };
}

const SAISON: SaisonDetails = {
    saison: '26/27',
    spiele: [
        saisonSpiel({heim_gelb: 2, gast_gelb: 1, heim_rot: 1}),
        saisonSpiel({heim_gelb: 3, gast_gelbrot: 1}),
        saisonSpiel(),
        saisonSpiel({gast_gelb: 1}),
    ],
    einsaetze: [
        {rolle: 'SR', geleitet: '3', zurueckgegeben: '0', nicht_angetreten: '0'},
        {rolle: 'SRA 1', geleitet: '1', zurueckgegeben: '0', nicht_angetreten: '0'},
        {rolle: 'SRA 2', geleitet: '-', zurueckgegeben: '0', nicht_angetreten: '0'},
        {rolle: '4. OF', geleitet: '', zurueckgegeben: '0', nicht_angetreten: '0'},
    ],
    lehrgaenge: {lehrabend: '2', lehrabend_online: '1', leistungspruefung: '', scraped_at: ''},
};

interface Stand {
    matches?: MatchData[] | Error;
    saisons?: unknown[] | Error;
    saison?: SaisonDetails | Error;
    run?: ScrapeRun;
    /** Further routes; without them expenses and grades are not available */
    weitere?: Record<string, unknown>;
}

function zeige({matches = [], saisons = [{saison: '26/27'}], saison = SAISON, run = {status: 'idle', progress: null}, weitere = {}}: Stand = {}) {
    getRouten({
        ...weitere,
        '/api/matches': matches,
        '/api/saison': saisons,
        '/api/saison/26/27': saison,
        '/api/scrape/status': run,
        '/api/auth/me': {user_id: 1, email: 'sr@example.org', has_dfb_credentials: true, dfb_login_abgelehnt_seit: null},
    });
    return render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
                <Route path="/dashboard" element={<DashboardPage/>}/>
                <Route path="*" element={<Ort/>}/>
            </Routes>
        </MemoryRouter>,
    );
}

/** Large figure in the season block, found via its label */
const zahl = (label: string) => screen.getByText(label, {selector: 'dt'}).previousElementSibling?.textContent;

const karte = (titel: string) => within(screen.getByText(titel).closest('[data-slot="card"]') as HTMLElement);
const naechstes = () => within(screen.getByRole('region', {name: 'Nächstes Spiel'}));

async function geladen() {
    await waitFor(() => expect(screen.queryByText('Lade Übersicht...')).not.toBeInTheDocument());
}

beforeEach(() => {
    apiZuruecksetzen();
    naechsteId = 1;
    // Date only: that way waitFor and userEvent run with real timers
    vi.useFakeTimers({toFake: ['Date']});
    vi.setSystemTime(new Date(2026, 10, 23, 10, 0));
    // jsdom does not know matchMedia; the install notice asks for it
    vi.stubGlobal('matchMedia', vi.fn((query: string) => ({matches: false, media: query})));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('DashboardPage - Laden', () => {
    it('zeigt waehrend des Ladens einen Platzhalter', async () => {
        zeige();
        expect(screen.getByText('Lade Übersicht...')).toBeInTheDocument();
        await geladen();
    });

    it('laedt Spiele, Saisons und die neueste Saison', async () => {
        zeige({saisons: [{saison: '26/27'}, {saison: '25/26'}]});
        await geladen();

        const urls = apiGet.mock.calls.map(([url]) => url);
        expect(urls).toEqual(expect.arrayContaining(['/api/matches', '/api/saison', '/api/saison/26/27', '/api/scrape/status']));
        expect(urls).not.toContain('/api/saison/25/26');
    });

    it('zeigt die Fehlermeldung, wenn die Spiele nicht geladen werden koennen', async () => {
        zeige({matches: apiFehler(500, 'Datenbank nicht erreichbar')});

        expect(await screen.findByText('Datenbank nicht erreichbar')).toBeInTheDocument();
    });

    it('hat fuer Ladefehler ohne Meldung einen eigenen Text', async () => {
        zeige({matches: new Error('Keine Verbindung')});

        expect(await screen.findByText('Die Übersicht konnte nicht geladen werden.')).toBeInTheDocument();
    });

    it('kommt ohne Saisondaten aus', async () => {
        zeige({saisons: apiFehler(500), matches: [match('2026-11-29')]});
        await geladen();

        expect(screen.getByText('Noch keine Saisondaten abgerufen.')).toBeInTheDocument();
        expect(naechstes().getByText('Sonntag, 29. November 2026')).toBeInTheDocument();
    });

    it('kommt ohne gespeicherte Saison aus', async () => {
        zeige({saisons: []});
        await geladen();

        expect(screen.getByText('Noch keine Saisondaten abgerufen.')).toBeInTheDocument();
        expect(apiGet.mock.calls.map(([url]) => url)).not.toContain('/api/saison/26/27');
    });

    it('kommt aus, wenn die neueste Saison nicht geladen werden kann', async () => {
        zeige({saison: apiFehler(404, 'Saison nicht gefunden')});
        await geladen();

        expect(screen.getByText('Noch keine Saisondaten abgerufen.')).toBeInTheDocument();
        expect(screen.queryByText('Saison nicht gefunden')).not.toBeInTheDocument();
    });
});

describe('DashboardPage - Zahlen der Saison', () => {
    it('zaehlt die Spiele der laufenden Saison', async () => {
        zeige();
        await geladen();

        expect(zahl('Spiele')).toBe('4');
    });

    it('bildet den Kartenschnitt ueber beide Mannschaften, mit deutschem Komma', async () => {
        // 9 cards in 4 matches
        zeige();
        await geladen();

        expect(zahl('Karten je Spiel')).toBe('2,3');
    });

    it('zaehlt die Karten je Farbe', async () => {
        zeige();
        await geladen();

        expect(screen.getByTitle('7 Gelbe Karten')).toBeInTheDocument();
        expect(screen.getByTitle('1 Gelb-Rote Karten')).toBeInTheDocument();
        expect(screen.getByTitle('1 Rote Karten')).toBeInTheDocument();
    });

    it('zeigt ohne Spiele in der Saison keinen Schnitt', async () => {
        zeige({saison: {...SAISON, spiele: []}});
        await geladen();

        expect(zahl('Spiele')).toBe('0');
        expect(zahl('Karten je Spiel')).toBe('–');
    });
});

describe('DashboardPage - Spesen und Noten', () => {
    it('zeigt beide, sobald sie geladen sind', async () => {
        zeige({weitere: {
            '/api/statistik': {
                spiele: 4, gesamt: 212.4, fahrtkosten: {geschaetzt: 0},
                monate: [{monat: '2026-09', spiele: 4, spesen: 120, fahrt_erfasst: 92.4, fahrt_geschaetzt: 0}],
            },
            '/api/beobachtungen': {
                schiedsrichter_seit: null, saisons: [],
                beobachtungen: [{id: 1, quelle: 'herren', saison: '26/27', rolle: 'SR', note: 241}, {id: 2, quelle: 'herren', saison: '26/27', rolle: 'SR', note: 240}],
            },
        }});
        await geladen();

        await waitFor(() => expect(zahl('Spesen und Fahrt')).toBe('212 €'));
        expect(zahl('Note als SR')).toBe('240,5');
    });

    it('kommt ohne sie aus', async () => {
        zeige();
        await geladen();

        expect(screen.queryByText('Spesen und Fahrt')).not.toBeInTheDocument();
        expect(screen.queryByText(/Note als/)).not.toBeInTheDocument();
    });
});

describe('DashboardPage - Ansetzungen', () => {
    it('zeigt nur kuenftige, noch angesetzte Spiele, sortiert: eins gross, hoechstens drei danach', async () => {
        const spiele = [
            ['2026-12-13', 'Vierter'], ['2026-11-20', 'Vorbei'], ['2026-11-30', 'Dritter'],
            ['2026-11-29', 'Zweiter'], ['2026-12-20', 'Fuenfter'], ['2026-11-23', 'Heute'],
        ].map(([datum, heim]) => match(datum, {}, {heim_team: heim, gast_team: 'X'}));
        zeige({matches: [
            ...spiele,
            match('2026-11-25', {_missing_since: '2026-11-22T03:00:00'}, {heim_team: 'Abgesetzt', gast_team: 'X'}),
            match(undefined, {}, {heim_team: 'Ohne Datum', gast_team: 'X'}),
        ]});
        await geladen();

        expect(naechstes().getByRole('heading')).toHaveTextContent('Heute gegen X');
        expect(naechstes().getByText('heute')).toBeInTheDocument();
        expect(karte('Danach').getAllByRole('heading', {name: / – X$/}).map((el) => el.textContent))
            .toEqual(['Zweiter – X', 'Dritter – X', 'Vierter – X']);
        expect(screen.queryByText(/Vorbei|Abgesetzt|Ohne Datum|Fuenfter/)).not.toBeInTheDocument();
    });

    it('sortiert Spiele am selben Tag nach der Anstosszeit', async () => {
        zeige({matches: [
            match('2026-11-29', {}, {heim_team: 'Abends', gast_team: 'X', anpfiff: 'Sonntag · 29.11.2026 · 18:30 Uhr'}),
            match('2026-11-29', {}, {heim_team: 'Morgens', gast_team: 'X', anpfiff: 'Sonntag · 29.11.2026 · 9:30 Uhr'}),
            match('2026-11-29', {}, {heim_team: 'Mittags', gast_team: 'X', anpfiff: 'Sonntag · 29.11.2026 · 13:00 Uhr'}),
        ]});
        await geladen();

        expect(naechstes().getByText('Morgens')).toBeInTheDocument();
        expect(naechstes().getByText('09:30')).toBeInTheDocument();
        expect(karte('Danach').getAllByRole('heading', {name: / – X$/}).map((el) => el.textContent))
            .toEqual(['Mittags – X', 'Abends – X']);
    });

    it('zeigt Datum, Abstand, Spielklasse, Spielstaette und die eigene Rolle', async () => {
        zeige({matches: [match('2026-11-29', {
            spielstaette: {name: 'Sportplatz am See'},
            // Not simply the first person of the crew
            schiedsrichter: [{rolle: 'SR', name: 'Beispiel, Eva'}, {rolle: 'SRA 1', name: 'Muster, Max'}],
            _eigene_rolle: 'SRA 1',
        }, {heim_team: 'FC Nord', gast_team: 'SV Süd', spielklasse: 'Kreisoberliga', mannschaftsart: 'Herren'})]});
        await geladen();

        const spiel = naechstes();
        expect(spiel.getByRole('heading')).toHaveTextContent('FC Nord gegen SV Süd');
        expect(spiel.getByText('Sonntag, 29. November 2026')).toBeInTheDocument();
        expect(spiel.getByText('in 6 Tagen')).toBeInTheDocument();
        expect(spiel.getByText('Kreisoberliga · Herren')).toBeInTheDocument();
        expect(spiel.getByText('Sportplatz am See')).toBeInTheDocument();
        expect(spiel.getByText('SRA 1')).toBeInTheDocument();
    });

    it('nennt keine Rolle, wenn die eigene nicht erkennbar ist', async () => {
        zeige({matches: [match('2026-11-29', {schiedsrichter: [{rolle: 'SR', name: 'Beispiel, Eva'}], _eigene_rolle: null})]});
        await geladen();

        expect(naechstes().queryByText('Deine Rolle')).not.toBeInTheDocument();
    });

    it('nennt Spiele ohne Mannschaften "Turnier"', async () => {
        zeige({matches: [match('2026-11-29', {}, {heim_team: '', gast_team: ''})]});
        await geladen();

        expect(naechstes().getByText('Turnier')).toBeInTheDocument();
    });

    it('sagt, wenn nichts ansteht', async () => {
        zeige({matches: [match('2026-11-01')]});
        await geladen();

        expect(screen.getByText('Zurzeit steht keine kommende Ansetzung in deinem DFBnet-Konto.')).toBeInTheDocument();
        expect(screen.queryByRole('region', {name: 'Nächstes Spiel'})).not.toBeInTheDocument();
    });

    it('fuehrt ueber "Alle Spiele" zu den Spielen', async () => {
        zeige();
        await geladen();

        await userEvent.click(screen.getByRole('link', {name: 'Alle Spiele'}));

        expect(screen.getByTestId('ort')).toHaveTextContent('/spiele');
    });
});

describe('DashboardPage - Saisonkarte', () => {
    it('zeigt nur Rollen mit geleiteten Spielen und die Lehrgaenge', async () => {
        zeige();
        await geladen();

        const karte = within(screen.getByText('Saison 26/27').closest('[data-slot="card"]') as HTMLElement);
        expect(karte.getByText('SR')).toBeInTheDocument();
        expect(karte.getByText('SRA 1')).toBeInTheDocument();
        expect(karte.queryByText('SRA 2')).not.toBeInTheDocument();
        expect(karte.queryByText('4. OF')).not.toBeInTheDocument();
        expect(karte.getByText('Lehrabende').nextElementSibling).toHaveTextContent('2');
        expect(karte.getByText('Leistungsprüfung').nextElementSibling).toHaveTextContent('–');
    });

    it('laesst die Lehrgaenge weg, wenn es keine gibt', async () => {
        zeige({saison: {...SAISON, lehrgaenge: null}});
        await geladen();

        expect(screen.queryByText('Lehrabende')).not.toBeInTheDocument();
    });

    it('fuehrt ueber "Details" zur Saison', async () => {
        zeige();
        await geladen();

        await userEvent.click(screen.getByRole('link', {name: 'Details'}));

        expect(screen.getByTestId('ort')).toHaveTextContent('/saison');
    });
});

describe('DashboardPage - Abruf', () => {
    it('zeigt den Fortschritt eines laufenden Abrufs und sperrt den Knopf', async () => {
        zeige({run: {status: 'scraping', progress: {current: 1, total: 3, step: 'Lese Ansetzungen...'}}});
        await geladen();

        expect(await screen.findByText(/Lese Ansetzungen\.\.\. Die Übersicht aktualisiert sich/)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /Aktualisiert/})).toBeDisabled();
    });

    it('zeigt neben dem Knopf, wann zuletzt aus DFBnet gelesen wurde', async () => {
        const heute = new Date();
        heute.setHours(3, 0, 0, 0);
        zeige({run: {status: 'completed', finished_at: heute.toISOString(), progress: null}});
        await geladen();

        expect(await screen.findByText('heute, 03:00')).toBeInTheDocument();
        expect(screen.getByText('Stand')).toBeInTheDocument();
    });

    it('zeigt keinen Stand, wenn der letzte Abruf scheiterte', async () => {
        zeige({run: {status: 'failed', finished_at: new Date().toISOString(), progress: null}});
        await geladen();
        await waitFor(() => expect(apiGet).toHaveBeenCalledWith('/api/scrape/status'));

        expect(screen.queryByText('Stand')).not.toBeInTheDocument();
    });

    it('startet einen Abruf und zeigt dessen Fehlermeldung', async () => {
        apiPost.mockRejectedValue(apiFehler(400, 'Bitte zuerst die DFB-Zugangsdaten hinterlegen.'));
        zeige();
        await geladen();

        await userEvent.click(screen.getByRole('button', {name: 'Aktualisieren'}));

        expect(apiPost).toHaveBeenCalledWith('/api/generate', {});
        expect(await screen.findByText('Bitte zuerst die DFB-Zugangsdaten hinterlegen.')).toBeInTheDocument();
    });
});
