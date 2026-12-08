# ADDED: one FastAPI process for every LlamaIndex agent the harness runs (port 8641; the docs use 8000
# for each). Each doc agent is a `get_ag_ui_workflow_router` router; it is mounted here under its own
# prefix, so the runtime reaches it at http://localhost:8641/<prefix>/run (LlamaIndexAgent url).
#   /default   main.py: the LlamaIndex quickstart agent (the Angular quickstart shows none)
#   /state-io  state_io_agent.py: State Inputs and Outputs page, agent.py verbatim
#   /subagents showcase/agents/subagents_agent.py: Sub-agents page (showcase source, verbatim)
import os
import sys
from pathlib import Path

from fastapi import FastAPI

sys.path.insert(0, str(Path(__file__).parent / "showcase"))  # ADDED: the showcase imports `agents.*`

import main  # doc: quickstart main.py
import state_io_agent  # doc: State Inputs and Outputs agent.py
from agents.subagents_agent import subagents_router  # doc: Sub-agents page (showcase)

app = FastAPI(title="LlamaIndex agents (harness)")
app.include_router(main.agentic_chat_router, prefix="/default")
app.include_router(state_io_agent.agentic_chat_router, prefix="/state-io")
app.include_router(subagents_router, prefix="/subagents")


@app.get("/health")  # CHANGED: readiness check for start-all.sh / CI (main.py has its own /health)
async def health() -> dict[str, str]:
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "8641")))  # CHANGED: doc 8000
