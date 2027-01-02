"""Build per-component (subagency) profile data from the master CSV.

Writes data/components/<parent-slug>.json, one file per parent agency:
    { "parent": {slug, agency, abbrev},
      "components": { "<component-slug>": {slug, name, abbrev, years: [...]}, ... } }

Each entry in "years" has the same shape as a year in data/agency_detail.json, so
agency.html can draw a component page with the same code (agency.html?a=doj&c=fbi).

Components are matched across years by their abbreviation within the parent agency
(unique in every year; names sometimes change, e.g. "U.S. Space Force"). The latest
name is used. Disposition totals are the sum of the categories, never the CSV total
column (see CLAUDE.md section 4).

Usage:
    python scripts/build_component_detail.py [path/to/foia_master_pbi_optimized.csv] [--check]

--check rebuilds the parent agencies the same way and compares them with
data/agency_detail.json, to confirm the field mapping.
"""
import json
import math
import os
import re
import sys

import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_CSV = os.path.join(os.path.expanduser("~"), "OneDrive", "Desktop", "FOIA_Project", "Raw_Data", "foia_master_pbi_optimized.csv")

DISP = {
    "full_grants": "disposition_all_processed_requests_number_of_full_grants",
    "partial_grants": "disposition_all_processed_requests_number_of_partial_grants_partial_denials",
    "full_denials": "disposition_all_processed_requests_number_of_full_denials_based_on_exemptions",
    "no_records": "disposition_all_processed_requests_no_records",
    "referred": "disposition_all_processed_requests_all_records_referred_to_another_component_or_agency",
    "withdrawn": "disposition_all_processed_requests_request_withdrawn",
    "fee_related": "disposition_all_processed_requests_fee_related_reason",
    "not_described": "disposition_all_processed_requests_records_not_reasonably_described",
    "improper": "disposition_all_processed_requests_improper_foia_request_for_other_reason",
    "not_agency_record": "disposition_all_processed_requests_not_agency_record",
    "duplicate": "disposition_all_processed_requests_duplicate_request",
    "other": "disposition_all_processed_requests_other",
}
EX = ["1", "2", "3", "4", "5", "6", "7a", "7b", "7c", "7d", "7e", "7f", "8", "9"]


def num(v):
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) else round(f, 2)


def slugify(text):
    s = re.sub(r"[^a-z0-9]+", "-", str(text).lower().replace("&", "and")).strip("-")
    return s or "component"


