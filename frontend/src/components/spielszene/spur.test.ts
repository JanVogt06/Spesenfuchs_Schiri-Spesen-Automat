import {describe, expect, it} from 'vitest';
import {BILDER_JE_SEKUNDE, lage, messwert, STANDBILD} from './spur';

describe('messwert', () => {
    it('zeigt im Standbild den Sprint und die Abseitslinie', () => {
        const wert = messwert(STANDBILD / BILDER_JE_SEKUNDE);
        expect(wert.tempo).toBeGreaterThan(20);
        expect(wert.weiterspielen).toBe(false);
        expect(wert.linie?.staerke).toBe(1);
    });

    it('kennt vor dem Pass und nach dem Angriff keine Abseitslinie', () => {
        expect(messwert(0).linie).toBeNull();
        expect(messwert(11).linie).toBeNull();
        expect(messwert(11).weiterspielen).toBe(true);
    });

    it('bleibt vor dem Anfang und nach dem Ende beim naechsten Bild', () => {
        expect(messwert(-1)).toEqual(messwert(0));
        expect(messwert(99)).toEqual(messwert(50));
    });

    it('haelt den Schiedsrichter die ganze Szene ueber im Bild', () => {
        for (let t = 0; t < 12; t += 0.1) {
            const {x, y} = messwert(t);
            expect(x > 0.1 && x < 0.95 && y > 0.3 && y < 0.8, `Sekunde ${t}`).toBe(true);
        }
    });
});

describe('lage', () => {
    it.each([[1440, 900, 0.46], [1440, 560, 0.3], [2560, 1300, 0.46], [375, 704, 0.6], [768, 1024, 0.4]])(
        'deckt bei %i x %i die Breite und alles unter dem Horizont ab',
        (breite, hoehe, horizont) => {
            for (const x of [0.1, 0.5, 0.95]) {
                const l = lage(breite, hoehe, horizont, x);
                expect(l.links).toBeLessThanOrEqual(0);
                expect(l.links + l.breite).toBeGreaterThanOrEqual(breite - 0.01);
                expect(l.oben + l.hoehe).toBeGreaterThanOrEqual(hoehe - 0.01);
            }
        },
    );

    it('folgt auf dem Handy dem Schiedsrichter', () => {
        const l = lage(375, 704, 0.6, 0.67);
        expect(l.links + 0.67 * l.breite).toBeCloseTo(375 * 0.52);
    });
});
