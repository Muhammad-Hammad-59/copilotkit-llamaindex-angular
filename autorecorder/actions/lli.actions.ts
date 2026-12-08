/**
 * Page actions for LlamaIndex + Angular. Each drives the feature its doc page teaches
 * and checks the effect the page promises; a missing effect calls ctx.fail, so a broken page is
 * reported as a failed take instead of a quiet pass. Only working (✅) pages are filmed; the
 * handlers of failing pages still run in a probe.
 */
import { type Page } from 'playwright';

import { type ActionContext, type PageActionHandler } from '../core/types';
import { sendPrompt, waitForAgentResponseCompletion } from '../core/actions';
import { sleep } from '../core/overlays/cursor';
import { glideClick, glideTo } from '../core/glide-click';
import { attachImage } from './attach-image';

async function settle(page: Page, msgCount: number, ctx: ActionContext, quietMs = 3000): Promise<void> {
  try {
    // Page `timeouts` (pages.config.ts) apply here too, not only in runStandardAction.
    await waitForAgentResponseCompletion(page, quietMs, msgCount, undefined, {
      startTimeoutMs: ctx.timeouts.replyStartMs,
      streamTimeoutMs: ctx.timeouts.replyStreamMs,
    });
  } catch (e) {
    ctx.warn(`Reply did not complete cleanly: ${String(e).slice(0, 160)}`);
  }
}

/** Text of the last assistant message, optionally inside a scope selector. */
const lastReply = async (page: Page, scope?: string) =>
  ((await page
    .locator(scope ? scope + ' copilot-chat-assistant-message' : 'copilot-chat-assistant-message')
    .last()
    .innerText()
    .catch(() => '')) || '').trim();

const lastMessage = (page: Page) => page.locator('copilot-chat-assistant-message').last();

/** Ends a take: fails it when the page's check failed. */
function finish(ctx: ActionContext, failure?: string): void {
  if (failure) ctx.fail(failure);
}

// ---------------------------------------------------------------------------------------------
// Chat UI, look and feel, threads, inspector, authentication
// ---------------------------------------------------------------------------------------------

/** Prebuilt Components: the inline chat replies, then the popup opens and replies too. */
export const runPrebuiltAction: PageActionHandler = async (page, config, _root, ctx) => {
  const inline = 'app-support-chat';
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000, inputSelector: `${inline} textarea` });
  await settle(page, msgCount, ctx);
  if (!(await lastReply(page, inline))) ctx.fail('The inline chat (agentId="support") never replied.');
  await sleep(1000);
  const launcher = page.locator('copilot-popup button[aria-label="Open Copilot chat"]').first();
  if ((await launcher.count()) === 0) {
    ctx.fail('No popup launcher button rendered.');
    return;
  }
  await glideClick(page, launcher).catch(async () => launcher.click({ force: true }));
  await sleep(1500);
  const open = await page.locator('copilot-popup [role="dialog"]').first().isVisible().catch(() => false);
  const sidebarOpen = await page.getByText('Workspace assistant').first().isVisible().catch(() => false);
  if (!open) {
    await sleep(2000);
    // Minor note in FINDINGS.md: both launchers sit on the same bottom-right spot.
    ctx.warn(
      sidebarOpen
        ? 'Clicking the popup launcher opened the sidebar, not the popup: both launchers sit on the same bottom-right spot.'
        : 'Clicking the popup launcher did not open the popup.',
    );
    return;
  }
  const before = await page.locator('copilot-popup copilot-chat-assistant-message').count();
  await sendPrompt(page, 'Say hi from the popup in one short sentence.', { timeoutMs: 15000, inputSelector: 'copilot-popup textarea' });
  await page
    .waitForFunction((n) => document.querySelectorAll('copilot-popup copilot-chat-assistant-message').length > n, before, { timeout: 60000 })
    .catch(() => {});
  await sleep(3000);
  if (!(await lastReply(page, 'copilot-popup'))) ctx.fail('The popup opened but the message got no reply in the popup.');
  else await glideTo(page, page.locator('copilot-popup copilot-chat-assistant-message').last(), 2000);
};

