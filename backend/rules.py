"""Checking logic: no AI here. Same input always gives the same answer."""
import calendar
import json
import re
from datetime import date, timedelta
from difflib import SequenceMatcher
from pathlib import Path

MASTER = json.loads((Path(__file__).parent / "data" / "master.json").read_text(encoding="utf-8"))
CLIENTS = MASTER["clients"]
BY_ID = {c["client_id"]: c for c in CLIENTS}
MOODS = {"positive", "neutral", "at_risk", "unclear"}
WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
MONTHS = {m.lower(): i for i, m in enumerate(calendar.month_name) if m}
HONORIFICS = {"ji", "garu", "bhai", "bai", "anna", "sir", "madam", "saab", "sahab", "bhau", "mr", "mrs"}


def _safe_date(y, m, d):
    try:
        return date(y, m, d)
    except ValueError:
        return None


def resolve_date(phrase, ref):
    """Turn a short English date phrase into a date. Returns None if not exact."""
    p = re.sub(r"[^a-z0-9\- ]", " ", (phrase or "").lower())
    p = re.sub(r"(\d)(st|nd|rd|th)\b", r"\1", p)
    p = " ".join(w for w in p.split() if w not in {"on", "the", "of", "by"})
    if not p:
        return None
    fixed = {"today": 0, "tomorrow": 1, "day after tomorrow": 2, "yesterday": -1,
             "day before yesterday": -2}
    if p in fixed:
        return ref + timedelta(days=fixed[p])
    m = re.fullmatch(r"(?:in |after )?(\d+) (day|week)s?( later| from now| ago)?", p)
    if m:
        days = int(m[1]) * (7 if m[2] == "week" else 1)
        if days > 730:
            return None
        return ref + timedelta(days=-days if m[3] == " ago" else days)
    m = re.fullmatch(r"(next |this |coming |last )?(%s)" % "|".join(WEEKDAYS), p)
    if m:
        target = WEEKDAYS.index(m[2])
        if m[1] == "last ":
            return ref - timedelta(days=(ref.weekday() - target) % 7 or 7)
        # "next Tuesday" = first Tuesday AFTER the reference date
        return ref + timedelta(days=(target - ref.weekday()) % 7 or 7)
    if p in {"month end", "end month", "end this month", "end month this"}:
        return date(ref.year, ref.month, calendar.monthrange(ref.year, ref.month)[1])
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", p):
        return _safe_date(*map(int, p.split("-")))
    names = "|".join(MONTHS)
    m = re.fullmatch(r"(\d{1,2}) (%s)(?: (\d{4}))?" % names, p)
    if not m:
        m2 = re.fullmatch(r"(%s) (\d{1,2})(?: (\d{4}))?" % names, p)
        m = m2 and (None, m2[2], m2[1], m2[3])
    if m:
        d, month = int(m[1]), MONTHS[m[2]]
        if m[3]:
            return _safe_date(int(m[3]), month, d)
        result = _safe_date(ref.year, month, d)
        if result and result < ref:
            result = _safe_date(ref.year + 1, month, d)
        return result
    m = re.fullmatch(r"(\d{1,2})", p)  # "25th" means the next 25th
    if m:
        d = int(m[1])
        result = _safe_date(ref.year, ref.month, d)
        if not result or result <= ref:
            y, mo = (ref.year + 1, 1) if ref.month == 12 else (ref.year, ref.month + 1)
            result = _safe_date(y, mo, d)
        return result
    return None  # "next week", "soon" etc. are not guessed


def _tokens(text):
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return [w for w in words if w not in HONORIFICS and len(w) > 1]


def _norm(text):
    return " ".join(re.findall(r"[a-z0-9]+", (text or "").lower()))


def _sound(word):
    """Speech-to-text often writes k as c, or v as w (Vivek -> Vivec)."""
    return word.replace("ck", "k").replace("c", "k").replace("w", "v")


def match_client(spoken, city=""):
    """Returns (status, candidate_ids). status: matched | ambiguous | new"""
    name = _norm(spoken)
    if not name:
        return "new", []
    exact = [c for c in CLIENTS if name in
             {_norm(c["called_as"]), _norm(c["company"]), _norm(c["contact_person"])}]
    words = _tokens(spoken)
    found = exact
    if not found and words:
        def all_words(c):
            return set(_tokens(f'{c["company"]} {c["contact_person"]} {c["called_as"]}'))
        found = [c for c in CLIENTS if set(words) <= all_words(c)]
    if len(found) > 1 and city:
        found = [c for c in found if c["city"].lower() == city.lower()] or found
    if len(found) == 1:
        return "matched", [found[0]["client_id"]]
    if found:
        return "ambiguous", [c["client_id"] for c in found]
    # Spelling is close but not exact: suggest, never auto-pick
    close = []
    for c in CLIENTS:
        have = _tokens(f'{c["company"]} {c["contact_person"]} {c["called_as"]}')
        if words and all(any(SequenceMatcher(None, _sound(w), _sound(h)).ratio() >= 0.85 for h in have) for w in words):
            close.append(c["client_id"])
    return ("ambiguous", close) if close else ("new", [])


def two_sentences(text):
    parts = re.split(r"(?<=[.!?।])\s+", (text or "").strip())
    return " ".join(parts[:2])


def build_entry(raw, ref):
    """Convert one AI visit object into a checked log entry."""
    spoken = str(raw.get("client_name") or "").strip()
    city = str(raw.get("city") or "")
    status, candidates = match_client(spoken, city)
    # A company name, when said, is stronger proof than a first name
    company = str(raw.get("company") or "").strip()
    if company and status != "matched":
        by_company = match_client(company, city)
        if by_company[0] == "matched":
            status, candidates = by_company
    client = BY_ID[candidates[0]] if status == "matched" else None

    visit_phrase = str(raw.get("visit_date_phrase") or "")
    visit = resolve_date(visit_phrase, ref) if visit_phrase else ref
    follow_phrase = str(raw.get("follow_up_phrase") or "")
    follow = resolve_date(follow_phrase, ref)
    mood = raw.get("mood") if raw.get("mood") in MOODS else "unclear"
    concerns = raw.get("concerns") if isinstance(raw.get("concerns"), list) else []

    flags = []
    if status == "new":
        flags.append("New or unmatched client. Please check the name.")
    if status == "ambiguous":
        flags.append("More than one client may match. Please choose one.")
    if follow_phrase and not follow:
        flags.append(f'Date "{follow_phrase}" is not exact. Please pick a date.')
    if follow and follow < ref:
        flags.append("Follow-up date is in the past. Please check.")
    if visit_phrase and not visit:
        flags.append("Visit date is unclear. Reference date used.")

    return {
        "client_id": client["client_id"] if client else ("NEW" if status == "new" else "UNMATCHED"),
        "client_name": client["company"] if client else spoken,
        "spoken_name": client["called_as"] if client else spoken,
        "match_status": status,
        "candidates": candidates,
        "visit_date": (visit or ref).isoformat(),
        "summary": two_sentences(str(raw.get("summary") or "")),
        "mood": mood,
        "concerns": [str(c) for c in concerns],
        "next_action": str(raw.get("next_action") or ""),
        "follow_up_date": follow.isoformat() if follow else "",
        "date_phrase": follow_phrase,
        "flags": flags,
        "messages": {},
    }