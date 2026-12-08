import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BackendHealth } from '../components/backend-health';
import { RouteHeader } from '../components/route-header';
import { Callout, Panel, SourceCode } from '../components/ui';
import { DOC_SYNC_DATE, NAV } from '../lib/nav-config';

@Component({
  selector: 'app-introduction-page',
  imports: [RouterLink, RouteHeader, BackendHealth, Panel, Callout, SourceCode],
  template: `
    <app-route-header path="/" />

    <div class="space-y-6">
      <app-backend-health />

      <ui-panel heading="What this is">
        <p class="text-sm text-slate-700">
          A navigable test harness for the Angular + LlamaIndex
          section of the CopilotKit docs. Every guide listed in the sidebar is a
          route, and each route runs the code its doc page gives. Docs snapshot:
          {{ docSyncDate }}.
        </p>
        <p class="mt-3 text-sm text-slate-700">
          Routes with a live feature are split in two: the route itself holds
          the exact source that runs, and
          <code class="rounded bg-slate-100 px-1">&lt;route&gt;/demo</code>
          holds just the running feature with no page chrome.
        </p>
      </ui-panel>

      <ui-panel heading="Architecture">
        <pre
          class="overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs leading-relaxed text-slate-100"
        ><code>Browser (Angular 22, ng serve on localhost:4400)
  &#124;  &#64;copilotkit/angular — provideCopilotKit, copilot-chat, signal APIs
  &#124;  POST http://localhost:8640/api/copilotkit
  v
Copilot Runtime  ·  localhost:8640        &#8592; Node, frontend/server.ts
  &#124;  agents: &#123; default, support, ... &#125; &#8594; new LlamaIndexAgent(&#123; url new HttpAgent(&#123; url &#125;)#125;)
  &#124;  POST http://localhost:8641/&lt;agent&gt;  &#8592; AG-UI over SSE
  v
LlamaIndex  ·  localhost:8641   &#8592; Python / FastAPI, backend/agent_server.py
  v
OpenAI</code></pre>

        <p class="mt-3 text-sm text-slate-700">
          Angular has no server route, so the runtime is its own Node process.
          The model key only ever reaches the agent server.
        </p>
      </ui-panel>

      <ui-callout title="Every server must be running">
        The chat will not stream if any process is down. Start everything with
        <code>bash start-all.sh</code> from the repo root.
      </ui-callout>

      <ui-panel heading="Routes">
        <ul class="space-y-4 text-sm">
          @for (group of nav; track group.title) {
            <li>
              <p class="font-semibold text-slate-900">{{ group.title }}</p>
              <ul class="mt-1 space-y-1">
                @for (route of group.routes; track route.path) {
                  <li>
                    <a
                      [routerLink]="route.path"
                      class="text-blue-700 underline decoration-dotted"
                      >{{ route.title }}</a
                    >
                    <span class="text-slate-600"> — {{ route.summary }}</span>
                  </li>
                }
              </ul>
            </li>
          }
        </ul>
      </ui-panel>

      <ui-panel heading="The runtime binding">
        <p class="mb-3 text-sm text-slate-700">
          This is the file that ties CopilotKit to the agent server. It is read
          off disk at build time, so what you see is what runs.
        </p>
        <ui-source path="server.ts" />
      </ui-panel>
    </div>
  `,
})
export default class IntroductionPage {
  protected readonly nav = NAV;
  protected readonly docSyncDate = DOC_SYNC_DATE;
}