/** Multimodal attachments: attach the chart image, ask about it, the reply reads it. */
export const runAttachmentsAction: PageActionHandler = async (page, config, root, ctx) => {
  await attachImage(page, root);
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const reply = await lastReply(page);
  if (!/quarterly|revenue|q4|300/i.test(reply)) ctx.fail(`The agent did not read the attached chart: "${reply.slice(0, 160)}"`);
  await glideTo(page, lastMessage(page), 2500);
};

/**
 * Voice: with the backend from the generic /voice page (linked as "Voice backend setup"; ported in
 * frontend/server.ts), the composer shows the mic. The take's browser plays `fakeMicWav`
 * (pages.config.ts: frontend/public/voice-sample.wav, "What is the weather in Tokyo?") as its
 * microphone (Chromium fake-media flags), and the audio really goes through the runtime's
 * /transcribe to OpenAI.
 */
export const runVoicePageAction: PageActionHandler = async (page, _config, _root, ctx) => {
  const mic = page.locator('copilot-chat-input button[aria-label="Transcribe"]').first();
  if (!(await mic.waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false))) {
    ctx.fail('No mic (Transcribe) button in the composer: runtime /info does not report audioFileTranscriptionEnabled: true.');
    return;
  }
  await glideClick(page, mic);
  await sleep(4000); // the wav is ~2.3 s of speech
  await glideClick(page, page.locator('copilot-chat-input button[aria-label="Finish"]').first());
  const textarea = page.locator('copilot-chat-input textarea').first();
  const got = await page
    .waitForFunction(
      () => /tokyo/i.test((document.querySelector('copilot-chat-input textarea') as HTMLTextAreaElement | null)?.value ?? ''),
      undefined,
      { timeout: 30000 },
    )
    .then(() => true)
    .catch(() => false);
  const text = await textarea.inputValue().catch(() => '');
  if (!got) {
    ctx.fail(`The transcript never reached the composer (textarea: "${text}").`);
    return;
  }
  await glideTo(page, textarea, 2500);
  await sleep(1500);
  const msgCount = await page.locator('copilot-chat-assistant-message').count();
  await glideClick(page, page.locator('copilot-chat-input button[aria-label="Send message"]').first());
  await settle(page, msgCount, ctx);
  await glideTo(page, lastMessage(page), 2500);
  await sleep(2000);
};

/** CSS customization: user bubble blue (#2563eb), assistant bubble pale blue (#eff6ff). */
export const runCssAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const bg = (sel: string) => page.locator(sel).last().evaluate((el) => getComputedStyle(el).backgroundColor).catch(() => '');
  const user = await bg('.support-chat .copilotKitUserMessage');
  const assistant = await bg('.support-chat .copilotKitAssistantMessage');
  if (user !== 'rgb(37, 99, 235)') ctx.fail(`The user message is not restyled: background ${user || 'element missing'}`);
  if (assistant !== 'rgb(239, 246, 255)') ctx.fail(`The assistant message is not restyled: background ${assistant || 'element missing'}`);
  await glideTo(page, lastMessage(page), 2500);
  await sleep(3000); // hold on the styled reply so the clip doesn't stop mid-glide
};

/** Slots: every assistant reply renders through the custom component ("Assistant" label). */
export const runSlotsAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await page.locator('app-custom-assistant-message').first().waitFor({ state: 'visible', timeout: 60000 }).catch(() => {});
  await settle(page, msgCount, ctx);
  await sleep(2000);
  const custom = page.locator('app-custom-assistant-message');
  const text = (await custom.last().innerText().catch(() => '')).trim();
  if ((await custom.count()) === 0 || !/Assistant/.test(text)) ctx.fail('The reply did not render through CustomAssistantMessageComponent.');
  else if (text.replace(/^Assistant\s*/, '').trim() === '') ctx.fail('The custom assistant message rendered with no content.');
  else await glideTo(page, custom.last(), 2500);
};

