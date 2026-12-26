"""
FastAPI backend for Spesenfuchs: puts the routers together, startup and shutdown.
"""
import multiprocessing
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

src_path = Path(__file__).parent.parent
if str(src_path) not in sys.path:
    sys.path.insert(0, str(src_path))

# Load .env before importing modules that read secrets at import time
from core import config
from core.config import load_environment

load_environment()

from api import abruf, auswertung, bugreport, dokumente, frontend, spiele
from api.auth import router as auth_router
from core.errors import APIError, api_error_handler, generic_exception_handler
from db.database import init_database
from db.matches import count_distinct_matches
from db.scrape_runs import fail_stale_runs
from scheduler import get_scheduler
from utils.logger import setup_logger

logger = setup_logger("api")

# Important for multiprocessing on Windows
multiprocessing.freeze_support()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan context manager for startup/shutdown events.
    Replaces the deprecated @app.on_event decorators.
    """
    # === STARTUP ===
    init_database()
    logger.info("Datenbank initialisiert")

    # Finish runs that the last process could not complete (restart, crash),
    # otherwise the frontend keeps polling a dead run forever
    fail_stale_runs()

    # Start the scheduler
    scheduler = get_scheduler()
    scheduler.start()
    logger.info("Automatischer Session-Scheduler gestartet")

    yield  # app runs here

    # === SHUTDOWN ===
    scheduler = get_scheduler()
    scheduler.stop()
    logger.info("Scheduler gestoppt")


app = FastAPI(title="Spesenfuchs API", lifespan=lifespan)

# Register exception handlers
app.add_exception_handler(APIError, api_error_handler)
app.add_exception_handler(Exception, generic_exception_handler)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://spesen-generator.jan-vogt.dev",
        "http://localhost:5173",  # for local development
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if frontend.FRONTEND_DIR.exists():
    # Static assets (CSS, JS, images)
    app.mount("/assets", StaticFiles(directory=str(frontend.FRONTEND_DIR / "assets")), name="assets")
    logger.info(f"Frontend wird ausgeliefert von: {frontend.FRONTEND_DIR}")
else:
    logger.warning(f"Frontend-Verzeichnis nicht gefunden: {frontend.FRONTEND_DIR}")


@app.get("/api/health")
def health_check():
    """Health check endpoint"""
    return {
        "status": "online",
        "service": "Spesenfuchs API",
        "version": config.APP_VERSION,
        "matches": count_distinct_matches()
    }


@app.get("/api/stats/public")
def get_public_stats():
    """
    Public statistics for the landing page (no login required).

    Now counts distinct MATCHES, not files on disk.
    The old number was the count of all DOCX ever written - because of the
    nightly runs the same settlement was in there about 19 times. A match
    refereed by several officials from the user base also counts
    only once: the match_key is user-independent.
    """
    try:
        count = count_distinct_matches()
    except Exception as e:
        logger.error(f"Fehler beim Zaehlen der Spiele: {e}")
        count = 0
    return {"matches_total": count}


app.include_router(auth_router)
app.include_router(abruf.router)
app.include_router(spiele.router)
app.include_router(dokumente.router)
app.include_router(auswertung.router)
app.include_router(bugreport.router)
# Last: its catch-all route answers everything the others do not know
app.include_router(frontend.router)
