/**
 * A small football match for the backdrop. The point of it is the crew: the
 * referee runs the diagonal, the assistants hold the offside line of their
 * half - as they would in a real match. Metres and seconds, the pitch is
 * 105 x 68; y grows from the far touchline (0) to the near one (68).
 */
export const LAENGE = 105;
export const BREITE = 68;

export type CrewRolle = 'SR' | 'SRA 1' | 'SRA 2';

export interface Figur {
    x: number;
    y: number;
    vx: number;
    vy: number;
    /** 0 attacks to the right, 1 to the left, 2 is the crew */
    team: 0 | 1 | 2;
    torwart?: boolean;
    rolle?: CrewRolle;
    grund: {x: number; y: number};
    versatz: number;
}

interface Flug {
    von: {x: number; y: number};
    nach: {x: number; y: number};
    dauer: number;
    hoehe: number;
    empfaenger: number;
}

export interface Spiel {
    zeit: number;
    figuren: Figur[];
    ball: {x: number; y: number; h: number};
    /** Index of the player on the ball; -1 while it is travelling or dead */
    traeger: number;
    ballzeit: number;
    flug: Flug | null;
    flugzeit: number;
    /** A foul stops play until the referee has shown the card */
    foul: {x: number; y: number; taeter: number; gezeigt: number} | null;
    naechstesFoul: number;
    zufall: () => number;
}

const AUFSTELLUNG = [
    [4, 34], [22, 12], [18, 26], [18, 42], [22, 56], [42, 10], [38, 27], [38, 41], [42, 58], [60, 25], [60, 43],
] as const;

/** How long the yellow card stays up */
const KARTE_SEKUNDEN = 2.8;

