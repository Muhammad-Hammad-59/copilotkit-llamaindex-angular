// Doc: WebMCP "Expose every tool" (src/app/app.config.ts), verbatim. Not mounted: the demo keeps
// the quickstart app.config so the other pages are unaffected; the page's own demo uses webmcp on one tool.
import { ApplicationConfig } from "@angular/core";
import { provideCopilotKit } from "@copilotkit/angular";

export const appConfig: ApplicationConfig = {
  providers: [
    provideCopilotKit({
      runtimeUrl: "/api/copilotkit",
      defaultWebMCPTools: true,
    }),
  ],
};
