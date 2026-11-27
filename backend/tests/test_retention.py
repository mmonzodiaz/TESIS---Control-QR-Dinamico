"""Plazo de conservacion (ADR-19): nada de un asistente sobrevive mas de 24 h."""

import secrets
from datetime import timedelta

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.database import SessionLocal
from app.models import AccessLog, BannedPerson, BiometricConsent, Event, OfflineSync, QRCheck, QRUse, Ticket, utcnow
from app.retention import purge_expired


def _nonce() -> str:
    return secrets.token_hex(16)


def _rut() -> str:
    return f"9{secrets.randbelow(10**7):07d}K"


def test_borra_lo_vencido_y_conserva_lo_reciente():
    now = utcnow()
    viejo, reciente = now - timedelta(hours=25), now - timedelta(hours=1)
    db = SessionLocal()
    try:
        pasado = Event(name="Evento de ayer", starts_at=viejo)
        hoy = Event(name="Evento de hoy", starts_at=reciente)
        sin_fecha = Event(name="Evento sin fecha")
        db.add_all([pasado, hoy, sin_fecha])
        db.flush()
        t_pasado = Ticket(event_id=pasado.id, holder_name="A", document_id=_rut(), created_at=viejo)
        t_hoy = Ticket(event_id=hoy.id, holder_name="B", document_id=_rut(), created_at=viejo)
        t_sin_viejo = Ticket(event_id=sin_fecha.id, holder_name="C", document_id=_rut(), created_at=viejo)
        t_sin_nuevo = Ticket(event_id=sin_fecha.id, holder_name="D", document_id=_rut(), created_at=reciente)
        db.add_all([t_pasado, t_hoy, t_sin_viejo, t_sin_nuevo])
        db.flush()
        n_viejo, n_reciente, n_del_pasado = _nonce(), _nonce(), _nonce()
        ban_rut = _rut()
        db.add_all([
            QRUse(nonce=n_viejo, ticket_id=t_hoy.id, used_at=viejo),
            QRUse(nonce=n_reciente, ticket_id=t_hoy.id, used_at=reciente),
            QRUse(nonce=n_del_pasado, ticket_id=t_pasado.id, used_at=reciente),
            QRCheck(nonce=n_viejo, ticket_id=t_hoy.id, checked_at=viejo),
            OfflineSync(nonce=n_viejo, synced_at=viejo),
            OfflineSync(nonce=n_reciente, synced_at=reciente),
            BiometricConsent(nonce=n_viejo, recorded_at=viejo),
            BiometricConsent(nonce=n_reciente, recorded_at=reciente),
            AccessLog(token_id=n_viejo, document_id=t_hoy.document_id, granted=True, reason="ok", created_at=viejo),
            AccessLog(token_id=n_reciente, ticket_id=t_pasado.id, document_id=t_pasado.document_id,
                      granted=True, reason="ok", created_at=reciente),
            BannedPerson(document_id=ban_rut, reason="prueba"),
        ])
        db.commit()
        ids = {"pasado": t_pasado.id, "hoy": t_hoy.id, "sin_viejo": t_sin_viejo.id, "sin_nuevo": t_sin_nuevo.id}

        purge_expired(db, now)
        db.expire_all()

        quedan = {k for k, v in ids.items() if db.get(Ticket, v) is not None}
        assert quedan == {"hoy", "sin_nuevo"}
        assert db.get(QRUse, n_viejo) is None and db.get(QRUse, n_reciente) is not None
        assert db.get(QRUse, n_del_pasado) is None  # su entrada se borro
        assert db.get(QRCheck, n_viejo) is None
        assert db.get(OfflineSync, n_viejo) is None and db.get(OfflineSync, n_reciente) is not None
        assert db.get(BiometricConsent, n_viejo) is None and db.get(BiometricConsent, n_reciente) is not None
        assert db.query(AccessLog).filter(AccessLog.token_id == n_viejo).count() == 0
        reciente_log = db.query(AccessLog).filter(AccessLog.token_id == n_reciente).one()
        assert reciente_log.ticket_id is None  # sin puntero a la entrada borrada
        # Las prohibiciones duran entre eventos, y los eventos no tienen datos personales.
        assert db.query(BannedPerson).filter(BannedPerson.document_id == ban_rut).count() == 1
        assert db.get(Event, pasado.id) is not None
    finally:
        db.close()


def test_el_plazo_no_puede_pasar_de_24_horas_ni_quedar_bajo_el_sello_de_contingencia():
    with pytest.raises(ValidationError):
        Settings(data_retention_hours=48)
    with pytest.raises(ValidationError):
        Settings(data_retention_hours=6)  # el sello de contingencia dura 12 h
