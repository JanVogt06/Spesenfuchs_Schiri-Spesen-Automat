"""
Fetching from DFBnet: started by hand, polled by the frontend, and the
nightly run for everyone.
"""
import asyncio
import multiprocessing
import os
import threading

from fastapi import APIRouter, Depends

from api.auth import get_current_user
from core.encryption import decrypt_credential
from core.errors import APIError, CredentialsMissingError
from db.database import get_dfb_credentials
from db.scrape_runs import fail_stale_runs, get_latest_run, has_active_run, start_run
from scheduler import get_scheduler
from scheduler.abruf_prozess import fuehre_abruf_aus
from utils.logger import setup_logger

logger = setup_logger("api")

router = APIRouter()

# Running background tasks (see trigger_scheduler_now)
_hintergrund_tasks: set = set()

# The handlers run in the thread pool. Without the lock two simultaneous clicks
# could both find "no active run" and start two browsers with the same login.
_start_sperre = threading.Lock()


@router.post("/api/generate")
def generate_spesen(current_user: dict = Depends(get_current_user)):
    """
    Starts a new fetch of the assignments (Ansetzungen).

    No folder and no file is created any more - only a row in
    scrape_runs, which the frontend polls, and afterwards matches in the database.
    """
    user_id = current_user['id']
    logger.info(f"[User {user_id}] startet Abruf")

    dfb_creds = get_dfb_credentials(user_id)
    if not dfb_creds:
        raise CredentialsMissingError()

    dfb_username = decrypt_credential(dfb_creds['dfb_username_encrypted'])
    dfb_password = decrypt_credential(dfb_creds['dfb_password_encrypted'])

    # Clean up runs whose process has died beforehand - otherwise the
    # frontend poll stays stuck on the old run
    fail_stale_runs()

    # A second run for the same user would be a second Playwright process with
    # the same DFBnet login, and the poll would no longer know which run it is
    # showing. Double click or a collision with the nightly job.
    with _start_sperre:
        if has_active_run(user_id):
            raise APIError(409, "RUN_ALREADY_ACTIVE",
                           "Es läuft bereits ein Abruf. Bitte warte, bis er fertig ist.")

        run_id = start_run(user_id)

    # Credentials are passed directly as a parameter (not via ENV!)
    process = multiprocessing.Process(
        target=fuehre_abruf_aus,
        args=(user_id, run_id, dfb_username, dfb_password),
        daemon=True
    )
    process.start()

    return {
        "run_id": run_id,
        "status": "pending",
        "progress": {"current": 0, "total": 0, "step": "Starte..."},
    }


@router.get("/api/scrape/status")
def get_scrape_status(current_user: dict = Depends(get_current_user)):
    """
    Current state of the most recent scrape run. Replaces the poll on the
    session metadata.

    error_code still carries DFB_CREDENTIALS_INVALID so that the frontend
    can send the user to the settings as before.
    """
    # Clean up crashed runs so the poll does not stay on
    # "scraping" forever
    fail_stale_runs()

    run = get_latest_run(current_user['id'])
    if not run:
        return {"status": "idle", "progress": None}

    return {
        "run_id": run['id'],
        "status": run['status'],
        "matches_found": run['matches_found'],
        "started_at": run['started_at'],
        "finished_at": run['finished_at'],
        "progress": {
            "current": run['current_item'],
            "total": run['total_items'],
            "step": run['step'],
            "error_code": run['error_code'],
            "error_message": run['error_message'],
        },
    }


@router.post("/api/scheduler/trigger")
async def trigger_scheduler_now(current_user: dict = Depends(get_current_user)):
    """
    Starts the nightly fetch immediately (for test purposes).

    WARNING: affects ALL users - the run decrypts the DFBnet credentials
    of every account and logs in with them. This project has
    no roles, so the endpoint was open to every registered user.
    It is therefore disabled by default and must be enabled via the
    environment.
    """
    if os.getenv("ALLOW_SCHEDULER_TRIGGER", "").lower() not in ("1", "true", "yes"):
        raise APIError(403, "TRIGGER_DISABLED",
                       "Der manuelle Sammel-Abruf ist abgeschaltet. "
                       "Zum Freigeben ALLOW_SCHEDULER_TRIGGER=1 setzen.")

    logger.warning(f"Manueller Scheduler-Trigger durch User {current_user['id']}")

    scheduler = get_scheduler()
    task = asyncio.create_task(scheduler.scrape_all_users())
    # asyncio keeps only a weak reference - without this one the
    # garbage collector could clean up the run midway.
    _hintergrund_tasks.add(task)
    task.add_done_callback(_hintergrund_tasks.discard)

    return {
        "success": True,
        "message": "Automatischer Abruf wurde gestartet",
        "note": "Die Verarbeitung läuft im Hintergrund und kann einige Minuten dauern"
    }


@router.get("/api/scheduler/status")
def get_scheduler_status(current_user: dict = Depends(get_current_user)):
    """Status of the nightly fetch"""
    return get_scheduler().get_status()
