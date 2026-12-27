"""
The end-to-end run reads real data, and its log is public. These tests let a
bait word escape in every way a process can end, and none may get through.
"""
import importlib.util
import re
import sys
from pathlib import Path

import pytest

WURZEL = Path(__file__).resolve().parent.parent
KOEDER = "KOEDER-Vogel"

_spec = importlib.util.spec_from_file_location("e2e_lauf", WURZEL / "tests" / "e2e" / "lauf.py")
lauf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lauf)

ERLAUBT = {
    "Gesamtlauf gegen DFBnet bestanden",
    "Gesamtlauf gegen DFBnet nicht bestanden",
    "- ohne Ergebnis beendet",
    "Einzelheiten stehen absichtlich nicht hier: lokal mit SPESENFUCHS_E2E=1 ausfuehren",
    *(f"- {name}" for name in (*lauf.PRUEFUNGEN, lauf.ABGEBROCHEN)),
}

WEGE = {
    "Ausgabe": f"print('{KOEDER}'); os.write(1, b'{KOEDER}'); os.write(2, b'{KOEDER}')",
    "Logger": f"import logging; logging.error('{KOEDER}')",
    "Ausnahme": f"raise RuntimeError('{KOEDER}')",
    "SystemExit": f"raise SystemExit('{KOEDER}')",
    "beim Beenden": f"import atexit; atexit.register(lambda: print('{KOEDER}')); sys.exit(1)",
    "Unterprozess": f"import subprocess; subprocess.run([sys.executable, '-c', 'print(\"{KOEDER}\")']); sys.exit(1)",
    "harter Absturz": f"print('{KOEDER}', flush=True); os.abort()",
    "fremder Name im Ergebnis": f"open(os.environ['{lauf.ERGEBNIS_DATEI}'], 'w').write('{KOEDER}\\nBeobachtungen gelesen {KOEDER}'); sys.exit(1)",
    "Zusammenfassung": f"open(os.environ.get('GITHUB_STEP_SUMMARY', os.devnull), 'a').write('{KOEDER}'); sys.exit(1)",
}


@pytest.mark.parametrize("weg", WEGE)
def test_nichts_gelangt_nach_aussen(weg, capfd, monkeypatch, tmp_path):
    zusammenfassung = tmp_path / "summary"
    zusammenfassung.touch()
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(zusammenfassung))

    lauf.fuehre_aus([sys.executable, "-c", f"import os, sys\n{WEGE[weg]}"])

    ausgabe = "".join(capfd.readouterr())
    assert KOEDER not in ausgabe
    assert set(ausgabe.splitlines()) <= ERLAUBT
    assert zusammenfassung.read_text() == ""


def test_nennt_die_gescheiterte_pruefung(capfd):
    code = lauf.fuehre_aus([
        sys.executable, "-c",
        f"import os, sys; open(os.environ['{lauf.ERGEBNIS_DATEI}'], 'w').write('Beobachtungen gelesen'); sys.exit(1)",
    ])
    assert code == 1
    assert "- Beobachtungen gelesen" in capfd.readouterr().out


def test_bestandener_lauf(capfd):
    befehl = [sys.executable, "-c", f"import os; open(os.environ['{lauf.ERGEBNIS_DATEI}'], 'w').close()"]
    assert lauf.fuehre_aus(befehl) == 0
    assert capfd.readouterr().out == "Gesamtlauf gegen DFBnet bestanden\n"


def test_uebersprungen_gilt_nicht_als_bestanden(capfd):
    assert lauf.fuehre_aus([sys.executable, "-c", "pass"]) == 1
    assert "- ohne Ergebnis beendet" in capfd.readouterr().out


def test_jede_pruefung_steht_in_der_festen_liste():
    quelltext = (WURZEL / "tests" / "e2e" / "test_dfbnet_gesamtlauf.py").read_text(encoding="utf-8")
    block = quelltext[quelltext.index("    pruefungen = {"):]
    namen = re.findall(r'^        "([^"]+)":', block, re.M) + re.findall(r'pruefungen\["([^"]+)"\]', block)
    assert sorted(namen) == sorted(lauf.PRUEFUNGEN)


def test_pipeline_startet_nur_den_stummen_lauf():
    ablauf = (WURZEL / ".github" / "workflows" / "e2e.yml").read_text(encoding="utf-8")
    befehle = "\n".join(z for z in ablauf.splitlines() if not z.lstrip().startswith("#"))
    assert "run: uv run --no-sync python tests/e2e/lauf.py" in befehle
    assert "pytest" not in befehle
    assert "artifact" not in befehle