def year_entry(r):
    disp = {k: num(r.get(c)) or 0.0 for k, c in DISP.items()}
    disp["total"] = round(sum(disp.values()), 2)
    return {
        "year": int(r["doc_fiscal_year"]),
        "received": num(r.get("Requests Received")),
        "processed": num(r.get("Requests Processed")),
        "pending_end": num(r.get("Requests Pending at the End of FY")),
        "backlog": num(r.get("backlog_requests_quantity")),
        "cost": num(r.get("costs_total_cost")),
        "litigation_cost": num(r.get("costs_litigation_cost")),
        "processing_cost": num(r.get("costs_processing_cost")),
        "fees_collected": num(r.get("costs_fees_collected_amount")),
        "staff": num(r.get("personnel_total_full_time_staff")),
        "disposition": disp,
        "exemptions": {"exemptions_ex_" + e: num(r.get("exemptions_ex_" + e)) or 0.0 for e in EX},
        "response_time": {
            "simple_median": num(r.get("all_processed_simple_median_days")),
            "simple_avg": num(r.get("all_processed_simple_average_days")),
            "complex_median": num(r.get("all_processed_complex_median_days")),
            "complex_avg": num(r.get("all_processed_complex_average_days")),
            "expedited_median": num(r.get("all_processed_expedited_median_days")),
            "expedited_avg": num(r.get("all_processed_expedited_average_days")),
        },
        "appeals": {
            "received": num(r.get("appeals_number_of_appeals_received_in_fiscal_year")),
            "processed": num(r.get("appeals_number_of_appeals_processed_in_fiscal_year")),
            "backlog": num(r.get("backlog_appeals_quantity")),
            "affirmed": num(r.get("appeal_disposition_number_affirmed_on_appeal")),
            "partially_reversed": num(r.get("appeal_disposition_number_partially_affirmed_and_partially_reversed_remanded_on_appeal")),
            "reversed": num(r.get("appeal_disposition_number_completely_reversed_remanded_on_appeal")),
            "median_days": num(r.get("appeal_response_time_median_days")),
        },
        "oldest_pending": [v for v in (num(r.get("oldest_pending_%d_pending_days" % i)) for i in range(1, 11)) if v],
    }


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    csv_path = args[0] if args else DEFAULT_CSV
    df = pd.read_csv(csv_path, low_memory=False)
    detail = json.load(open(os.path.join(ROOT, "data", "agency_detail.json"), encoding="utf-8"))

    # Parent slug for each file agency: match the parent row's name or abbreviation to agency_detail.
    by_name = {a["agency"].lower(): s for s, a in detail.items()}
    by_abbrev = {(a.get("abbrev") or "").lower(): s for s, a in detail.items()}
    parent_slug = {}
    for _, r in df[df.org_type == "parent"].iterrows():
        key = r["file_agency_abbrev"]
        s = by_name.get(str(r["org_name"]).lower()) or by_abbrev.get(str(r["org_abbreviation"]).lower()) or by_abbrev.get(str(key).lower())
        if s:
            parent_slug[key] = s

    if "--check" in sys.argv:
        diffs = 0
        for _, r in df[df.org_type == "parent"].iterrows():
            s = parent_slug.get(r["file_agency_abbrev"])
            if not s:
                continue
            mine = year_entry(r)
            ref = next((y for y in detail[s]["years"] if y["year"] == mine["year"]), None)
            if not ref:
                continue
            for k in ("received", "processed", "backlog", "cost", "staff"):
                a, b = mine[k], ref.get(k)
                if (a or 0) != (b or 0) and abs((a or 0) - (b or 0)) > 1:
                    diffs += 1
                    if diffs <= 10:
                        print("diff", s, mine["year"], k, a, b)
            if mine["disposition"]["total"] != ref["disposition"]["total"]:
                diffs += 1
            if (mine["response_time"]["simple_median"] or 0) != (ref["response_time"].get("simple_median") or 0):
                diffs += 1
        print("check done,", diffs, "differences")
        return

    out_dir = os.path.join(ROOT, "data", "components")
    os.makedirs(out_dir, exist_ok=True)
    subs = df[df.org_type == "subunit"].sort_values("doc_fiscal_year")
    files = {}
    for (fa, ab), g in subs.groupby(["file_agency_abbrev", "org_abbreviation"]):
        ps = parent_slug.get(fa)
        if not ps:
            continue
        latest = g.iloc[-1]
        entry = {
            "name": re.sub(r"\s*-\s*DO NOT USE\s*$", "", str(latest["org_name"])).strip(),
            "abbrev": str(ab),
            "years": [year_entry(r) for _, r in g.iterrows()],
        }
        f = files.setdefault(ps, {"parent": {"slug": ps, "agency": detail[ps]["agency"], "abbrev": detail[ps].get("abbrev")}, "components": {}})
        slug = slugify(ab)
        while slug in f["components"]:
            slug += "-2"
        entry["slug"] = slug
        f["components"][slug] = entry

    for ps, f in files.items():
        with open(os.path.join(out_dir, ps + ".json"), "w", encoding="utf-8") as fh:
            json.dump(f, fh, separators=(",", ":"))
    n = sum(len(f["components"]) for f in files.values())
    print("wrote", len(files), "files,", n, "components to", out_dir)


if __name__ == "__main__":
    main()
