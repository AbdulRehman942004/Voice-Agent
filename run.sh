#!/usr/bin/env bash
# Start the whole Mani stack locally: LiveKit server, the Python agent, and the
# Next.js storefront. Logs go to ./.logs/. Ctrl-C stops everything.
#
#   ./run.sh
#
# Prereqs (one-time): see README.md  (docker compose up -d, pip install,
# download-files, livekit-server binary in ./bin, npm install in frontend).
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .logs

cleanup() { echo; echo "Stopping Mani…"; kill 0; }
trap cleanup EXIT INT TERM

# 1. Postgres (no-op if already running)
docker compose up -d >/dev/null 2>&1 || echo "(!) start Postgres manually: docker compose up -d"

# 2. LiveKit server
echo "→ LiveKit server   (.logs/livekit.log)"
./bin/livekit-server --dev --bind 0.0.0.0 >.logs/livekit.log 2>&1 &

# 3. Mani agent
echo "→ Mani agent       (.logs/agent.log)"
.venv/bin/python backend/agent.py dev >.logs/agent.log 2>&1 &

# 4. Storefront
echo "→ Storefront       http://localhost:3000"
( cd frontend && npm run dev >../.logs/frontend.log 2>&1 ) &

echo
echo "Mani is starting up. Open http://localhost:3000 (demo@mani.shop / password123)."
echo "Tail logs with:  tail -f .logs/*.log"
wait
