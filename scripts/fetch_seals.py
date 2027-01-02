"""Download agency and component seals from Wikipedia, self-host them, and write a manifest.

Output:
    assets/seals/<agency-slug>.png                 parent agencies
    assets/seals/<agency-slug>--<component>.png    components with their own seal
    data/seals.json   { "<slug>" or "<slug>/<component>": { file, title, source, license } }

How a seal is chosen (Wikipedia search, then checks):
  1. The article title must contain at least 75% of the agency's name words.
  2. The article's main image file name must look like a seal or logo
     (seal, logo, emblem, insignia, badge, flag, coat of arms, wordmark).
  3. The image's license must be public domain or Creative Commons; anything
     marked non-free or fair use is skipped.
  4. A component whose image is the same as its parent's gets no entry (the page
     falls back to the parent seal anyway).

Manual fixes go in data/seals_overrides.json (hand-edited):
    { "block": ["slug" or "slug/component", ...],
      "titles": { "slug" or "slug/component": "Exact Wikipedia article title" },
      "manual": { "slug": { file, title, image, source, license } } }
"manual" entries are images cropped or sourced by hand (see scripts/crop_seals.py); this
script never looks them up, replaces them or deletes their files.

Seals are shown only to identify the agency that reported the data (see the note on
agency.html). Needs Pillow (pip install pillow) to shrink the images. Usage: python scripts/fetch_seals.py [--refresh]
"""
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://en.wikipedia.org/w/api.php"
UA = "DataGlassSealFetcher/1.0 (static site build script)"
SIZE = 160
PAUSE = 1.0  # seconds between requests
STOP = {"of", "the", "and", "for", "on", "in", "to", "a", "an", "us", "u", "s", "at"}
IMG_OK = re.compile(r"seal|logo|emblem|insignia|badge|flag|coat[_ ]of[_ ]arms|wordmark|shield", re.I)


def fetch(url):
    """GET with polite retries: Wikimedia answers 429 when asked too fast."""
    for attempt in range(6):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503) or attempt == 5:
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 5 * (attempt + 1)
            time.sleep(min(wait, 60))


def get(params):
    params = dict(params, format="json", formatversion="2")
    return json.loads(fetch(API + "?" + urllib.parse.urlencode(params)))


def words(text):
    t = str(text).lower().replace("&", " and ").replace("u.s.", "us")
    return {w for w in re.findall(r"[a-z0-9]+", t) if w not in STOP}


def license_of(file_name):
    d = get({"action": "query", "titles": "File:" + file_name, "prop": "imageinfo", "iiprop": "extmetadata|url"})
    pages = d.get("query", {}).get("pages", [])
    if not pages or "imageinfo" not in pages[0]:
        return None, None, None
    ii = pages[0]["imageinfo"][0]
    meta = ii.get("extmetadata", {})
    lic = (meta.get("LicenseShortName", {}) or {}).get("value", "") or ""
    nonfree = (meta.get("NonFree", {}) or {}).get("value", "")
    return lic, (ii.get("descriptionurl") or ""), nonfree


def download(url, path):
    """Save the image, shrunk to at most SIZE px (Wikimedia serves 330px thumbnails). Needs Pillow."""
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(fetch(url))).convert("RGBA")
    im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    # 256 colors keeps seals visually identical at this size and about a quarter of the bytes.
    im.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(path, "PNG", optimize=True)


GENERIC = {"office", "general", "division", "inspector", "headquarters", "management", "program", "programs", "services",
           "service", "affairs", "counsel", "secretary", "staff", "administration", "legal", "public", "policy", "information",
           "operations", "resources", "human", "planning", "budget", "chief", "officer", "immediate", "assistant", "deputy",
           "regional", "field", "offices", "center", "centers", "agency", "bureau", "department"}


def batch_pages(titles):
    """Look up many article titles at once (50 per request). Returns {asked title: page} after redirects."""
    out = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        d = get({"action": "query", "titles": "|".join(chunk), "redirects": 1, "prop": "pageimages|pageprops",
                 "piprop": "name|thumbnail", "pithumbsize": SIZE, "ppprop": "disambiguation"})
        q = d.get("query", {})
        hop = {}
        for n in q.get("normalized", []):
            hop[n["from"]] = n["to"]
        for r in q.get("redirects", []):
            hop[r["from"]] = r["to"]
        pages = {p["title"]: p for p in q.get("pages", []) if not p.get("missing")}
        for t in chunk:
            final = t
            for _ in range(3):
                final = hop.get(final, final)
            if final in pages:
                out[t] = pages[final]
        time.sleep(PAUSE)
    return out


def usable(page, name, strict):
    img, th = page.get("pageimage"), (page.get("thumbnail") or {}).get("source")
    if not img or not th or not IMG_OK.search(img) or "disambiguation" in (page.get("pageprops") or {}):
        return None
    if img.startswith("Great_Seal_of_the_United_States"):
        return None  # the national seal, not the agency's own
    need = words(name)
    if need and len(need & words(page["title"])) / len(need) < 0.75:
        return None
    if strict and not (words(name) - GENERIC):
        return None  # names like "Office of the Inspector General" are too generic to trust
    return page["title"], img, th.split("?")[0]


def licenses(files):
    out = {}
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        d = get({"action": "query", "titles": "|".join("File:" + f for f in chunk), "prop": "imageinfo", "iiprop": "extmetadata|url"})
        q = d.get("query", {})
        back = {n["to"]: n["from"] for n in q.get("normalized", [])}
        for pg in q.get("pages", []):
            if "imageinfo" not in pg:
                continue
            ii = pg["imageinfo"][0]
            meta = ii.get("extmetadata", {})
            lic = (meta.get("LicenseShortName", {}) or {}).get("value", "") or ""
            nonfree = (meta.get("NonFree", {}) or {}).get("value", "")
            name = back.get(pg["title"], pg["title"])[5:]
            out[name.replace(" ", "_")] = (lic, ii.get("descriptionurl") or "", nonfree)
        time.sleep(PAUSE)
    return out


