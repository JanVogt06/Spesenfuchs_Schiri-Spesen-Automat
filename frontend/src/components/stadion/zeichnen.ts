import {BREITE, karteOben, LAENGE, type CrewRolle, type Figur, type Spiel} from './spiel';

/** Where the camera stands and what it takes in - the TV position on the near side */
export interface Kamera {
    /** Metres above the pitch, metres in front of the near touchline, tilt in radians */
    hoehe: number;
    abstand: number;
    neigung: number;
    /** Metres of pitch visible across the picture at the halfway line's centre */
    ausschnitt: number;
    /** Where the far touchline lies in the picture, 0 = top, 1 = bottom */
    horizont: number;
    /** Where the centre of attention lies horizontally, 0.5 = middle */
    mitte: number;
}

export interface Bild {
    breite: number;
    hoehe: number;
    kamera: Kamera;
    /** x on the pitch the camera points at */
    blick: number;
    /** Text on the perimeter boards */
    bande: string;
    /** Whose place on the crew is highlighted */
    ich?: CrewRolle;
    schrift: string;
}

type Punkt = [x: number, y: number, tiefe: number];
type Projektion = (x: number, y: number, h?: number) => Punkt;

const TRIKOTS = [
    {hemd: '#f3f7f4', hose: '#18211d', stutzen: '#f3f7f4'},
    {hemd: '#2f62d9', hose: '#f3f7f4', stutzen: '#2f62d9'},
    {hemd: '#ffd93b', hose: '#101512', stutzen: '#101512'},
];
const TORWART = ['#ff8a4c', '#b9c2be'];
const FLUTLICHT = '127, 224, 171';

function projektion({breite, hoehe, kamera, blick}: Bild): Projektion {
    const cos = Math.cos(kamera.neigung);
    const sin = Math.sin(kamera.neigung);
    // depth and height in the picture plane for a point on the pitch
    const tiefe = (y: number, h: number) => (kamera.hoehe - h) * sin + (BREITE - y + kamera.abstand) * cos;
    const auf = (y: number, h: number) => (h - kamera.hoehe) * cos + (BREITE - y + kamera.abstand) * sin;
    const brennweite = (breite * tiefe(BREITE / 2, 0)) / kamera.ausschnitt;
    const nullpunkt = hoehe * kamera.horizont + (brennweite * auf(0, 0)) / tiefe(0, 0);
    return (x, y, h = 0) => {
        const d = Math.max(1, tiefe(y, h));
        return [breite * kamera.mitte + (brennweite * (x - blick)) / d, nullpunkt - (brennweite * auf(y, h)) / d, brennweite / d];
    };
}

/** Spectators, scattered once over the stands behind the far side and both goals */
const PUBLIKUM = (() => {
    const farben = ['#34473e', '#2b3b34', '#41564b', '#50675a', '#263630', '#6b8275', '#7c4a45', '#3f5f8c'];
    let a = 5;
    const zufall = () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
    const nachFarbe = new Map<string, {x: number; y: number; h: number; blitz: number}[]>(farben.map((f) => [f, []]));
    for (let i = 0; i < 4600; i++) {
        const reihe = Math.floor(zufall() * 29);
        nachFarbe.get(farben[Math.floor(zufall() * farben.length)])!.push({
            x: -58 + zufall() * 221, y: -9 - reihe * 0.95, h: 2.2 + reihe * 0.78, blitz: zufall() * 400,
        });
    }
    return [...nachFarbe];
})();

function flaeche(ctx: CanvasRenderingContext2D, punkte: Punkt[], fuellung: string | CanvasGradient) {
    ctx.beginPath();
    punkte.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fuellung;
    ctx.fill();
}

