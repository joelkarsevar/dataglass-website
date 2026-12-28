"""Collect FOIA news for the homepage "FOIA in the News" carousel: writes data/news.json.

Runs daily from .github/workflows/news.yml, or by hand:  python scripts/fetch_news.py
Python standard library only (no installs needed).

Three kinds of items
1. News: RSS/Atom feeds in SOURCES. "all" sources are FOIA-focused and every item is kept;
   "filter" and "strict" sources are broader, and only clearly FOIA-related items are kept.
2. Bills: FOIA legislation from the official Congress.gov API (needs the free key from
   api.data.gov in the CONGRESS_API_KEY environment variable; stored as a GitHub secret).
   Bills whose title mentions FOIA are tracked in data/foia_bills.json; a bill shows in the
   carousel while its latest action is recent. Skipped quietly when no key is set.
3. Pinned: data/news_pinned.json, edited by hand (see below). Shown first.

Rules: headline, source, date and link only (no article text, except the text of a pinned
post on X, which comes from X's public embed service). Links must start with https://.
Items older than MAX_AGE_DAYS are dropped, duplicates removed, data/news_blocklist.json applied.
If a feed fails, its items from the previous run are kept. If every feed fails, nothing is written.
data/news.json is rewritten only when the list of items changes.

Editing by hand (no code changes needed)
- data/news_pinned.json: a list of entries. Each needs "url" (https://) and either:
  * a post on X: just the post link, e.g. {"url": "https://x.com/ChuckGrassley/status/1234567890",
    "until": "2026-12-31"}. Text, author and date are filled in automatically.
  * anything else: {"title", "url", "source", "date" (YYYY-MM-DD)}.
  Pins expire 30 days after their date (MAX_PIN_DAYS), whatever "until" says; after that the
  item can still appear as an ordinary story while it is under MAX_AGE_DAYS old.
  Optional on any entry: "until" (YYYY-MM-DD, stop featuring sooner than 30 days),
  "icon": "capitol" (Capitol icon, for congressional items) or "logo": "assets/news/<file>".
- data/news_blocklist.json: {"sources": [...], "urls": [...], "title_contains": [...]}.
"""
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "news.json"
PINNED = ROOT / "data" / "news_pinned.json"
BLOCKLIST = ROOT / "data" / "news_blocklist.json"
BILLS = ROOT / "data" / "foia_bills.json"

# mode "all":    FOIA-focused feed, keep every item.
# mode "filter": records-focused outlet, keep items matching KEYWORDS (broad FOIA terms).
# mode "strict": general outlet, keep items with explicit FOIA terms in the title or summary opening.
# logo: file in assets/news/ shown on the card (None = generic document badge).
SOURCES = [
    {"name": "NARA FOIA Ombudsman (OGIS)", "url": "https://foia.blogs.archives.gov/feed/", "mode": "all", "logo": "ogis.png"},
    {"name": "Federal News Network", "url": "https://federalnewsnetwork.com/tag/foia/feed/", "mode": "all", "logo": "fnn.png"},
    {"name": "FedScoop", "url": "https://fedscoop.com/tag/foia/feed/", "mode": "all", "logo": "fedscoop.png"},
    {"name": "National Security Archive", "url": "https://unredacted.com/feed/", "mode": "all", "logo": None},
    {"name": "MuckRock", "url": "https://www.muckrock.com/news/feeds/", "mode": "filter", "logo": "muckrock.svg"},
    {"name": "Reporters Committee for Freedom of the Press", "url": "https://www.rcfp.org/feed/", "mode": "strict", "logo": "rcfp.png"},
    {"name": "Freedom of the Press Foundation", "url": "https://freedom.press/rss.xml", "mode": "strict", "logo": "fpf.svg"},
    {"name": "Electronic Frontier Foundation", "url": "https://www.eff.org/rss/updates.xml", "mode": "strict", "logo": "eff.png"},
    # EPIC also posts other outlets' coverage titled "Outlet: headline"; skip those, keep its own releases.
    {"name": "EPIC", "url": "https://epic.org/feed/", "mode": "strict", "logo": "epic.svg",
     "skip_title": r"^(?!PRESS RELEASE)[^:]{2,30}: "},
]
KEYWORDS = re.compile(
    r"\bFOIA\b|freedom of information|public records?|records? requests?|open records|"
    r"sunshine law|declassif|redact|transparen|ombudsman|\bOGIS\b",
    re.I,
)
STRICT = re.compile(r"\bFOIA\b|freedom of information|public records? requests?|open records", re.I)
BILL_TITLE = re.compile(r"\bFOIA\b|freedom of information|open government|\bOPEN Government\b", re.I)

