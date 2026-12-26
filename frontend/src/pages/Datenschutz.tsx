import {Link} from 'react-router-dom';
import {Marke} from '@/components/Marke';

export function Datenschutz() {
    const sections = [
        {
            title: 'Verantwortlicher',
            content: (
                <p className="leading-relaxed">
                    Jan Vogt<br/>
                    E-Mail: <a href="mailto:spesen-generator@jan-vogt.dev" className="text-foreground underline underline-offset-4 hover:no-underline">spesen-generator@jan-vogt.dev</a>
                </p>
            ),
        },
        {
            title: 'Erhobene Daten',
            content: (
                <>
                    <p className="mb-2 leading-relaxed">
                        Wir speichern folgende Daten zur Bereitstellung des Dienstes:
                    </p>
                    <ul className="list-inside list-disc space-y-1.5">
                        <li>Benutzername und Passwort (gehashed mit PBKDF2)</li>
                        <li>DFBnet-Zugangsdaten (verschlüsselt mit Fernet)</li>
                        <li>Aus DFBnet abgerufene Spieldaten: Paarung, Anstoß, Spielklasse und Spielstätte</li>
                        <li>
                            Deine eigenen Stammdaten aus DFBnet: Name, Anschrift, Geburtsdatum,
                            E-Mail-Adresse und Telefonnummern, Ausweisnummer und -gültigkeit,
                            Foto-Status, SR-Gebiet, Verein, Schiedsrichter-Status, Zusatzausbildungen,
                            Kreditor- und Debitor-Nummer sowie dein Qualifikations-Maximum. Sie werden
                            bei jedem Abruf mitgelesen und dienen allein der Anzeige im Reiter
                            „Stammdaten"; in keinem Dokument stehen sie. Die persönlichen Angaben
                            darunter liegen verschlüsselt (Fernet) in der Datenbank. Dein Passfoto
                            wird nicht abgerufen und nicht gespeichert.
                        </li>
                        <li>
                            Die zum jeweiligen Spiel angesetzten Unparteiischen mit Name, Anschrift,
                            Telefonnummer und E-Mail-Adresse, so wie DFBnet sie zum Zeitpunkt des Abrufs
                            ausweist. Diese Angaben stammen aus deiner Ansetzung und betreffen auch
                            Personen, die den Dienst selbst nicht nutzen. Name und Anschrift werden für
                            die Abrechnung benötigt, Telefon und E-Mail dienen ausschließlich der
                            Anzeige in deiner Spielübersicht und stehen in keinem Dokument.
                        </li>
                        <li>
                            Deine geleiteten Spiele aus DFBnet über alle dort angebotenen Saisons:
                            Datum, Liga, Paarung, Ergebnis, Karten je Mannschaft sowie das jeweilige
                            Gespann mit Namen und Rolle. Dazu die Einsatzbilanz je Saison und die
                            erfassten Lehrabende und Leistungsprüfungen. Die Namen der übrigen
                            Unparteiischen stammen aus der DFBnet-Statistik und betreffen auch
                            Personen, die den Dienst selbst nicht nutzen; gespeichert wird nur der
                            Name samt Rolle, keine Kontaktdaten. Diese Daten dienen allein der
                            Anzeige im Reiter „Saison" und stehen in keinem Dokument.
                        </li>
                        <li>Von dir eingetragene Kilometer und Kosten für öffentliche Verkehrsmittel</li>
                        <li>
                            Nutzungsprotokolle: Zeitpunkt jedes Logins, Zeitpunkt und Dateiname
                            jedes Downloads sowie Verlauf und Fehlermeldungen der DFBnet-Abrufe
                        </li>
                    </ul>
                    <p className="mt-2 leading-relaxed">
                        Erzeugte Abrechnungen werden nicht gespeichert. Sie entstehen bei jedem Download
                        neu aus den genannten Daten. Die Daten zu einem Spiel bleiben gespeichert, bis du
                        ihre Löschung verlangst oder deinen Account löschst. Die Daten der laufenden
                        Saison werden bei jedem Abruf vollständig ersetzt und spiegeln damit den
                        aktuellen Stand in DFBnet; abgeschlossene Saisons werden nur einmal gelesen
                        und danach nur noch angefasst, wenn etwas fehlt.
                    </p>
                </>
            ),
        },
        {
            title: 'Karten und Kilometer',
            content: (
                <>
                    <p className="mb-2 leading-relaxed">
                        Zu jedem Spiel lassen sich eine Karte mit den Anschriften der angesetzten
                        Unparteiischen und der Spielstätte sowie Kilometer-Vorschläge anzeigen; der
                        Reiter Saison zeigt geschätzte Fahrtkosten und eine Karte der besuchten
                        Spielstätten. Dafür verlassen Daten den Server – das sind die einzigen
                        Stellen, an denen das geschieht:
                    </p>
                    <ul className="list-inside list-disc space-y-1.5">
                        <li>
                            Um aus einer Anschrift einen Punkt auf der Karte zu machen, wird sie an
                            einen Geocoding-Dienst geschickt – voreingestellt ist der öffentliche
                            Dienst von OpenStreetMap (nominatim.openstreetmap.org). Übertragen wird
                            allein die Adresse, nicht der Name der Person und nicht, zu welchem
                            Spiel sie gehört. Das Ergebnis wird dauerhaft in der Datenbank
                            gespeichert, sodass dieselbe Adresse nur ein einziges Mal übermittelt
                            wird.
                        </li>
                        <li>
                            Für die Kilometer wird ein Routenplaner gefragt – voreingestellt ist der
                            Dienst von OpenStreetMap Deutschland (routing.openstreetmap.de, FOSSGIS
                            e.V.). Übertragen werden allein Koordinaten, also Punkte auf der Karte,
                            ohne Namen, Anschrift oder Spiel. Jede Strecke wird dauerhaft in der
                            Datenbank gespeichert und nur ein einziges Mal gefragt. Schlägt die
                            Anwendung einen Treffpunkt unterwegs vor, fragt sie beim Geocoding-Dienst
                            einmalig nach dem Ort rund um diesen Punkt.
                        </li>
                        <li>
                            Die Kartenbilder lädt dein Browser direkt beim Kachelserver von
                            OpenStreetMap. Dieser erfährt dabei deine IP-Adresse und welchen
                            Kartenausschnitt du betrachtest – und damit ungefähr, wo die
                            angezeigten Anschriften liegen.
                        </li>
                    </ul>
                    <p className="mt-2 leading-relaxed">
                        Wer den Betrieb selbst übernimmt, kann alle drei auf einen eigenen Dienst
                        umstellen; dann verlässt auch dafür nichts mehr den eigenen Server. Wird
                        keine dieser Ansichten geöffnet, wird auch nichts übermittelt.
                    </p>
                </>
            ),
        },
        {
            title: 'Datensicherheit',
            content: (
                <p className="leading-relaxed">
                    Zugangsdaten und deine persönlichen Stammdaten werden verschlüsselt gespeichert,
                    Passwörter nur als Hash. Die Übertragung erfolgt ausschließlich über HTTPS. Deine
                    Daten werden nicht an Dritte weitergegeben und ausschließlich dafür verwendet, dir
                    deine Spesenabrechnungen und deine DFBnet-Daten im Browser bereitzustellen.
                    Spiel- und Stammdaten sind immer nur für den Account sichtbar, zu dem sie gehören.
                    Hinterlegst du andere DFBnet-Zugangsdaten, werden die gespeicherten Stamm- und
                    Saisondaten sofort gelöscht.
                </p>
            ),
        },
        {
            title: 'Deine Rechte',
            content: (
                <p className="leading-relaxed">
                    Du hast jederzeit das Recht auf Auskunft, Berichtigung und Löschung deiner Daten.
                    Eine Selbstbedienungs-Funktion dafür gibt es derzeit nicht – schreib uns eine
                    E-Mail, dann löschen wir dein Konto und alle zugehörigen Daten von Hand,
                    einschließlich deiner Stammdaten, deiner Saisondaten und der zu deinen Spielen
                    gespeicherten Angaben zu Unparteiischen. Deine Stammdaten pflegst du in DFBnet; der Dienst spiegelt sie
                    nur und schreibt nichts nach DFBnet zurück.
                    Wer als Unparteiischer in einer Ansetzung auftaucht, ohne den Dienst selbst zu
                    nutzen, kann die Löschung dieser Angaben ebenfalls per E-Mail verlangen.
                </p>
            ),
        },
    ];

    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            <header className="auf-platz bg-(--platz)">
                <div className="mx-auto flex h-16 max-w-2xl items-center px-4 sm:px-6">
                    <Link to="/" aria-label="Spesenfuchs, Startseite" className="flex"><Marke/></Link>
                </div>
            </header>

            {/* Content */}
            <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
                <h1 className="mb-8 text-3xl font-semibold tracking-tight break-words hyphens-auto sm:text-4xl">
                    Datenschutzerklärung
                </h1>

                <div className="space-y-4">
                    {sections.map((section) => (
                        <section key={section.title} className="flaeche p-5 sm:p-7">
                            <h2 className="mb-2 text-lg font-semibold tracking-tight">{section.title}</h2>
                            {section.content}
                        </section>
                    ))}
                </div>

                <p className="mt-6 text-sm text-muted-foreground">Stand: September 2026</p>
            </main>
        </div>
    );
}
