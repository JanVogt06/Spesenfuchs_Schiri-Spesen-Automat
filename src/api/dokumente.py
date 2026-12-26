"""
Download endpoints: documents are created anew on every request, no file is
ever written to disk.
"""
import asyncio
import os
import unicodedata
import zipfile
from datetime import datetime
from io import BytesIO
from pathlib import Path
from typing import Dict, List, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from pydantic import BaseModel

from api.auth import get_current_user
from api.spiele import eigenes_spiel
from core.errors import APIError
from db.database import log_download
from generator.docx_generator import SpesenGenerator
from generator.nofv_generator import NofvGenerator
from generator.spesen_calculator import ist_nofv_spiel
from utils.match_utils import generate_filename_from_match
from utils.pdf_converter import convert_docx_bytes_to_pdf

router = APIRouter()

VORLAGEN = Path(__file__).parent.parent / "data"

# The generators keep no state and need no output directory - they return bytes.
document_generator = SpesenGenerator(VORLAGEN / "Spesenabrechnung_Vorlage.docx")

# NOFV mandatory (Pflicht) matches have their own form: an Excel workbook with
# one receipt per referee, three pages as a PDF.
nofv_generator = NofvGenerator(VORLAGEN / "SR-Reisekostenabrechnung_NOFV.xlsx")

# Every PDF conversion starts its own LibreOffice process of 150-300 MB.
# Without a limit, a few concurrent downloads bring the container to a halt.
PDF_MAX_CONCURRENCY = int(os.getenv("PDF_MAX_CONCURRENCY", "2"))
_pdf_semaphore = asyncio.Semaphore(PDF_MAX_CONCURRENCY)

# Upper limit for a bulk ZIP. Plain DOCX costs ~25 ms per document,
# the PDF conversion dominates with a few seconds per call.
MAX_BULK_DOWNLOAD = int(os.getenv("MAX_BULK_DOWNLOAD", "50"))

DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

# "docx" is the historical name for "the editable file" - for
# NOFV matches this is an Excel workbook. Both names mean the same thing.
BEARBEITBARE_FORMATE = ("docx", "xlsx")


def _mime_fuer(filename: str) -> str:
    return XLSX_MIME if filename.endswith(".xlsx") else DOCX_MIME


def _pdf_name(filename: str) -> str:
    """Spesen_A_vs_B.docx / .xlsx -> Spesen_A_vs_B.pdf"""
    return str(Path(filename).with_suffix(".pdf"))


def content_disposition(filename: str) -> Dict[str, str]:
    """
    Builds the Content-Disposition header for a file name.

    Club names contain umlauts and special characters ("FSV Preußen"), but HTTP headers
    are limited to latin-1 - a raw UTF-8 name arrives garbled
    or makes the response fail while encoding. So an ASCII variant as the
    fallback plus filename* per RFC 5987, which every current browser
    prefers.
    """
    ascii_name = unicodedata.normalize("NFKD", filename).encode("ascii", "ignore").decode("ascii")
    ascii_name = ascii_name.replace('"', "") or "Spesenabrechnung"
    quoted = quote(filename, safe="")

    return {"Content-Disposition": f'attachment; filename="{ascii_name}"; filename*=UTF-8\'\'{quoted}'}


def _render_dokument(match: dict) -> tuple:
    """
    Renders a match to (file name, bytes) - DOCX for the TFV form,
    XLSX for the NOFV receipt. The file name extension tells which.
    """
    filename = generate_filename_from_match(match)

    if ist_nofv_spiel(match.get('spiel_info', {})):
        content = nofv_generator.render_workbook(match, expenses=match.get('expenses'))
    else:
        content = document_generator.render_document(match, expenses=match.get('expenses'))

    return filename, content


async def _render_pdfs(documents: List[tuple]) -> List[Optional[bytes]]:
    """
    Converts rendered DOCX/XLSX to PDF.

    Two things are essential here: the conversion runs in a thread,
    because it blocks for seconds and would otherwise halt the entire event loop,
    and it runs only with limited concurrency, because every call starts a
    separate LibreOffice process.
    """
    async with _pdf_semaphore:
        return await run_in_threadpool(convert_docx_bytes_to_pdf, documents)


