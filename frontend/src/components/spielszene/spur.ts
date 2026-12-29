import messwerte from './spur.json';

/** Frames per second of the clip */
export const BILDER_JE_SEKUNDE = 25;

/** Frame shown as still picture: the pass is played, the referee is sprinting */
export const STANDBILD = 108;

/** From this frame on the referee signals that there was no foul */
const WEITERSPIELEN_AB = 214;

/** The clip is 16:9 */
const SEITEN = 16 / 9;

/** Where the far touchline lies in the clip, 0 = top, 1 = bottom */
const RASENKANTE = 0.44;

export interface Messwert {
    /** Referee: centre and top of the head, as share of the picture */
    x: number;
    y: number;
    /** km/h */
    tempo: number;
    weiterspielen: boolean;
    /** A point on the offside line for its name, and how visible that is; null while there is none */
    linie: {x: number; y: number; staerke: number} | null;
}

/** What was measured in the clip at a point in time, interpolated between the frames */
export function messwert(sekunde: number): Messwert {
    const stelle = Math.min(messwerte.length - 1, Math.max(0, sekunde * BILDER_JE_SEKUNDE));
    const i = Math.floor(stelle);
    const a = messwerte[i];
    const b = messwerte[Math.min(i + 1, messwerte.length - 1)];
    const zwischen = (k: number) => a[k] + (b[k] - a[k]) * (stelle - i);
    return {
        x: zwischen(0),
        y: zwischen(1),
        tempo: Math.round(zwischen(2)),
        weiterspielen: stelle >= WEITERSPIELEN_AB,
        linie: a[5] > 0.02 && b[5] > 0.02 ? {x: zwischen(3), y: zwischen(4), staerke: zwischen(5)} : null,
    };
}

export interface Lage {
    links: number;
    oben: number;
    breite: number;
    hoehe: number;
}

export interface Kamera {
    /** Enlarges the picture beyond the full width */
    naeher?: number;
    /** Where the referee is kept across the frame, 0 = left, 1 = right */
    mitte?: number;
    /** Down to which share of the height the clip has to reach, when the page covers what is below */
    boden?: number;
}

/**
 * Size and position of the clip in its frame: it always covers the full width
 * and everything below the horizon. Above it there may be room, the clip fades
 * into the night there. Where the picture is wider than the frame - on phones,
 * or because the camera is closer - the section follows the referee.
 */
export function lage(
    breite: number, hoehe: number, horizont: number, schiriX: number,
    {naeher = 1, mitte = 0.52, boden = 1}: Kamera = {},
): Lage {
    const bildhoehe = Math.max((breite / SEITEN) * naeher, (hoehe * (boden - horizont)) / (1 - RASENKANTE));
    const bildbreite = bildhoehe * SEITEN;
    return {
        links: Math.min(0, Math.max(breite - bildbreite, breite * mitte - schiriX * bildbreite)),
        oben: hoehe * horizont - bildhoehe * RASENKANTE,
        breite: bildbreite,
        hoehe: bildhoehe,
    };
}
