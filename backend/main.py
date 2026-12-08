# doc: LlamaIndex quickstart (docs.copilotkit.ai/llamaindex/quickstart, "Expose your agent via AG-UI"),
# main.py verbatim. The Angular quickstart shows no LlamaIndex agent: its "Connect the selected agent
# backend" step is a callout to the Copilot Runtime guide (FINDINGS.md minor note), so the harness takes
# the agent from the framework's own quickstart. Served by agent_server.py at /default (port 8641).
from fastapi import FastAPI
from llama_index.llms.openai_like import OpenAILike
from llama_index.protocols.ag_ui.router import get_ag_ui_workflow_router

# Initialize the LLM
llm = OpenAILike(
    model="gpt-6-luna",
    context_window=1_050_000,
    is_chat_model=True,
    is_function_calling_model=True,
    additional_kwargs={"reasoning_effort": "none"},
)

# Create the AG-UI workflow router
agentic_chat_router = get_ag_ui_workflow_router(
    llm=llm,
    system_prompt="You are a helpful AI assistant with access to various tools and capabilities.",
)

# Create FastAPI app
app = FastAPI(
    title="LlamaIndex Agent",
    description="A LlamaIndex agent integrated with CopilotKit",
    version="1.0.0"
)

# Include the router
app.include_router(agentic_chat_router)

# Health check endpoint
@app.get("/health")
async def health_check():
    return {"status": "healthy", "agent": "llamaindex"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="localhost", port=8641)  # CHANGED: port 8641 (doc: 8000; QA-RULES §4)
