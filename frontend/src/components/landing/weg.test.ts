import {describe, expect, it} from 'vitest';
import {anteilBis, laufweg} from './weg';

const HALTE = [{x: 140, y: 500, unten: 760}, {x: 820, y: 1000, unten: 1250}, {x: 140, y: 1600, unten: 2100}];

/** End points and control points in the order they are drawn, as heights */
function hoehen(weg: string): number[] {
    return [...weg.matchAll(/([MCSV])([^MCSV]*)/g)].flatMap(([, art, werte]) => {
        const zahlen = werte.trim().split(/\s+/).map(Number);
        return art === 'V' ? zahlen : zahlen.filter((_, i) => i % 2 === 1);
    });
}

describe('laufweg', () => {
    it.each([[1440, false], [375, true]])('fuehrt bei %i Pixeln Breite an jedem Halt vorbei und nie wieder hinauf', (breite, schmal) => {
        const halte = schmal ? HALTE.map((halt) => ({...halt, x: 30})) : HALTE;
        const weg = laufweg(breite, 300, halte, 2050, schmal);
        for (const {x, y} of halte.slice(0, schmal ? 1 : 3)) expect(weg).toContain(`${x} ${y}`);
        const y = hoehen(weg);
        expect(y).not.toContain(NaN);
        expect([...y].sort((a, b) => a - b)).toEqual(y);
        expect(weg.endsWith('V2050')).toBe(true);
    });

    it('bleibt ohne Halte leer', () => {
        expect(laufweg(1440, 300, [], 900, false)).toBe('');
    });
});

describe('anteilBis', () => {
    const treppe = [0, 10, 20, 40, 80];

    it('liegt zwischen den gemessenen Punkten dazwischen', () => {
        expect(anteilBis(treppe, 10)).toBeCloseTo(0.25);
        expect(anteilBis(treppe, 30)).toBeCloseTo(0.625);
    });

    it('beginnt bei 0 und endet bei 1', () => {
        expect(anteilBis(treppe, -5)).toBe(0);
        expect(anteilBis(treppe, 500)).toBe(1);
    });
});