@router.get("/api/matches/{match_id}/download/{file_format}")
async def download_match_document(
    match_id: int,
    file_format: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Generates the settlement of a match and delivers it - without
    a file ever being created on disk.
    """
    if file_format not in (*BEARBEITBARE_FORMATE, "pdf"):
        raise APIError(400, "INVALID_FORMAT", "Format muss docx, xlsx oder pdf sein")

    user_id = current_user['id']
    match = await run_in_threadpool(eigenes_spiel, match_id, user_id)

    filename, content = await run_in_threadpool(_render_dokument, match)

    if file_format in BEARBEITBARE_FORMATE:
        log_download(user_id, filename, Path(filename).suffix.lstrip("."), match_id=match_id)
        return Response(
            content=content,
            media_type=_mime_fuer(filename),
            headers=content_disposition(filename),
        )

    pdf_bytes = (await _render_pdfs([(filename, content)]))[0]

    if not pdf_bytes:
        raise APIError(503, "PDF_CONVERSION_FAILED",
                       "Die PDF-Erzeugung ist fehlgeschlagen. Bitte erneut versuchen "
                       "oder das bearbeitbare Dokument herunterladen.")

    pdf_filename = _pdf_name(filename)
    log_download(user_id, pdf_filename, "pdf", match_id=match_id)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers=content_disposition(pdf_filename),
    )


class BulkDownloadRequest(BaseModel):
    """Selection for the bulk download"""
    match_ids: List[int]
    file_format: str = "both"


@router.post("/api/matches/download")
async def download_matches_as_zip(
    request: BulkDownloadRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Packs the selected matches into a ZIP - in memory, without an intermediate
    file on disk. Replaces the old session ZIP download, which was always "everything
    from this run" and never contained PDFs.
    """
    if request.file_format not in ("docx", "pdf", "both"):
        raise APIError(400, "INVALID_FORMAT", "Format muss docx, pdf oder both sein")

    if not request.match_ids:
        raise APIError(400, "NO_SELECTION", "Es wurde kein Spiel ausgewählt")

    if len(request.match_ids) > MAX_BULK_DOWNLOAD:
        raise APIError(400, "TOO_MANY_MATCHES",
                       f"Bitte höchstens {MAX_BULK_DOWNLOAD} Spiele auf einmal auswählen")

    user_id = current_user['id']
    matches = await run_in_threadpool(
        lambda: [eigenes_spiel(match_id, user_id) for match_id in request.match_ids]
    )
    documents = await run_in_threadpool(lambda: [_render_dokument(m) for m in matches])

    pdfs: List[Optional[bytes]] = [None] * len(documents)
    if request.file_format in ("pdf", "both"):
        pdfs = await _render_pdfs(documents)

        # A PARTIAL failure is also an error. Missing PDFs used to be
        # skipped silently and the user got an HTTP 200 with an
        # incomplete archive without noticing.
        fehlend = sum(1 for pdf in pdfs if pdf is None)
        if fehlend:
            raise APIError(503, "PDF_CONVERSION_FAILED",
                           f"Für {fehlend} von {len(documents)} Spielen konnte keine PDF "
                           "erzeugt werden. Bitte erneut versuchen oder die bearbeitbaren "
                           "Dokumente herunterladen.")

    buffer = BytesIO()
    # Identical file names are possible (two tournaments on the same day), so
    # every entry gets a suffix if necessary - otherwise the archive would
    # contain two files of the same name.
    vergeben: Dict[str, int] = {}

    def eindeutig(name: str) -> str:
        if name not in vergeben:
            vergeben[name] = 1
            return name
        vergeben[name] += 1
        stamm, _, endung = name.rpartition(".")
        return f"{stamm} ({vergeben[name]}).{endung}"

    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for (filename, content), pdf_bytes in zip(documents, pdfs):
            basis = eindeutig(filename)

            if request.file_format in ("docx", "both"):
                archive.writestr(basis, content)

            if pdf_bytes:
                archive.writestr(_pdf_name(basis), pdf_bytes)

    zip_name = f"Spesen_{datetime.now().strftime('%Y-%m-%d')}.zip"

    for match, (filename, _) in zip(matches, documents):
        # As with the single download: whoever only fetches PDFs got the PDF
        name = _pdf_name(filename) if request.file_format == "pdf" else filename
        log_download(user_id, name, request.file_format, match_id=match['id'])

    return Response(
        content=buffer.getvalue(),
        media_type="application/zip",
        headers=content_disposition(zip_name),
    )
