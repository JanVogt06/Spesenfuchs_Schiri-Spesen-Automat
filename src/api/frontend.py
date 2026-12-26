"""
Serves the built frontend (Docker production). Its catch-all route swallows
everything, so this router has to be included last.
"""
import os
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

FRONTEND_DIR = Path(os.getenv("FRONTEND_DIR", "./frontend/dist"))

router = APIRouter()


@router.get("/appicon.png")
def serve_favicon():
    """Serve App Icon"""
    icon_path = FRONTEND_DIR / "appicon.png"
    if icon_path.exists():
        return FileResponse(str(icon_path), media_type="image/png")
    raise HTTPException(status_code=404, detail="Icon not found")


def _index() -> FileResponse:
    """
    index.html. It names the hashed assets of exactly this build: a browser that
    kept an old copy would ask for files that no longer exist after an update and
    stay white. So it may be stored, but has to be checked on every visit.
    """
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="Frontend not available")
    return FileResponse(str(index_path), headers={"Cache-Control": "no-cache"})


@router.get("/")
def root():
    """Serve frontend root"""
    return _index()


def _wurzel_datei(full_path: str) -> Optional[FileResponse]:
    """
    A file directly in FRONTEND_DIR, otherwise None. Subdirectories and
    paths leading out of the directory do not count.

    The request only selects a name from the list of existing files;
    the served path always comes from the directory itself. That way
    no '..' or encoded slash can build the path.
    """
    wurzeldateien = {
        eintrag.name: eintrag
        for eintrag in FRONTEND_DIR.iterdir()
        if eintrag.is_file() and not eintrag.is_symlink() and eintrag.name != "index.html"
    }
    kandidat = wurzeldateien.get(full_path)
    if kandidat is None:
        return None

    media_type = "application/manifest+json" if kandidat.suffix == ".webmanifest" else None
    headers = {}
    if kandidat.name in ("sw.js", "manifest.webmanifest"):
        # Without this Cloudflare or the browser holds on to an old worker,
        # and an update no longer reaches the installed app.
        headers["Cache-Control"] = "no-cache"
    return FileResponse(str(kandidat), media_type=media_type, headers=headers)


@router.get("/{full_path:path}")
def serve_frontend(full_path: str):
    """
    Catch-all route for the frontend (React Router).
    Serves index.html for all non-API routes.
    """
    # Skip API routes
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found")

    # If the frontend is not available, 404
    if not FRONTEND_DIR.exists():
        raise HTTPException(status_code=404, detail="Frontend not available")

    # Files from frontend/public land directly in the dist root directory.
    # Manifest and service worker must live there: the worker only controls
    # addresses below its own path.
    datei = _wurzel_datei(full_path)
    if datei is not None:
        return datei

    return _index()
