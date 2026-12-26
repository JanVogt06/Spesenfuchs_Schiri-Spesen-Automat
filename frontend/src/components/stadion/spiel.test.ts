import {describe, expect, it} from 'vitest';
import {BREITE, karteOben, LAENGE, neuesSpiel, schritt, type Spiel} from './spiel';

function laufen(spiel: Spiel, sekunden: number, je?: (spiel: Spiel) => void) {
    for (let i = 0; i < sekunden * 30; i++) {
        schritt(spiel, 1 / 30);
        je?.(spiel);
    }
}

describe('Spiel im Stadion', () => {
    it('haelt Ball und Figuren drei Minuten lang auf dem Platz', () => {
        // Collected first: one expect per figure and frame would be some 260,000
        const [xs, ys] = [{min: Infinity, max: -Infinity}, {min: Infinity, max: -Infinity}];
        laufen(neuesSpiel(), 180, ({ball, figuren}) => {
            for (const {x, y} of [ball, ...figuren]) {
                xs.min = Math.min(xs.min, x);
                xs.max = Math.max(xs.max, x);
                ys.min = Math.min(ys.min, y);
                ys.max = Math.max(ys.max, y);
            }
        });
        expect(xs.min).toBeGreaterThan(-3);
        expect(xs.max).toBeLessThan(LAENGE + 3);
        expect(ys.min).toBeGreaterThan(-3);
        expect(ys.max).toBeLessThan(BREITE + 3);
    });

    it('laesst die Assistenten in ihrer Haelfte an der Seitenlinie', () => {
        laufen(neuesSpiel(), 60, ({figuren}) => {
            const [sra1, sra2] = [figuren.find((f) => f.rolle === 'SRA 1')!, figuren.find((f) => f.rolle === 'SRA 2')!];
            expect(sra1.x).toBeGreaterThan(LAENGE / 2 - 1);
            expect(sra1.y).toBeGreaterThan(BREITE);
            expect(sra2.x).toBeLessThan(LAENGE / 2 + 1);
            expect(sra2.y).toBeLessThan(0);
        });
    });

    it('zeigt nach einem Foul Gelb und laesst danach weiterspielen', () => {
        const spiel = neuesSpiel();
        let karten = 0;
        let weiter = false;
        laufen(spiel, 90, (s) => {
            if (karteOben(s)) karten += 1;
            else if (karten > 0 && !s.foul && s.flug) weiter = true;
        });
        expect(karten).toBeGreaterThan(0);
        expect(weiter).toBe(true);
    });
});
