"""Storage. Uses MongoDB when MONGODB_URI is set, otherwise a local SQLite file."""
import json
import os
import sqlite3
import time
import uuid
from pathlib import Path


class SqliteStore:
    def __init__(self, path):
        self.path = path
        self._run("CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, data TEXT)")
        self._run("CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, data TEXT)")

    def get_user(self, email):
        rows = self._run("SELECT data FROM users WHERE email = ?", (email,))
        return json.loads(rows[0][0]) if rows else None

    def add_user(self, user):
        self._run("INSERT INTO users VALUES (?, ?)", (user["email"], json.dumps(user)))

    def _run(self, sql, args=()):
        con = sqlite3.connect(self.path)
        try:
            with con:
                return con.execute(sql, args).fetchall()
        finally:
            con.close()

    def save(self, entry):
        entry.setdefault("id", uuid.uuid4().hex)
        entry.setdefault("created_at", time.time())
        self._run("REPLACE INTO entries VALUES (?, ?)", (entry["id"], json.dumps(entry)))
        return entry

    def get(self, entry_id):
        rows = self._run("SELECT data FROM entries WHERE id = ?", (entry_id,))
        return json.loads(rows[0][0]) if rows else None

    def all(self):
        items = [json.loads(r[0]) for r in self._run("SELECT data FROM entries")]
        return sorted(items, key=lambda e: e["created_at"], reverse=True)

    def delete(self, entry_id):
        self._run("DELETE FROM entries WHERE id = ?", (entry_id,))


class MongoStore:
    def __init__(self, uri):
        from pymongo import MongoClient
        database = MongoClient(uri).visit_logger
        self.col = database.entries
        self.users = database.users

    def get_user(self, email):
        return self.users.find_one({"email": email}, {"_id": 0})

    def add_user(self, user):
        self.users.insert_one(dict(user))

    def save(self, entry):
        entry.setdefault("id", uuid.uuid4().hex)
        entry.setdefault("created_at", time.time())
        self.col.replace_one({"id": entry["id"]}, dict(entry), upsert=True)
        return entry

    def get(self, entry_id):
        return self.col.find_one({"id": entry_id}, {"_id": 0})

    def all(self):
        return list(self.col.find({}, {"_id": 0}).sort("created_at", -1))

    def delete(self, entry_id):
        self.col.delete_one({"id": entry_id})


def make_store():
    uri = os.getenv("MONGODB_URI")
    return MongoStore(uri) if uri else SqliteStore(Path(__file__).parent / "visits.db")