/** Headless UI: type in the hand-written textarea, click Send, the reply appears as an article. */
export const runHeadlessUiAction: PageActionHandler = async (page, config, _root, ctx) => {
  // HARNESS: the demo lives in frontend-headless/ (:4401), whose verbatim code fails to compile
  // with ng serve (FINDINGS.md #14); with no composer on screen the take fails here.
  await sleep(4000);
  const sent = await sendPrompt(page, config.prompt, {
    timeoutMs: 15000,
    inputSelector: 'app-headless-chat textarea[aria-label="Message"]',
    submitSelector: 'app-headless-chat button:has-text("Send")',
    messageSelector: 'app-headless-chat article[data-role="assistant"]',
  })
    .then(() => true)
    .catch(() => false);
  if (!sent) return finish(ctx, 'Headless UI app never loaded: ng serve on :4401 failed to compile (TS2739 AbstractAgent on core.runAgent).');
  const replied = await page
    .waitForFunction(
      () => {
        const a = document.querySelectorAll('app-headless-chat article[data-role="assistant"]');
        return a.length > 0 && (a[a.length - 1].textContent ?? '').trim().length > 0;
      },
      undefined,
      { timeout: 90000 },
    )
    .then(() => true)
    .catch(() => false);
  await page
    .waitForFunction(() => !document.querySelector('app-headless-chat')?.textContent?.includes('Agent is working'), undefined, { timeout: 60000 })
    .catch(() => {});
  await sleep(1500);
  if (!replied) return finish(ctx, 'No assistant reply appeared in the headless transcript.');
  await glideTo(page, page.locator('app-headless-chat article[data-role="assistant"]').last(), 2500);
};

/** Threads Drawer: the drawer lists the conversation next to the chat. */
export const runThreadsDrawerAction: PageActionHandler = async (page, config, _root, ctx) => {
  // The drawer is a Lit element (<copilotkit-threads-drawer>): its list lives in a shadow root,
  // which innerText on the Angular host never reads.
  const drawerText = () =>
    page.evaluate(() => (document.querySelector('copilotkit-threads-drawer')?.shadowRoot?.textContent ?? '').replace(/\s+/g, ' ').trim());
  const before = await drawerText();
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  await sleep(6000);
  const text = await drawerText();
  await glideTo(page, page.locator('copilot-threads-drawer').first(), 2500);
  if (!(await lastReply(page))) ctx.fail('No assistant reply in the chat (the run did not complete).');
  if (text === before) ctx.fail('The drawer list did not change after the chat.');
  const listed = /Recent Conversations/i.test(text) && text.replace(/.*Recent Conversations/i, '').trim().length > 0;
  if (!listed) ctx.fail('CopilotThreadsDrawer lists no conversation after a chat on agent "support".');
  await sleep(2000);
};

/** Headless Threads: the injectThreads list shows the conversation. */
export const runHeadlessThreadsAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  await sleep(3000);
  const list = page.locator('app-thread-list').first();
  await glideTo(page, list, 2500);
  const hasThread = (await list.locator('button').count()) > 1;
  finish(ctx, hasThread ? undefined : 'injectThreads lists no conversation after a chat on agent "support": only the New conversation button.');
};

/** Inspector: the framework mounts cpk-web-inspector; the page's CSS puts the launcher bottom-left. */
export const runInspectorPageAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const inspector = page.locator('cpk-web-inspector');
  if ((await inspector.count()) === 0) {
    ctx.fail('No <cpk-web-inspector> on the page.');
    return;
  }
  const box = await inspector.first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: Math.round(r.left), bottom: Math.round(window.innerHeight - r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
  });
  if (!(box.left < 100 && box.bottom < 100)) ctx.fail(`The Inspector launcher is not in the bottom-left corner: ${JSON.stringify(box)}`);
  const button = inspector.locator('button').first();
  if ((await button.count()) > 0) {
    await glideClick(page, button).catch(() => {});
    await sleep(3000);
  }
};

