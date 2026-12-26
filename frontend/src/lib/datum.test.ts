import {describe, expect, it} from 'vitest';
import {abstandText, anpfiffText, formatDatum, zerlegeDatum} from './datum';

describe('formatDatum', () => {
    it.each([
        ['2026-09-20', '20.09.2026'],
        ['', ''],
        [undefined, ''],
        ['unbekannt', 'unbekannt'],
    ])('macht aus %s "%s"', (iso, erwartet) => {
        expect(formatDatum(iso)).toBe(erwartet);
    });
});

describe('zerlegeDatum', () => {
    it('liefert Wochentag, Tag und Monat ohne Punkte', () => {
        expect(zerlegeDatum('2026-11-08')).toEqual({
            wochentag: 'So', tag: '8', monat: 'Nov', lang: 'Sonntag, 8. November 2026',
        });
    });

    it('kennt ohne Datum nichts', () => {
        expect(zerlegeDatum(undefined)).toBeNull();
        expect(zerlegeDatum('demnaechst')).toBeNull();
    });
});

describe('abstandText', () => {
    it.each([
        ['2026-11-23', 'heute'],
        ['2026-11-24', 'morgen'],
        ['2026-11-29', 'in 6 Tagen'],
        ['2026-11-22', ''],
        ['', ''],
    ])('%s ist vom 23.11.2026 aus "%s"', (iso, erwartet) => {
        expect(abstandText(iso, '2026-11-23')).toBe(erwartet);
    });

    it('zaehlt ueber die Zeitumstellung richtig', () => {
        expect(abstandText('2026-10-26', '2026-10-24')).toBe('in 2 Tagen');
    });
});

describe('anpfiffText', () => {
    it.each([
        ['Samstag · 22.11.2025 · 11:00 Uhr', 'Samstag, 22.11.2025, 11:00 Uhr'],
        ['Samstag · 22.11.2025', 'Samstag, 22.11.2025'],
        ['2025-11-20T15:00:00', 'Donnerstag, 20.11.2025, 15:00 Uhr'],
        ['20.11.2025 9:30', 'Donnerstag, 20.11.2025, 09:30 Uhr'],
        ['wird noch angesetzt', 'wird noch angesetzt'],
        ['', 'Keine Zeitangabe'],
        [undefined, 'Keine Zeitangabe'],
    ])('macht aus "%s" "%s"', (anpfiff, erwartet) => {
        expect(anpfiffText(anpfiff)).toBe(erwartet);
    });
});
