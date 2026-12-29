import {beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {apiZuruecksetzen, getRouten} from '@/test/apiMock';
import {isAuthenticated} from '@/lib/auth';
import {LandingPage} from './Landing';

vi.mock('@/lib/api', async () => (await import('@/test/apiMock')).apiModul);
vi.mock('@/lib/auth', () => ({isAuthenticated: vi.fn(() => false)}));

function seite() {
    render(<MemoryRouter><LandingPage/></MemoryRouter>);
}

beforeEach(() => {
    apiZuruecksetzen();
    getRouten({'/api/stats/public': {matches_total: 1502}});
    vi.mocked(isAuthenticated).mockReturnValue(false);
    window.matchMedia = vi.fn().mockReturnValue({matches: true}) as unknown as typeof window.matchMedia;
});

describe('Startseite', () => {
    it('beginnt mit dem Versprechen und fuehrt oben und unten zur Registrierung', () => {
        seite();
        expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Abpfiff für den Papierkram');
        const aufrufe = screen.getAllByRole('link', {name: 'Kostenlos registrieren'});
        expect(aufrufe).toHaveLength(2);
        for (const aufruf of aufrufe) expect(aufruf).toHaveAttribute('href', '/register');
    });

    it('fuehrt Angemeldete zu ihren Ansetzungen', () => {
        vi.mocked(isAuthenticated).mockReturnValue(true);
        seite();
        expect(screen.getAllByRole('link', {name: 'Zu deinen Ansetzungen'})[0]).toHaveAttribute('href', '/dashboard');
        expect(screen.queryByRole('link', {name: 'Anmelden'})).not.toBeInTheDocument();
    });

    it('nennt die erfassten Spiele, sobald der Server sie liefert', async () => {
        seite();
        expect(await screen.findByText(/1\.502 echte Spiele/)).toBeInTheDocument();
    });

    it('kommt ohne die Zahl aus, wenn der Server nicht antwortet', () => {
        getRouten({});
        seite();
        expect(screen.getByText(/Vereine frei erfunden/)).not.toHaveTextContent('erfasst');
    });
});

describe('Spieltag', () => {
    it('erzaehlt ihn in drei Stationen', () => {
        seite();
        const spieltag = screen.getByRole('region', {name: 'Ein Spieltag ohne Schreibtisch'});
        expect(within(spieltag).getAllByRole('heading', {level: 3}).map((h) => h.textContent)).toEqual([
            'Die Ansetzung ist da, bevor du wach bist',
            'Kilometer eintragen, mehr nicht',
            'Abpfiff. Abrechnung fertig.',
        ]);
    });

    it('rechnet Spesen und 0,30 € je Kilometer zusammen und beim Ziehen neu', () => {
        seite();
        // 30 + 25 + 25 € and 60 km
        expect(screen.getByText('98,00 €')).toBeInTheDocument();

        fireEvent.change(screen.getByRole('slider', {name: 'Kilometer SR'}), {target: {value: '100'}});
        expect(screen.getByText('100 km')).toBeInTheDocument();
        expect(screen.getByText('115,40 €')).toBeInTheDocument();
        expect(screen.getByRole('slider', {name: 'Kilometer SRA 1'})).toHaveValue('18');
    });
});

describe('Saisontafel', () => {
    it('zaehlt die Einnahmen der Monate zusammen', () => {
        seite();
        const saison = screen.getByRole('region', {name: /was für eine Saison/});
        expect(within(saison).getByText('1.051 €')).toBeInTheDocument();
        expect(within(saison).getByText('3:1')).toBeInTheDocument();
    });
});
