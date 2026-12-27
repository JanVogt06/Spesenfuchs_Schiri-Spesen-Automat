import {Abschnitt} from '@/components/Abschnitt';
import {Karte, KartenZahl, type Kartenart} from '@/components/Karten';
import {Spielzeile} from '@/components/matches/Spielzeile';
import {summenzeile} from '@/components/tabelle';
import {Link} from 'react-router-dom';
import {Paperclip} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {formatDatum} from '@/lib/datum';
import {spielberichtPfad} from '@/lib/spielberichte';
import {cn} from '@/lib/utils';
import {formatKarte, summeKarten, type SaisonSpiel} from '@/lib/saison';

interface SaisonSpieleProps {
    spiele: SaisonSpiel[];
}

function gespannText(spiel: SaisonSpiel): string {
    return spiel.gespann.map((p) => `${p.rolle.replace(' ', '\u00a0')} ${p.name}`).join(' · ');
}

/** Button to the match report - with paperclip and count when documents are attached */
function BerichtButton({spiel, className}: {spiel: SaisonSpiel; className?: string}) {
    if (!spiel.spielbericht) return null;
    const {id, dokumente} = spiel.spielbericht;
    return (
        <Button asChild variant="outline" size="sm" className={className}>
            <Link
                to={spielberichtPfad(id, 'saison')}
                title={dokumente ? `Spielbericht mit ${dokumente} Dokument(en) öffnen` : 'Spielbericht öffnen'}
            >
                Bericht
                {dokumente > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                        <Paperclip className="size-3"/>{dokumente}
                    </span>
                )}
            </Link>
        </Button>
    );
}

/** Card columns in the order of the DFBnet table, drawn as the cards they count */
const KARTEN: {feld: keyof SaisonSpiel; art: Kartenart; titel: string}[] = [
    {feld: 'heim_gelb', art: 'gelb', titel: 'Heim: Gelbe Karten'},
    {feld: 'heim_gelbrot', art: 'gelbrot', titel: 'Heim: Gelb-Rote Karten'},
    {feld: 'heim_rot', art: 'rot', titel: 'Heim: Rote Karten'},
    {feld: 'gast_gelb', art: 'gelb', titel: 'Gast: Gelbe Karten'},
    {feld: 'gast_gelbrot', art: 'gelbrot', titel: 'Gast: Gelb-Rote Karten'},
    {feld: 'gast_rot', art: 'rot', titel: 'Gast: Rote Karten'},
];

/** Cards of both teams on one line */
function Kartenstand({spiel}: {spiel: SaisonSpiel}) {
    const seiten = (['heim', 'gast'] as const).filter((seite) =>
        spiel[`${seite}_gelb`] || spiel[`${seite}_gelbrot`] || spiel[`${seite}_rot`]);
    if (seiten.length === 0) return 'Keine Karten';
    return (
        <span className="flex gap-x-4">
            {seiten.map((seite) => (
                <span key={seite} className="inline-flex gap-1.5">
                    {seite === 'heim' ? 'Heim' : 'Gast'}
                    <KartenZahl
                        gelb={spiel[`${seite}_gelb`]}
                        gelbrot={spiel[`${seite}_gelbrot`]}
                        rot={spiel[`${seite}_rot`]}
                        className="text-foreground"
                    />
                </span>
            ))}
        </span>
    );
}

