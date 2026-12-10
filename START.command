#!/bin/bash
# Start the standalone local PWA. It does not open or modify a browser.
set -euo pipefail
cd -P -- "$(dirname -- "$0")"
port=8874
if (( $# != 0 )); then
  if (( $# != 2 )) || [[ "$1" != "--qa" || ! "$2" =~ ^[1-9][0-9]{3,4}$ ]]; then
    printf '%s\n' 'Usage: ./START.command  or  ./START.command --qa <separate free port, 1024-65535>' >&2
    exit 2
  fi
  port="$2"
  if (( port < 1024 || port > 65535 || port == 8874 )); then
    printf '%s\n' 'QA needs a separate free port between 1024 and 65535, not the everyday port 8874.' >&2
    exit 2
  fi
fi
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
  printf '%s\n' 'Node.js 22 or later is required. This launcher does not install anything or start online models.' >&2
  exit 1
fi
exec node tools/serve.mjs --port "$port"
