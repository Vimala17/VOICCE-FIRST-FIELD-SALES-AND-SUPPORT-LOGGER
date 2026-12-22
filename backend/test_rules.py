"""Run: python test_rules.py"""
from datetime import date

from rules import build_entry, match_client, resolve_date

REF = date(2026, 12, 22)  # Tuesday


def check(got, want):
    assert got == want, f"got {got}, want {want}"


check(resolve_date("next tuesday", REF), date(2026, 12, 29))
check(resolve_date("tomorrow", REF), date(2026, 12, 23))
check(resolve_date("next friday", REF), date(2026, 12, 25))
check(resolve_date("5th January", REF), date(2027, 1, 5))
check(resolve_date("in 2 weeks", REF), date(2027, 1, 5))
check(resolve_date("yesterday", REF), date(2026, 12, 21))
check(resolve_date("next week", REF), None)
check(resolve_date("", REF), None)
check(match_client("Sharma ji"), ("matched", ["CL001"]))
check(match_client("Vivek bhai"), ("matched", ["CL002"]))
check(match_client("Sharma"), ("ambiguous", ["CL001", "CL002"]))
check(match_client("Srinivas"), ("ambiguous", ["CL003", "CL023"]))
check(match_client("Reddy"), ("ambiguous", ["CL003", "CL005"]))
check(match_client("Ramesh Sharma"), ("new", []))
check(match_client("Kumar Traders Pvt"), ("new", []))
check(build_entry({"client_name": "Mani", "mood": "happy"}, REF)["mood"], "unclear")
check(build_entry({"client_name": "Mani"}, REF)["follow_up_date"], "")
check(match_client("Vivec Bai"), ("ambiguous", ["CL002"]))
check(build_entry({"client_name": "Vivec Bai", "company": "Sharma Traders"}, REF)["client_id"], "CL002")
print("All rule checks passed")