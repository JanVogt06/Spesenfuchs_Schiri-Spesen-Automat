import type {ReactNode} from 'react';
import {Link} from 'react-router-dom';

/** Rates of the TFV expense regulations §2 in euros, as of 2025-07-01 */
export const SPESENSAETZE = [
    {klasse: 'Verbandsliga', sr: 50, sra: 40},
    {klasse: 'Landesklasse', sr: 40, sra: 30},
    {klasse: 'Kreisoberliga', sr: 30, sra: 25},
    {klasse: 'Kreisliga', sr: 25, sra: 23},
    {klasse: 'Kreisklasse', sr: 25, sra: 23},
    {klasse: 'Frauen, Verbandsliga', sr: 25, sra: 20},
    {klasse: 'A-/B-Junioren, Landesebene', sr: 25, sra: 20},
    {klasse: 'Alte Herren, Kreisebene', sr: 25, sra: 23},
];

/** What the matchday and the season board above it do not tell */
export const WEITERES = [
    {
        title: 'Fahrgemeinschaften',
        description: 'Kilometer zählen mit 0,30 €. Fährt das Gespann zusammen, schlägt Spesenfuchs die passende ' +
            'Aufteilung mit Treffpunkt vor.',
    },
    {
        title: 'Pokal richtig eingestuft',
        description: 'Im Herrenbereich zählt bei Pokal- und Freundschaftsspielen die Klasse der Vereine. ' +
            'Spesenfuchs schlägt sie in den Tabellen von Thüringenliga und Landesklasse nach.',
    },
    {
        title: 'Alles auf einmal',
        description: 'Abrechnungen gibt es einzeln als Word und PDF oder alle zusammen als ZIP.',
    },
    {
        title: 'Lehrabende, Prüfung, QMax',
        description: 'Einsatzbilanz, Lehrabende und Leistungsprüfung stehen bei deiner Saison, dein ' +
            'Qualifikations-Maximum bei den Stammdaten, die persönlichen Angaben verschlüsselt.',
    },
];

export const FAIRPLAY = [
    {
        title: 'Nur lesend',
        description: 'Spesenfuchs liest deine Daten aus DFBnet und schreibt nichts dorthin zurück.',
    },
    {
        title: 'Verschlüsselt',
        description: 'Zugangsdaten und persönliche Stammdaten liegen verschlüsselt, Passwörter nur als Hash. ' +
            'Nach außen geht nur, was die Karte braucht: eine Anschrift ohne Namen an OpenStreetMap.',
    },
    {
        title: 'Lieber leer als falsch',
        description: 'Lässt sich ein Satz nicht sicher bestimmen, bleibt das Feld frei – statt eines Betrags, der nur plausibel aussieht.',
    },
    {
        title: 'Löschen per Mail',
        description: 'Eine kurze Mail genügt, dann werden dein Konto und alle zugehörigen Daten gelöscht.',
    },
];

const ANTWORT_LINK = 'font-semibold text-primary underline underline-offset-2 hover:no-underline';

