#!/bin/bash
# Start the standalone local PWA. It does not open or modify a browser.
set -euo pipefail
cd -P -- "$(dirname -- "$0")"
port=8874
if (( $# != 0 )); then
  if (( $# != 2 )) || [[ "$1" != "--qa" || ! "$2" =~ ^[1-9][0-9]{3,4}$ ]]; then
    printf '%s\n' '用法：./START.command 或 ./START.command --qa <1024–65535 范围内的独立空闲端口>' >&2
    exit 2
  fi
  port="$2"
  if (( port < 1024 || port > 65535 || port == 8874 )); then
    printf '%s\n' 'QA 要使用 1024–65535 范围内的独立空闲端口，不能使用日常端口 8874。' >&2
    exit 2
  fi
fi
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
  printf '%s\n' '需要 Node.js 22 或以上。本启动器不会安装依赖或启动在线模型。' >&2
  exit 1
fi
exec node tools/serve.mjs --port "$port"
