# Sub-Agents

> Decompose work across multiple specialized agents with a visible delegation log.

<!-- interactive demo: subagents -->

## What is this? [#what-is-this]

Sub-agents are the canonical multi-agent pattern: a top-level
**supervisor** LLM orchestrates one or more specialized **sub-agents**
by exposing each of them as a tool. The supervisor decides what to
delegate, the sub-agents do their narrow job, and their results flow
back up to the supervisor's next step.

This is fundamentally the same shape as tool-calling, but each "tool"
is itself a full-blown agent with its own system prompt and (often) its
own tools, memory, and model.

## When should I use this? [#when-should-i-use-this]

Reach for sub-agents when a task has distinct specialized sub-tasks
that each benefit from their own focus:

- **Research → Write → Critique** pipelines, where each stage needs a
  different system prompt and temperature.
- **Router + specialists**, where one agent classifies the request and
  dispatches to the right expert.
- **Divide-and-conquer**, for any problem that fits cleanly into parallel
  or sequential sub-problems.

The example below uses the Research → Write → Critique shape as the
canonical example.

## Setting up sub-agents [#setting-up-sub-agents]

Define one agent per role, each with its own system prompt:

```python title="src/agents/subagents_agent.py"
import logging
import os
import uuid
from typing import Annotated, Any

from llama_index.core.agent.workflow import FunctionAgent
from llama_index.core.workflow import Context
from agents._openai_models import OpenAI
from llama_index.protocols.ag_ui.router import get_ag_ui_workflow_router

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Sub-agents — one FunctionAgent per role, each with its own system prompt.
# These are stand-alone agents the supervisor cannot share memory with;
# the supervisor only sees the final text the sub-agent returns.
# ---------------------------------------------------------------------------

_openai_kwargs = {}
if os.environ.get("OPENAI_BASE_URL"):
    _openai_kwargs["api_base"] = os.environ["OPENAI_BASE_URL"]

_SUB_LLM = OpenAI(model="gpt-6-luna", **_openai_kwargs)

_RESEARCH_SYSTEM = (
    "You are a research sub-agent. Given a topic, produce a concise "
    "bulleted list of 3-5 key facts. No preamble, no closing."
)
_WRITING_SYSTEM = (
    "You are a writing sub-agent. Given a brief and optional source "
    "facts, produce a polished 1-paragraph draft. Be clear and concrete. "
    "No preamble."
)
_CRITIQUE_SYSTEM = (
    "You are an editorial critique sub-agent. Given a draft, give 2-3 "
    "crisp, actionable critiques. No preamble."
)


def _build_sub_agent(system_prompt: str, name: str) -> FunctionAgent:
    # `timeout=60` so a stalled sub-agent run can never wedge the
    # supervisor's tool call indefinitely.
    return FunctionAgent(
        name=name,
        description=system_prompt,
        llm=_SUB_LLM,
        tools=[],
        system_prompt=system_prompt,
        timeout=60,
    )


_research_sub = _build_sub_agent(_RESEARCH_SYSTEM, "research_sub")
_writing_sub = _build_sub_agent(_WRITING_SYSTEM, "writing_sub")
_critique_sub = _build_sub_agent(_CRITIQUE_SYSTEM, "critique_sub")
```

Each sub-agent is an isolated agent call with its own model, system
prompt, and optional tools. They don't share memory or tools with the
supervisor; the supervisor only ever sees what the sub-agent returns.

Keep sub-agent system prompts narrow and focused. The point of this pattern
is that each one does one thing well. If a sub-agent needs to know
the whole user context to do its job, that's a signal the boundary is
wrong.

## Exposing sub-agents as tools [#exposing-sub-agents-as-tools]

The supervisor delegates by calling tools. Each delegation tool is a thin
wrapper around a specialized agent call that:

1. Runs the sub-agent on the supplied `task` string.
2. Records the delegation into a `delegations` slot in [shared agent
   state](/angular/llamaindex/shared-state) (so the UI can render a live log). In the Built-in Agent
   example, the tool code below does not write this entry. The agent
   loop writes it: after each delegation tool result, the loop emits a
   `STATE_DELTA` event that sets `/delegations`.
3. Returns the sub-agent's final message as the tool result, which the
   supervisor sees on its next turn.

