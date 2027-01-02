"""Exact Impact program holds; never changes source history."""
import datetime
import re
from urllib.parse import urlparse

def _utc(value):
    return datetime.datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(datetime.timezone.utc)

def active_holds(policy, as_of):
    return {str(x["program_id"]): x for x in policy.get("impact_contract_holds", [])
            if _utc(as_of) >= _utc(x["effective_utc"])}

def impact_program(url):
    # Only the exact known partner tracking shape; do not follow links.
    match = re.fullmatch(r"/c/335485/\d+/(\d+)/?", urlparse(url or "").path)
    return match.group(1) if match else None

def visible_stores(stores, holds):
    """Exact known Impact-only stores. Fail closed on a changed or mixed record; review it."""
    held_slugs = {v["slug"]: p for p, v in holds.items()}
    out = []
    for s in stores:
        program = impact_program(s.get("store_link"))
        record_programs = {impact_program(r.get("link")) for r in s["codes"] + s["offers"]
                           if r.get("network") == "Impact"}
        affected = program in holds or bool(record_programs.intersection(holds)) or s["slug"] in held_slugs
        if not affected:
            out.append(s)
            continue
        expected = held_slugs.get(s["slug"])
        if (not expected or program != expected or s["networks"] != ["Impact"]
                or any(r.get("network") != "Impact" or impact_program(r.get("link")) != expected
                       for r in s["codes"] + s["offers"])):
            raise ValueError("Review changed held Impact store mapping: " + s["slug"])
        # Exclude from every public active dataset. Raw records and original dates stay intact.
    return out
