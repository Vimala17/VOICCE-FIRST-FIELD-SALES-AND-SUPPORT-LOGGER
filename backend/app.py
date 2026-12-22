"""Web routes. Run: python app.py  then open http://localhost:5000"""
import os
import secrets
from datetime import date, timedelta
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

from flask import Flask, jsonify, request, send_from_directory, session  # noqa: E402

import ai  # noqa: E402
import rules  # noqa: E402
from auth import make_auth  # noqa: E402
from db import make_store  # noqa: E402

DIST = Path(__file__).parent.parent / "frontend" / "dist"
app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024  # Groq free tier file limit
store = make_store()
app.config.update(
    # Without SECRET_KEY, users are signed out each time the server restarts
    SECRET_KEY=os.getenv("SECRET_KEY") or secrets.token_hex(32),
    PERMANENT_SESSION_LIFETIME=timedelta(days=7),
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=bool(os.getenv("RENDER")),  # https only when hosted
)
AUDIO_TYPES = {".mp3", ".wav", ".m4a", ".mp4", ".webm", ".ogg", ".flac", ".mpeg", ".mpga", ".opus"}


def error(message, code=400, **extra):
    return jsonify(error=message, **extra), code


app.register_blueprint(make_auth(lambda: store))


def my_entry(entry_id):
    """Returns the entry only if it belongs to the signed-in user."""
    entry = store.get(entry_id)
    return entry if entry and entry.get("user_id") == session["user_id"] else None


@app.before_request
def require_login():
    path = request.path
    if path.startswith("/api/") and not path.startswith("/api/auth/") and "user_id" not in session:
        return error("Please sign in again.", 401)


@app.errorhandler(413)
def too_big(_):
    return error("File is too large. Maximum is 25 MB.", 413)


@app.errorhandler(ai.AIError)
def ai_failed(e):
    return error(str(e), 502)


@app.get("/api/config")
def config():
    return jsonify(reference_date=os.getenv("REFERENCE_DATE", "2026-12-22"), clients=rules.CLIENTS)


@app.post("/api/process")
def process():
    try:
        ref = date.fromisoformat(request.form.get("reference_date", ""))
    except ValueError:
        return error("Reference date is not valid.")
    transcript = request.form.get("transcript", "").strip()  # used when retrying
    if not transcript:
        audio = request.files.get("audio")
        if not audio:
            return error("Please record or choose an audio file.")
        ext = os.path.splitext(audio.filename or "")[1].lower()
        if ext not in AUDIO_TYPES:
            return error("This is not a supported audio file. Use mp3, wav, m4a, ogg or webm.")
        data = audio.read()
        if len(data) < 2000:
            return error("The recording is empty or too short.")
        transcript = ai.transcribe("audio" + ext, data)
    try:
        visits = ai.extract_visits(transcript)
    except ai.AIError as e:
        # keep the transcript so the user does not have to record again
        return error(str(e), 502, transcript=transcript)
    if not visits:
        return error("No client visit found in this recording.", 422, transcript=transcript)
    entries = []
    for raw in visits:
        entry = rules.build_entry(raw, ref)
        entry["transcript"] = transcript
        entry["user_id"] = session["user_id"]
        entries.append(store.save(entry))
    return jsonify(entries=entries)


@app.get("/api/entries")
def list_entries():
    return jsonify(entries=[e for e in store.all() if e.get("user_id") == session["user_id"]])


@app.put("/api/entries/<entry_id>")
def update_entry(entry_id):
    entry = my_entry(entry_id)
    if not entry:
        return error("Entry not found.", 404)
    body = request.get_json(silent=True) or {}
    for key in ("client_id", "client_name", "visit_date", "summary", "next_action", "follow_up_date"):
        if key in body:
            entry[key] = str(body[key]).strip()
    for key in ("visit_date", "follow_up_date"):
        if entry[key]:
            try:
                date.fromisoformat(entry[key])
            except ValueError:
                return error("Date is not valid.")
    if body.get("mood") in rules.MOODS:
        entry["mood"] = body["mood"]
    if isinstance(body.get("concerns"), list):
        entry["concerns"] = [str(c).strip() for c in body["concerns"] if str(c).strip()]
    client = rules.BY_ID.get(entry["client_id"])
    if client:
        entry.update(client_name=client["company"], spoken_name=client["called_as"], match_status="matched")
    else:
        entry["spoken_name"] = entry["client_name"]
    entry["flags"] = [] if client else ["New or unmatched client. Please check the name."]
    entry["messages"] = {}  # old drafts may now be wrong
    entry.pop("translations", None)
    return jsonify(entry=store.save(entry))


@app.delete("/api/entries/<entry_id>")
def delete_entry(entry_id):
    if not my_entry(entry_id):
        return error("Entry not found.", 404)
    store.delete(entry_id)
    return jsonify(ok=True)


@app.post("/api/entries/<entry_id>/<kind>")
def generate(entry_id, kind):
    entry = my_entry(entry_id)
    lang = (request.get_json(silent=True) or {}).get("lang")
    if not entry or kind not in ("message", "translate") or lang not in ai.LANGUAGES:
        return error("Invalid request.", 404)
    key = "messages" if kind == "message" else "translations"
    cache = entry.setdefault(key, {})
    if lang not in cache:
        make = ai.follow_up_message if kind == "message" else ai.translate
        cache[lang] = make(entry, lang)
        store.save(entry)
    return jsonify(entry=entry)


@app.get("/")
@app.get("/<path:path>")
def frontend(path="index.html"):
    return send_from_directory(DIST, path)


if __name__ == "__main__":
    app.run(port=int(os.getenv("PORT", 5000)))