```python title="src/agents/subagents_agent.py"
import logging
import os
import uuid
from typing import Annotated, Any

from llama_index.core.agent.workflow import FunctionAgent
from llama_index.core.workflow import Context
from agents._openai_models import OpenAI
from llama_index.protocols.ag_ui.router import get_ag_ui_workflow_router

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Sub-agents — one FunctionAgent per role, each with its own system prompt.
# These are stand-alone agents the supervisor cannot share memory with;
# the supervisor only sees the final text the sub-agent returns.
# ---------------------------------------------------------------------------

_openai_kwargs = {}
if os.environ.get("OPENAI_BASE_URL"):
    _openai_kwargs["api_base"] = os.environ["OPENAI_BASE_URL"]

_SUB_LLM = OpenAI(model="gpt-6-luna", **_openai_kwargs)

_RESEARCH_SYSTEM = (
    "You are a research sub-agent. Given a topic, produce a concise "
    "bulleted list of 3-5 key facts. No preamble, no closing."
)
_WRITING_SYSTEM = (
    "You are a writing sub-agent. Given a brief and optional source "
    "facts, produce a polished 1-paragraph draft. Be clear and concrete. "
    "No preamble."
)
_CRITIQUE_SYSTEM = (
    "You are an editorial critique sub-agent. Given a draft, give 2-3 "
    "crisp, actionable critiques. No preamble."
)


def _build_sub_agent(system_prompt: str, name: str) -> FunctionAgent:
    # `timeout=60` so a stalled sub-agent run can never wedge the
    # supervisor's tool call indefinitely.
    return FunctionAgent(
        name=name,
        description=system_prompt,
        llm=_SUB_LLM,
        tools=[],
        system_prompt=system_prompt,
        timeout=60,
    )


_research_sub = _build_sub_agent(_RESEARCH_SYSTEM, "research_sub")
_writing_sub = _build_sub_agent(_WRITING_SYSTEM, "writing_sub")
_critique_sub = _build_sub_agent(_CRITIQUE_SYSTEM, "critique_sub")


class _SubAgentError(Exception):
    """Raised when a sub-agent invocation fails.

    Carries a user-facing message safe to surface in the delegation log.
    """


async def _invoke_sub_agent(agent: FunctionAgent, task: str) -> str:
    """Run a sub-agent on `task` and return its final response text."""
    try:
        response = await agent.run(user_msg=task)
    except Exception as exc:  # noqa: BLE001 - we re-raise with safe message
        logger.exception("subagent: FunctionAgent.run failed")
        raise _SubAgentError(
            f"sub-agent call failed: {exc.__class__.__name__} "
            "(see server logs for details)"
        ) from exc

    text = str(response).strip()
    if not text:
        raise _SubAgentError("sub-agent returned empty text")
    return text


# ---------------------------------------------------------------------------
# Delegation log helpers (mutate state["delegations"] in place)
# ---------------------------------------------------------------------------


async def _append_running_delegation(ctx: Context, *, sub_agent: str, task: str) -> str:
    """Append a `running` delegation entry; return its id."""
    state: dict[str, Any] = await ctx.store.get("state", default={})
    delegations = list(state.get("delegations") or [])
    entry_id = str(uuid.uuid4())
    delegations.append(
        {
            "id": entry_id,
            "sub_agent": sub_agent,
            "task": task,
            "status": "running",
            "result": "",
        }
    )
    state["delegations"] = delegations
    await ctx.store.set("state", state)
    return entry_id


async def _finalize_delegation(
    ctx: Context, *, entry_id: str, status: str, result: str
) -> None:
    """Replace the matching entry's status + result.

    If the entry has gone missing (e.g. another writer replaced
    `state['delegations']` mid-turn) we log loudly and skip — slipping in
    a synthetic entry with `sub_agent='unknown'` would render as
    undefined badge text in `delegation-log.tsx`.
    """
    state: dict[str, Any] = await ctx.store.get("state", default={})
    delegations = list(state.get("delegations") or [])
    for entry in delegations:
        if entry.get("id") == entry_id:
            entry["status"] = status
            entry["result"] = result
            state["delegations"] = delegations
            await ctx.store.set("state", state)
            return
    logger.warning(
        "subagent: delegation entry %s missing on update — final %s "
        "state will not be rendered",
        entry_id,
        status,
    )


async def _delegate(
    ctx: Context, *, sub_agent_name: str, agent: FunctionAgent, task: str
) -> dict[str, Any]:
    """Append a running entry, run the sub-agent, finalize the entry."""
    entry_id = await _append_running_delegation(
        ctx, sub_agent=sub_agent_name, task=task
    )
    try:
        result = await _invoke_sub_agent(agent, task)
    except _SubAgentError as exc:
        await _finalize_delegation(
            ctx, entry_id=entry_id, status="failed", result=str(exc)
        )
        return {"status": "failed", "error": str(exc)}

    await _finalize_delegation(
        ctx, entry_id=entry_id, status="completed", result=result
    )
    return {"status": "completed", "result": result}


# ---------------------------------------------------------------------------
# Supervisor tools — each delegates to one sub-agent.
# ---------------------------------------------------------------------------


async def research_agent(
    ctx: Context,
    task: Annotated[
        str,
        "Research brief — the topic / question to gather facts on.",
    ],
) -> str:
    """Delegate a research task to the research sub-agent.

    Use for: gathering facts, background, definitions, statistics.
    Returns a JSON-ish string of {status, result|error}.
    """
    outcome = await _delegate(
        ctx,
        sub_agent_name="research_agent",
        agent=_research_sub,
        task=task,
    )
    return _stringify_outcome(outcome)


async def writing_agent(
    ctx: Context,
    task: Annotated[
        str,
        "Writing brief — include relevant facts from prior research.",
    ],
) -> str:
    """Delegate a drafting task to the writing sub-agent.

    Use for: producing a polished paragraph, draft, or summary. Pass
    relevant facts from prior research inside `task`.
    """
    outcome = await _delegate(
        ctx,
        sub_agent_name="writing_agent",
        agent=_writing_sub,
        task=task,
    )
    return _stringify_outcome(outcome)


async def critique_agent(
    ctx: Context,
    task: Annotated[str, "The draft to critique."],
) -> str:
    """Delegate a critique task to the critique sub-agent.

    Use for: reviewing a draft and suggesting concrete improvements.
    """
    outcome = await _delegate(
        ctx,
        sub_agent_name="critique_agent",
        agent=_critique_sub,
        task=task,
    )
    return _stringify_outcome(outcome)

```