export function SaisonSpiele({spiele}: SaisonSpieleProps) {
    if (spiele.length === 0) {
        return (
            <Abschnitt titel="Geleitete Spiele">
                <p className="text-sm text-muted-foreground">
                    In dieser Saison ist kein geleitetes Spiel verzeichnet.
                </p>
            </Abschnitt>
        );
    }

    return (
        <Abschnitt
            titel="Geleitete Spiele"
            rechts={`${spiele.length} ${spiele.length === 1 ? 'Spiel' : 'Spiele'}`}
            randlos
        >
            {/* Wide view: the table as in DFBnet */}
            <div className="hidden lg:block">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            {/* Two rows as in DFBnet: the cards sit there under a
                                shared heading per team */}
                            <tr className="text-sm text-muted-foreground">
                                <th className="px-4 pt-2 pb-1.5 align-bottom text-left font-medium sm:px-5" rowSpan={2}>Datum</th>
                                <th className="px-3 pt-2 pb-1.5 align-bottom text-left font-medium" rowSpan={2}>Liga</th>
                                <th className="px-3 pt-2 pb-1.5 align-bottom text-left font-medium" rowSpan={2}>Heim</th>
                                <th className="px-3 pt-2 pb-1.5 align-bottom text-left font-medium" rowSpan={2}>Gast</th>
                                <th className="px-3 pt-2 pb-1.5 align-bottom text-center font-medium" rowSpan={2}>Erg.</th>
                                <th className="border-l px-1.5 pt-2 text-center font-medium" colSpan={3}>Heim</th>
                                <th className="border-l px-1.5 pt-2 text-center font-medium" colSpan={3}>Gast</th>
                                <th className="border-l px-4 pt-2 pb-1.5 align-bottom text-left font-medium sm:px-5" rowSpan={2}>Gespann</th>
                                <th className="px-3 pt-2 pb-1.5 align-bottom text-left font-medium" rowSpan={2}>Bericht</th>
                            </tr>
                            <tr className="border-b">
                                {KARTEN.map((karte, i) => (
                                    <th
                                        key={karte.feld}
                                        title={karte.titel}
                                        className={`px-1.5 pb-2 text-center font-medium ${i % 3 === 0 ? 'border-l' : ''}`}
                                    >
                                        <Karte art={karte.art}/>
                                        <span className="sr-only">{karte.titel}</span>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {spiele.map((spiel) => (
                                <tr key={spiel.id} className="border-b last:border-0 align-top">
                                    <td className="px-4 py-2 whitespace-nowrap sm:px-5">
                                        {formatDatum(spiel.datum)}
                                        {spiel.uhrzeit && (
                                            <span className="block text-xs text-muted-foreground">{spiel.uhrzeit}</span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2">{spiel.liga}</td>
                                    <td className="px-3 py-2">{spiel.heim}</td>
                                    <td className="px-3 py-2">{spiel.gast}</td>
                                    <td className="px-3 py-2 text-center font-mono whitespace-nowrap">{spiel.ergebnis}</td>
                                    {KARTEN.map((karte, i) => (
                                        <td
                                            key={karte.feld}
                                            className={`px-1.5 py-2 text-center font-mono ${i % 3 === 0 ? 'border-l' : ''}`}
                                        >
                                            {formatKarte(spiel[karte.feld] as number | null)}
                                        </td>
                                    ))}
                                    <td className="border-l px-4 py-2 sm:px-5">
                                        <div className="space-y-0.5">
                                            {spiel.gespann.map((person, index) => (
                                                <div key={`${person.rolle}-${index}`} className="flex gap-2">
                                                    <span className="w-12 shrink-0 text-xs text-muted-foreground">
                                                        {person.rolle}
                                                    </span>
                                                    <span className={cn('whitespace-nowrap', person.ist_selbst && 'font-medium text-primary')}>
                                                        {person.name}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                        <BerichtButton spiel={spiel}/>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className={summenzeile}>
                                <td className="px-4 py-2 sm:px-5" colSpan={4}>Summe Karten</td>
                                <td/>
                                {KARTEN.map((karte, i) => (
                                    <td
                                        key={karte.feld}
                                        className={`px-1.5 py-2 text-center font-mono ${i % 3 === 0 ? 'border-l' : ''}`}
                                    >
                                        {summeKarten(spiele, karte.feld)}
                                    </td>
                                ))}
                                <td className="border-l"/>
                                <td/>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            {/* Narrow view: the same data as a fixture list, the table does not fit on a phone */}
            <ul className="lg:hidden">
                {spiele.map((spiel) => (
                    <li key={spiel.id} className="flex gap-3 border-b px-4 py-4 text-sm last:border-b-0">
                        <Spielzeile
                            iso={spiel.datum}
                            uhrzeit={spiel.uhrzeit}
                            heim={spiel.heim}
                            gast={spiel.gast}
                            info={[spiel.eigene_rolle, spiel.liga].filter(Boolean).join(' · ')}
                            ort={<Kartenstand spiel={spiel}/>}
                        >
                            {spiel.gespann.length > 0 && (
                                <p className="mt-1 break-words text-muted-foreground">{gespannText(spiel)}</p>
                            )}
                        </Spielzeile>
                        <div className="flex shrink-0 flex-col items-end gap-3">
                            <span className="font-display text-xl leading-snug font-extrabold tabular-nums">{spiel.ergebnis}</span>
                            <BerichtButton spiel={spiel}/>
                        </div>
                    </li>
                ))}
            </ul>
        </Abschnitt>
    );
}
