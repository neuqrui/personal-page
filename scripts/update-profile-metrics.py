"""Refresh independently verified profile totals, retaining the last good value on failure."""
import json
import os
import re
import urllib.request
from datetime import date
from pathlib import Path

TARGET = Path("data/profile-metrics.json")
SCHOLAR = "https://scholar.google.com/citations?user=St1xlXQAAAAJ&hl=en"


def github_stars():
    total = 0
    page = 1
    headers = {"Accept": "application/vnd.github+json"}
    if token := os.getenv("GH_TOKEN"):
        headers["Authorization"] = f"Bearer {token}"
    while True:
        url = f"https://api.github.com/users/neuqrui/repos?type=owner&per_page=100&page={page}"
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=20) as response:
            repos = json.load(response)
        total += sum(repo["stargazers_count"] for repo in repos if not repo["fork"] and not repo["private"])
        if len(repos) < 100:
            return total
        page += 1


def scholar_citations():
    with urllib.request.urlopen(SCHOLAR, timeout=20) as response:
        html = response.read().decode()
    match = re.search(r'<td class="gsc_rsb_std">([0-9][0-9,]*)</td>', html)
    if not match or "Qirui Liu - Google Scholar" not in html:
        raise ValueError("Scholar did not return the expected public profile")
    return int(match[1].replace(",", ""))


if __name__ == "__main__":
    snapshot = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    for key, lookup in [("citations", scholar_citations), ("stars", github_stars)]:
        try:
            snapshot[key] = {"count": lookup(), "asOf": date.today().isoformat()}
        except (OSError, ValueError, KeyError) as error:
            print(f"Could not refresh {key}: {error}")
    if not all(key in snapshot for key in ("citations", "stars")):
        raise SystemExit("Missing initial profile totals")
    TARGET.write_text(json.dumps(snapshot, indent=2) + "\n")
