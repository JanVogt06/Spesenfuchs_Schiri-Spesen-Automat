"""
Nightly fetch of the DFBnet assignments (Ansetzungen) for all users.

This scheduler used to create a session folder with JSON, DOCX and PDF per user
and night - with 21 users that was around 7700 files per year for a few
hundred distinct matches. Now it only writes to the database; documents are
generated on download.
"""
import asyncio
import multiprocessing
from datetime import datetime, timedelta
from typing import Any, Dict

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from core.encryption import decrypt_credential
from db.database import get_all_users, get_dfb_credentials
from db.scrape_runs import ACTIVE_STATUS, fail_stale_runs, get_run, has_active_run, start_run, update_run
from scheduler.abruf_prozess import fuehre_abruf_aus
from utils.logger import setup_logger

logger = setup_logger("auto_scheduler")

# How long a single per-user fetch may run at most. A full scrape including
# login takes a few minutes; after that the process is hung.
USER_TIMEOUT_SECONDS = 20 * 60


class AutoScrapeScheduler:
    """Fetches the assignments of all users once per night"""

    def __init__(self):
        self.scheduler = AsyncIOScheduler()
        self._is_running = False
        logger.info("AutoScrapeScheduler initialisiert (sequenziell, ein User nach dem anderen)")

    async def process_user(self, user: Dict[str, Any]) -> Dict[str, Any]:
        """Starts the fetch for one user and waits until it is finished."""
        user_id = user['id']
        email = user['email']

        try:
            credentials = get_dfb_credentials(user_id)
            if not credentials:
                logger.warning(f"[User {user_id}] Keine DFB-Credentials - überspringe")
                return {"user_id": user_id, "email": email, "success": False, "reason": "no_credentials"}

            dfb_username = decrypt_credential(credentials['dfb_username_encrypted'])
            dfb_password = decrypt_credential(credentials['dfb_password_encrypted'])

            # Somebody pressed "Aktualisieren" right before: a second browser with
            # the same DFBnet login would only disturb that fetch.
            if has_active_run(user_id):
                logger.info(f"[User {user_id}] Es läuft bereits ein Abruf - überspringe")
                return {"user_id": user_id, "email": email, "success": False, "reason": "already_running"}

            run_id = start_run(user_id)

            # Credentials passed directly as parameters (not via ENV!)
            process = multiprocessing.Process(
                target=fuehre_abruf_aus,
                args=(user_id, run_id, dfb_username, dfb_password),
                daemon=True
            )
            process.start()

            # Wait before the next user is processed - one browser is enough.
            # With a time limit: if a child process hangs, the whole nightly
            # run would otherwise be blocked and none of the following users
            # would ever get their turn.
            await asyncio.to_thread(process.join, USER_TIMEOUT_SECONDS)

            if process.is_alive():
                logger.error(
                    f"[User {user_id}] Abruf laeuft nach {USER_TIMEOUT_SECONDS}s noch - "
                    "wird beendet"
                )
                process.terminate()
                await asyncio.to_thread(process.join, 10)
                update_run(run_id, status="failed", step="Zeitüberschreitung",
                           error_code="GENERATION_ERROR",
                           error_message="Der Abruf hat zu lange gedauert und wurde beendet.",
                           finished=True)
                return {"user_id": user_id, "email": email, "success": False, "reason": "timeout"}

            # The process reports its result itself. If the run is still open, the
            # process died without a word (out of memory, browser crash) - without
            # this the interface would show it as running for another half hour.
            status = (get_run(run_id) or {}).get("status")
            if status in ACTIVE_STATUS:
                logger.error(f"[User {user_id}] Prozess abgebrochen (Exit-Code {process.exitcode})")
                update_run(run_id, status="failed", step="Abgebrochen",
                           error_code="RUN_ABANDONED",
                           error_message="Der Vorgang wurde unterbrochen. Bitte erneut starten.",
                           finished=True)
                return {"user_id": user_id, "email": email, "success": False, "reason": "process_died"}

            logger.info(f"[User {user_id}] Prozess abgeschlossen ({status})")
            return {"user_id": user_id, "email": email, "success": status == "completed", "run_id": run_id}

        except Exception as e:
            logger.error(f"[User {user_id}] Fehler: {e}", exc_info=True)
            return {"user_id": user_id, "email": email, "success": False, "reason": str(e)}

    @staticmethod
    def _ligatabellen_vorhanden() -> bool:
        """Whether league tables have been fetched at least once."""
        try:
            from db.ligen import bestand

            return bool(bestand().get("mannschaften"))
        except Exception:
            return True   # when in doubt, trigger nothing

    @staticmethod
    def aktualisiere_ligatabellen():
        """
        Reconciles the league tables and fills in outstanding expense rates.

        Runs before the assignments are fetched, so that a cup match newly
        assigned today gets its rate right away instead of only the next
        night. An error here must not stop the fetch - the tables are an extra,
        the assignments are the purpose of the application.
        """
        try:
            from db.matches import ergaenze_offene_saetze
            from scraper.ligen_aktualisieren import aktualisiere_alle

            aktualisiere_alle()
            ergaenze_offene_saetze()
        except Exception as e:
            logger.error(f"Ligatabellen konnten nicht abgeglichen werden: {e}", exc_info=True)

    async def scrape_all_users(self):
        """Fetches the assignments of all users (nightly at 3 a.m.)."""
        if self._is_running:
            logger.warning("Abruf läuft bereits - überspringe doppelten Aufruf")
            return

        self._is_running = True

        # Everything from here on inside the try: if something failed before it,
        # the flag would stay set and no night would ever fetch anything again.
        try:
            # Clean up runs left over from crashed previous nights
            fail_stale_runs()
            # In a thread: a dozen requests to fussball.de with pauses in between
            # would otherwise block the whole API for that long
            await asyncio.to_thread(self.aktualisiere_ligatabellen)
            logger.info("=" * 80)
            logger.info("AUTOMATISCHER ABRUF GESTARTET")
            logger.info(f"Zeitpunkt: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
            logger.info("=" * 80)

            users = get_all_users()
            logger.info(f"Gefunden: {len(users)} User")

            if not users:
                logger.info("Keine User gefunden")
                return

            results = [await self.process_user(user) for user in users]

            successful = sum(1 for r in results if r.get("success"))
            logger.info("=" * 80)
            logger.info("AUTOMATISCHER ABRUF ABGESCHLOSSEN")
            logger.info(f"Gesamt: {len(users)} User, erfolgreich: {successful}, "
                        f"fehlgeschlagen: {len(users) - successful}")
            logger.info("=" * 80)

        except Exception as e:
            logger.error(f"Kritischer Fehler: {e}", exc_info=True)
        finally:
            self._is_running = False

    def start(self):
        """Starts the scheduler"""
        self.scheduler.add_job(
            self.scrape_all_users,
            CronTrigger(hour=3, minute=0, timezone="Europe/Berlin"),
            id="auto_scrape",
            name="Automatischer DFBnet-Abruf (3 Uhr)",
            replace_existing=True
        )

        # On the very first start the league tables are empty, and without them
        # the *Ligen* tab stays empty until 3 a.m. and the cup expenses stay
        # undetermined. So catch up once shortly after startup - in the
        # scheduler and not in the startup sequence, so the application does
        # not wait on fussball.de before it becomes reachable.
        if not self._ligatabellen_vorhanden():
            self.scheduler.add_job(
                self.aktualisiere_ligatabellen,
                "date",
                run_date=datetime.now() + timedelta(seconds=30),
                id="ligen_erstbefuellung",
                name="Ligatabellen erstmalig holen",
                replace_existing=True,
            )
            logger.info("Ligatabellen fehlen - werden 30 Sekunden nach dem Start geholt")

        self.scheduler.start()
        logger.info("Scheduler gestartet - Abruf täglich um 3:00 Uhr")
        logger.info(f"Nächste Ausführung: {self.scheduler.get_job('auto_scrape').next_run_time}")

    def stop(self):
        """Stops the scheduler"""
        if self.scheduler.running:
            self.scheduler.shutdown(wait=False)
            logger.info("Scheduler gestoppt")

    def get_status(self) -> Dict[str, Any]:
        """Status for the scheduler endpoint"""
        job = self.scheduler.get_job("auto_scrape")

        return {
            "running": self.scheduler.running,
            "is_processing": self._is_running,
            "next_run": str(job.next_run_time) if job else None,
        }
