"""Signup, login, logout. Passwords are stored only as hashes."""
import re
import uuid

from flask import Blueprint, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash


def make_auth(get_store):
    bp = Blueprint("auth", __name__, url_prefix="/api/auth")

    def fail(message, code=400):
        return jsonify(error=message), code

    def sign_in(user_id, name):
        session.clear()
        session.permanent = True
        session["user_id"] = user_id
        session["name"] = name
        return jsonify(user={"name": name})

    def read():
        body = request.get_json(silent=True) or {}
        return (str(body.get("name", "")).strip(),
                str(body.get("email", "")).strip().lower(),
                str(body.get("password", "")))

    @bp.post("/signup")
    def signup():
        name, email, password = read()
        if not name:
            return fail("Please enter your name.")
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
            return fail("Please enter a valid email.")
        if len(password) < 8:
            return fail("Password must be at least 8 characters.")
        if get_store().get_user(email):
            return fail("This email already has an account. Please sign in.", 409)
        user = {"id": uuid.uuid4().hex, "name": name, "email": email,
                "password": generate_password_hash(password)}
        get_store().add_user(user)
        return sign_in(user["id"], name)

    @bp.post("/login")
    def login():
        _, email, password = read()
        user = get_store().get_user(email)
        if not user or not check_password_hash(user["password"], password):
            return fail("Wrong email or password.", 401)
        return sign_in(user["id"], user["name"])

    @bp.post("/logout")
    def logout():
        session.clear()
        return jsonify(ok=True)

    @bp.get("/me")
    def me():
        if "user_id" not in session:
            return jsonify(user=None)
        return jsonify(user={"name": session["name"]})

    return bp
