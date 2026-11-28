"""Render scripts/og-image.html to og-image.png (2400x1260, a 2x render of the 1200x630 layout) in the repo root.

This is the picture LinkedIn and other sites show when someone shares a
data-glass.com link (set by the og:image tag in index.html). Re-run it after
changing the logo or the wording in og-image.html.

Requirements: Python 3 and Playwright (pip install playwright==1.49.1).
It uses the Microsoft Edge already installed on Windows, so no browser download
is needed. Run from anywhere:  python scripts/make_og_image.py
"""
from pathlib import Path

from playwright.sync_api import sync_playwright

SCRIPTS = Path(__file__).resolve().parent
SOURCE = SCRIPTS / "og-image.html"
OUTPUT = SCRIPTS.parent / "og-image.png"


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        # Rendered at 2x (2400x1260) so it stays sharp after LinkedIn recompresses
        # it and shows it on high-resolution screens. Layout is still 1200x630.
        page = browser.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=2)
        page.goto(SOURCE.as_uri(), wait_until="load")
        page.locator(".og").screenshot(path=str(OUTPUT))
        browser.close()
    print(f"Saved {OUTPUT}")


if __name__ == "__main__":
    main()
