import {useState} from 'react';
import {SPESENSAETZE} from './inhalte';

const EURO_JE_KM = 0.3;

const PERSONEN = [
    {rolle: 'SR', satz: 'sr'},
    {rolle: 'SRA 1', satz: 'sra'},
    {rolle: 'SRA 2', satz: 'sra'},
] as const;

function betrag(wert: number): string {
    return wert.toLocaleString('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
}

/** Whole kilometres, at most four digits */
function nurZiffern(text: string): string {
    return text.replace(/\D/g, '').slice(0, 4);
}

/**
 * A statement to try out: the league decides the rate, the kilometres are what
 * a referee fills in. It calculates like the application, with made-up clubs.
 */
export function Musterabrechnung() {
    const [klasse, setKlasse] = useState('Kreisoberliga');
    const [km, setKm] = useState(['42', '18', '0']);

    const satz = SPESENSAETZE.find((s) => s.klasse === klasse) ?? SPESENSAETZE[0];
    const zeilen = PERSONEN.map((person, i) => {
        const fahrt = Number(km[i]) * EURO_JE_KM;
        return {...person, spesen: satz[person.satz], fahrt, summe: satz[person.satz] + fahrt};
    });
    const gesamt = zeilen.reduce((summe, zeile) => summe + zeile.summe, 0);

    return (
        <div className="w-full">
            <div className="flex items-baseline justify-between gap-4 border-b pb-4">
                <h2 className="text-lg font-semibold tracking-tight">Spesenabrechnung</h2>
                <span className="text-sm text-muted-foreground">Muster</span>
            </div>

            <dl className="text-sm">
                <div className="flex justify-between gap-4 border-b py-2">
                    <dt className="text-muted-foreground">Spiel</dt>
                    <dd className="text-right font-semibold">FC Beispielstadt – SV Musterdorf</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b py-1.5">
                    <dt className="text-muted-foreground"><label htmlFor="muster-klasse">Spielklasse</label></dt>
                    <dd className="min-w-0">
                        <select
                            id="muster-klasse"
                            value={klasse}
                            onChange={(e) => setKlasse(e.target.value)}
                            className="h-9 max-w-full rounded-md border border-input bg-card px-2 text-base font-medium sm:text-sm"
                        >
                            {SPESENSAETZE.map((s) => <option key={s.klasse}>{s.klasse}</option>)}
                        </select>
                    </dd>
                </div>
            </dl>

            <table className="mt-4 w-full text-sm tabular-nums">
                <thead>
                    <tr className="border-b text-right [&>th]:pb-1.5 [&>th]:font-normal [&>th]:text-muted-foreground">
                        <th className="text-left"><span className="sr-only">Rolle</span></th>
                        <th>Spesen</th>
                        <th>km</th>
                        <th>Fahrt</th>
                        <th>Summe</th>
                    </tr>
                </thead>
                <tbody>
                    {zeilen.map((zeile, i) => (
                        <tr key={zeile.rolle} className="border-b text-right [&>td]:py-1.5">
                            <th scope="row" className="text-left font-semibold whitespace-nowrap">{zeile.rolle}</th>
                            <td>{betrag(zeile.spesen)}</td>
                            <td>
                                <input
                                    value={km[i]}
                                    onChange={(e) => setKm(km.map((wert, j) => (j === i ? nurZiffern(e.target.value) : wert)))}
                                    inputMode="numeric"
                                    aria-label={`Kilometer ${zeile.rolle}`}
                                    className="h-9 w-14 rounded-md border border-input bg-card px-2 text-right text-base font-medium sm:text-sm"
                                />
                            </td>
                            <td>{betrag(zeile.fahrt)}</td>
                            <td className="font-semibold">{betrag(zeile.summe)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <p className="flex items-baseline justify-between gap-4 pt-3" aria-live="polite">
                <span className="text-sm font-semibold">Gesamt</span>
                <span className="text-3xl font-semibold tracking-tight tabular-nums">{betrag(gesamt)} €</span>
            </p>
            <p className="mt-4 text-sm text-muted-foreground">
                Zum Ausprobieren: Spielklasse oder Kilometer ändern.
            </p>
        </div>
    );
}
