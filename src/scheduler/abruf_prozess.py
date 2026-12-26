"""
One fetch for one user, run in its own process.

Playwright cannot run inside the API's asyncio loop, so both the button in the
interface (api.abruf) and the nightly run (auto_scrape_scheduler) start this
function as a child process. Progress flows back through the scrape_runs table.
"""
from core.errors import DFBCredentialsInvalidError
from db.database import dfb_login_abgelehnt
from db.scrape_runs import update_run
from main import scrape_matches
from utils.logger import setup_logger


def fuehre_abruf_aus(user_id: int, run_id: int, dfb_username: str, dfb_password: str) -> None:
    """Fetches the assignments and always leaves the run finished - as completed or failed."""
    # Set up here and not at import time: the child process starts without handlers
    logger = setup_logger("abruf")

    def fortschritt(current, total, step):
        update_run(run_id, status="scraping", step=step, current=current, total=total)

    try:
        logger.info(f"[User {user_id}] Starte Abruf")
        update_run(run_id, status="scraping", step="Abruf gestartet...")

        anzahl = len(scrape_matches(
            username=dfb_username,
            password=dfb_password,
            user_id=user_id,
            progress_callback=fortschritt,
        ))
        update_run(
            run_id,
            status="completed",
            step="Fertig!" if anzahl else "Keine Spiele gefunden",
            current=anzahl,
            total=anzahl,
            matches_found=anzahl,
            finished=True,
        )
        logger.info(f"[User {user_id}] Abruf abgeschlossen: {anzahl} Spiele")

    except DFBCredentialsInvalidError as e:
        # A code of its own: on this one the frontend sends the user to the settings
        logger.error(f"[User {user_id}] DFB-Login fehlgeschlagen: {e.message}")
        update_run(
            run_id,
            status="failed",
            step="Fehler",
            error_code="DFB_CREDENTIALS_INVALID",
            error_message="Die DFBnet-Zugangsdaten sind ungültig. Bitte prüfe Benutzername "
                          "und Passwort in den Einstellungen.",
            finished=True,
        )
        # Only after the run: if this write fails, the run should still show up as failed
        dfb_login_abgelehnt(user_id)

    except Exception as e:
        logger.error(f"[User {user_id}] Fehler beim Abruf: {e}", exc_info=True)
        update_run(
            run_id,
            status="failed",
            step="Fehler",
            error_code="GENERATION_ERROR",
            error_message="Beim Abrufen der Spiele ist ein Fehler aufgetreten.",
            finished=True,
        )
