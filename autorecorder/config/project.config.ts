/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  ADAPT THIS FILE — 1 of 3
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Who this project is: which CopilotKit integration it tests, where its docs
 * live, and how its two services are reached and started.
 *
 * Everything else derives from this. Doc and demo URLs are built from
 * `docBaseUrl` and `frontendUrl`, so a page never repeats them and no page can
 * point at a different framework's docs by accident.
 *
 * `npm run doctor` rejects any field still set to REPLACE_ME, so a half-done
 * adaptation cannot pass as finished.
 */

/** Sentinel for values an adaptation must supply. Doctor fails while any remain. */
export const REPLACE_ME = 'REPLACE_ME' as const;

export interface ProjectConfig {
  /**
   * Doc slug, exactly as it appears in the URL:
   * `https://docs.copilotkit.ai/<framework>/...`
   * e.g. 'llamaindex'.
   */
  framework: string;

  /** Human name for logs and the README, e.g. 'LlamaIndex + Angular'. */
  frameworkLabel: string;

  /**
   * Filename prefix for exported videos. Files are named
   * `<videoPrefix>-<NN>-<videoName>.webm`, the index coming from page order.
   * Name it for both sides of the integration, `<AGENT>-<frontend>`, e.g. 'LLI-angular'.
   */
  videoPrefix: string;

  /** Doc root this repo tracks. Every page's docPath is appended to it. */
  docBaseUrl: string;

  /** Where the app runs. Every page's route is appended to it. */
  frontendUrl: string;

  /** Where the agent runs. Used only for the pre-flight health check. */
  backendUrl: string;

  /** Health path on the backend. The check falls back to `/docs` then `/`. */
  backendHealthPath: string;

  /** Printed verbatim when the pre-flight check fails, so the fix is copy-pasteable. */
  frontendStartCmd: string;
  backendStartCmd: string;

  /**
   * Appended to each page's route to reach the chrome-free demo.
   * Set to '' if this project's demos live directly on the route.
   */
  demoSuffix: string;

  /**
   * Project-wide overrides of the recorder's fixed waits. Optional; the
   * defaults in `core/timeouts.ts` suit a warm dev server. Raise
   * `demoNavMs` for a stack whose first request compiles the route.
   */
  timeouts?: Partial<import('../core/types').RecorderTimeouts>;

  /**
   * Frontend path the browser calls to reach the agent, relative to
   * `frontendUrl` — e.g. '/api/copilotkit'.
   *
   * Hit once before the first prompt of every recording. A dev server compiles
   * API routes lazily and only on first request, so without this the *page* is
   * ready while the endpoint behind it is not: the first POST then spends its
   * time compiling instead of answering, and the recorder reports that the agent
   * never replied. Measured here at 59s of compile inside a 74s request.
   *
   * The request is expected to fail (a GET against a POST-only route answers
   * 405); compiling it is the whole point. Set to '' to skip.
   */
  runtimeWarmPath: string;
}

export const PROJECT: ProjectConfig = {
  framework: 'llamaindex',
  frameworkLabel: 'LlamaIndex + Angular',
  videoPrefix: 'LLI-angular',

  // The Angular doc tree sits one level deeper: https://docs.copilotkit.ai/angular/llamaindex/...
  docBaseUrl: 'https://docs.copilotkit.ai/angular/llamaindex',

  // `ng serve` (4400) and the agent server (8641). Env-overridable, so a run can move off a busy port.
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:4400',
  backendUrl: process.env.BACKEND_URL || 'http://localhost:8641',
  // backend/agent_server.py serves GET /health; the AG-UI endpoints are POST-only.
  backendHealthPath: '/health',

  frontendStartCmd: './start-all.sh   (ng serve 4400, Copilot Runtime frontend/server.ts 8640)',
  backendStartCmd: './start-all.sh   (agent server backend/agent_server.py on 8641)',

  // Demo routes are `<route>/demo`, per frontend/src/app/app.routes.ts.
  demoSuffix: '/demo',

  // Angular has no server route to host the runtime, so it runs as its own Node process
  // (frontend/server.ts, 8640) and the browser posts across origins to it. The warm target is
  // therefore an absolute URL: /info is a real GET that exercises the runtime's connection to
  // the agent server before the first prompt.
  runtimeWarmPath: process.env.RUNTIME_URL || 'http://localhost:8640/api/copilotkit/info',
};

/** Absolute doc URL for a page's `docPath`. */
export function docUrlFor(docPath: string): string {
  // HARNESS: a page outside docBaseUrl may give a full URL.
  if (/^https?:\/\//.test(docPath)) return docPath;
  return `${PROJECT.docBaseUrl.replace(/\/$/, '')}/${docPath.replace(/^\//, '')}`;
}

/** Absolute demo URL for a page's `route`. */
export function demoUrlFor(route: string): string {
  return `${PROJECT.frontendUrl.replace(/\/$/, '')}/${route.replace(/^\//, '')}${PROJECT.demoSuffix}`;
}
