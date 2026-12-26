/** "2026-09-20" -> "20.09.2026"; anything else stays as it is */
export function formatDatum(iso?: string): string {
    if (!iso) return '';
    const teile = iso.split('-');
    return teile.length === 3 ? `${teile[2]}.${teile[1]}.${teile[0]}` : iso;
}

function alsDatum(iso?: string): Date | null {
    const treffer = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    // By parts, not via new Date(iso): that would be midnight UTC, the day before west of it
    return treffer ? new Date(Number(treffer[1]), Number(treffer[2]) - 1, Number(treffer[3])) : null;
}

export interface Datumsteile {
    /** "Sa" */
    wochentag: string;
    /** "9" */
    tag: string;
    /** "Mai" */
    monat: string;
    /** "Samstag, 9. Mai 2026" - for screen readers */
    lang: string;
}

export function zerlegeDatum(iso?: string): Datumsteile | null {
    const datum = alsDatum(iso);
    if (!datum) return null;
    const teil = (format: Intl.DateTimeFormatOptions) => datum.toLocaleDateString('de-DE', format).replace('.', '');
    return {
        wochentag: teil({weekday: 'short'}),
        tag: String(datum.getDate()),
        monat: teil({month: 'short'}),
        lang: datum.toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}),
    };
}

/** How far away a date is, in the words one would use: "heute", "morgen", "in 6 Tagen" */
export function abstandText(iso: string | undefined, heute: string): string {
    const ziel = alsDatum(iso);
    const start = alsDatum(heute);
    if (!ziel || !start) return '';
    // Rounded: across the change to summer time a day has 23 hours
    const tage = Math.round((ziel.getTime() - start.getTime()) / 86_400_000);
    if (tage < 0) return '';
    if (tage === 0) return 'heute';
    if (tage === 1) return 'morgen';
    return `in ${tage} Tagen`;
}

/**
 * Kickoff as one line. DFBnet writes "Samstag · 22.11.2025 · 11:00 Uhr", older
 * matches carry ISO or "22.11.2025 11:00"; what cannot be read is shown as it is.
 */
export function anpfiffText(anpfiff?: string): string {
    if (!anpfiff) return 'Keine Zeitangabe';

    const deutsch = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(anpfiff);
    const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(anpfiff);
    const datum = alsDatum(deutsch
        ? `${deutsch[3]}-${deutsch[2].padStart(2, '0')}-${deutsch[1].padStart(2, '0')}`
        : iso?.[0]);
    if (!datum) return anpfiff;

    const text = datum.toLocaleDateString('de-DE', {weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'});
    const zeit = /(\d{1,2}):(\d{2})/.exec(anpfiff);
    return zeit ? `${text}, ${zeit[1].padStart(2, '0')}:${zeit[2]} Uhr` : text;
}
