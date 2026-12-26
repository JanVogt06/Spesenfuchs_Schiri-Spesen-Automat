import {BREITE, karteOben, LAENGE, type CrewRolle, type Figur, type Spiel} from './spiel';
import {DAUER, type Spuren, type Spurpunkt} from './spuren';

/** Where the camera stands and what it takes in */
export interface Kamera {
    /** Metres above the pitch, metres in front of the near touchline, tilt in radians */
    hoehe: number;
    abstand: number;
    neigung: number;
    /** Turn around the centre spot in radians */
    drehung: number;
    /** Metres of pitch visible across the picture at the centre spot */
    ausschnitt: number;
    /** Where the far touchline lies in the picture, 0 = top, 1 = bottom */
    horizont: number;
    /** Where the centre of attention lies horizontally, 0.5 = middle */
    mitte: number;
    /** How far the camera pans along with the play, 0 = not at all, 1 = completely */
    folgen: number;
}

export interface Bild {
    breite: number;
    hoehe: number;
    kamera: Kamera;
    /** x on the pitch the camera points at */
    blick: number;
    /** Whose place on the crew is highlighted; without it the referee */
    ich?: CrewRolle;
    schrift: string;
}

type Punkt = [x: number, y: number, massstab: number];
type Projektion = (x: number, y: number, h?: number) => Punkt;

/* Light, as r, g, b - the alpha comes from distance and age */
const LINIE = '206, 255, 226';
const MINT = '127, 224, 171';
const GOLD = '255, 206, 84';
const BALL = '255, 255, 255';
const TEAMS = ['236, 246, 240', '122, 178, 255'];

const klemme = (wert: number, min = 0, max = 1) => Math.min(max, Math.max(min, wert));

function projektion({breite, hoehe, kamera, blick}: Bild): Projektion {
    const [cosN, sinN] = [Math.cos(kamera.neigung), Math.sin(kamera.neigung)];
    const [cosD, sinD] = [Math.cos(kamera.drehung), Math.sin(kamera.drehung)];
    const tiefe = (vorn: number, h: number) => (kamera.hoehe - h) * sinN + (BREITE / 2 - vorn + kamera.abstand) * cosN;
    const auf = (vorn: number, h: number) => (h - kamera.hoehe) * cosN + (BREITE / 2 - vorn + kamera.abstand) * sinN;
    const brennweite = (breite * tiefe(0, 0)) / kamera.ausschnitt;
    const nullpunkt = hoehe * kamera.horizont + (brennweite * auf(-BREITE / 2, 0)) / tiefe(-BREITE / 2, 0);
    return (x, y, h = 0) => {
        const [dx, dy] = [x - blick, y - BREITE / 2];
        const quer = dx * cosD - dy * sinD;
        const vorn = dx * sinD + dy * cosD;
        const d = Math.max(4, tiefe(vorn, h));
        return [breite * kamera.mitte + (brennweite * quer) / d, nullpunkt - (brennweite * auf(vorn, h)) / d, brennweite / d];
    };
}