MAX_AGE_DAYS = 120
MAX_PIN_DAYS = 30       # a pinned item stops being featured 30 days after its date, even if "until" is later
BILL_SCAN_SECONDS = 240  # at most about 4 minutes of Congress.gov paging per run
MAX_ITEMS = 30          # stored; the homepage carousel shows 10
MAX_BYTES = 5_000_000   # refuse unusually large responses
# Identifies the site honestly. (A name containing "Bot" is refused by some Cloudflare-protected
# feeds even where robots.txt allows access, e.g. MuckRock, which allows search-style use.)
USER_AGENT = "DataGlassNews/1.0 (+https://www.data-glass.com)"
ATOM = "{http://www.w3.org/2005/Atom}"
TODAY = date.today()


# ---------------------------------------------------------------- helpers

def http_get(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("response too large")
    return data


def clean(text, limit=220):
    """Plain text only: drop tags, decode entities, collapse whitespace.
    Em dashes become hyphens (site style rule: no em dashes anywhere)."""
    text = re.sub(r"<[^>]+>", " ", text or "")
    text = html.unescape(text)
    text = re.sub(r"\s*" + chr(0x2014) + r"\s*", " - ", text)  # chr(0x2014) is the em dash
    text = re.sub(r"\s+", " ", text).strip()
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def parse_date(value):
    if not value:
        return None
    value = value.strip()
    try:
        return parsedate_to_datetime(value).date()
    except (TypeError, ValueError):
        pass
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).date()
    except ValueError:
        pass
    m = re.match(r"(\d{4}-\d{2}-\d{2})", value)
    if m:
        return date.fromisoformat(m.group(1))
    try:
        return datetime.strptime(value, "%B %d, %Y").date()  # "November 25, 2026"
    except ValueError:
        return None


MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


def date_from_url(url):
    """Fallback for feeds without dates (MuckRock): read /2026/oct/26/ or /2026/10/26/ from the link."""
    m = re.search(r"/(20\d{2})/([a-z]{3}|\d{1,2})/(\d{1,2})/", url.lower())
    if not m:
        return None
    month = MONTHS.get(m.group(2)) or (int(m.group(2)) if m.group(2).isdigit() else None)
    try:
        return date(int(m.group(1)), month, int(m.group(3))) if month else None
    except ValueError:
        return None


def load_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        return default


def write_json(path, data):
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def norm_title(t):
    return re.sub(r"[^a-z0-9]+", " ", t.lower()).strip()


# ---------------------------------------------------------------- 1. news feeds

def fetch_feed(source):
    root = ET.fromstring(http_get(source["url"]))  # expat does not resolve external entities
    items = []
    for node in root.iter():
        if node.tag == "item":
            title = node.findtext("title")
            link = node.findtext("link")
            summary = node.findtext("description") or ""
            when = node.findtext("pubDate") or node.findtext("{http://purl.org/dc/elements/1.1/}date")
        elif node.tag == ATOM + "entry":
            title = node.findtext(ATOM + "title")
            # Explicit None checks: an Element with no children is falsy, so "a or b" would misfire.
            link_el = node.find(ATOM + "link[@rel='alternate']")
            if link_el is None:
                link_el = node.find(ATOM + "link")
            link = link_el.get("href") if link_el is not None else None
            summary = node.findtext(ATOM + "summary") or node.findtext(ATOM + "content") or ""
            when = node.findtext(ATOM + "published") or node.findtext(ATOM + "updated")
        else:
            continue
        title, link = clean(title), (link or "").strip()
        if not title or not link.startswith("https://"):
            continue
        if source.get("skip_title") and re.search(source["skip_title"], title):
            continue
        text = title + " " + clean(summary, 2000)
        if source["mode"] == "filter" and not KEYWORDS.search(text):
            continue
        # Strict: FOIA terms in the headline or the opening of the summary, so stories that
        # only mention FOIA in passing (or link round-ups) are left out.
        if source["mode"] == "strict" and not STRICT.search(title + " " + clean(summary, 2000)[:300]):
            continue
        d = parse_date(when) or date_from_url(link)
        items.append({"kind": "news", "title": title, "url": link, "source": source["name"],
                      "date": d.isoformat() if d else None,
                      "logo": f"assets/news/{source['logo']}" if source.get("logo") else None})
    return items


# ---------------------------------------------------------------- 2. bills (Congress.gov)

BILL_PATH = {"hr": "house-bill", "s": "senate-bill", "hres": "house-resolution", "sres": "senate-resolution",
             "hjres": "house-joint-resolution", "sjres": "senate-joint-resolution",
             "hconres": "house-concurrent-resolution", "sconres": "senate-concurrent-resolution"}
