#!/usr/bin/env bash
# Re-render every Mermaid (.mmd) diagram under this directory to a PNG next to it.
# Needs: mermaid-cli (mmdc) and Google Chrome. Edit tools/puppeteer-config.json if Chrome lives elsewhere.
# Chart images made with Python are rebuilt by running the make_*.py script in the same diagrams folder.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
find "$root" -name '*.mmd' | sort | while read -r f; do
  out="${f%.mmd}.png"
  echo "rendering ${f#$root/}"
  mmdc -i "$f" -o "$out" -p "$root/tools/puppeteer-config.json" -c "$root/tools/mermaid-config.json" -s 2 -b white >/dev/null
done
echo done
