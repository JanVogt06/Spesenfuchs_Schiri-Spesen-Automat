"""
The nightly run (AutoScrapeScheduler) - without processes, browser or network.
"""
import asyncio
import threading
import types

import pytest

from api_hilfen import nutzer, zugang_hinterlegen
from db.scrape_runs import get_latest_run, get_runs, start_run, update_run


class _Prozess:
    """Runs what the child process would do right in start()."""

    verhalten = None
    gestartet = 0

    def __init__(self, target=None, args=(), daemon=None):
        self.args = args
        self.exitcode = 0

    def start(self):
        _Prozess.gestartet += 1
        if _Prozess.verhalten:
            _Prozess.verhalten(*self.args)

    def join(self, timeout=None):
        pass

    def is_alive(self):
        return False


def _fertig(user_id, run_id, *_):
    update_run(run_id, status="completed", finished=True)


@pytest.fixture
def scheduler(db, monkeypatch):
    import scheduler.auto_scrape_scheduler as modul

    _Prozess.verhalten = staticmethod(_fertig)
    _Prozess.gestartet = 0
    monkeypatch.setattr(modul, "multiprocessing", types.SimpleNamespace(Process=_Prozess))
    monkeypatch.setattr(modul.AutoScrapeScheduler, "aktualisiere_ligatabellen", staticmethod(lambda: None))
    return modul.AutoScrapeScheduler()


@pytest.fixture
def schiri(db):
    person = nutzer("nacht@example.org")
    zugang_hinterlegen(person["id"])
    return person


def _verarbeiten(scheduler, person):
    return asyncio.run(scheduler.process_user(person))


def test_erfolgreicher_abruf(scheduler, schiri):
    assert _verarbeiten(scheduler, schiri)["success"] is True


def test_gescheiterter_abruf_zaehlt_nicht_als_erfolg(scheduler, schiri):
    _Prozess.verhalten = staticmethod(
        lambda user_id, run_id, *_: update_run(run_id, status="failed", finished=True))
    assert _verarbeiten(scheduler, schiri)["success"] is False


def test_gestorbener_prozess_schliesst_den_lauf(scheduler, schiri):
    _Prozess.verhalten = None

    ergebnis = _verarbeiten(scheduler, schiri)

    assert ergebnis["reason"] == "process_died"
    lauf = get_latest_run(schiri["id"])
    assert lauf["status"] == "failed"
    assert lauf["error_code"] == "RUN_ABANDONED"
    assert lauf["finished_at"] is not None


def test_laufender_abruf_wird_nicht_verdoppelt(scheduler, schiri):
    start_run(schiri["id"])

    ergebnis = _verarbeiten(scheduler, schiri)

    assert ergebnis["reason"] == "already_running"
    assert _Prozess.gestartet == 0
    assert len(get_runs(schiri["id"])) == 1


def test_ohne_zugangsdaten(scheduler):
    assert _verarbeiten(scheduler, nutzer("ohne@example.org"))["reason"] == "no_credentials"


def test_fehler_vor_dem_ersten_nutzer_blockiert_die_naechste_nacht_nicht(scheduler, schiri, monkeypatch):
    import scheduler.auto_scrape_scheduler as modul

    def kaputt():
        raise RuntimeError("database is locked")

    with monkeypatch.context() as einmal:
        einmal.setattr(modul, "fail_stale_runs", kaputt)
        asyncio.run(scheduler.scrape_all_users())
    assert scheduler.get_status()["is_processing"] is False

    asyncio.run(scheduler.scrape_all_users())
    assert _Prozess.gestartet == 1


def test_ligatabellen_blockieren_die_api_nicht(scheduler, monkeypatch):
    threads = []
    monkeypatch.setattr(type(scheduler), "aktualisiere_ligatabellen",
                        staticmethod(lambda: threads.append(threading.current_thread())))

    asyncio.run(scheduler.scrape_all_users())

    assert threads and threads[0] is not threading.main_thread()
