"""Plazo de conservacion de los datos de los asistentes (ADR-19): 24 horas como maximo.

La ley pide conservar los datos personales solo mientras sirvan a su fin y despues suprimirlos (art. 3,
letra c, de la Ley 19.628 en el texto de la Ley 21.719; ver docs/ley-21719.md, seccion 6). El fin de
estos datos es controlar el ingreso a un evento, asi que se borran al dia siguiente:

- el historial de accesos (RUT, puerta, decision, hora), los nonces de QR usados y verificados, las
  sincronizaciones sin conexion y la evidencia de consentimiento biometrico, a las 24 h de creados;
- las entradas nominativas (nombre y RUT), a las 24 h del inicio de su evento, o de su creacion si el
  evento no tiene fecha. Antes de esa hora la entrada hace falta para dejar entrar a la persona.

No se borran las cuentas del personal, las prohibiciones de ingreso (su fin es justamente durar entre
eventos) ni los eventos y puertas, que no tienen datos personales. El padron del Registro Civil
simulado tampoco: es del emisor, no del recinto.
"""

import asyncio
import logging
from datetime import datetime, timedelta

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from .audit import audit
from .config import settings
from .models import AccessLog, BiometricConsent, Event, OfflineSync, QRCheck, QRUse, Ticket, utcnow

log = logging.getLogger("retention")


def purge_expired(db: Session, now: datetime | None = None) -> dict[str, int]:
    """Borra lo que supero el plazo y devuelve cuantas filas borro de cada tabla."""
    limit = (now or utcnow()) - timedelta(hours=settings.data_retention_hours)
    counts: dict[str, int] = {}

    expired_events = select(Event.id).where(Event.starts_at.is_not(None), Event.starts_at < limit)
    undated_events = select(Event.id).where(Event.starts_at.is_(None))
    ticket_ids = [
        tid
        for (tid,) in db.query(Ticket.id).filter(
            or_(
                Ticket.event_id.in_(expired_events),
                and_(Ticket.event_id.in_(undated_events), Ticket.created_at < limit),
            )
        )
    ]
    if ticket_ids:
        # SQLite no aplica las claves foraneas: se hace a mano lo que haria ON DELETE.
        db.query(QRUse).filter(QRUse.ticket_id.in_(ticket_ids)).delete(synchronize_session=False)
        db.query(QRCheck).filter(QRCheck.ticket_id.in_(ticket_ids)).delete(synchronize_session=False)
        db.query(AccessLog).filter(AccessLog.ticket_id.in_(ticket_ids)).update(
            {AccessLog.ticket_id: None}, synchronize_session=False
        )
        counts["tickets"] = db.query(Ticket).filter(Ticket.id.in_(ticket_ids)).delete(synchronize_session=False)

    for name, model, column in (
        ("access_logs", AccessLog, AccessLog.created_at),
        ("qr_uses", QRUse, QRUse.used_at),
        ("qr_checks", QRCheck, QRCheck.checked_at),
        ("offline_syncs", OfflineSync, OfflineSync.synced_at),
        ("biometric_consents", BiometricConsent, BiometricConsent.recorded_at),
    ):
        counts[name] = db.query(model).filter(column < limit).delete(synchronize_session=False)
    db.commit()
    return {k: v for k, v in counts.items() if v}


def _sweep_once() -> None:
    from .database import SessionLocal

    db = SessionLocal()
    try:
        counts = purge_expired(db)
        if counts:
            audit("retention_purge", **counts)
    except Exception:  # el barrido no debe botar el servidor; se reintenta en la siguiente vuelta
        db.rollback()
        log.exception("fallo el borrado por plazo de conservacion")
    finally:
        db.close()


async def retention_loop() -> None:
    """Barre al arrancar y luego cada settings.retention_sweep_seconds."""
    while True:
        await asyncio.to_thread(_sweep_once)
        await asyncio.sleep(settings.retention_sweep_seconds)
