import { Component } from '@angular/core';

import { RouteHeader } from '../components/route-header';
import { Callout, Panel, SourceCode, TryIt } from '../components/ui';

@Component({
  selector: 'app-quickstart-page',
  imports: [RouteHeader, Panel, Callout, TryIt, SourceCode],
  template: `
    <app-route-header path="/quickstart" />

    <div class="space-y-6">
      <ui-try-it>
        <p class="mt-1 text-slate-700">
          Open the demo and send a message.
        </p>
        <p class="mt-2 text-slate-700">
          <strong>Pass:</strong> the reply streams in and renders as markdown.
          <strong>Fail:</strong> nothing streams — check the connection panel on
          the Introduction route; one of the servers is down.
        </p>
      </ui-try-it>

      <ui-panel heading="1 · The runtime, with a LlamaIndexAgent">
        <p class="mb-3 text-sm text-slate-700">
          The Angular quickstart shows no runtime server, so this Node listener
          (marked HARNESS) registers the agent server as the
          <code>default</code> agent at <code>/api/copilotkit</code> with the
          <code>LlamaIndexAgent</code> from <code>&#64;ag-ui/llamaindex</code>
          (FINDINGS.md minor note).
        </p>
        <ui-source path="server.ts" />
      </ui-panel>

      <ui-panel heading="2 · Import the styles">
        <ui-source path="src/styles.css" note="first ~10 lines are the doc step" />
      </ui-panel>

      <ui-panel heading="3 · Connect to Copilot Runtime">
        <p class="mb-3 text-sm text-slate-700">
          One provider at the application root; the quickstart needs only
          <code>runtimeUrl</code>.
        </p>
        <ui-source path="src/app/app.config.ts" />
      </ui-panel>

      <ui-panel heading="4 · Add the chat UI">
        <ui-source path="src/app/features/quickstart/quickstart-chat.ts" />
      </ui-panel>

      <ui-callout title="Verify the runtime before blaming the frontend">
        <code>http://localhost:8640/api/copilotkit/info</code> should list the
        registered agents. The Introduction route probes exactly that.
      </ui-callout>
    </div>
  `,
})
export default class QuickstartPage {}