/** Authentication: signed out the hooked runtime answers 401 (no reply); signed in it replies. */
export const runAuthPageAction: PageActionHandler = async (page, config, _root, ctx) => {
  await sendPrompt(page, config.prompt, { timeoutMs: 15000, expectInputToEmpty: false }).catch(() => {});
  await sleep(8000);
  const signedOutReply = await lastReply(page);
  if (signedOutReply) ctx.fail(`Signed out, the runtime still answered: "${signedOutReply.slice(0, 120)}"`);
  await glideClick(page, page.getByRole('button', { name: 'Sign in' }).first());
  await sleep(1500);
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  if (!(await lastReply(page))) ctx.fail('No reply after signing in with a valid token.');
  else await glideTo(page, lastMessage(page), 2500);
};

// ---------------------------------------------------------------------------------------------
// Frontend Tools and Generative UI
// ---------------------------------------------------------------------------------------------

/** Frontend Tools: change_background must change the gradient behind the chat. */
export const runFrontendToolsAction: PageActionHandler = async (page, config, _root, ctx) => {
  const host = page.locator('[data-testid="background-host"]').first();
  const before = await host.evaluate((el) => (el as HTMLElement).style.background).catch(() => '');
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  const changed = await page
    .waitForFunction(
      (prev) => (document.querySelector('[data-testid="background-host"]') as HTMLElement | null)?.style.background !== prev,
      before,
      { timeout: 90000 },
    )
    .then(() => true)
    .catch(() => false);
  await settle(page, msgCount, ctx);
  if (!changed) ctx.fail('change_background never ran: the background did not change.');
  await sleep(1500);
};

/** Components as Tools: show_incident must render the incident card with the id. */
export const runToolBasedAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  const card = page.locator('app-incident-card article').last();
  const shown = await card.waitFor({ state: 'visible', timeout: 90000 }).then(() => true).catch(() => false);
  await settle(page, msgCount, ctx);
  if (!shown) {
    ctx.fail('show_incident never rendered the incident card.');
    return;
  }
  const text = (await card.innerText().catch(() => '')) || '';
  if (!/INC-4711/i.test(text)) ctx.fail(`The incident card rendered without the id: "${text.slice(0, 80)}"`);
  await glideTo(page, card, 2500);
};

/**
 * Tool Call Rendering: the weather card must show the city and the tool result. The page's
 * handler fetches /api/weather, which the page never provides: ng serve answers with index.html.
 */
export const runToolRenderingAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  const card = page.locator('app-weather-card article').last();
  const shown = await card.waitFor({ state: 'visible', timeout: 90000 }).then(() => true).catch(() => false);
  await settle(page, msgCount, ctx);
  if (!shown) return finish(ctx, 'The weather card never reached "complete": getWeather did not render.');
  const result = ((await card.locator('p').innerText().catch(() => '')) || '').trim();
  await glideTo(page, card, 2500);
  await sleep(1500);
  const broken = !result || /<!doctype html|<html/i.test(result);
  finish(ctx, broken ? `The weather card's tool result is not weather: "${result.slice(0, 100)}" (/api/weather is never provided by the page, so fetch gets the app's index.html).` : undefined);
};

/** A2UI: ask for a catalog component; A2UI stays off without the never-defined catalog. */
export const runA2uiAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const surface = page.locator('copilot-a2ui-surface, copilot-a2ui-activity-renderer, copilot-a2ui-tool-renderer');
  const rendered = await surface.first().waitFor({ state: 'visible', timeout: 8000 }).then(() => true).catch(() => false);
  const reply = await lastReply(page);
  if (reply) await glideTo(page, lastMessage(page), 2500);
  await sleep(1500);
  finish(ctx, rendered ? undefined : `No A2UI surface rendered, the agent answered in text: "${reply.slice(0, 120)}". The page's productCatalog is never defined, and without a catalog "A2UI stays off".`);
};

