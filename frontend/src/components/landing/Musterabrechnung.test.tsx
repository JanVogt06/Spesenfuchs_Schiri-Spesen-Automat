import {describe, expect, it} from 'vitest';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Musterabrechnung} from './Musterabrechnung';

describe('Musterabrechnung', () => {
    it('rechnet Spesen und 0,30 € je Kilometer zusammen', () => {
        render(<Musterabrechnung/>);
        // 30 + 25 + 25 € and 60 km
        expect(screen.getByText('98,00 €')).toBeInTheDocument();
    });

    it('rechnet mit anderer Spielklasse und anderen Kilometern neu', async () => {
        render(<Musterabrechnung/>);

        await userEvent.selectOptions(screen.getByLabelText('Spielklasse'), 'Verbandsliga');
        expect(screen.getByText('148,00 €')).toBeInTheDocument();

        const feld = screen.getByLabelText('Kilometer SR');
        await userEvent.clear(feld);
        await userEvent.type(feld, '1x00');
        expect(feld).toHaveValue('100');
        expect(screen.getByText('165,40 €')).toBeInTheDocument();
    });
});
