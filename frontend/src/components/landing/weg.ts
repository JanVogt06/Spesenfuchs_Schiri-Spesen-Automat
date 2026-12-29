/** A stop on the way: where the line passes it and how far down its text reaches */
export interface Halt {
    x: number;
    y: number;
    unten: number;
}

/**
 * The path of the referee across the matchday section, as SVG path data. It
 * enters from the right, where it leaves the picture in the clip, passes below
 * the heading and then runs from stop to stop: straight down beside the text,
 * in a wide curve through the room between two of them. It only ever goes
 * down, so that every height belongs to exactly one point.
 */
export function laufweg(breite: number, titelUnten: number, halte: Halt[], ende: number, schmal: boolean): string {
    const [erster] = halte;
    if (!erster) return '';
    const raum = erster.y - titelUnten;
    const auf = (anteil: number) => titelUnten + raum * anteil;
    let weg = schmal
        ? `M${breite + 10} ${auf(0.1)}C${breite * 0.6} ${auf(0.2)} ${erster.x} ${auf(0.25)} ${erster.x} ${erster.y}`
        : `M${breite + 20} ${titelUnten * 0.45}C${breite * 0.72} ${titelUnten * 0.45} ${breite * 0.74} ${auf(0.25)} ${breite * 0.46} ${auf(0.4)}`
            + `S${erster.x} ${auf(0.55)} ${erster.x} ${erster.y}`;
    halte.forEach((halt, i) => {
        const naechster = halte[i + 1];
        if (!naechster) {
            weg += `V${ende}`;
            return;
        }
        const ab = halt.unten - 40;
        const h = naechster.y - ab;
        weg += schmal
            ? `V${naechster.y}`
            : `V${ab}C${halt.x} ${ab + h * 0.5} ${naechster.x} ${ab + h * 0.5} ${naechster.x} ${naechster.y}`;
    });
    return weg;
}

/** Which share of a path lies above a height, given the heights at equal distances along it */
export function anteilBis(hoehen: number[], y: number): number {
    const letzte = hoehen.length - 1;
    if (y <= hoehen[0]) return 0;
    if (y >= hoehen[letzte]) return 1;
    const i = hoehen.findIndex((h) => h > y);
    return (i - 1 + (y - hoehen[i - 1]) / (hoehen[i] - hoehen[i - 1])) / letzte;
}
