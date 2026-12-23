#!/usr/bin/env bash
# Playwright's Chromium for the match watcher, as fast as it can be had.
#
# `playwright install --with-deps` runs apt, which took six minutes on 23 Dec 2026 against twenty
# seconds the same afternoon, and a watcher that restarts mid-match cannot spare that. The runner
# image already carries the libraries Chromium needs, so apt runs only if the browser will not open.
#
# Usage: install-browser.sh <FEL_WEBSITE checkout>   (its package.json pins the Playwright version)
set -euo pipefail
cd "$1"

VERSION=$(node -p "require('./package.json').devDependencies['@playwright/test']")
npm install --no-save --no-audit --no-fund "@playwright/test@${VERSION}"

opens() {
  timeout 30 node --input-type=module -e '
    import { chromium } from "@playwright/test"
    const browser = await chromium.launch()
    await (await browser.newPage()).setContent("<p>ok</p>")
    await browser.close()'
}

timeout 150 npx playwright install chromium || echo "::warning::The quick browser install failed; trying the full one."
if opens; then
  echo "Browser ready, without system packages."
  exit 0
fi
echo "The browser did not open; installing its system packages."
npx playwright install --with-deps chromium
opens
