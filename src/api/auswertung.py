"""
What DFBnet knows about the user beyond the next matches: seasons, match
reports, observations, statistics and the league tables.
"""
from typing import Optional

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse

from api.auth import get_current_user
from api.dokumente import content_disposition
from api.spiele import KACHELN
from core.errors import NotFoundError
from db.beobachtungen import get_beobachtungen
from db.database import log_spielbericht
from db.ligen import alle_staffeln, bestand, tabelle
from db.season import get_saison, get_saisons
from db.spielberichte import Zuordnung, get_bericht, get_dokument, get_index, kurzinfo
from db.stammdaten import get_stammdaten
from utils.logger import setup_logger
from utils.spielstaetten import besuchte_spielstaetten
from utils.statistik import statistik

logger = setup_logger("api")

router = APIRouter()


@router.get("/api/statistik")
def get_statistik(saison: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """
    Expenses and travel costs of the user's own past matches of a season.

    Estimated travel costs need the address search and the route planner. Whatever
    could not be looked up within a few seconds is reported as "offen" (open) -
    the frontend then asks again and gets the rest.
    """
    return statistik(current_user['id'], saison)


@router.get("/api/spielstaetten")
def get_spielstaetten(current_user: dict = Depends(get_current_user)):
    """
    The venues where the user has already been on duty, for the map in the
    Saison tab. Like the statistics: whatever could not be looked up quickly is in
    "offen" (open), and the frontend asks again.
    """
    daten = besuchte_spielstaetten(current_user['id'])
    return {**daten, "kacheln": KACHELN}


@router.get("/api/stammdaten")
def get_own_stammdaten(current_user: dict = Depends(get_current_user)):
    """
    The logged-in user's own master data (Stammdaten) from DFBnet.

    Before the first fetch this deliberately returns 200 with null and not a 404 or
    401: the interceptor in the frontend throws the user hard onto
    the login page on every 401, and "nothing fetched yet" is an empty state, not an
    error.

    A scoping check like eigenes_spiel is not needed - the table's key
    IS the user_id.
    """
    return get_stammdaten(current_user['id'])


@router.get("/api/saison")
def get_own_saisons(current_user: dict = Depends(get_current_user)):
    """
    The seasons for which refereed matches are stored - newest first.

    An empty list before the first fetch, not an error: the tab then shows
    its empty state.
    """
    return get_saisons(current_user['id'])


@router.get("/api/saison/{saison:path}")
def get_own_saison(saison: str, current_user: dict = Depends(get_current_user)):
    """
    One season with all refereed matches, assignment balance and courses (Lehrgaenge).

    The path parameter is declared as :path because season names at DFBnet
    contain a slash ("26/27"). Without that the route would end after
    the 26 and the rest would be a path segment of its own.
    """
    daten = get_saison(current_user['id'], saison)

    if not daten:
        raise NotFoundError(f"Zur Saison {saison} ist nichts gespeichert")

    zuordnung = Zuordnung(get_index(current_user['id']))
    for spiel in daten['spiele']:
        spiel['spielbericht'] = kurzinfo(zuordnung.finde(
            spiel['datum'], spiel['heim'], spiel['gast'], spiel.get('uhrzeit') or ''
        ))

    return daten


# Allowed values for the log. Whatever else the frontend sends becomes "direkt" -
# no free text from outside goes into the table.
_BERICHT_QUELLEN = {"saison", "spesen"}
_DOKUMENT_AKTIONEN = {"oeffnen": "dokument_oeffnen", "laden": "dokument_laden"}


def _protokolliere(user_id: int, bericht_id: int, aktion: str, quelle: str = "direkt",
                      dokument_id: Optional[int] = None) -> None:
    """An error in the log must not prevent the report - just log it."""
    try:
        log_spielbericht(user_id, bericht_id, aktion, quelle, dokument_id)
    except Exception as e:
        logger.warning(f"Spielbericht-Log nicht geschrieben: {e}")


@router.get("/api/spielberichte/{bericht_id}")
def get_own_spielbericht(
    bericht_id: int,
    quelle: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
):
    """
    A match report (Spielbericht) with match progression, line-ups, crew costs and the
    list of attached documents.

    Scoped via the user_id in the query - someone else's report is
    simply "not found".
    """
    bericht = get_bericht(current_user['id'], bericht_id)

    if not bericht:
        raise NotFoundError("Spielbericht nicht gefunden")

    _protokolliere(current_user['id'], bericht_id, "ansehen",
                      quelle if quelle in _BERICHT_QUELLEN else "direkt")
    return bericht


@router.get("/api/spielberichte/{bericht_id}/dokumente/{dokument_id}")
def download_spielbericht_dokument(
    bericht_id: int,
    dokument_id: int,
    aktion: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
):
    """A document attached to the match report (special report, expense document, ...)."""
    dokument = get_dokument(current_user['id'], bericht_id, dokument_id)

    if not dokument or not dokument['absolut'].is_file():
        raise NotFoundError("Dokument nicht gefunden")

    _protokolliere(current_user['id'], bericht_id,
                      _DOKUMENT_AKTIONEN.get(aktion or "", "dokument_laden"), "bericht", dokument_id)

    dateiname = dokument['dateiname']
    media_type = "application/pdf" if dateiname.lower().endswith(".pdf") else "application/octet-stream"

    return FileResponse(
        str(dokument['absolut']),
        media_type=media_type,
        headers=content_disposition(dateiname),
    )


@router.get("/api/beobachtungen")
def get_own_beobachtungen(current_user: dict = Depends(get_current_user)):
    """
    The user's own observations (Beobachtungen) from Schiri-Beobachtung and Schiri-Portal.

    The frontend computes the averages: it needs the individual grades anyway
    for the expandable list, and per season it is a handful of rows.

    schiedsrichter_seit (referee since) is included because the tab shows the men's (Herren) seasons from
    this date on - including those without a single observation.
    """
    stammdaten = get_stammdaten(current_user['id']) or {}
    daten = get_beobachtungen(current_user['id'])
    daten["schiedsrichter_seit"] = stammdaten.get("schiedsrichter_seit") or None
    return daten


@router.get("/api/ligen")
def get_ligen(current_user: dict = Depends(get_current_user)):
    """
    The reconciled league tables, highest Spielklasse (league level) first.

    The same data from which the expenses of cup and friendly matches
    are derived - anyone who wants to trace a rate sees the basis here.
    Not separated by user: a league table is the same for everyone.
    """
    staffeln = alle_staffeln()

    return {
        "bestand": bestand(),
        "staffeln": [{**staffel, "tabelle": tabelle(staffel["staffel_id"])} for staffel in staffeln],
    }
