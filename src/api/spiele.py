"""
The user's matches: list, travel costs, map and kilometre suggestions.
"""
import os
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from api.auth import get_current_user
from core.errors import NotFoundError
from db.matches import get_match, get_matches_for_user, set_official_expenses
from db.spielberichte import Zuordnung, get_index, kurzinfo
from db.stammdaten import get_stammdaten
from generator.spesen_calculator import (
    FREUNDSCHAFTSSPIEL,
    POKALSPIEL,
    PUNKTSPIEL,
    calculate_spesen,
    format_spesen,
    wettbewerbsart,
)
from utils.eigene_spiele import eigene_person, wohnadresse
from utils.fahrten import vorschlaege_fuer_spiel
from utils.geocoder import GeocoderNichtErreichbar, geocode
from utils.match_utils import generate_filename_from_match

router = APIRouter()


def eigenes_spiel(match_id: int, user_id: int) -> dict:
    """Loads a match and makes sure it belongs to the user."""
    match = get_match(match_id)

    if not match:
        raise NotFoundError("Spiel nicht gefunden")

    # Treat it like a missing match: a 403 would reveal that the ID exists.
    # Match reports do the same.
    if match['user_id'] != user_id:
        raise NotFoundError("Spiel nicht gefunden")

    return match


def _mit_spesen(match: dict) -> dict:
    """
    Adds computed expense information to a match.

    Computes referee (SR) and assistant referee (SRA) expenses based on the Spielklasse (league level)
    and team type and adds them to the match as a _spesen object.

    Args:
            match: Match dictionary with spiel_info and schiedsrichter

    Returns:
            Match with the added _spesen object
    """
    spiel_info = match.get('spiel_info', {})
    schiedsrichter = match.get('schiedsrichter', [])

    spielklasse = spiel_info.get('spielklasse', '')
    mannschaftsart = spiel_info.get('mannschaftsart', '')
    art = wettbewerbsart(spielklasse)

    # If the match comes from the database, the rates were frozen there at the
    # first scrape. The display must show the same as the document generated
    # later - otherwise the card deviates from the settlement as soon as the
    # expense regulations change.
    if 'sr_spesen' in match or 'sra_spesen' in match:
        sr_spesen, sra_spesen = match.get('sr_spesen'), match.get('sra_spesen')
    else:
        sr_spesen, sra_spesen = calculate_spesen(
            spielklasse, mannschaftsart, spiel_info.get('staffel', ''),
            spiel_info.get('heim_team', ''), spiel_info.get('gast_team', '')
        )

    spesen_info = {
        'sr': sr_spesen,
        'sra': sra_spesen,
        'sr_formatted': format_spesen(sr_spesen),
        'sra_formatted': format_spesen(sra_spesen),
        'is_punktspiel': art == PUNKTSPIEL,
        'sra_count': sum(1 for sr in schiedsrichter if sr.get('rolle', '').startswith('SRA')),
        'hinweis': None,
    }

    # Without a rate a reason belongs with it, otherwise the referee faces an
    # empty field and does not know whether the application overlooked something
    # or whether there is nothing to calculate here.
    if sr_spesen is None:
        if art == POKALSPIEL:
            spesen_info['hinweis'] = (
                'Pokalspiel: der Satz richtet sich nach der höchstklassigen beteiligten '
                'Mannschaft (§2 Abs. 3) und lässt sich aus der Ansetzung nicht ableiten'
            )
        elif art == FREUNDSCHAFTSSPIEL:
            spesen_info['hinweis'] = (
                'Freundschaftsspiel: der Satz richtet sich nach der aktuellen Spielklasse '
                'des Gastgebers (§2 Abs. 4) und lässt sich aus der Ansetzung nicht ableiten'
            )
        else:
            spesen_info['hinweis'] = (
                'Spesen konnten nicht automatisch ermittelt werden '
                '(überregionales Spiel oder unbekannte Spielklasse)'
            )

    match['_spesen'] = spesen_info
    return match


@router.get("/api/matches")
def get_all_user_matches(current_user: dict = Depends(get_current_user)):
    """
    All matches of the user, straight from the database.

    It used to read all of the user's session folders on every call
    and deduplicate the matches by (home, away, date) - with
    almost 3000 folders the most expensive endpoint of the application. The
    deduplication now already happens during scraping via the match_key.
    """
    matches = get_matches_for_user(current_user['id'])
    zuordnung = Zuordnung(get_index(current_user['id']))
    eigener_name = (get_stammdaten(current_user['id']) or {}).get('name_vorname') or ""

    for match in matches:
        _aufbereitet(match)
        # None if it cannot be told which person in the crew the user is
        match['_eigene_rolle'] = (eigene_person(match, eigener_name) or {}).get('rolle')
        info = match.get('spiel_info') or {}
        # A withdrawn match was not refereed - it has no report
        match['_spielbericht'] = None if match.get('missing_since') else kurzinfo(zuordnung.finde(
            match.get('datum') or '', info.get('heim_team') or '', info.get('gast_team') or '',
            info.get('anpfiff') or '',
        ))

    return matches


def _aufbereitet(match: dict) -> dict:
    """Adds the fields the frontend expects to a match."""
    match['_id'] = match['id']
    match['_datum'] = match['datum']
    match['_filename'] = generate_filename_from_match(match)
    match['_expenses'] = match.get('expenses')
    match['_missing_since'] = match.get('missing_since')
    _mit_spesen(match)
    return match


class MatchExpensesRequest(BaseModel):
    """Travel costs and public transport (OeVM) of a match"""
    match_id: int
    sr_km: Optional[float] = None
    sr_oevm: Optional[float] = None
    sra1_km: Optional[float] = None
    sra1_oevm: Optional[float] = None
    sra2_km: Optional[float] = None
    sra2_oevm: Optional[float] = None


