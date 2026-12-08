# Findings: CopilotKit docs, LlamaIndex + Angular

Open doc defects for https://docs.copilotkit.ai/angular/llamaindex (Angular pages). Page statuses come from the team's QA status document (`team-testing-doc.docx`, "LlamaIndex", Angular Guides) and, for pages it has no row for (CSS Customization, Voice, A2UI, MCP Apps, Open Generative UI), from the owner (2026-12-08: ✅); no page was probed to set its status. Numbers are stable IDs (code cites `FINDINGS.md #N`); gaps are removed findings.

Stack: `@copilotkit/angular` 0.6.0, `@copilotkit/runtime` 1.85.0 (`@copilotkit/core` 1.85.0), `@ag-ui/client` 1.0.4, `@ag-ui/llamaindex` 0.3.0, `@angular/core` 22.1.4 · `llama-index` 0.14.26 (`llama-index-core` 0.14.26), `llama-index-llms-openai` 0.9.1, `llama-index-llms-openai-like` 0.9.0, `llama-index-protocols-ag-ui` 0.7.0, FastAPI 0.165.2 / uvicorn 0.56.0, model gpt-6-luna · Node 26.13.1, npm 11.20.0, Python 3.13 (uv) · Microsoft Windows 10 Home · docs snapshot 2026-12-08. CI installs npm `latest` CopilotKit / AG-UI each run (`VERSIONS.md`).

## Dev blockers (seen with `ng serve` and normal use of the page)

### [Agent Read-Only Context](https://docs.copilotkit.ai/angular/llamaindex/shared-state/agent-readonly)
**#1 The agent does not use the read-only context as documented.**
- **Doc:** `connectAgentContext` / `CopilotKitAgentContext` give the agent read-only app context (the signed-in user, timezone and selected record).
- **Result (team QA document):** ❌ Not Working (LlamaIndex, Angular Guides; no reason recorded).

## Minor notes

- [Quickstart](https://docs.copilotkit.ai/angular/llamaindex): "Connect the selected agent backend" is only a callout to the Copilot Runtime guide, whose examples are a Next.js route and `BuiltInAgent`; no LlamaIndex agent and no Angular runtime server are shown. The team QA document marks it ✅. Harness: the LlamaIndex quickstart's `main.py` (`backend/main.py`) and a Node runtime with `LlamaIndexAgent` (`frontend/server.ts`, `ADDED:`).
- Headless UI: the page's `copilotKit.core.runAgent({ agent })` fails `ng serve` locally with the lockfile's packages (TS2739, `AbstractAgent` from two `@ag-ui/client` copies); the team QA document marks it ✅. It runs alone in `frontend-headless/`.
- Tool Call Rendering: the weather tool fetches `/api/weather`, which the page leaves to the reader.
- Multi-Agent Flows: the only snippet is React (`<CopilotKit agent="…">`); the Angular way is only the last sentence ("give each chat component … its own `agentId`"). Kept in `frontend/doc-verbatim/multi-agent-flows/`.
- State Inputs and Outputs: the callout says "`useAgent`" (React) and "`my_agent` from the quickstart"; the Angular quickstart registers `default`, so `my_agent` must be added to the runtime by hand (`frontend/server.ts`, `CHANGED:`). "Give it a try" mentions a React sample the Angular page doesn't show.
- WebMCP: "Keep one tool private" shows a React `DeleteOrder.tsx` (`useFrontendTool`) on the Angular page; `deleteOrder()` and `searchOrders` are never defined. Kept in `frontend/doc-verbatim/webmcp/`.
- Sub-agents: the Python excerpts stop before `_stringify_outcome` and the supervisor router, and import `agents._openai_models`, which is never shown; the harness uses the showcase file the page quotes (`backend/showcase/`). The Angular snippet is a class fragment (`readDelegations`, `subAgentRendererConfig` never defined). The page also mentions the Built-in Agent and a LangGraph `operator.add` reducer that aren't on it.
- MCP Apps, Open Generative UI: `runtimeUrl: "/api/copilotkit"` assumes a same-origin runtime the Angular setup doesn't have.
- "Next steps" links drop `/llamaindex` (e.g. `/angular/prebuilt-components`).

## Build-only

None recorded.
