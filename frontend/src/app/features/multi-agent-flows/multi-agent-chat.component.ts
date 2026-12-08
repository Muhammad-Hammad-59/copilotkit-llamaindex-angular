/**
 * ADDED: Multi-Agent Flows (https://docs.copilotkit.ai/angular/llamaindex/multi-agent-flows).
 * The page's only snippet is React (doc-verbatim/multi-agent-flows/provider.tsx). Its Angular guidance is the
 * last line: "To use several agents in one app, give each chat component or useAgent hook its own agentId."
 * Two chats in one app, each with its own agentId: `default` (the quickstart agent) and `subagents`
 * (the Sub-agents page's supervisor). Both are keys of the runtime's agents map (frontend/server.ts).
 */
import { Component } from '@angular/core';
import { CopilotChat } from '@copilotkit/angular';

@Component({
  selector: 'app-multi-agent-chat',
  imports: [CopilotChat],
  template: `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; height: 100%">
      <section class="agent-default" style="display: flex; flex-direction: column; min-height: 0">
        <h3 style="margin: 0 0 6px; font-size: 13px">agentId="default"</h3>
        <div style="flex: 1; min-height: 0"><copilot-chat agentId="default" /></div>
      </section>
      <section class="agent-subagents" style="display: flex; flex-direction: column; min-height: 0">
        <h3 style="margin: 0 0 6px; font-size: 13px">agentId="subagents"</h3>
        <div style="flex: 1; min-height: 0"><copilot-chat agentId="subagents" /></div>
      </section>
    </div>
  `,
})
export class MultiAgentChatComponent {}
