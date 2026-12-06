import asyncio
import json
import os
import re
import sqlite3
import smtplib
import uuid
from contextlib import contextmanager
from datetime import date, datetime, time, timedelta
from email.message import EmailMessage
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, EmailStr, Field


DB_PATH = Path(os.getenv("SCHEDULER_DB", "/data/scheduler.sqlite3"))
MUSIC_DIR = Path(os.getenv("MUSIC_DIR", "/data/music"))
BASE_URL = os.getenv("PUBLIC_BASE_URL", "https://teams.solucionesunifix.cl").rstrip("/")
INTERNAL_TO = os.getenv("SCHEDULE_INTERNAL_TO", "soporte@unifix.cl")
INTERNAL_CC = os.getenv("SCHEDULE_INTERNAL_CC", "daniel.jeldres@unifix.cl")
SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM", SMTP_USER or "soporte@unifix.cl")
SMTP_TLS = os.getenv("SMTP_TLS", "true").lower() in {"1", "true", "yes", "on"}

BUSINESS_DAYS = {0, 1, 2, 3, 4}
SLOTS = ["09:00", "10:00", "11:00", "12:00", "15:00", "16:00", "17:00"]
RUT_PATTERN = re.compile(r"^[0-9]{1,2}\.?[0-9]{3}\.?[0-9]{3}-?[0-9kK]$")
PHONE_PATTERN = re.compile(r"^[+0-9][0-9\s()+-]{7,20}$")
ROOM_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,100}$")
MAX_TRACK_BYTES = int(os.getenv("MAX_TRACK_BYTES", str(80 * 1024 * 1024)))


class BookingRequest(BaseModel):
    day: date
    slot: str
    full_name: str = Field(min_length=3, max_length=120)
    rut: str = Field(min_length=7, max_length=16)
    email: EmailStr
    phone: str = Field(min_length=8, max_length=24)
    topic: str = Field(min_length=5, max_length=1000)


class MusicControlRequest(BaseModel):
    room: str = Field(min_length=1, max_length=100)
    action: Literal["play", "pause", "stop", "next", "prev", "volume"]
    track_id: int | None = None
    volume: int | None = Field(default=None, ge=0, le=100)


@contextmanager
def db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    MUSIC_DIR.mkdir(parents=True, exist_ok=True)
    with db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS meetings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                day TEXT NOT NULL,
                slot TEXT NOT NULL,
                full_name TEXT NOT NULL,
                rut TEXT NOT NULL,
                email TEXT NOT NULL,
                phone TEXT NOT NULL,
                topic TEXT NOT NULL,
                room_name TEXT NOT NULL,
                meeting_url TEXT NOT NULL,
                mail_status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(day, slot)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS music_tracks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                room TEXT NOT NULL,
                original_name TEXT NOT NULL,
                stored_name TEXT NOT NULL,
                content_type TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_music_tracks_room ON music_tracks(room, id)")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS music_state (
                room TEXT PRIMARY KEY,
                track_id INTEGER,
                status TEXT NOT NULL,
                volume INTEGER NOT NULL,
                revision INTEGER NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )


def valid_day(day: date) -> bool:
    today = datetime.utcnow().date()
    return day >= today and day <= today + timedelta(days=45) and day.weekday() in BUSINESS_DAYS


def make_room_name(day: date, slot: str) -> str:
    return f"Agenda-XScale-{day.isoformat()}-{slot.replace(':', '')}"


def send_mail(to_addr: str, subject: str, body: str, cc: str | None = None) -> str:
    if not SMTP_HOST or not SMTP_USER or not SMTP_PASSWORD:
        return "not_configured"

    msg = EmailMessage()
    msg["From"] = SMTP_FROM
    msg["To"] = to_addr
    if cc:
        msg["Cc"] = cc
    msg["Subject"] = subject
    msg.set_content(body)

    recipients = [to_addr]
    if cc:
        recipients.extend([item.strip() for item in cc.split(",") if item.strip()])

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=12) as smtp:
            if SMTP_TLS:
                smtp.starttls()
            smtp.login(SMTP_USER, SMTP_PASSWORD)
            smtp.send_message(msg, to_addrs=recipients)
        return "sent"
    except Exception as exc:
        print(f"mail_error={type(exc).__name__}", flush=True)
        return "failed"


def validate_payload(payload: BookingRequest) -> None:
    if payload.slot not in SLOTS:
        raise HTTPException(status_code=400, detail="invalid_slot")
    if not valid_day(payload.day):
        raise HTTPException(status_code=400, detail="invalid_day")
    if not RUT_PATTERN.match(payload.rut.strip()):
        raise HTTPException(status_code=400, detail="invalid_rut")
    if not PHONE_PATTERN.match(payload.phone.strip()):
        raise HTTPException(status_code=400, detail="invalid_phone")