@router.post("/api/matches/expenses")
def save_match_expenses(
        request: MatchExpensesRequest,
        current_user: dict = Depends(get_current_user)
):
    """
    Stores travel costs (km) and public transport (OeVM) for a match.

    It used to rewrite the document immediately here - synchronously in the
    async handler, including the LibreOffice call. That is gone: documents
    are only created on download and then pick up the value automatically.
    """
    user_id = current_user['id']
    match = eigenes_spiel(request.match_id, user_id)

    # Only touch the fields the client actually sent. If missing fields were
    # filled in as None from the Pydantic defaults, a partial update would also
    # wipe the values of the other roles. A field explicitly sent as
    # null, however, still clears the entry.
    expense_keys = ['sr_km', 'sr_oevm', 'sra1_km', 'sra1_oevm', 'sra2_km', 'sra2_oevm']
    expenses = {}
    for key in expense_keys:
        if key not in request.model_fields_set:
            continue
        value = getattr(request, key)
        # Written this way round so that NaN, which JSON clients can send, is
        # rejected as well: it fails every comparison.
        if value is not None and not 0 <= value <= 99999:
            raise HTTPException(status_code=400, detail=f"Ungueltiger Wert fuer {key}")
        expenses[key] = value

    set_official_expenses(match['id'], expenses)
    aktualisiert = _aufbereitet(get_match(match['id']))

    return {
        "success": True,
        "filename": aktualisiert['_filename'],
        "expenses": aktualisiert['_expenses'],
        "spesen": aktualisiert['_spesen'],
    }


# ===== Map: addresses of the assigned officials and the venue =====

# Tile source of the map. The default is the standard style of
# OpenStreetMap; anyone serving their own tiles sets both to match. The
# value goes to the browser, not to the server - the map loads the
# tiles itself.
KACHELN = {
    "url": os.getenv(
        "MAP_TILE_URL",
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    ),
    "attribution": os.getenv(
        "MAP_TILE_ATTRIBUTION",
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
    ),
}


def _geo_eintraege(match: dict) -> List[dict]:
    """The addresses of a match in the order in which they should go on the map."""
    eintraege = []

    spielstaette = match.get("spielstaette") or {}
    if spielstaette.get("adresse"):
        eintraege.append({
            "typ": "spielstaette",
            "rolle": "Spielort",
            "name": spielstaette.get("name") or "Spielstätte",
            "adresse": spielstaette["adresse"],
            "ort": None,
        })

    for person in match.get("schiedsrichter") or []:
        # Only occupied roles with a usable address. A bare
        # street without a town would be ambiguous across all of Germany.
        adresse, ort = wohnadresse(person)
        if not person.get("name") or not ort:
            continue

        eintraege.append({
            "typ": "person",
            "rolle": person.get("rolle") or "Unparteiischer",
            "name": person["name"],
            "adresse": adresse,
            "ort": ort,
        })

    return eintraege


def _build_geo(match: dict) -> dict:
    """
    Resolves the addresses of a match to coordinates.

    Two people at the same address (family on the same crew is
    not unusual) would lie on top of each other as two pins and hide
    each other. They are therefore merged into one point that names both
    roles.
    """
    punkte: List[dict] = []
    ohne_treffer: List[dict] = []
    nach_koordinate: Dict[tuple, dict] = {}
    gestoert = False

    for eintrag in _geo_eintraege(match):
        try:
            treffer = geocode(eintrag["adresse"], eintrag["ort"])
        except GeocoderNichtErreichbar:
            gestoert = True
            treffer = None

        if not treffer:
            ohne_treffer.append({
                "rolle": eintrag["rolle"],
                "name": eintrag["name"],
                "adresse": eintrag["adresse"],
            })
            continue

        # Round to about eleven metres: closer together, two pins cannot be
        # told apart at any sensible zoom.
        schluessel = (round(treffer["lat"], 4), round(treffer["lon"], 4))
        vorhanden = nach_koordinate.get(schluessel)

        if vorhanden:
            vorhanden["eintraege"].append({"rolle": eintrag["rolle"], "name": eintrag["name"]})
            continue

        punkt = {
            "typ": eintrag["typ"],
            "adresse": eintrag["adresse"],
            "lat": treffer["lat"],
            "lon": treffer["lon"],
            "genauigkeit": treffer["genauigkeit"],
            "eintraege": [{"rolle": eintrag["rolle"], "name": eintrag["name"]}],
        }
        nach_koordinate[schluessel] = punkt
        punkte.append(punkt)

    return {
        "punkte": punkte,
        "ohne_treffer": ohne_treffer,
        "gestoert": gestoert,
        "kacheln": KACHELN,
    }


@router.get("/api/matches/{match_id}/geo")
def get_match_geo(match_id: int, current_user: dict = Depends(get_current_user)):
    """
    The addresses of a match as coordinates for the map.

    The first call for a match asks the geocoder for up to four addresses, and it
    keeps a minimum gap between requests. From the second call on everything comes
    from the database.
    """
    match = eigenes_spiel(match_id, current_user['id'])
    return _build_geo(match)


@router.get("/api/matches/{match_id}/fahrten")
def get_match_fahrten(match_id: int, current_user: dict = Depends(get_current_user)):
    """
    Kilometre suggestions for a match: each person alone and as a
    carpool. Like the map, the first call queries the address search and the
    route planner, afterwards everything comes from the database.
    """
    match = eigenes_spiel(match_id, current_user['id'])
    return vorschlaege_fuer_spiel(match)