/** An array is shown as a list */
export const FAQS: { question: string; answer: ReactNode | string[] }[] = [
    {
        question: 'Ist Spesenfuchs wirklich kostenlos?',
        answer: 'Ja. Spesenfuchs kostet nichts – für alle Schiedsrichter in Thüringen, ohne versteckte Kosten ' +
            'und ohne Bezahlfunktionen.',
    },
    {
        question: 'Wer kann meine DFBnet-Zugangsdaten sehen?',
        answer: 'Dein DFBnet-Passwort liegt verschlüsselt auf dem Server und wird nur entschlüsselt, um deine Daten ' +
            'aus DFBnet abzurufen – nachts oder wenn du den Abruf selbst startest. In DFBnet wird dabei nichts ' +
            'verändert. Dein Spesenfuchs-Passwort wird nur als Hash gespeichert, übertragen wird ausschließlich ' +
            'über HTTPS. Deine Zugangsdaten gehen an niemanden außer DFBnet.',
    },
    {
        question: 'Welche Daten liest Spesenfuchs aus DFBnet?',
        answer: [
            'Für die Abrechnung: Datum, Anstoß, Paarung, Spielklasse und Spielstätte sowie Name und Anschrift der angesetzten Unparteiischen.',
            'Nur zur Anzeige: Telefon und E-Mail des Gespanns – sie stehen in keinem Dokument.',
            'Reiter „Stammdaten“: deine eigenen DFBnet-Stammdaten samt Qualifikations-Maximum, die persönlichen Angaben verschlüsselt.',
            'Reiter „Saison“: deine geleiteten Spiele mit Ergebnis, Karten und Gespann, dazu Einsatzbilanz, Lehrabende und Leistungsprüfungen.',
            'Dein Passfoto wird nicht abgerufen.',
        ],
    },
    {
        question: 'Wie werden Pokal- und Freundschaftsspiele abgerechnet?',
        answer: 'Nach der TFV-Spesenordnung zählt beim Pokal die höchstklassige beteiligte Mannschaft, beim ' +
            'Freundschaftsspiel der Gastgeber. Im Herrenbereich schlägt Spesenfuchs die Vereine dafür in den ' +
            'Tabellen von Thüringenliga und Landesklasse nach (Reiter „Ligen“, von FUSSBALL.DE). Lässt sich ein ' +
            'Verein nicht sicher zuordnen, bleibt der Satz leer statt geraten. Für Juniorinnen und Alte Herren ' +
            'auf Kreisebene gibt es ohnehin nur einen Satz.',
    },
    {
        question: 'Warum steht bei einem Spiel kein Betrag?',
        answer: 'Bei überregionalen Spielen wie der Oberliga und bei Spielen anderer Landesverbände gelten nicht ' +
            'die Sätze der TFV-Spesenordnung – dort trägt Spesenfuchs bewusst nichts ein. Dasselbe gilt, wenn sich ' +
            'bei einem Pokal- oder Freundschaftsspiel ein Verein nicht sicher zuordnen lässt, im Kreispokal der ' +
            'Herren (die Ansetzung verrät nicht, ob Kreisoberliga oder Kreisliga) und bei Pokal- und ' +
            'Freundschaftsspielen von Frauen und Junioren. Den Betrag kannst du dann selbst im Word-Dokument ergänzen.',
    },
    {
        question: 'Muss ich die Fahrtkosten selbst eintragen?',
        answer: 'Ja, die Kilometer oder die Kosten für öffentliche Verkehrsmittel trägst du je Person im Rechner ' +
            'ein; Kilometer werden mit 0,30 € abgerechnet. Die Karte zeigt dir dazu die Anschriften des Gespanns ' +
            'und die Spielstätte.',
    },
    {
        question: 'Wann sind meine Abrechnungen da?',
        answer: 'Jede Nacht um 3 Uhr startet ein Abruf für alle Nutzer – deine Abrechnungen sind also meist ' +
            'fertig, bevor du sie brauchst. Einen Abruf auf Knopfdruck kannst du jederzeit selbst starten, er ' +
            'dauert je nach Anzahl der Spiele 1 bis 6 Minuten.',
    },
    {
        question: 'Kann ich die Dokumente nachträglich bearbeiten?',
        answer: 'Ja. Die Word-Dokumente kannst du nach dem Download mit Microsoft Word oder einem kompatiblen ' +
            'Programm beliebig anpassen.',
    },
    {
        question: 'Wie lösche ich meinen Account?',
        answer: (
            <>
                Schreib eine Mail an{' '}
                <a href="mailto:spesen-generator@jan-vogt.dev" className={ANTWORT_LINK}>
                    spesen-generator@jan-vogt.dev
                </a>{' '}
                – dann werden dein Konto und alle zugehörigen Daten gelöscht. Einzelheiten stehen in der{' '}
                <Link to="/datenschutz" className={ANTWORT_LINK}>Datenschutzerklärung</Link>.
            </>
        ),
    },
];
