"""Edge-case tests with a fake AI (no key or internet needed). Run: python test_app.py"""
import io
import tempfile
from pathlib import Path

import ai
import app as server
from db import SqliteStore

server.store = SqliteStore(Path(tempfile.mkdtemp()) / "test.db")
client = server.app.test_client()
TEXT = "Met Sharma and also Kumar Traders today"


def process(name="a.wav", data=b"0" * 5000, ref="2026-12-22"):
    return client.post("/api/process", data={"reference_date": ref, "audio": (io.BytesIO(data), name)})


def fail(*_):
    raise ai.AIError("Could not reach the AI service.")


assert process(data=b"").status_code == 400, "blank file"
assert process(name="notes.txt").status_code == 400, "wrong file type"
assert process(ref="abc").status_code == 400, "bad reference date"

ai.transcribe = fail
assert process().status_code == 502, "AI down"

ai.transcribe = lambda *_: TEXT
ai.extract_visits = fail
r = process()
assert r.status_code == 502 and r.json["transcript"] == TEXT, "transcript kept for retry"

ai.extract_visits = lambda _: []
assert process().status_code == 422, "no client found"

ai.extract_visits = lambda _: [{"client_name": "Sharma"}, {"client_name": "Kumar Traders"}]
entries = process().json["entries"]
assert [e["match_status"] for e in entries] == ["ambiguous", "new"], "two clients, two entries"
assert entries[0]["follow_up_date"] == "", "no date means blank"

url = "/api/entries/" + entries[0]["id"]
assert client.put(url, json={"follow_up_date": "31-31"}).status_code == 400, "bad date"
assert client.put(url, json={"client_id": "CL002"}).json["entry"]["client_name"] == "Sharma Traders"
assert len(client.get("/api/entries").json["entries"]) == 2, "saved"
client.delete(url)
assert len(client.get("/api/entries").json["entries"]) == 1, "deleted"
print("All app checks passed")