/** Small seeded generator: every visit sees the same match, tests as well */
function zufallsfolge(saat: number): () => number {
    let a = saat;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const grenze = (wert: number, min: number, max: number) => Math.min(max, Math.max(min, wert));
const abstand = (a: {x: number; y: number}, b: {x: number; y: number}) => Math.hypot(a.x - b.x, a.y - b.y);

export function neuesSpiel(saat = 11): Spiel {
    const figur = (x: number, y: number, team: Figur['team'], teil: Partial<Figur> = {}): Figur => ({
        x, y, vx: 0, vy: 0, team, grund: {x, y}, versatz: x * 1.7 + y, ...teil,
    });
    const figuren = [
        ...AUFSTELLUNG.map(([x, y], i) => figur(x, y, 0, {torwart: i === 0})),
        ...AUFSTELLUNG.map(([x, y], i) => figur(LAENGE - x, BREITE - y, 1, {torwart: i === 0})),
        figur(46, 40, 2, {rolle: 'SR'}),
        figur(80, BREITE + 1.3, 2, {rolle: 'SRA 1'}),
        figur(25, -1.3, 2, {rolle: 'SRA 2'}),
    ];
    return {
        zeit: 0, figuren, ball: {x: 40, y: 27, h: 0}, traeger: 6, ballzeit: 1, flug: null, flugzeit: 0,
        foul: null, naechstesFoul: 14, zufall: zufallsfolge(saat),
    };
}

/** x of the second-last defender of a team, seen from its own goal */
function vorletzter(figuren: Figur[], team: 0 | 1): number {
    const reihe = figuren.filter((f) => f.team === team).map((f) => f.x).sort((a, b) => a - b);
    return team === 0 ? reihe[1] : reihe[reihe.length - 2];
}

function passe(spiel: Spiel, von: number) {
    const {figuren, zufall} = spiel;
    const ich = figuren[von];
    const richtung = ich.team === 0 ? 1 : -1;
    const torX = ich.team === 0 ? LAENGE : 0;

    // Close to goal: shoot, the keeper takes it
    if (Math.abs(torX - ich.x) < 20 && Math.abs(ich.y - 34) < 16) {
        const torwart = ich.team === 0 ? 11 : 0;
        const ziel = {x: torX - richtung * 1.2, y: 34 + (zufall() - 0.5) * 6};
        spiel.flug = {von: {x: ich.x, y: ich.y}, nach: ziel, dauer: abstand(ich, ziel) / 24, hoehe: 1.4, empfaenger: torwart};
    } else {
        let bester = -1;
        let wertung = -Infinity;
        figuren.forEach((f, i) => {
            if (f.team !== ich.team || i === von || f.torwart) return;
            const weite = abstand(f, ich);
            if (weite < 7 || weite > 42) return;
            const punkte = (f.x - ich.x) * richtung * 0.5 - Math.abs(weite - 17) * 0.4 + zufall() * 22;
            if (punkte > wertung) [bester, wertung] = [i, punkte];
        });
        if (bester < 0) bester = ich.team === 0 ? 7 : 18;
        // Now and then an opponent reads the pass
        const ziel = figuren[bester];
        const nach = {
            x: grenze(ziel.x + ziel.vx * 0.7 + richtung * 2, 2, LAENGE - 2),
            y: grenze(ziel.y + ziel.vy * 0.7, 2, BREITE - 2),
        };
        if (zufall() < 0.16) {
            const gegner = figuren.map((f, i) => ({f, i})).filter(({f}) => f.team === 1 - ich.team && !f.torwart)
                .sort((a, b) => abstand(a.f, nach) - abstand(b.f, nach))[0];
            bester = gegner.i;
        }
        const weite = abstand(ich, nach);
        spiel.flug = {
            von: {x: ich.x, y: ich.y}, nach, dauer: weite / (weite > 24 ? 19 : 16),
            hoehe: weite > 24 ? weite * 0.16 : 0, empfaenger: bester,
        };
    }
    spiel.flugzeit = 0;
    spiel.traeger = -1;
}

function bewegeBall(spiel: Spiel, dt: number) {
    const {ball, figuren} = spiel;
    if (spiel.flug) {
        spiel.flugzeit += dt;
        const s = Math.min(1, spiel.flugzeit / spiel.flug.dauer);
        const {von, nach, hoehe} = spiel.flug;
        // A pass loses pace on the grass
        const weg = hoehe > 0 ? s : s * (1.35 - 0.35 * s);
        ball.x = von.x + (nach.x - von.x) * weg;
        ball.y = von.y + (nach.y - von.y) * weg;
        ball.h = 4 * hoehe * s * (1 - s);
        const empfaenger = figuren[spiel.flug.empfaenger];
        if (s >= 1 && abstand(empfaenger, ball) < 1.6) {
            spiel.traeger = spiel.flug.empfaenger;
            spiel.ballzeit = 0.5 + spiel.zufall() * 1.5;
            spiel.flug = null;
        }
        return;
    }
    if (spiel.foul || spiel.traeger < 0) return;

    const traeger = figuren[spiel.traeger];
    // Ahead of the player while running; close when standing, or it would jitter around the feet
    const vorlage = 0.8 / Math.max(2.5, Math.hypot(traeger.vx, traeger.vy));
    ball.x += (traeger.x + traeger.vx * vorlage - ball.x) * Math.min(1, dt * 7);
    ball.y += (traeger.y + traeger.vy * vorlage - ball.y) * Math.min(1, dt * 7);
    ball.h = 0;
    spiel.ballzeit -= dt;
    if (spiel.ballzeit > 0) return;

    const imFeld = ball.x > 22 && ball.x < 83;
    if (spiel.zeit > spiel.naechstesFoul && imFeld && !traeger.torwart) {
        const taeter = figuren.map((f, i) => ({f, i})).filter(({f}) => f.team === 1 - traeger.team && !f.torwart)
            .sort((a, b) => abstand(a.f, ball) - abstand(b.f, ball))[0].i;
        spiel.foul = {x: ball.x, y: ball.y, taeter, gezeigt: 0};
        return;
    }
    passe(spiel, spiel.traeger);
}

/** Where a figure wants to be, and how fast it gets there at most */
function ziel(spiel: Spiel, i: number): {x: number; y: number; tempo: number} {
    const {figuren, ball, foul} = spiel;
    const f = figuren[i];
    const besitz = spiel.traeger >= 0 ? figuren[spiel.traeger].team
        : spiel.flug ? figuren[spiel.flug.empfaenger].team : null;

    if (f.rolle === 'SR') {
        if (foul) {
            const taeter = figuren[foul.taeter];
            return {x: taeter.x - 1.9, y: taeter.y + 0.6, tempo: 7};
        }
        // The diagonal runs from near left to far right; the referee trails the
        // ball at a distance, between it and that line
        const richtung = besitz === 1 ? -1 : 1;
        const diagonale = 58 - (ball.x / LAENGE) * 48;
        let x = ball.x - richtung * 9;
        let y = ball.y * 0.4 + diagonale * 0.6;
        const d = Math.hypot(x - ball.x, y - ball.y);
        if (d < 9) {
            x = ball.x + ((x - ball.x) / (d || 1)) * 9;
            y = ball.y + ((y - ball.y) / (d || 1)) * 9;
        }
        return {x: grenze(x, 12, 93), y: grenze(y, 6, 62), tempo: 7};
    }
    if (f.rolle === 'SRA 1') {
        return {x: grenze(Math.max(ball.x, vorletzter(figuren, 1)), LAENGE / 2, LAENGE), y: BREITE + 1.3, tempo: 7.5};
    }
    if (f.rolle === 'SRA 2') {
        return {x: grenze(Math.min(ball.x, vorletzter(figuren, 0)), 0, LAENGE / 2), y: -1.3, tempo: 7.5};
    }
    if (foul) {
        if (i === foul.taeter) return {x: foul.x + 2.4, y: foul.y, tempo: 1.6};
        return {x: f.x + (f.grund.x - f.x) * 0.1, y: f.y + (f.grund.y - f.y) * 0.1, tempo: 1.4};
    }

    const richtung = f.team === 0 ? 1 : -1;
    if (f.torwart) {
        const tor = f.team === 0 ? 0 : LAENGE;
        // With the ball in his hands he stays where he is
        if (spiel.traeger === i) return {x: f.x, y: f.y, tempo: 0};
        if (spiel.flug?.empfaenger === i) return {...spiel.flug.nach, tempo: 8};
        return {x: tor + richtung * (3 + Math.abs(ball.x - tor) * 0.08), y: 34 + (ball.y - 34) * 0.18, tempo: 5};
    }
    if (spiel.flug?.empfaenger === i) return {...spiel.flug.nach, tempo: 8.2};
    if (spiel.traeger === i) return {x: f.x + richtung * 8, y: f.y + (34 - f.y) * 0.12, tempo: 4.6};

    // The nearest opponent goes for the ball
    if (besitz !== null && besitz !== f.team) {
        const naeher = figuren.some((g, j) => j !== i && g.team === f.team && !g.torwart && abstand(g, ball) < abstand(f, ball));
        if (!naeher) return {x: ball.x - richtung * 1.6, y: ball.y, tempo: 6.4};
    }
    // Everybody else keeps the shape, which shifts with the ball
    const eile = besitz === f.team ? 6 : -4;
    return {
        x: grenze(f.grund.x + (ball.x - LAENGE / 2) * 0.55 + richtung * eile + Math.sin(spiel.zeit * 0.5 + f.versatz) * 3, 3, LAENGE - 3),
        y: grenze(f.grund.y + (ball.y - BREITE / 2) * 0.32 + Math.cos(spiel.zeit * 0.4 + f.versatz) * 3, 2, BREITE - 2),
        tempo: 6,
    };
}

/** Advances the match by dt seconds */
export function schritt(spiel: Spiel, dt: number) {
    spiel.zeit += dt;
    bewegeBall(spiel, dt);

    spiel.figuren.forEach((f, i) => {
        const soll = ziel(spiel, i);
        const dx = soll.x - f.x;
        const dy = soll.y - f.y;
        const d = Math.hypot(dx, dy);
        const tempo = d < 0.15 ? 0 : Math.min(soll.tempo, d * 1.7);
        const zug = Math.min(1, dt * 4);
        f.vx += ((d ? dx / d : 0) * tempo - f.vx) * zug;
        f.vy += ((d ? dy / d : 0) * tempo - f.vy) * zug;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
    });

    if (spiel.foul) {
        const schiri = spiel.figuren.find((f) => f.rolle === 'SR')!;
        if (spiel.foul.gezeigt > 0 || abstand(schiri, spiel.figuren[spiel.foul.taeter]) < 2.6) spiel.foul.gezeigt += dt;
        if (spiel.foul.gezeigt > KARTE_SEKUNDEN) {
            spiel.foul = null;
            spiel.naechstesFoul = spiel.zeit + 26 + spiel.zufall() * 14;
            spiel.ballzeit = 0.4;
        }
    }
}

/** The referee is holding up the card right now */
export function karteOben(spiel: Spiel): boolean {
    return !!spiel.foul && spiel.foul.gezeigt > 0.35 && spiel.foul.gezeigt < KARTE_SEKUNDEN - 0.3;
}
