import {describe, expect, it} from 'vitest';
import {neuesSpiel, schritt} from './spiel';
import {DAUER, merkeSpuren, neueSpuren} from './spuren';

describe('Spuren des Spiels', () => {
    it('vergisst, was aelter ist als die Belichtung, und bleibt klein', () => {
        const spiel = neuesSpiel();
        const spuren = neueSpuren(spiel);
        for (let i = 0; i < 60 * 30; i++) {
            schritt(spiel, 1 / 30);
            merkeSpuren(spuren, spiel);
        }

        spuren.figuren.forEach((spur, i) => {
            const dauer = spiel.figuren[i].rolle ? DAUER.crew : DAUER.spieler;
            expect(spiel.zeit - spur[0].zeit).toBeLessThanOrEqual(dauer);
            expect(spur.length).toBeLessThan(100);
        });
        expect(spiel.zeit - spuren.ball[0].zeit).toBeLessThanOrEqual(DAUER.ball);
        expect(spuren.ball.length).toBeLessThan(100);
    });
});