function schein(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, farbe: string, staerke: number) {
    const verlauf = ctx.createRadialGradient(x, y, 0, x, y, radius);
    verlauf.addColorStop(0, `rgba(${farbe}, ${staerke})`);
    verlauf.addColorStop(0.35, `rgba(${farbe}, ${staerke * 0.28})`);
    verlauf.addColorStop(1, `rgba(${farbe}, 0)`);
    ctx.fillStyle = verlauf;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function zeichneTribuene(ctx: CanvasRenderingContext2D, bild: Bild, p: Projektion, zeit: number) {
    const {breite, hoehe} = bild;
    const himmel = ctx.createLinearGradient(0, 0, 0, hoehe * bild.kamera.horizont);
    himmel.addColorStop(0, '#04110b');
    himmel.addColorStop(1, '#0c2a1d');
    ctx.fillStyle = himmel;
    ctx.fillRect(0, 0, breite, hoehe);

    // The stand: a dark slope with a roof over it
    const links = -80;
    const rechts = 185;
    const stand = ctx.createLinearGradient(0, p(0, -37, 25)[1], 0, p(0, -8, 2)[1]);
    stand.addColorStop(0, '#07150f');
    stand.addColorStop(1, '#11271d');
    flaeche(ctx, [p(links, -8, 0), p(rechts, -8, 0), p(rechts, -37, 25), p(links, -37, 25)], stand);

    // One path per colour: thousands of heads, but only a handful of fills
    const fotos: Punkt[] = [];
    for (const [farbe, plaetze] of PUBLIKUM) {
        ctx.beginPath();
        for (const {x, y, h, blitz} of plaetze) {
            const punkt = p(x, y, h + Math.sin(zeit * 2.2 + blitz) * 0.06);
            const [sx, sy, m] = punkt;
            if (sx < -4 || sx > breite + 4 || sy < -4) continue;
            // Every now and then somebody takes a picture
            if ((zeit * 1.3 + blitz) % 400 < 0.12) fotos.push(punkt);
            const r = Math.max(0.7, m * 0.24);
            ctx.moveTo(sx + r, sy);
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
        }
        ctx.fillStyle = farbe;
        ctx.fill();
    }
    fotos.forEach(([sx, sy, m]) => schein(ctx, sx, sy, m * 2.4, '235, 255, 245', 1));

    // Edge of the roof with its row of lamps
    const dachHoehe = 31;
    flaeche(ctx, [p(links, -38, dachHoehe + 3), p(rechts, -38, dachHoehe + 3), p(rechts, -10, dachHoehe), p(links, -10, dachHoehe)], '#06140e');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let x = -62; x <= 167; x += 7.6) {
        const [sx, sy, m] = p(x, -10, dachHoehe);
        if (sx < -120 || sx > breite + 120) continue;
        schein(ctx, sx, sy, m * 13, '205, 255, 228', 0.85);
        ctx.fillStyle = '#f4fff9';
        ctx.fillRect(sx - m * 1.8, sy - m * 0.32, m * 3.6, m * 0.64);
    }
    ctx.restore();
}

function zeichneRasen(ctx: CanvasRenderingContext2D, bild: Bild, p: Projektion) {
    const {breite, hoehe} = bild;
    flaeche(ctx, [p(-90, -7), p(195, -7), p(195, 130), p(-90, 130)], '#0f4a2e');
    // Mown in lanes of 5.25 m, across the outfield as well
    for (let i = -8; i < 28; i++) {
        const x = i * 5.25;
        flaeche(ctx, [p(x, -5), p(x + 5.25, -5), p(x + 5.25, BREITE + 5), p(x, BREITE + 5)], i % 2 ? '#1c7446' : '#218350');
    }
    // Light lies in the middle, the corners fall into the dark
    const [mx, my, m] = p(LAENGE / 2, 30);
    const licht = ctx.createRadialGradient(mx, my, 0, mx, my, m * 72);
    licht.addColorStop(0, 'rgba(178, 255, 205, 0.20)');
    licht.addColorStop(0.45, 'rgba(120, 220, 160, 0.03)');
    licht.addColorStop(1, 'rgba(3, 18, 11, 0.72)');
    ctx.fillStyle = licht;
    const [, oben] = p(0, -7);
    ctx.fillRect(0, oben, breite, hoehe - oben);
}

