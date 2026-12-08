# Backend: LlamaIndex over AG-UI

The agent server of the harness: `agent_server.py` (FastAPI, port 8641; the docs use 8000) mounts one
LlamaIndex AG-UI workflow router (`get_ag_ui_workflow_router`) per agent under its own prefix. The runtime
(`frontend/server.ts`) reaches each one with a `LlamaIndexAgent` at `http://localhost:8641/<prefix>/run`.

| File | What |
|---|---|
| `agent_server.py` | `ADDED:` one process for every agent. `/default` (quickstart and guide pages), `/state-io` (State Inputs and Outputs, runtime key `my_agent`), `/subagents` (Sub-agents). `GET /health` for `start-all.sh` and CI. |
| `main.py` | The LlamaIndex quickstart's `main.py`, verbatim (port changed). The Angular quickstart shows no agent (FINDINGS.md minor note). |
| `state_io_agent.py` | The State Inputs and Outputs page's `agent.py`, verbatim (port changed). |
| `showcase/agents/` | The Sub-agents page's source, `subagents_agent.py`, with the `_openai_models.py` it imports, verbatim from the CopilotKit showcase (`showcase/README.md`). |

## Run

```bash
cp .env.example .env      # set OPENAI_API_KEY
uv sync
uv run --env-file .env python agent_server.py
```

`bash ../start-all.sh` starts it together with the runtime and the Angular apps.
