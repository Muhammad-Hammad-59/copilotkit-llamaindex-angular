#!/usr/bin/env bash
# CI only: writes this repo's env files from the job's secrets (never logged). Called by the
# generated .github/workflows/daily.yml; this file is the repo-specific part of that workflow.
set -eu
[ -n "${OPENAI_API_KEY:-}" ] || echo "::warning::secret OPENAI_API_KEY is not set; the doc agents will fail"
printf 'OPENAI_API_KEY=%s\n' "$OPENAI_API_KEY" > backend/.env
# Threads pages (Intelligence): frontend/server.ts reads CPK_INTELLIGENCE_API_KEY from the job's env
# (the workflow exports every key in registry.json), so no file is written for it here.