def clean_room(room: str) -> str:
    value = room.strip()
    if not ROOM_PATTERN.match(value):
        raise HTTPException(status_code=400, detail="invalid_room")
    return value


def now_utc() -> str:
    return datetime.utcnow().isoformat(timespec="seconds") + "Z"


def ensure_music_state(conn: sqlite3.Connection, room: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM music_state WHERE room = ?", (room,)).fetchone()
    if row:
        return row
    conn.execute(
        "INSERT INTO music_state(room, track_id, status, volume, revision, updated_at) VALUES (?, NULL, 'stopped', 20, 1, ?)",
        (room, now_utc()),
    )
    return conn.execute("SELECT * FROM music_state WHERE room = ?", (room,)).fetchone()


def music_state_payload(conn: sqlite3.Connection, room: str) -> dict:
    state = ensure_music_state(conn, room)
    track = None
    if state["track_id"]:
        track_row = conn.execute(
            "SELECT id, original_name, size_bytes FROM music_tracks WHERE id = ? AND room = ?",
            (state["track_id"], room),
        ).fetchone()
        if track_row:
            track = {
                "id": track_row["id"],
                "name": track_row["original_name"],
                "size_bytes": track_row["size_bytes"],
                "url": f"/scheduler-api/music/track/{track_row['id']}",
            }
    return {
        "room": room,
        "track_id": state["track_id"],
        "track": track,
        "status": state["status"],
        "volume": state["volume"],
        "revision": state["revision"],
        "updated_at": state["updated_at"],
    }


app = FastAPI(title="XScale Meeting Scheduler", version="1.0.0")


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/health")
def health() -> dict:
    return {"ok": True, "service": "xscale-scheduler"}


@app.get("/availability")
def availability(days: int = 14) -> dict:
    days = min(max(days, 1), 45)
    today = datetime.utcnow().date()
    end = today + timedelta(days=days - 1)
    with db() as conn:
        rows = conn.execute(
            "SELECT day, slot FROM meetings WHERE day BETWEEN ? AND ?",
            (today.isoformat(), end.isoformat()),
        ).fetchall()
    occupied = {(row["day"], row["slot"]) for row in rows}
    calendar = []
    for offset in range(days):
        current = today + timedelta(days=offset)
        if current.weekday() not in BUSINESS_DAYS:
            continue
        calendar.append(
            {
                "day": current.isoformat(),
                "slots": [
                    {"time": slot, "available": (current.isoformat(), slot) not in occupied}
                    for slot in SLOTS
                ],
            }
        )
    return {"days": calendar}


@app.post("/book", status_code=201)
def book(payload: BookingRequest, request: Request) -> dict:
    validate_payload(payload)
    room_name = make_room_name(payload.day, payload.slot)
    meeting_url = f"{BASE_URL}/{room_name}"
    now = datetime.utcnow().isoformat(timespec="seconds") + "Z"

    user_body = (
        f"Hola {payload.full_name},\\n\\n"
        f"Tu reunion fue agendada para el {payload.day.isoformat()} a las {payload.slot}.\\n"
        f"Enlace: {meeting_url}\\n\\n"
        "Si necesitas reprogramar, responde a este correo indicando el nuevo horario solicitado.\\n"
    )
    internal_body = (
        "Nueva reunion agendada desde XScale Teams.\\n\\n"
        f"Fecha: {payload.day.isoformat()} {payload.slot}\\n"
        f"Nombre: {payload.full_name}\\n"
        f"RUT: {payload.rut}\\n"
        f"Correo: {payload.email}\\n"
        f"Telefono: {payload.phone}\\n"
        f"Tema: {payload.topic}\\n"
        f"Enlace: {meeting_url}\\n"
        f"IP origen: {request.client.host if request.client else 'unknown'}\\n"
    )

    user_status = send_mail(str(payload.email), "Confirmacion de reunion XScale Teams", user_body)
    internal_status = send_mail(INTERNAL_TO, "Nueva reunion agendada XScale Teams", internal_body, cc=INTERNAL_CC)
    mail_status = "sent" if user_status == "sent" and internal_status == "sent" else f"user:{user_status};internal:{internal_status}"

    try:
        with db() as conn:
            conn.execute(
                """
                INSERT INTO meetings(day, slot, full_name, rut, email, phone, topic, room_name, meeting_url, mail_status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.day.isoformat(),
                    payload.slot,
                    payload.full_name.strip(),
                    payload.rut.strip(),
                    str(payload.email).strip().lower(),
                    payload.phone.strip(),
                    payload.topic.strip(),
                    room_name,
                    meeting_url,
                    mail_status,
                    now,
                ),
            )
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="slot_unavailable")

    return {"ok": True, "meeting_url": meeting_url, "mail_status": mail_status}


@app.get("/music/tracks")
def music_tracks(room: str) -> dict:
    room = clean_room(room)
    with db() as conn:
        rows = conn.execute(
            "SELECT id, original_name, size_bytes, created_at FROM music_tracks WHERE room = ? ORDER BY id",
            (room,),
        ).fetchall()
    return {
        "tracks": [
            {
                "id": row["id"],
                "name": row["original_name"],
                "size_bytes": row["size_bytes"],
                "created_at": row["created_at"],
                "url": f"/scheduler-api/music/track/{row['id']}",
            }
            for row in rows
        ]
    }


@app.post("/music/upload", status_code=201)
async def music_upload(room: str, files: list[UploadFile] = File(...)) -> dict:
    room = clean_room(room)
    if not files:
        raise HTTPException(status_code=400, detail="missing_files")

    created = []
    room_dir = MUSIC_DIR / room
    room_dir.mkdir(parents=True, exist_ok=True)

    with db() as conn:
      for item in files:
        original_name = Path(item.filename or "track.mp3").name[:180]
        if not original_name.lower().endswith(".mp3"):
            raise HTTPException(status_code=400, detail="only_mp3_allowed")
        content_type = item.content_type or "audio/mpeg"
        stored_name = f"{uuid.uuid4().hex}.mp3"
        destination = room_dir / stored_name
        total = 0
        with destination.open("wb") as handle:
            while True:
                chunk = await item.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > MAX_TRACK_BYTES:
                    handle.close()
                    destination.unlink(missing_ok=True)
                    raise HTTPException(status_code=413, detail="file_too_large")
                handle.write(chunk)
        cursor = conn.execute(
            """
            INSERT INTO music_tracks(room, original_name, stored_name, content_type, size_bytes, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (room, original_name, stored_name, content_type, total, now_utc()),
        )
        created.append({"id": cursor.lastrowid, "name": original_name, "size_bytes": total})
        ensure_music_state(conn, room)
    return {"ok": True, "tracks": created}


@app.get("/music/state")
def music_state(room: str) -> dict:
    room = clean_room(room)
    with db() as conn:
        return music_state_payload(conn, room)


@app.get("/music/events")
async def music_events(room: str):
    room = clean_room(room)

    async def event_stream():
        last_revision = None
        while True:
            with db() as conn:
                payload = music_state_payload(conn, room)
            if payload["revision"] != last_revision:
                last_revision = payload["revision"]
                yield f"data: {json.dumps(payload)}\n\n"
            await asyncio.sleep(2)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/music/control")
def music_control(payload: MusicControlRequest) -> dict:
    room = clean_room(payload.room)
    with db() as conn:
        state = ensure_music_state(conn, room)
        tracks = conn.execute("SELECT id FROM music_tracks WHERE room = ? ORDER BY id", (room,)).fetchall()
        track_ids = [row["id"] for row in tracks]
        track_id = state["track_id"]
        status = state["status"]
        volume = state["volume"]

        if payload.action == "volume":
            volume = 20 if payload.volume is None else payload.volume
        elif payload.action == "stop":
            status = "stopped"
        elif payload.action == "pause":
            status = "paused"
        elif payload.action == "play":
            if payload.track_id is not None:
                if payload.track_id not in track_ids:
                    raise HTTPException(status_code=404, detail="track_not_found")
                track_id = payload.track_id
            elif track_id is None and track_ids:
                track_id = track_ids[0]
            status = "playing" if track_id else "stopped"
        elif payload.action in {"next", "prev"}:
            if track_ids:
                if track_id not in track_ids:
                    track_id = track_ids[0]
                else:
                    idx = track_ids.index(track_id)
                    step = 1 if payload.action == "next" else -1
                    track_id = track_ids[(idx + step) % len(track_ids)]
                status = "playing"

        conn.execute(
            """
            UPDATE music_state
            SET track_id = ?, status = ?, volume = ?, revision = revision + 1, updated_at = ?
            WHERE room = ?
            """,
            (track_id, status, volume, now_utc(), room),
        )
        return {"ok": True, "state": music_state_payload(conn, room)}


@app.get("/music/track/{track_id}")
def music_track(track_id: int) -> FileResponse:
    with db() as conn:
        row = conn.execute(
            "SELECT room, stored_name, original_name FROM music_tracks WHERE id = ?",
            (track_id,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="track_not_found")
    path = MUSIC_DIR / row["room"] / row["stored_name"]
    if not path.exists():
        raise HTTPException(status_code=404, detail="track_missing")
    return FileResponse(path, media_type="audio/mpeg", filename=row["original_name"])
