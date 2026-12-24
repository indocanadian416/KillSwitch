#!/usr/bin/env python3
"""Opens or updates one GitHub issue per broken source, after two weekly checks in a row.

Run by .github/workflows/check-sources.yml with GITHUB_TOKEN and GITHUB_REPOSITORY set.
An existing open issue is edited in place (no new comment), so there is one issue per source.
It never changes rule files.
"""
import json
import os
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = os.environ["GITHUB_REPOSITORY"]
TOKEN = os.environ["GITHUB_TOKEN"]
LABEL = "source-check"


def api(method, path, body=None):
    req = urllib.request.Request(f"https://api.github.com/repos/{REPO}{path}", method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {TOKEN}", "Accept": "application/vnd.github+json",
                                          "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "KillSwitch-source-check"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"null")


def main():
    status = json.loads((ROOT / "data" / "source-status.json").read_text()).get("sources", {})
    sources = {s["id"]: s for s in json.loads((ROOT / "rules" / "sources.json").read_text())["sources"]}
    try:
        api("POST", "/labels", {"name": LABEL, "color": "b60205", "description": "A vendor source page is broken"})
    except Exception:
        pass  # label already exists
    open_issues = api("GET", f"/issues?state=open&labels={LABEL}&per_page=100") or []
    by_title = {i["title"]: i for i in open_issues}
    for sid, st in status.items():
        if st.get("result") != "broken" or st.get("streak", 0) < 2 or sid not in sources:
            continue
        s = sources[sid]
        title = f"Broken vendor source: {sid}"
        body = (f"The weekly check could not open this vendor page (HTTP {st.get('http')}) on two checks in a row.\n\n"
                f"- Source: {s['title']}\n- URL: {s['url']}\n- Last result: {st.get('date')}\n\n"
                "Rules were not changed. Find the vendor's new page on an official domain, check that it still says the same thing, "
                "and update rules/sources.json by hand. Do not post incident details here.")
        if title in by_title:
            api("PATCH", f"/issues/{by_title[title]['number']}", {"body": body})
            print("updated", title)
        else:
            api("POST", "/issues", {"title": title, "body": body, "labels": [LABEL]})
            print("opened", title)


if __name__ == "__main__":
    main()
