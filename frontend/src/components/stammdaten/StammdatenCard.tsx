import type {Stammdaten} from '@/lib/stammdaten';

interface StammdatenCardProps {
    daten: Stammdaten;
}

/** German label per field; unknown keys are prettified */
const FELD_NAMEN: Record<string, string> = {
    name_vorname: 'Name, Vorname',
    strasse: 'Straße, Nr.',
    plz_ort: 'PLZ, Ort',
    geburtsdatum: 'Geburtsdatum',
    email: 'E-Mail',
    telefon_privat: 'Telefon (privat)',
    telefon_geschaeftlich: 'Telefon (geschäftlich)',
    telefon_mobil: 'Telefon (mobil)',
    ausweisnummer: 'Ausweisnummer',
    ausweisgueltigkeit: 'Ausweisgültigkeit',
    foto_status: 'Foto-Status',
    foto_gueltigkeit: 'Foto-Gültigkeit',
    sr_gebiet: 'SR-Gebiet',
    schiedsrichter_seit: 'Schiedsrichter seit',
    verein: 'Verein',
    fehlmonate: 'Anzahl Fehlmonate',
    zusatzausbildungen: 'Zusatzausbildungen',
    patensystem_am: 'SR Patensystem durchlaufen am',
    kreditor_nr: 'Kreditor Nr',
    debitor_nr: 'Debitor Nr',
    status: 'Status',
    umsatzsteuerpflichtig: 'Umsatzsteuerpflichtig',
    bemerkung: 'Bemerkung',
    qmax_sr: 'QMax-SR',
    qmax_sra1: 'QMax-SRA 1',
    qmax_sra2: 'QMax-SRA 2',
    qmax_beobachter: 'QMax-Beobachter',
};

/**
 * Sections in the order in which DFBnet itself shows them.
 *
 * The keys are deliberately spelled out: they determine order
 * and grouping, which cannot be read from an object.
 */
const ABSCHNITTE: {titel: string; felder: string[]}[] = [
    {
        titel: 'Persönliche Daten',
        felder: ['name_vorname', 'geburtsdatum', 'strasse', 'plz_ort'],
    },
    {
        titel: 'Kontakt',
        felder: ['email', 'telefon_mobil', 'telefon_privat', 'telefon_geschaeftlich'],
    },
    {
        titel: 'Ausweis',
        felder: ['ausweisnummer', 'ausweisgueltigkeit', 'foto_status', 'foto_gueltigkeit'],
    },
    {
        titel: 'Meldedaten',
        felder: [
            'sr_gebiet', 'verein', 'schiedsrichter_seit', 'status',
            'zusatzausbildungen', 'fehlmonate', 'patensystem_am',
            'kreditor_nr', 'debitor_nr', 'umsatzsteuerpflichtig', 'bemerkung',
        ],
    },
    {
        titel: 'Qualifikations-Maximum',
        felder: ['qmax_sr', 'qmax_sra1', 'qmax_sra2', 'qmax_beobachter'],
    },
];

/** Columns of the table that are not master data */
const METAFELDER = ['user_id', 'first_seen_at', 'scraped_at', 'fussball_de_hinweis'];

function formatFieldName(key: string): string {
    return FELD_NAMEN[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ');
}

/**
 * Whether a value is displayed.
 *
 * DFBnet writes "-" into fields that do not exist. The scraper takes it over
 * verbatim because "-" (really empty) and "" (nothing read) must be
 * told apart when saving - only here do both
 * collapse and get omitted.
 */
function hatWert(wert: unknown): wert is string {
    return typeof wert === 'string' && wert.trim() !== '' && wert.trim() !== '-';
}

function formatZeitpunkt(iso?: string): string {
    if (!iso) return '';
    try {
        return new Date(iso).toLocaleString('de-DE', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
        }) + ' Uhr';
    } catch {
        return iso;
    }
}

export function StammdatenCard({daten}: StammdatenCardProps) {
    const bekannteFelder = new Set([...ABSCHNITTE.flatMap((a) => a.felder), ...METAFELDER]);

    // Anything DFBnet adds in the future ends up here instead of being dropped
    const weitereFelder = Object.keys(daten)
        .filter((key) => !bekannteFelder.has(key) && hatWert(daten[key]));

    const abschnitte = [
        ...ABSCHNITTE.map((abschnitt) => ({
            ...abschnitt,
            felder: abschnitt.felder.filter((key) => hatWert(daten[key])),
        })),
        ...(weitereFelder.length > 0
            ? [{titel: 'Weitere Angaben', felder: weitereFelder}]
            : []),
    ].filter((abschnitt) => abschnitt.felder.length > 0);

    return (
        <div className="space-y-4">
            {/* One surface instead of a card each: how many fields DFBnet fills in differs from section to section */}
            <div className="flaeche divide-y">
                {abschnitte.map((abschnitt) => (
                    <section key={abschnitt.titel} className="grid gap-x-8 gap-y-3 p-4 sm:p-6 lg:grid-cols-[14rem_1fr]">
                        <h2 className="text-base leading-snug font-semibold tracking-tight">{abschnitt.titel}</h2>
                        <dl className="grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2 sm:gap-y-5 xl:grid-cols-3">
                            {abschnitt.felder.map((key) => (
                                <div key={key} className="grid grid-cols-[8.5rem_1fr] gap-3 sm:block">
                                    <dt className="text-muted-foreground">{formatFieldName(key)}</dt>
                                    <dd className="min-w-0 font-medium break-words sm:mt-0.5 sm:text-base">{String(daten[key])}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                ))}
            </div>

            {hatWert(daten.fussball_de_hinweis) && (
                <p className="text-sm text-muted-foreground">{daten.fussball_de_hinweis}</p>
            )}

            {daten.scraped_at && (
                <p className="text-sm text-muted-foreground">
                    Zuletzt aus DFBnet abgerufen: {formatZeitpunkt(daten.scraped_at)}
                </p>
            )}
        </div>
    );
}
