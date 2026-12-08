# showcase/ (verbatim)

`agents/subagents_agent.py`, `agents/_openai_models.py` and `agents/__init__.py` are copied unchanged from
the CopilotKit showcase, `showcase/integrations/llamaindex/src/agents/` (CopilotKit/CopilotKit, commit
a358fa06). The Sub-agents page (docs.copilotkit.ai/angular/llamaindex/multi-agent/subagents) quotes this
file as `src/agents/subagents_agent.py`, but its excerpts stop before `_stringify_outcome` and the
supervisor router, and import `agents._openai_models`, which the page never shows (FINDINGS.md minor note).
`agent_server.py` puts `showcase/` on `sys.path` so `agents.*` resolves as in the showcase.
