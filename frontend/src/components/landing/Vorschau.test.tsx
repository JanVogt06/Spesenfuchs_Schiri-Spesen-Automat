import {describe, expect, it} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {Vorschau} from './Vorschau';

describe('Vorschau', () => {
    it('beginnt mit den Ansetzungen', () => {
        render(<Vorschau/>);
        expect(screen.getByRole('button', {name: 'Ansetzungen'})).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('Sportplatz Am Wald')).toBeInTheDocument();
    });

    it.each([
        ['Abrechnung', 'Spesenabrechnung'],
        ['Saison', 'Karten je Spiel'],
        ['Statistik', 'Fahrtkosten'],
        ['Noten', 'Schnitt als SR'],
    ])('zeigt unter %s den passenden Inhalt', (reiter, inhalt) => {
        render(<Vorschau/>);
        fireEvent.click(screen.getByRole('button', {name: reiter}));
        expect(screen.getByText(inhalt)).toBeInTheDocument();
        expect(screen.queryByText('Sportplatz Am Wald')).not.toBeInTheDocument();
    });
});