/** Soft glow around a point; radius in pixels */
function schein(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, farbe: string, staerke: number) {
    const verlauf = ctx.createRadialGradient(x, y, 0, x, y, radius);
    verlauf.addColorStop(0, `rgba(${farbe}, ${staerke})`);
    verlauf.addColorStop(0.25, `rgba(${farbe}, ${staerke * 0.35})`);
    verlauf.addColorStop(0.6, `rgba(${farbe}, ${staerke * 0.08})`);
    verlauf.addColorStop(1, `rgba(${farbe}, 0)`);
    ctx.fillStyle = verlauf;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function zeichneNacht(ctx: CanvasRenderingContext2D, bild: Bild, p: Projektion) {
    const {breite, hoehe} = bild;
    ctx.fillStyle = '#030b07';
    ctx.fillRect(0, 0, breite, hoehe);

    // One pool of light on the grass; around it everything sinks into the night,
    // so the pitch has no edge like a board
    const [mx, my, m] = p(LAENGE / 2, BREITE / 2);
    const [, oben] = p(LAENGE / 2, 0);
    const [, unten] = p(LAENGE / 2, BREITE);
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(1, ((unten - oben) / BREITE / m) * 1.12);
    const rasen = ctx.createRadialGradient(0, 0, 0, 0, 0, m * 70);
    rasen.addColorStop(0, '#125a3a');
    rasen.addColorStop(0.35, '#0d432b');
    rasen.addColorStop(0.72, '#072318');
    rasen.addColorStop(1, 'rgba(3, 11, 7, 0)');
    ctx.fillStyle = rasen;
    ctx.beginPath();
    ctx.arc(0, 0, m * 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let i = 0; i < 20; i += 2) {
        const [a, b] = [i * 5.25, (i + 1) * 5.25];
        ctx.beginPath();
        [p(a, 0), p(b, 0), p(b, BREITE), p(a, BREITE)].forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        const weite = Math.abs((a + b) / 2 - LAENGE / 2) / (LAENGE / 2);
        ctx.fillStyle = `rgba(150, 255, 200, ${0.038 * (1 - weite * 0.75)})`;
        ctx.fill();
    }
}

type Ort = [x: number, y: number];

const strecke = (x1: number, y1: number, x2: number, y2: number, n = 12): Ort[] =>
    Array.from({length: n + 1}, (_, i) => [x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);

const bogen = (cx: number, cy: number, r: number, von: number, bis: number, n = 48): Ort[] =>
    Array.from({length: n + 1}, (_, i) => {
        const w = von + ((bis - von) * i) / n;
        return [cx + Math.cos(w) * r, cy + Math.sin(w) * r];
    });

/** All markings of the pitch in original dimensions */
const MARKIERUNG: Ort[][] = (() => {
    const zuege = [
        strecke(0, 0, LAENGE, 0, 24), strecke(0, BREITE, LAENGE, BREITE, 24), strecke(LAENGE / 2, 0, LAENGE / 2, BREITE, 16),
        bogen(LAENGE / 2, 34, 9.15, 0, Math.PI * 2, 72),
    ];
    const w = Math.acos(5.5 / 9.15);
    for (const tor of [0, LAENGE]) {
        const r = tor ? -1 : 1;
        zuege.push(strecke(tor, 0, tor, BREITE, 16));
        for (const [tiefe, halb] of [[16.5, 20.16], [5.5, 9.16]]) {
            zuege.push([...strecke(tor, 34 - halb, tor + r * tiefe, 34 - halb), ...strecke(tor + r * tiefe, 34 - halb, tor + r * tiefe, 34 + halb),
                ...strecke(tor + r * tiefe, 34 + halb, tor, 34 + halb)]);
        }
        zuege.push(tor ? bogen(tor - 11, 34, 9.15, Math.PI - w, Math.PI + w, 20) : bogen(11, 34, 9.15, -w, w, 20));
    }
    return zuege;
})();

function zeichneMarkierung(ctx: CanvasRenderingContext2D, p: Projektion) {
    const [, , mitte] = p(LAENGE / 2, BREITE / 2);
    ctx.lineCap = 'round';
    for (const zug of MARKIERUNG) {
        for (let i = 1; i < zug.length; i++) {
            const [ax, ay, am] = p(...zug[i - 1]);
            const [bx, by] = p(...zug[i]);
            // Fades with the distance from the light in the middle
            const weite = Math.hypot((zug[i][0] - LAENGE / 2) / 66, (zug[i][1] - 34) / 58);
            const alpha = klemme(1.12 - weite) * 0.7 * klemme(am / mitte, 0.5, 1.2);
            ctx.strokeStyle = `rgba(${LINIE}, ${alpha})`;
            ctx.lineWidth = Math.max(0.8, am * 0.12);
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
        }
    }
}

/** A ribbon of light that fades with age; width in metres */
function zeichneSpur(
    ctx: CanvasRenderingContext2D, p: Projektion, spur: Spurpunkt[], jetzt: Spurpunkt,
    {dauer, farbe, breite, staerke}: {dauer: number; farbe: string; breite: number; staerke: number},
) {
    const punkte = [...spur, jetzt].map((s) => ({ort: p(s.x, s.y, s.h), alter: klemme((jetzt.zeit - s.zeit) / dauer)}));
    if (punkte.length < 3) return;
    // Through the middle between neighbours, so that the ribbon has no corners
    let [vx, vy] = punkte[0].ort;
    for (let i = 1; i < punkte.length; i++) {
        const [ax, ay, m] = punkte[i - 1].ort;
        const [bx, by] = punkte[i].ort;
        const letzter = i === punkte.length - 1;
        const [zx, zy] = letzter ? [bx, by] : [(ax + bx) / 2, (ay + by) / 2];
        const alpha = Math.pow(1 - punkte[i].alter, 1.5) * staerke;
        if (alpha > 0.01) {
            ctx.beginPath();
            ctx.moveTo(vx, vy);
            ctx.quadraticCurveTo(ax, ay, zx, zy);
            ctx.strokeStyle = `rgba(${farbe}, ${alpha})`;
            ctx.lineWidth = Math.max(0.6, m * breite * (0.45 + 0.55 * (1 - punkte[i].alter)));
            ctx.stroke();
        }
        [vx, vy] = [zx, zy];
    }
}

/** The line the assistant holds: level with the second-last defender, across the pitch */
function zeichneAbseitslinie(ctx: CanvasRenderingContext2D, p: Projektion, assistent: Figur, staerke: number) {
    if (staerke <= 0.01) return;
    const nah = assistent.y > BREITE / 2;
    const [ax, ay, m] = p(assistent.x, nah ? BREITE : 0);
    const [bx, by] = p(assistent.x, nah ? 0 : BREITE);
    for (const [breite, alpha] of [[1.6, 0.1], [0.14, 0.75]]) {
        const verlauf = ctx.createLinearGradient(ax, ay, bx, by);
        verlauf.addColorStop(0, `rgba(${MINT}, ${alpha * staerke})`);
        verlauf.addColorStop(1, `rgba(${MINT}, 0)`);
        ctx.strokeStyle = verlauf;
        ctx.lineWidth = Math.max(1, m * breite);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
    }
}

function zeichneSchild(ctx: CanvasRenderingContext2D, bild: Bild, p: Projektion, f: Figur, farbe: string, karte: boolean) {
    const [x, y, m] = p(f.x, f.y);
    const text = bild.ich === f.rolle ? `Du · ${f.rolle}` : f.rolle!;
    const oben = y - Math.max(26, m * 2.6);
    ctx.strokeStyle = `rgba(${farbe}, 0.55)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - m * 0.5);
    ctx.lineTo(x, oben + 7);
    ctx.stroke();
    ctx.font = `600 12px ${bild.schrift}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgb(${farbe})`;
    ctx.fillText(text, x, oben - 2);
    if (karte) {
        const w = ctx.measureText(text).width;
        ctx.beginPath();
        ctx.roundRect(x + w / 2 + 7, oben - 10, 10, 14, 2);
        ctx.fill();
    }
    ctx.textAlign = 'start';
}

/** Draws one frame: the pitch at night, and the match as the light it leaves behind */
export function zeichne(ctx: CanvasRenderingContext2D, spiel: Spiel, spuren: Spuren, bild: Bild) {
    const p = projektion(bild);
    const {zeit, ball, figuren, foul} = spiel;
    const held = bild.ich ?? 'SR';

    zeichneNacht(ctx, bild, p);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    zeichneMarkierung(ctx, p);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'butt';
    const inHaelfte = klemme((ball.x - LAENGE / 2) / 14, -1, 1);
    for (const f of figuren) {
        if (f.rolle === 'SRA 1') zeichneAbseitslinie(ctx, p, f, klemme(inHaelfte));
        if (f.rolle === 'SRA 2') zeichneAbseitslinie(ctx, p, f, klemme(-inHaelfte));
    }

    figuren.forEach((f, i) => {
        if (f.rolle) return;
        const jetzt = {x: f.x, y: f.y, h: 0, zeit};
        zeichneSpur(ctx, p, spuren.figuren[i], jetzt, {dauer: DAUER.spieler, farbe: TEAMS[f.team], breite: 0.26, staerke: 0.3});
        const [x, y, m] = p(f.x, f.y);
        ctx.fillStyle = `rgba(${TEAMS[f.team]}, 0.8)`;
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(1.6, m * 0.36), Math.max(1.1, m * 0.22), 0, 0, Math.PI * 2);
        ctx.fill();
    });

    const farbe = (f: Figur) => (f.rolle === held ? GOLD : MINT);
    figuren.forEach((f, i) => {
        if (!f.rolle) return;
        const jetzt = {x: f.x, y: f.y, h: 0, zeit};
        const stark = f.rolle === held ? 1 : 0.6;
        // Several widths on top of each other give the soft edge of a light
        for (const [breite, staerke] of [[4.2, 0.025], [3.2, 0.03], [2.3, 0.04], [1.5, 0.06], [0.85, 0.12]]) {
            zeichneSpur(ctx, p, spuren.figuren[i], jetzt, {dauer: DAUER.crew, farbe: farbe(f), breite, staerke: staerke * stark});
        }
        // The core covers the grass, otherwise gold on green turns into lime
        ctx.globalCompositeOperation = 'source-over';
        zeichneSpur(ctx, p, spuren.figuren[i], jetzt, {dauer: DAUER.crew, farbe: farbe(f), breite: 0.34, staerke: stark});
        const [x, y, m] = p(f.x, f.y);
        schein(ctx, x, y, m * (f.rolle === held ? 5.5 : 4), farbe(f), 0.6);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(2.2, m * 0.42), Math.max(1.6, m * 0.28), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
    });

    // Where the referee stops play the grass lights up in rings
    if (foul && foul.gezeigt > 0) {
        ctx.globalCompositeOperation = 'source-over';
        const [x, y, m] = p(foul.x, foul.y);
        for (const versatz of [0, 0.5, 1]) {
            const s = klemme((foul.gezeigt - versatz) / 1.7);
            if (s <= 0 || s >= 1) continue;
            ctx.strokeStyle = `rgba(${GOLD}, ${0.7 * (1 - s)})`;
            ctx.lineWidth = Math.max(1, m * 0.16);
            ctx.beginPath();
            ctx.ellipse(x, y, m * 9 * s, m * 9 * s * 0.5, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    ctx.globalCompositeOperation = 'lighter';
    const ballJetzt = {...ball, zeit};
    for (const [breite, staerke] of [[1.5, 0.03], [1.1, 0.04], [0.75, 0.05], [0.45, 0.08]]) {
        zeichneSpur(ctx, p, spuren.ball, ballJetzt, {dauer: DAUER.ball, farbe: BALL, breite, staerke});
    }
    zeichneSpur(ctx, p, spuren.ball, ballJetzt, {dauer: DAUER.ball, farbe: BALL, breite: 0.19, staerke: 0.95});
    const [bx, by, bm] = p(ball.x, ball.y, ball.h);
    schein(ctx, bx, by, bm * 3.4, BALL, 0.7);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(1.8, bm * 0.24), 0, Math.PI * 2);
    ctx.fill();

    for (const f of figuren) {
        if (f.rolle) zeichneSchild(ctx, bild, p, f, farbe(f), f.rolle === 'SR' && karteOben(spiel));
    }
}
