import {useEffect, useRef, useState} from 'react';
import {saveMatchExpenses, type MatchData, type MatchExpenses, type RollenPraefix} from '@/lib/matches';

type Feldname = keyof MatchExpenses;
type Eingaben = Record<Feldname, string>;

const FELDER: Feldname[] = ['sr_km', 'sr_oevm', 'sra1_km', 'sra1_oevm', 'sra2_km', 'sra2_oevm'];

/** "12,5" or "12.5" -> 12.5; empty -> null; invalid -> undefined */
export function parseGermanNumber(value: string): number | null | undefined {
    const trimmed = value.trim();
    if (trimmed === '') return null;
    const num = Number(trimmed.replace(',', '.'));
    return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function alsEingaben(expenses: MatchExpenses | null | undefined): Eingaben {
    return Object.fromEntries(FELDER.map((feld) => {
        const wert = expenses?.[feld];
        return [feld, wert === null || wert === undefined ? '' : String(wert).replace('.', ',')];
    })) as Eingaben;
}

/** The people of the crew travel costs can be entered for: the SR always, assistants if assigned */
function angesetzteRollen(match: MatchData): {rolle: RollenPraefix; label: string}[] {
    const besetzt = (rolle: string) => !!match.schiedsrichter?.some((sr) => sr.rolle === rolle && sr.name);
    return [
        {rolle: 'sr', label: 'SR'},
        ...(besetzt('SRA 1') ? [{rolle: 'sra1' as const, label: 'SRA 1'}] : []),
        ...(besetzt('SRA 2') ? [{rolle: 'sra2' as const, label: 'SRA 2'}] : []),
    ];
}

/**
 * Travel costs of a match as they are typed in, and saving them. Belongs to
 * the match card and not to the form inside it, so that collapsing the
 * details does not throw away what has been typed.
 */
export function useFahrtkosten(match: MatchData, onSaved?: () => void) {
    const [eingaben, setEingaben] = useState<Eingaben>(() => alsEingaben(match._expenses));
    const [speichert, setSpeichert] = useState(false);
    const [meldung, setMeldung] = useState('');
    const [fehler, setFehler] = useState('');

    // As soon as the user types something, freshly loaded server values must
    // no longer overwrite the inputs
    const hatEigeneEingaben = useRef(false);

    // Display and saving use the same answer to who is assigned, otherwise
    // values get saved for which there is no input field
    const rollen = angesetzteRollen(match);

    // When the list reloads (e.g. after a scrape or a change on another
    // device), the fields have to catch up. Without that the card would keep
    // its values from the first render and overwrite the newer state with
    // them on the next save.
    useEffect(() => {
        if (!hatEigeneEingaben.current) setEingaben(alsEingaben(match._expenses));
    }, [match._expenses]);

    useEffect(() => {
        if (!meldung) return;
        const timer = setTimeout(() => setMeldung(''), 4000);
        return () => clearTimeout(timer);
    }, [meldung]);

    const setze = (feld: Feldname, wert: string) => {
        hatEigeneEingaben.current = true;
        setEingaben((vorher) => ({...vorher, [feld]: wert}));
    };

    /** Fills the km fields from a suggestion; passengers get 0 */
    const uebernehmeKilometer = (km: Partial<Record<RollenPraefix, number>>) => {
        for (const {rolle} of rollen) {
            const wert = km[rolle];
            if (wert !== undefined) setze(`${rolle}_km`, String(wert));
        }
        setFehler('');
        setMeldung('Übernommen – mit „Speichern“ festhalten.');
    };

    const speichern = async () => {
        // For roles without an input field null is sent explicitly: if an
        // assistant was removed from the match afterwards, their kilometres
        // would otherwise stay in the document with no field to delete them.
        const expenses: MatchExpenses = Object.fromEntries(FELDER.map((feld) => [feld, null]));
        for (const feld of rollen.flatMap(({rolle}): Feldname[] => [`${rolle}_km`, `${rolle}_oevm`])) {
            const wert = parseGermanNumber(eingaben[feld]);
            if (wert === undefined) {
                setFehler('Bitte nur positive Zahlen eingeben (z.B. 42 oder 7,50).');
                return;
            }
            expenses[feld] = wert;
        }

        setSpeichert(true);
        setFehler('');
        setMeldung('');
        try {
            await saveMatchExpenses(match._id, expenses);
            hatEigeneEingaben.current = false;
            onSaved?.();
            setMeldung('Gespeichert – steht beim nächsten Download im Dokument.');
        } catch (err) {
            console.error('Fehler beim Speichern der Fahrtkosten:', err);
            setFehler('Speichern fehlgeschlagen. Bitte versuche es erneut.');
        } finally {
            setSpeichert(false);
        }
    };

    return {rollen, eingaben, setze, uebernehmeKilometer, speichern, speichert, meldung, fehler};
}

export type Fahrtkosten = ReturnType<typeof useFahrtkosten>;