If the excerpt uses a header-forwarding helper, such as `forwardingFetch` or `HeaderForwardingMiddleware`, leave it out of your app. The showcase uses it only to send request headers to its test server.

This is where CopilotKit's shared-state channel earns its keep: the
supervisor's tool calls mutate `delegations` as they happen, and the
frontend renders every new entry live.

<Callout type="warn">
  Give every delegation a stable `id` and merge new entries by that `id`. The
  client sends its copy of shared state back as run input on every run. A slot
  that appends everything it receives, such as a LangGraph
  `Annotated[list, operator.add]` reducer, adds those entries again. Then the
  log doubles when a thread continues. The LangGraph excerpt above uses
  `operator.add`, so in your app, write a reducer that merges by `id`.
</Callout>

## Rendering a live delegation log [#rendering-a-live-delegation-log]

On the frontend, the delegation log is a reactive render of the
`delegations` slot.

Read the selected agent's state through `injectAgentStore`, derive the
delegations with `computed`, and register one typed renderer for each sub-agent
tool. The Angular Showcase uses this source:

```typescript title="features/agent-state/agent-state-feature.component.ts"
  private readonly agentStore = injectAgentStore(this.agentId);
  protected readonly delegations = computed(() =>
    readDelegations(this.agentStore().state()),
  );

  constructor() {
    if (this.feature === "subagents") {
      this.registerSubAgent("research_agent");
      this.registerSubAgent("writing_agent");
      this.registerSubAgent("critique_agent");
    }
  }

  private registerSubAgent(name: SubAgentName): void {
    registerRenderToolCall(subAgentRendererConfig(name));
  }
```

To stream each sub-agent's output token by token inside its log entry, see
[State streaming](/angular/llamaindex/shared-state/streaming).

The log grows in real time as the supervisor delegates. The user sees each
step while it happens, not a long spinner.