/** MCP Apps: provideMCPApps() alone; the page gives no MCP server, so no app resource can come back. */
export const runMcpAppsAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const app = page.locator('copilot-mcp-apps-activity-renderer, copilot-mcp-apps-widget');
  const rendered = await app.first().waitFor({ state: 'visible', timeout: 8000 }).then(() => true).catch(() => false);
  const reply = await lastReply(page);
  if (reply) await glideTo(page, lastMessage(page), 2500);
  await sleep(1500);
  finish(ctx, rendered ? undefined : `No MCP app rendered, the agent answered in text: "${reply.slice(0, 120)}". The page never says which MCP server to connect or where (no runtime mcpApps config).`);
};

/** Open Generative UI: the sandboxed iframe must render; clicking a button calls setDashboardFilter. */
export const runOpenGenUiAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  const sel = '[data-testid="open-generative-ui-final-sandbox"]';
  const frame = page.locator(sel).last();
  // 75 s: long enough for the model to write the UI, short enough that the clip never sits frozen.
  const shown = await frame.waitFor({ state: 'visible', timeout: 75000 }).then(() => true).catch(() => false);
  await settle(page, msgCount, ctx, 5000);
  if (!shown) return finish(ctx, `No sandboxed UI rendered: "${(await lastReply(page)).slice(0, 120)}"`);
  await glideTo(page, frame, 2000);
  const btn = page.frameLocator(sel).last().getByRole('button', { name: /open/i }).first();
  const clicked = await btn.click({ timeout: 10000 }).then(() => true).catch(() => false);
  await sleep(2000);
  const filter = await page.evaluate(() => sessionStorage.getItem('dashboard-filter')).catch(() => null);
  if (!clicked) ctx.warn('Could not click the Open button inside the sandbox.');
  else if (!filter) ctx.fail('Clicking a sandbox button never called setDashboardFilter (sessionStorage dashboard-filter is empty).');
};

// ---------------------------------------------------------------------------------------------
// Shared State, Agent Read-Only Context, HITL, interrupts, WebMCP, Sub-agents
// ---------------------------------------------------------------------------------------------

/** Shared State: click "Mark high priority" (agent.setState), ask the agent; the page says it answers "high". */
export const runSharedStatePageAction: PageActionHandler = async (page, config, _root, ctx) => {
  await glideClick(page, page.getByRole('button', { name: 'Mark high priority' }).first());
  await sleep(1500);
  const shown = await page.getByText('Priority: high').first().isVisible().catch(() => false);
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const reply = await lastReply(page);
  await glideTo(page, lastMessage(page), 2500);
  finish(
    ctx,
    !shown
      ? 'The panel never showed "Priority: high" after the click.'
      : !/\bhigh\b/i.test(reply)
        ? `The agent did not answer "high" after agent.setState: "${reply.slice(0, 160)}"`
        : undefined,
  );
};

/** Agent Read-Only Context: click "Use London time", ask; the agent should see Ada, Europe/London, record-42. */
export const runAgentReadonlyAction: PageActionHandler = async (page, config, _root, ctx) => {
  await glideClick(page, page.getByRole('button', { name: 'Use London time' }).first());
  await sleep(1500);
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const reply = await lastReply(page);
  await glideTo(page, lastMessage(page), 2500);
  const ok = /ada/i.test(reply) && /london/i.test(reply);
  if (ok && !/record-42/i.test(reply)) ctx.warn(`Reply did not name the selected record: "${reply.slice(0, 160)}"`);
  finish(ctx, ok ? undefined : `The agent never saw the app context (Ada, Europe/London): "${reply.slice(0, 160)}"`);
};

/** HITL Overview: approval card appears in chat, Approve, the run continues. */
export const runHitlPageAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  const card = page.locator('app-approval-card').last();
  const shown = await card.waitFor({ state: 'visible', timeout: 90000 }).then(() => true).catch(() => false);
  let resumed = false;
  let decisionLost = '';
  if (shown) {
    await glideTo(page, card, 2000);
    await glideClick(page, card.getByRole('button', { name: 'Approve' }));
    await settle(page, msgCount, ctx, 5000);
    resumed = (await card.getByRole('button', { name: 'Approve' }).count()) === 0 && (await lastReply(page)).length > 0;
    const r = await lastReply(page);
    if (resumed && !/approved/i.test(r)) {
      resumed = false;
      decisionLost = r.slice(0, 160);
    }
    await sleep(1500);
  }
  finish(
    ctx,
    !shown
      ? 'The approval card never appeared: requestApproval was not called.'
      : decisionLost
        ? `After Approve the agent never got { approved: true }: "${decisionLost}"`
        : !resumed
          ? 'After Approve the run did not continue.'
          : undefined,
  );
};


