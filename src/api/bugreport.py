"""
The error report form.
"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from api.auth import get_current_user
from core.errors import ValidationError
from utils.mailer import empfaenger, ist_konfiguriert, sende_bug_report

router = APIRouter()


@router.get("/api/bugreport/status")
def get_bug_report_status(current_user: dict = Depends(get_current_user)):
    """
    Whether mail can be sent from this server at all.

    The form asks beforehand: without an outbox it should not even
    invite submission, but say what is missing.
    """
    return {"verfuegbar": ist_konfiguriert(), "empfaenger": empfaenger()}


class BugReportRequest(BaseModel):
    """An error report from the tab of the same name."""
    titel: str
    beschreibung: str
    bereich: str = ""
    schritte: str = ""


@router.post("/api/bugreport")
def post_bug_report(
    request: BugReportRequest,
    current_user: dict = Depends(get_current_user),
):
    """
    Sends an error report to the stored address.

    The sender is the logged-in user - their address is taken from the database
    and not from the form, otherwise this form could be used
    to write in someone else's name.
    """
    titel = request.titel.strip()
    beschreibung = request.beschreibung.strip()

    if not titel or not beschreibung:
        raise ValidationError("Titel und Beschreibung dürfen nicht leer sein")

    sende_bug_report(
        titel=titel,
        beschreibung=beschreibung,
        bereich=request.bereich.strip(),
        schritte=request.schritte.strip(),
        absender=current_user["email"],
    )

    return {"status": "gesendet"}
