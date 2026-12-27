"""
Runs the end-to-end test for the pipeline without letting anything out.

The pipeline logs are public. pytest options alone do not keep them clean: an
error while cleaning up, a print at exit or a SystemExit still end up in the
output together with their text. So this script turns it around: everything the
test process writes is thrown away, and what gets printed are only sentences
that stand in this file. The test merely says which of them apply.

    uv run python tests/e2e/lauf.py
"""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ERGEBNIS_DATEI = "SPESENFUCHS_E2E_ERGEBNIS"

# The checks of the end-to-end test. Whatever is not in here is not printed.
PRUEFUNGEN = (
    "Ansetzungen gelesen",
    "jede Ansetzung mit DFBnet-ID",
    "jede Ansetzung mit Datum",
    "jede Ansetzung mit Teams oder Spielstaette",
    "Gespann gelesen",
    "Spielkennung zugeordnet",
    "Stammdaten gelesen",
    "laufende Saison gelesen",
    "Beobachtungsmodul im Menue",
    "Beobachtungsmodul geoeffnet",
    "Beobachtungen durchsucht",
    "Beobachtungen gelesen",
    "Einsatzplan der Spielberichte gelesen",
    "Spielkennung auf der Quittung",
)
ABGEBROCHEN = "Gesamtlauf abgebrochen"

TEST = [sys.executable, "-m", "pytest", str(Path(__file__).parent), "-m", "e2e", "-q", "-p", "no:cacheprovider"]

# With these files a process can write into the pipeline's public summary
_GITHUB_DATEIEN = ("GITHUB_STEP_SUMMARY", "GITHUB_OUTPUT", "GITHUB_ENV", "GITHUB_PATH", "GITHUB_STATE")


def melde(namen) -> None:
    """Called by the test: these checks have failed, none means passed. Does nothing without lauf.py."""
    if datei := os.environ.get(ERGEBNIS_DATEI):
        Path(datei).write_text("\n".join(namen), encoding="utf-8")


def fuehre_aus(befehl=None) -> int:
    """Runs the test silently and prints the result; returns the exit code."""
    with tempfile.TemporaryDirectory() as ordner:
        datei = Path(ordner) / "ergebnis"
        umgebung = {k: v for k, v in os.environ.items() if k not in _GITHUB_DATEIEN}
        umgebung[ERGEBNIS_DATEI] = str(datei)

        code = subprocess.run(
            befehl or TEST, env=umgebung, stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
        ).returncode
        fertig = datei.exists()
        gemeldet = set(datei.read_text(encoding="utf-8").splitlines()) if fertig else set()

    # Passed only if the test says so itself: a skipped one also ends with 0
    if code == 0 and fertig and not gemeldet:
        print("Gesamtlauf gegen DFBnet bestanden")
        return 0

    print("Gesamtlauf gegen DFBnet nicht bestanden")
    bekannt = [name for name in (*PRUEFUNGEN, ABGEBROCHEN) if name in gemeldet]
    for name in bekannt or ["ohne Ergebnis beendet"]:
        print(f"- {name}")
    print("Einzelheiten stehen absichtlich nicht hier: lokal mit SPESENFUCHS_E2E=1 ausfuehren")
    return 1


if __name__ == "__main__":
    sys.exit(fuehre_aus())