BILL_LABEL = {"hr": "H.R.", "s": "S.", "hres": "H.Res.", "sres": "S.Res.", "hjres": "H.J.Res.",
              "sjres": "S.J.Res.", "hconres": "H.Con.Res.", "sconres": "S.Con.Res."}


def ordinal(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def current_congress(today=TODAY):
    """119th Congress = 2025-2026. A new Congress starts in January of odd years."""
    return (today.year - 1789) // 2 + 1


def update_bills(key):
    """Scan the current Congress's bills updated since the last run; track FOIA-titled ones
    in data/foia_bills.json. Only the current Congress is scanned (the all-Congress list also
    returns old bills with data corrections, which made the first run far too slow)."""
    state = load_json(BILLS, {"last_run": None, "bills": {}})
    state.setdefault("bills", {})
    congress_now = current_congress()
    if state.get("congress") != congress_now:
        state.update(congress=congress_now, last_run=None, resume=None)  # new Congress: start over
    resume = state.get("resume")
    if resume:
        since, offset = resume.get("since"), int(resume.get("offset", 0))  # continue an unfinished scan
    elif state.get("last_run"):
        since = (datetime.fromisoformat(state["last_run"]) - timedelta(days=3)).strftime("%Y-%m-%dT00:00:00Z")
        offset = 0
    else:
        since, offset = None, 0  # first run: all bills of the current Congress (about 20,000)
    started, scanned, finished = time.monotonic(), 0, False
    while True:
        params = {"sort": "updateDate+asc", "limit": 250, "offset": offset, "format": "json", "api_key": key}
        if since:
            params["fromDateTime"] = since
        q = urllib.parse.urlencode(params, safe="+:")
        data = json.loads(http_get(f"https://api.congress.gov/v3/bill/{congress_now}?{q}", timeout=40))
        bills = data.get("bills", [])
        scanned += len(bills)
        for b in bills:
            title = clean(b.get("title", ""), 300)
            btype = (b.get("type") or "").lower()
            if btype not in BILL_PATH or not BILL_TITLE.search(title):
                continue
            congress, number = int(b["congress"]), str(b["number"])
            la = b.get("latestAction") or {}
            state["bills"][f"{congress}-{btype}-{number}"] = {
                "title": title, "label": f"{BILL_LABEL[btype]} {number}",
                "url": f"https://www.congress.gov/bill/{ordinal(congress)}-congress/{BILL_PATH[btype]}/{number}",
                "action": clean(la.get("text", ""), 160), "action_date": la.get("actionDate"),
            }
        if len(bills) < 250 or offset > 40000:
            finished = True
            break
        offset += 250
        # Time budget per run: a big scan (the first one) is split across daily runs.
        if time.monotonic() - started > BILL_SCAN_SECONDS:
            break
    if finished:
        state["last_run"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        state["resume"] = None
        note = "scan complete"
    else:
        state["resume"] = {"since": since, "offset": offset}
        note = f"scan paused at {offset}, continues next run"
    write_json(BILLS, state)
    print(f"ok    Congress.gov: scanned {scanned} bills ({note}), tracking {len(state['bills'])} FOIA bills")
    return bill_items(state)


def bill_items(state):
    items = []
    for b in state.get("bills", {}).values():
        if not b.get("action_date"):
            continue
        items.append({"kind": "bill", "title": b["title"], "url": b["url"], "source": f"Congress.gov, {b['label']}",
                      "date": b["action_date"], "action": b.get("action"), "icon": "capitol"})
    return items


# ---------------------------------------------------------------- 3. pinned items and posts on X

X_POST = re.compile(r"^https://(?:www\.)?(?:x|twitter)\.com/([A-Za-z0-9_]{1,15})/status/(\d+)")


def x_post(url):
    """Text, author and date of a public post on X, from X's public oEmbed service (no key needed)."""
    data = json.loads(http_get("https://publish.twitter.com/oembed?omit_script=true&dnt=true&url="
                               + urllib.parse.quote(url, safe="")))
    block = data.get("html", "")
    text = re.search(r"<p[^>]*>(.*?)</p>", block, re.S)
    text = clean(re.sub(r"<br\s*/?>", " ", text.group(1)) if text else "", 400)
    text = re.sub(r"\s*(pic\.twitter\.com|https?://t\.co)/\S+\s*$", "", text).strip()
    when = re.findall(r">([A-Z][a-z]+ \d{1,2}, \d{4})</a>", block)
    handle = X_POST.match(url).group(1)
    d = parse_date(when[-1]) if when else None
    return {"title": text, "source": f"{clean(data.get('author_name', handle), 60)} (@{handle})",
            "date": d.isoformat() if d else None}


def expired_pin(entry_date, cached):
    """A pin is featured for at most MAX_PIN_DAYS after its date (the entry's own date, or for a
    post on X the date filled in on an earlier run). Undated pins rely on "until" alone."""
    d = entry_date or (cached or {}).get("date")
    try:
        return bool(d) and date.fromisoformat(d) + timedelta(days=MAX_PIN_DAYS) < TODAY
    except ValueError:
        return False


def pinned_items(previous_pinned):
    cache = {p["url"]: p for p in previous_pinned}
    out = []
    for p in load_json(PINNED, []):
        url = str(p.get("url", ""))
        until = p.get("until")
        if not url.startswith("https://"):
            continue
        if until and date.fromisoformat(until) < TODAY:
            continue
        # Past 30 days: no longer featured, but kept as an ordinary story (subject to MAX_AGE_DAYS).
        item = {"kind": "news", "title": clean(p.get("title", "")), "url": url, "source": clean(p.get("source", ""), 80),
                "date": p.get("date"), "pinned": not expired_pin(p.get("date"), cache.get(url))}
        if X_POST.match(url):
            item["kind"] = "post"
            if not item["title"]:
                cached = cache.get(url)
                if cached and cached.get("title"):
                    item.update(title=cached["title"], source=cached["source"], date=cached["date"])
                else:
                    try:
                        item.update({k: v for k, v in x_post(url).items() if v and not p.get(k)})
                    except Exception as e:
                        print(f"FAIL  X post {url}: {type(e).__name__}: {e}", file=sys.stderr)
                        continue
        if not item["title"]:
            continue
        logo = p.get("logo")
        if logo and re.fullmatch(r"assets/news/[a-z0-9-]+\.(png|svg)", logo):
            item["logo"] = logo
        if p.get("icon") == "capitol":
            item["icon"] = "capitol"
        out.append(item)
    return out


# ---------------------------------------------------------------- main

def main():
    previous = load_json(OUT, {"items": []})
    prev_items = previous.get("items", [])
    collected, failed = [], []
    for source in SOURCES:
        try:
            got = fetch_feed(source)
            collected.extend(got)
            print(f"ok    {source['name']}: {len(got)} items kept")
        except Exception as e:  # one bad feed must not stop the run
            failed.append(source["name"])
            print(f"FAIL  {source['name']}: {type(e).__name__}: {e}", file=sys.stderr)
    if len(failed) == len(SOURCES):
        print("Every feed failed; leaving data/news.json unchanged.", file=sys.stderr)
        return 0
    collected.extend(i for i in prev_items if i["source"] in failed and not i.get("pinned"))

    key = os.environ.get("CONGRESS_API_KEY", "").strip()
    if key:
        try:
            collected.extend(update_bills(key))
        except Exception as e:
            print(f"FAIL  Congress.gov: {type(e).__name__}: {e}", file=sys.stderr)
            collected.extend(bill_items(load_json(BILLS, {})))
    else:
        print("skip  Congress.gov: no CONGRESS_API_KEY set")
        collected.extend(bill_items(load_json(BILLS, {})))

    hand_picked = pinned_items([i for i in prev_items if i.get("pinned") or i.get("hand_picked")])
    for i in hand_picked:
        if not i["pinned"]:
            i.pop("pinned")
            i["hand_picked"] = True  # remembered so a post on X keeps its cached text next run
            collected.append(i)

    block = load_json(BLOCKLIST, {})
    b_sources = set(block.get("sources", []))
    b_urls = set(block.get("urls", []))
    b_words = [w.lower() for w in block.get("title_contains", [])]
    cutoff = TODAY - timedelta(days=MAX_AGE_DAYS)

    seen_urls, seen_titles, items = set(), set(), []
    for i in sorted(collected, key=lambda x: x["date"] or "", reverse=True):
        if i["source"] in b_sources or i["url"] in b_urls or any(w in i["title"].lower() for w in b_words):
            continue
        if i["date"] and date.fromisoformat(i["date"]) < cutoff:
            continue
        key_t = norm_title(i["title"])
        if i["url"] in seen_urls or key_t in seen_titles:
            continue
        seen_urls.add(i["url"]); seen_titles.add(key_t)
        items.append(i)

    pinned = [i for i in hand_picked if i.get("pinned")]
    pinned_urls = {p["url"] for p in pinned}
    items = (pinned + [i for i in items if i["url"] not in pinned_urls])[:MAX_ITEMS]
    items = [{k: v for k, v in i.items() if v is not None} for i in items]

    if items == prev_items:
        print("No change.")
        return 0
    write_json(OUT, {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "items": items})
    print(f"Wrote {OUT} with {len(items)} items ({len(pinned)} pinned).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
