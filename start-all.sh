#!/usr/bin/env bash
# HARNESS: starts every LlamaIndex + Angular server on its harness ports (QA-RULES §4: never 3000/8000).
#   8641 LlamaIndex agent server (backend/agent_server.py; doc: 8000). One AG-UI workflow router per agent,
#        at /<prefix>/run: default (quickstart main.py), state-io, subagents.
#   8640 Copilot Runtime (frontend/server.ts; doc: 8200), /threads mount with CopilotKit Intelligence
#   4400 ng serve (doc: 4200)
#   4401 ng serve for frontend-headless/ (Headless UI page only: its verbatim code can fail to compile with
#        some package versions (TS2739), so it runs apart and the other pages still build)
# Keys: backend/.env (OPENAI_API_KEY), frontend/.env.intelligence (CPK_INTELLIGENCE_API_KEY); see .env.example.
cd "$(dirname "$0")"
mkdir -p logs

(cd backend && uv run --env-file .env python agent_server.py > ../logs/backend-8641.log 2>&1) &
echo "waiting for the agent server on :8641 ..."
for _ in $(seq 1 90); do
  curl -sf http://localhost:8641/health > /dev/null 2>&1 && break
  sleep 2
done

(cd frontend && npx tsx server.ts > ../logs/runtime-8640.log 2>&1) &
(cd frontend && npm start > ../logs/angular-4400.log 2>&1) &
(cd frontend-headless && npm start > ../logs/angular-headless-4401.log 2>&1) &  # HARNESS: isolated Headless UI app
wait