function zeichneLinien(ctx: CanvasRenderingContext2D, p: Projektion) {
    ctx.strokeStyle = 'rgba(240, 255, 246, 0.82)';
    ctx.fillStyle = 'rgba(240, 255, 246, 0.82)';
    ctx.lineJoin = 'round';
    const zug = (punkte: [number, number][]) => {
        for (let i = 1; i < punkte.length; i++) {
            const [ax, ay, am] = p(...punkte[i - 1]);
            const [bx, by, bm] = p(...punkte[i]);
            ctx.lineWidth = Math.max(0.7, ((am + bm) / 2) * 0.13);
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
        }
    };
    const strecke = (x1: number, y1: number, x2: number, y2: number, n = 8): [number, number][] =>
        Array.from({length: n + 1}, (_, i) => [x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
    const bogen = (cx: number, cy: number, r: number, von: number, bis: number, n = 40): [number, number][] =>
        Array.from({length: n + 1}, (_, i) => {
            const w = von + ((bis - von) * i) / n;
            return [cx + Math.cos(w) * r, cy + Math.sin(w) * r];
        });

    zug(strecke(0, 0, LAENGE, 0));
    zug(strecke(0, BREITE, LAENGE, BREITE));
    zug(strecke(LAENGE / 2, 0, LAENGE / 2, BREITE));
    zug(bogen(LAENGE / 2, 34, 9.15, 0, Math.PI * 2, 64));
    for (const tor of [0, LAENGE]) {
        const r = tor ? -1 : 1;
        zug(strecke(tor, 0, tor, BREITE));
        for (const [tiefe, halb] of [[16.5, 20.16], [5.5, 9.16]]) {
            zug([...strecke(tor, 34 - halb, tor + r * tiefe, 34 - halb), ...strecke(tor + r * tiefe, 34 - halb, tor + r * tiefe, 34 + halb),
                ...strecke(tor + r * tiefe, 34 + halb, tor, 34 + halb)]);
        }
        const w = Math.acos(5.5 / 9.15);
        zug(tor ? bogen(tor - 11, 34, 9.15, Math.PI - w, Math.PI + w) : bogen(11, 34, 9.15, -w, w));
        zug(bogen(tor, 0, 1, tor ? Math.PI / 2 : 0, tor ? Math.PI : Math.PI / 2, 8));
        zug(bogen(tor, BREITE, 1, tor ? Math.PI : -Math.PI / 2, tor ? Math.PI * 1.5 : 0, 8));
    }
    for (const x of [11, LAENGE / 2, LAENGE - 11]) {
        const [sx, sy, m] = p(x, 34);
        ctx.beginPath();
        ctx.ellipse(sx, sy, m * 0.2, m * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
    }
}

function zeichneTor(ctx: CanvasRenderingContext2D, p: Projektion, tor: number) {
    const aussen = tor ? 1 : -1;
    const [y1, y2, h] = [30.34, 37.66, 2.44];
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
        const y = y1 + ((y2 - y1) * i) / 10;
        const [ax, ay] = p(tor, y, h);
        const [bx, by] = p(tor + aussen * 1, y, h);
        const [cx, cy] = p(tor + aussen * 2.2, y, 0);
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(cx, cy);
    }
    for (let i = 0; i <= 5; i++) {
        const [ax, ay] = p(tor + aussen * (1 + i * 0.24), y1, h * (1 - i / 5));
        const [bx, by] = p(tor + aussen * (1 + i * 0.24), y2, h * (1 - i / 5));
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
    }
    ctx.stroke();

    const ecken = [p(tor, y1, 0), p(tor, y1, h), p(tor, y2, h), p(tor, y2, 0)];
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.4, ecken[3][2] * 0.14);
    ctx.beginPath();
    ecken.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
}

/** Perimeter boards along the far side: the camera does not turn, so the text only scales */
function zeichneBande(ctx: CanvasRenderingContext2D, bild: Bild, p: Projektion, zeit: number) {
    const [, unten, m] = p(0, -5, 0);
    const [, oben] = p(0, -5, 1.15);
    const h = unten - oben;
    ctx.fillStyle = '#06150e';
    ctx.fillRect(0, oben, bild.breite, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, oben, bild.breite, h);
    ctx.clip();
    ctx.font = `700 ${h * 0.66}px ${bild.schrift}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgb(${FLUTLICHT})`;
    const text = `${bild.bande}      `;
    const weite = Math.max(40, ctx.measureText(text).width);
    const [null_] = p(0, -5, 0);
    const start = ((null_ - zeit * m * 1.1) % weite) - weite;
    for (let x = start; x < bild.breite; x += weite) ctx.fillText(text, x, (oben + unten) / 2 + h * 0.04);
    ctx.restore();

    // The boards shine onto the grass in front of them
    const glanz = ctx.createLinearGradient(0, unten, 0, unten + h * 1.8);
    glanz.addColorStop(0, `rgba(${FLUTLICHT}, 0.22)`);
    glanz.addColorStop(1, `rgba(${FLUTLICHT}, 0)`);
    ctx.fillStyle = glanz;
    ctx.fillRect(0, unten, bild.breite, h * 1.8);
}

function zeichneFigur(ctx: CanvasRenderingContext2D, p: Projektion, f: Figur, optionen: {karte: boolean}) {
    const [x, y, m] = p(f.x, f.y);
    const trikot = TRIKOTS[f.team];
    const hemd = f.torwart ? TORWART[f.team] : trikot.hemd;
    const tempo = Math.hypot(f.vx, f.vy);

    // Four floodlight corners, four faint shadows
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(2, 20, 12, 0.24)';
    ctx.lineWidth = m * 0.42;
    for (const [dx, dy] of [[1.5, 0.9], [-1.5, 0.9], [1.3, -1], [-1.3, -1]]) {
        const [sx, sy] = p(f.x + dx, f.y + dy);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(sx, sy);
        ctx.stroke();
    }

    // Legs: the stride follows the distance covered
    const schwung = Math.sin(f.weg * 2.3) * Math.min(1, tempo / 5) * 0.42;
    const huefte = y - m * 0.92;
    for (const s of [schwung, -schwung]) {
        const fuss = x + s * m * (Math.abs(f.vx) > 0.4 ? Math.sign(f.vx) : 0.6);
        const knie: [number, number] = [(x + fuss) / 2 + m * 0.04, huefte + m * 0.46];
        ctx.lineWidth = m * 0.21;
        ctx.strokeStyle = trikot.hose;
        ctx.beginPath();
        ctx.moveTo(x, huefte);
        ctx.lineTo(...knie);
        ctx.stroke();
        ctx.lineWidth = m * 0.16;
        ctx.strokeStyle = trikot.stutzen;
        ctx.beginPath();
        ctx.moveTo(...knie);
        ctx.lineTo(fuss, y - Math.max(0, -s) * m * 0.35);
        ctx.stroke();
    }

    // Body leans into the run
    const neigung = (f.vx / 8) * m * 0.22;
    ctx.strokeStyle = hemd;
    ctx.lineWidth = m * 0.44;
    ctx.beginPath();
    ctx.moveTo(x, huefte - m * 0.1);
    ctx.lineTo(x + neigung, y - m * 1.38);
    ctx.stroke();
    // Arms
    ctx.lineWidth = m * 0.14;
    ctx.beginPath();
    ctx.moveTo(x + neigung - m * 0.2, y - m * 1.4);
    ctx.lineTo(x - m * 0.3 - schwung * m * 0.5, y - m * 0.95);
    if (optionen.karte) {
        ctx.moveTo(x + neigung + m * 0.18, y - m * 1.4);
        ctx.lineTo(x + m * 0.36, y - m * 2.15);
    } else {
        ctx.moveTo(x + neigung + m * 0.2, y - m * 1.4);
        ctx.lineTo(x + m * 0.3 + schwung * m * 0.5, y - m * 0.95);
    }
    ctx.stroke();
    ctx.fillStyle = '#d9a987';
    ctx.beginPath();
    ctx.arc(x + neigung * 1.2, y - m * 1.76, m * 0.17, 0, Math.PI * 2);
    ctx.fill();

    if (optionen.karte) {
        const g = Math.max(4, m * 0.34);
        ctx.save();
        ctx.shadowColor = '#ffe24a';
        ctx.shadowBlur = m * 1.2;
        ctx.fillStyle = '#ffe24a';
        ctx.fillRect(x + m * 0.36 - g * 0.4, y - m * 2.15 - g * 1.2, g * 0.85, g * 1.2);
        ctx.restore();
    }
    // The assistant carries the flag
    if (f.rolle && f.rolle !== 'SR') {
        ctx.fillStyle = '#ff5a3c';
        ctx.fillRect(x + m * 0.26, y - m * 1.0, m * 0.42, m * 0.34);
    }
}

function zeichneMarkierung(ctx: CanvasRenderingContext2D, bild: Bild, p: Projektion, f: Figur, zeit: number) {
    const [x, y, m] = p(f.x, f.y);
    const ich = bild.ich === f.rolle;
    const puls = ich ? 1 + Math.sin(zeit * 3) * 0.08 : 1;
    ctx.strokeStyle = ich ? '#ffe24a' : 'rgba(255, 226, 74, 0.75)';
    ctx.lineWidth = Math.max(1.4, m * (ich ? 0.16 : 0.1));
    ctx.beginPath();
    ctx.ellipse(x, y, m * 1.15 * puls, m * 0.55 * puls, 0, 0, Math.PI * 2);
    ctx.stroke();
}

function zeichneSchild(ctx: CanvasRenderingContext2D, bild: Bild, p: Projektion, f: Figur, karte: boolean) {
    const [x, y, m] = p(f.x, f.y);
    const ich = bild.ich === f.rolle;
    const text = ich ? `Du · ${f.rolle}` : f.rolle!;
    const g = ich ? 13 : 11;
    ctx.font = `650 ${g}px ${bild.schrift}`;
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + g * 1.1;
    const h = g * 1.7;
    const oben = y - m * (karte ? 3.1 : 2.25) - h - 4;
    ctx.fillStyle = ich ? '#ffe24a' : 'rgba(5, 22, 14, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, oben, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = ich ? '#17170a' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, oben + h / 2 + 0.5);
    ctx.textAlign = 'start';
}

/** Draws one frame of the match */
export function zeichne(ctx: CanvasRenderingContext2D, spiel: Spiel, bild: Bild) {
    const p = projektion(bild);
    const {zeit, ball} = spiel;
    ctx.clearRect(0, 0, bild.breite, bild.hoehe);
    zeichneTribuene(ctx, bild, p, zeit);
    zeichneRasen(ctx, bild, p);
    zeichneBande(ctx, bild, p, zeit);
    zeichneLinien(ctx, p);
    zeichneTor(ctx, p, 0);
    zeichneTor(ctx, p, LAENGE);

    const crew = spiel.figuren.filter((f) => f.rolle);
    crew.forEach((f) => zeichneMarkierung(ctx, bild, p, f, zeit));

    const karte = karteOben(spiel);
    const [bx, by, bm] = p(ball.x, ball.y);
    ctx.fillStyle = 'rgba(2, 20, 12, 0.4)';
    ctx.beginPath();
    ctx.ellipse(bx, by, bm * 0.24, bm * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // From back to front, the ball in between
    let ballGezeichnet = false;
    const zeichneBall = () => {
        const [x, y, m] = p(ball.x, ball.y, ball.h + 0.16);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.8, m * 0.17), 0, Math.PI * 2);
        ctx.fill();
        ballGezeichnet = true;
    };
    for (const f of [...spiel.figuren].sort((a, b) => a.y - b.y)) {
        if (!ballGezeichnet && f.y > ball.y) zeichneBall();
        zeichneFigur(ctx, p, f, {karte: karte && f.rolle === 'SR'});
    }
    if (!ballGezeichnet) zeichneBall();
    crew.forEach((f) => zeichneSchild(ctx, bild, p, f, karte && f.rolle === 'SR'));
}
