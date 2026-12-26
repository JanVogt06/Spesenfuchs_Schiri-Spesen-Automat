import {describe, expect, it} from 'vitest';
import {render, screen} from '@testing-library/react';
import type {Beobachtung} from '@/lib/beobachtungen';
import {Notenverlauf} from './Notenverlauf';

let id = 0;
const note = (saison: string, wert: number): Beobachtung => ({
    id: ++id, quelle: 'herren', saison, datum: `20${saison.slice(0, 2)}-09-12`, uhrzeit: '15:00', spieltag: '3',
    staffel: 'Kreisoberliga', heim: 'A', gast: `B${id}`, ergebnis: '1:1', rolle: 'SR', note: wert,
    note_text: String(wert).replace('.', ','), beobachter: '', freigegeben_am: '',
});

describe('Notenverlauf', () => {
    it('zeigt je Saison den Schnitt und jede einzelne Note', () => {
        render(<Notenverlauf titel="Verlauf" gewaehlt="26/27" beobachtungen={[note('26/27', 242), note('26/27', 239), note('25/26', 238)]}/>);

        expect(screen.getByText('240,50')).toBeInTheDocument();
        expect(screen.getByText('238,00')).toBeInTheDocument();
        expect(screen.getByText(/A – B1$/)).toBeInTheDocument();
    });

    it('laesst Noten aus der alten Skala bis 21/22 weg', () => {
        render(<Notenverlauf titel="Verlauf" gewaehlt={null} beobachtungen={[note('23/24', 240), note('22/23', 238), note('21/22', 8.4)]}/>);

        expect(screen.getByText('22/23')).toBeInTheDocument();
        expect(screen.queryByText('21/22')).not.toBeInTheDocument();
    });

    it('braucht zwei Saisons fuer einen Verlauf', () => {
        const {container} = render(<Notenverlauf titel="Verlauf" gewaehlt={null} beobachtungen={[note('26/27', 240), note('21/22', 8.3)]}/>);

        expect(container).toBeEmptyDOMElement();
    });
});