def main():
    refresh = "--refresh" in sys.argv
    detail = json.load(open(os.path.join(ROOT, "data", "agency_detail.json"), encoding="utf-8"))
    comps = json.load(open(os.path.join(ROOT, "data", "components.json"), encoding="utf-8"))
    ov_path = os.path.join(ROOT, "data", "seals_overrides.json")
    overrides = json.load(open(ov_path, encoding="utf-8")) if os.path.exists(ov_path) else {}
    block, titles = set(overrides.get("block", [])), overrides.get("titles", {})
    manual = overrides.get("manual", {})
    man_path = os.path.join(ROOT, "data", "seals.json")
    manifest = {} if refresh or not os.path.exists(man_path) else json.load(open(man_path, encoding="utf-8"))
    out_dir = os.path.join(ROOT, "assets", "seals")
    os.makedirs(out_dir, exist_ok=True)

    # (key, name, parent key or None)
    todo = [(s, a["agency"], None) for s, a in detail.items()]
    comp_slugs = {}
    for f in os.listdir(os.path.join(ROOT, "data", "components")):
        data = json.load(open(os.path.join(ROOT, "data", "components", f), encoding="utf-8"))
        for c in data["components"].values():
            comp_slugs[(data["parent"]["slug"], c["abbrev"])] = c["slug"]
    for r in comps["rows"]:
        if r["level"] == "component" and comp_slugs.get((r["slug"], r["abbrev"])):
            todo.append((r["slug"] + "/" + comp_slugs[(r["slug"], r["abbrev"])], r["name"], r["slug"]))
    todo = [t for t in todo if t[0] not in block and t[0] not in manual and (t[0] not in manifest or t[0] in titles)]
    for k in block:
        manifest.pop(k, None)
        old = os.path.join(out_dir, k.replace("/", "--") + ".png")
        if os.path.exists(old):
            os.remove(old)
    for k in titles:
        manifest.pop(k, None)  # an override replaces whatever was found before

    def cands(key, name):
        if key in titles:
            return [titles[key]]
        clean = name.replace("&", "and")
        c = [name, clean, "United States " + clean, "U.S. " + clean]
        if clean.startswith("U.S. "):
            c.append("United States " + clean[5:])
        return list(dict.fromkeys(c))

    allt = sorted({t for key, name, _ in todo for t in cands(key, name)})
    print("looking up", len(allt), "titles for", len(todo), "agencies and components")
    pages = batch_pages(allt)
    hits = {}
    for key, name, parent in todo:
        for t in cands(key, name):
            h = pages.get(t) and usable(pages[t], name if key not in titles else pages[t]["title"], parent is not None and key not in titles)
            if h:
                hits[key] = h
                break
    # Parent agencies not found by title: one search each, slowly.
    for key, name, parent in todo:
        if key in hits or parent is not None or key in titles:
            continue
        try:
            q = name if "united states" in name.lower() else name + " United States federal agency"
            d = get({"action": "query", "generator": "search", "gsrsearch": q, "gsrlimit": 5, "prop": "pageimages|pageprops",
                     "piprop": "name|thumbnail", "pithumbsize": SIZE, "ppprop": "disambiguation"})
            for pg in sorted(d.get("query", {}).get("pages", []), key=lambda p: p.get("index", 99)):
                h = usable(pg, name, False)
                if h:
                    hits[key] = h
                    break
        except Exception as e:
            print("search failed", key, str(e)[:60])
        time.sleep(PAUSE * 2)

    # A component whose image is its parent's gets no entry (the page falls back to the parent).
    parent_img = {k: v[1] for k, v in hits.items() if "/" not in k}
    parent_img.update({k: v["image"] for k, v in manifest.items() if "/" not in k})
    for key, name, parent in todo:
        if parent and key in hits and hits[key][1] == parent_img.get(parent):
            del hits[key]

    lic = licenses(sorted({h[1] for h in hits.values()}))
    skipped = []
    for key, (art, img, thumb) in sorted(hits.items()):
        l, src, nonfree = lic.get(img, (None, None, None))
        if not l or nonfree or re.search(r"non-?free|fair use", l, re.I) or not re.search(r"public domain|^pd|cc", l, re.I):
            skipped.append((key, "license: " + str(l)))
            continue
        fname = key.replace("/", "--") + ".png"
        try:
            download(thumb, os.path.join(out_dir, fname))
        except Exception as e:
            skipped.append((key, "download: " + str(e)[:60]))
            continue
        manifest[key] = {"file": "assets/seals/" + fname, "title": art, "image": img, "source": src, "license": l}
        print("ok  ", key, "|", art, "|", img)
        time.sleep(0.3)

    manifest.update(manual)  # hand-made seals always win
    keep = {os.path.basename(v["file"]) for v in manifest.values()}
    for fn in os.listdir(out_dir):
        if fn.endswith(".png") and fn not in keep:
            os.remove(os.path.join(out_dir, fn))  # left over from an earlier, replaced match
    with open(man_path, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(manifest.items())), f, indent=1)
    found = {k for k, *_ in todo if k in manifest} | set(manual)
    print("\n%d seals in manifest (%d parents, %d components)" % (len(manifest), sum(1 for k in manifest if "/" not in k), sum(1 for k in manifest if "/" in k)))
    print("parents without a seal:", " ".join(k for k, n, p in todo if p is None and k not in found))
    for k, why in skipped:
        print("skip", k, "-", why)


if __name__ == "__main__":
    main()