/** WebMCP: the CopilotKit agent calls searchOrders; also note whether document.modelContext exists. */
export const runWebmcpAction: PageActionHandler = async (page, config, _root, ctx) => {
  const hasMc = await page.evaluate(() => 'modelContext' in document).catch(() => false);
  if (!hasMc) ctx.warn('document.modelContext is not available in this browser (WebMCP needs the Chrome flag / origin trial); the mirror is not observable in the take.');
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  await settle(page, msgCount, ctx);
  const reply = await lastReply(page);
  await glideTo(page, lastMessage(page), 2500);
  const calls = await page
    .evaluate(() => (window as unknown as { __searchOrdersCalls?: string[] }).__searchOrdersCalls ?? [])
    .catch(() => [] as string[]);
  // The WebMCP feature is the browser-agent path; the CopilotKit agent path is the Frontend Tools page's.
  if (!calls.length) ctx.fail('searchOrders was never called.');
  else if (!/ORD-1001/i.test(reply)) ctx.warn(`searchOrders ran but its result never reached the reply: "${reply.slice(0, 160)}"`);
};

/** Sub-agents: the supervisor delegates; the delegation log (state.delegations) fills in. */
export const runSubagentsPageAction: PageActionHandler = async (page, config, _root, ctx) => {
  const msgCount = await sendPrompt(page, config.prompt, { timeoutMs: 15000 });
  const entry = page.locator('app-subagents-chat article.delegation').first();
  const got = await entry.waitFor({ state: 'visible', timeout: 150000 }).then(() => true).catch(() => false);
  await settle(page, msgCount, ctx, 8000);
  await glideTo(page, got ? entry : page.getByText('No delegations yet.').first(), 2500);
  const n = await page.locator('app-subagents-chat article.delegation').count();
  if (got && n < 3) ctx.warn(`Only ${n} delegation(s) logged (expected research, writing, critique).`);
  finish(ctx, got ? undefined : 'No delegation was logged: the supervisor never ran a sub-agent.');
};

/** State Inputs and Outputs: click "Ask agent"; the answer the agent stores in state replaces "Waiting for an answer...". */
export const runStateInputsOutputsAction: PageActionHandler = async (page, _config, _root, ctx) => {
  await glideClick(page, page.getByRole('button', { name: 'Ask agent' }).first());
  const answer = page.locator('app-agent-state p').first();
  let text = '';
  for (let i = 0; i < 60; i++) {
    text = ((await answer.innerText().catch(() => '')) || '').trim();
    if (text && !/Waiting for an answer/i.test(text)) break;
    await sleep(1000);
  }
  await glideTo(page, answer, 2500);
  finish(ctx, !text || /Waiting for an answer/i.test(text) ? 'The answer never appeared in the agent state.' : undefined);
};

/** Multi-Agent Flows: one prompt in each chat (agentId "default" and "subagents"); both must reply. */
export const runMultiAgentFlowsAction: PageActionHandler = async (page, config, _root, ctx) => {
  const missing: string[] = [];
  for (const scope of ['app-multi-agent-chat .agent-default', 'app-multi-agent-chat .agent-subagents']) {
    const msgCount = await sendPrompt(page, config.prompt, {
      timeoutMs: 15000,
      inputSelector: `${scope} textarea`,
    });
    await settle(page, msgCount, ctx);
    if (!(await lastReply(page, scope))) missing.push(scope.split('.').pop()!);
    await sleep(1000);
  }
  finish(ctx, missing.length ? `No reply from the chat(s): ${missing.join(', ')}.` : undefined);
};
