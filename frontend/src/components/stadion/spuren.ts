import type {Spiel} from './spiel';

export interface Spurpunkt {
    x: number;
    y: number;
    /** Height above the grass - only the ball leaves it */
    h: number;
    zeit: number;
}

/** Where everybody has been lately, like the light on a long exposure */
export interface Spuren {
    figuren: Spurpunkt[][];
    ball: Spurpunkt[];
}

/** Seconds a trail stays visible: the way of the crew is the subject, the players are context */
export const DAUER = {crew: 15, spieler: 2.6, ball: 8};

/** Points per trail: enough for smooth curves, few enough for a phone */
const PUNKTE = 90;

export function neueSpuren(spiel: Spiel): Spuren {
    return {figuren: spiel.figuren.map(() => []), ball: []};
}

function merke(spur: Spurpunkt[], punkt: Spurpunkt, dauer: number) {
    if (spur.length === 0 || punkt.zeit - spur[spur.length - 1].zeit >= Math.max(0.08, dauer / PUNKTE)) spur.push(punkt);
    while (spur.length > 0 && punkt.zeit - spur[0].zeit > dauer) spur.shift();
}

/** Stores the current positions; to be called after every step of the match */
export function merkeSpuren(spuren: Spuren, spiel: Spiel) {
    const {zeit, ball} = spiel;
    spiel.figuren.forEach(({x, y, rolle}, i) => merke(spuren.figuren[i], {x, y, h: 0, zeit}, rolle ? DAUER.crew : DAUER.spieler));
    merke(spuren.ball, {...ball, zeit}, DAUER.ball);
}
