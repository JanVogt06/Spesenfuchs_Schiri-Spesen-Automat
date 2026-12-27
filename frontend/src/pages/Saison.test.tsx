import {beforeEach, describe, expect, it, vi} from 'vitest';
import {act, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {getSaison, getSaisons, type SaisonDetails} from '@/lib/saison';
import {useScrapeRun} from '@/hooks/useScrapeRun';
import {SaisonPage} from './Saison';

vi.mock('@/lib/saison', async (original) => ({
    ...await original<typeof import('@/lib/saison')>(), getSaison: vi.fn(), getSaisons: vi.fn(),
}));
vi.mock('@/hooks/useScrapeRun', () => ({useScrapeRun: vi.fn()}));
vi.mock('@/components/layout/AppShell', () => ({AppShell: ({children}: {children: React.ReactNode}) => <>{children}</>}));

const details = (saison: string, geleitet: string): SaisonDetails => ({
    saison, spiele: [], lehrgaenge: null,
    einsaetze: [{rolle: `SR ${saison}`, geleitet, zurueckgegeben: '-', nicht_angetreten: '-'}],
});

let abrufFertig: () => void;

beforeEach(() => {
    vi.mocked(useScrapeRun).mockImplementation((fertig) => {
        abrufFertig = fertig!;
        return {run: null, isRunning: false, isStarting: false, error: '', startGeneration: vi.fn(), reload: vi.fn()};
    });
    vi.mocked(getSaisons).mockImplementation(async () => [{saison: '26/27', spiele: 1}, {saison: '25/26', spiele: 2}] as never);
    vi.mocked(getSaison).mockReset().mockImplementation(async (saison) => details(saison, '7'));
});

const zeige = () => render(<MemoryRouter><SaisonPage/></MemoryRouter>);

describe('SaisonPage', () => {
    it('laedt die neueste Saison genau einmal und wechselt auf Klick', async () => {
        zeige();
        expect(await screen.findByText('SR 26/27')).toBeInTheDocument();
        expect(getSaison).toHaveBeenCalledTimes(1);

        await userEvent.click(screen.getByRole('button', {name: /25\/26/}));
        expect(await screen.findByText('SR 25/26')).toBeInTheDocument();
        expect(screen.queryByText('SR 26/27')).not.toBeInTheDocument();
    });

    it('zeigt nach einem Abruf den neuen Stand der geoeffneten Saison', async () => {
        zeige();
        expect(await screen.findByText('7')).toBeInTheDocument();

        vi.mocked(getSaison).mockImplementation(async (saison) => details(saison, '8'));
        await act(async () => abrufFertig());
        expect(await screen.findByText('8')).toBeInTheDocument();
    });

    it('zeigt nach einem Fehler nicht die Zahlen der vorigen Saison', async () => {
        zeige();
        await screen.findByText('SR 26/27');

        vi.mocked(getSaison).mockRejectedValue(new Error('kaputt'));
        await userEvent.click(screen.getByRole('button', {name: /25\/26/}));
        await waitFor(() => expect(screen.queryByText('SR 26/27')).not.toBeInTheDocument());
        expect(screen.queryByText('Lade Saison...')).not.toBeInTheDocument();
    });
});
