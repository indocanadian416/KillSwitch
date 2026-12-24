#!/usr/bin/env python3
"""Weekly vendor source check for KillSwitch.

For every source in rules/sources.json it:
  * respects the site's robots.txt and waits between requests;
  * records whether the page opened, and for rule sources whether the saved phrase is still there;
  * writes only results to data/source-status.json (never page text);
  * never changes a rule file.

Results per source: ok, changed (phrase not found), broken (404 or 410), not-checked (could not read).
A source that cannot be read keeps its previous result and date.
The file is rewritten only when a result changes, or once a month so the "checked" date stays fresh.
Standard library only. Run: python3 scripts/check_sources.py [--only id,id]
"""
import gzip
import html
import json
import re
import sys
import time
import urllib.error
import urllib.request
import urllib.robotparser
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
STATUS = ROOT / "data" / "source-status.json"
AGENT = "KillSwitch-source-check/1.0 (+https://github.com/indocanadian416/KillSwitch)"
DELAY = 3.0  # seconds between requests to the same host
TIMEOUT = 25

_robots = {}
_last_hit = {}


def norm(text):
    return re.sub(r"\s+", " ", text.replace("\u2019", "'").replace("\u00a0", " ")).lower()


def to_text(raw):
    raw = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", raw)
    raw = re.sub(r"(?s)<[^>]+>", " ", raw)
    return html.unescape(raw)


def allowed(url):
    p = urlparse(url)
    base = f"{p.scheme}://{p.netloc}"
    if base not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        rp.set_url(base + "/robots.txt")
        try:
            rp.read()
        except Exception:
            rp = None  # robots.txt unreadable: be careful and do not fetch
        _robots[base] = rp
    rp = _robots[base]
    return bool(rp) and rp.can_fetch(AGENT, url)


def fetch(url):
    host = urlparse(url).netloc
    wait = DELAY - (time.time() - _last_hit.get(host, 0))
    if wait > 0:
        time.sleep(wait)
    _last_hit[host] = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept": "text/html,text/plain", "Accept-Encoding": "gzip"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            body = r.read(4_000_000)
            if r.headers.get("Content-Encoding") == "gzip" or body[:2] == b"\x1f\x8b":
                body = gzip.decompress(body)
            return r.status, body.decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception:
        return None, ""


def check(source):
    """Return (result, http_code, read_from)."""
    targets = []
    if source.get("raw"):
        targets.append(source["raw"])
    targets.append(source["url"])
    last_code = None
    for url in targets:
        if not allowed(url):
            continue
        code, body = fetch(url)
        last_code = code
        if code in (404, 410) and url == source["url"]:
            return "broken", code, url
        if code != 200 or not body:
            continue
        if source["kind"] == "link":
            return "ok", code, url
        text = norm(to_text(body) if url == source["url"] else body)
        if len(text) < 400:
            continue  # page needs JavaScript or returned a shell: not readable this way
        if norm(source["phrase"]) in text:
            return "ok", code, url
        if url == targets[-1]:
            return "changed", code, url
    return "not-checked", last_code, None


def main():
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    sources = json.loads((ROOT / "rules" / "sources.json").read_text())["sources"]
    old = json.loads(STATUS.read_text()) if STATUS.exists() else {"checked": None, "sources": {}}
    prev = old.get("sources", {})
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    new = {}
    counts = {"ok": 0, "changed": 0, "broken": 0, "not-checked": 0}
    for s in sources:
        if only and s["id"] not in only:
            if s["id"] in prev:
                new[s["id"]] = prev[s["id"]]
            continue
        result, code, read_from = check(s)
        counts[result] += 1
        before = prev.get(s["id"], {})
        if result == "not-checked":
            entry = dict(before) if before else {"result": "not-checked", "date": None}
            entry["lastAttempt"] = today
            entry["lastAttemptResult"] = "not-checked"
        else:
            streak = before.get("streak", 0) + 1 if before.get("result") == result else 1
            entry = {"result": result, "date": today, "http": code, "readFrom": "raw" if read_from and read_from == s.get("raw") else "page", "streak": streak}
        new[s["id"]] = entry
        print(f"{result:12} {code} {s['id']}", flush=True)
    changed = any((new.get(k) or {}).get("result") != (prev.get(k) or {}).get("result") for k in set(new) | set(prev))
    month_old = not old.get("checked") or old["checked"][:7] != today[:7]
    if changed or month_old:
        STATUS.write_text(json.dumps({"checked": today, "sources": new}, indent=1, sort_keys=True) + "\n")
        print("source-status.json updated")
    else:
        print("no result changed; source-status.json left as it was")
    print(json.dumps(counts))


if __name__ == "__main__":
    main()
