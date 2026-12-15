# Page Lantern

A standalone, in-page AI investigator launched by a bookmarklet. It is not an extension and does not use Helper. The overlay is an original Shadow DOM UI; Project UAI was a high-level inspiration only.

## Try it

1. Copy the **entire single line** in [`dist/bookmarklet.txt`](dist/bookmarklet.txt) into a bookmark's URL/location field. Give the bookmark a name. Depending on the browser, pasting `javascript:` may require typing that prefix manually.
2. Open an ordinary HTTP(S) page and click the bookmark. Click the gear, set an OpenAI-compatible chat-completions endpoint and model, and optionally enter a key. Save. No provider account or key is included.
3. Select a scope, enter a question and click **Review & send**. Review the excerpt, destination and model; then explicitly send. The selected text scope uses the browser's current text selection when Review is clicked. Use **No page context** to share none. If the excerpt is empty, choose another scope or ask without context.
4. Expand activity cards to inspect tool state and results. **Stop** cancels provider requests and prevents subsequent tool calls, but cannot reliably interrupt code once it starts. Read-only is the default. In **Ask before actions**, each supported scroll, text-field fill, or checkbox toggle requires approval. **Unrestricted Turbo** is opt-in and allows the model to run arbitrary JavaScript in the page without further approval. This code can ignore the context scope, inspect page-visible secrets, access cookies and storage available to page scripts, make requests, submit forms, make purchases, and perform irreversible actions. Prompt injection can cause unwanted code or data disclosure. Running code may freeze the page or continue after Stop or close. Browser security rules and CSP still apply; the mode cannot bypass them reliably.

Click the bookmark again to reveal the existing overlay. Close removes the UI, listeners, active operation and in-memory state. New chat or Delete conversation clears conversation memory; Forget key clears the saved in-memory key. The standard bookmark does not persist chat or configuration. Optionally, open `dist/personalize.html` locally to create a bookmark containing your settings and key. The key is merely encoded, not encrypted; anyone who can read the bookmark URL can recover it. Forget key clears memory only, not the personalized bookmark; delete the bookmark to remove it.

## Working like a coding agent

Choose **Plan mode** to investigate and get a step-by-step proposal without page-changing tools or arbitrary code. This restriction is enforced for that request even if a provider asks for a disabled tool; switching the selector while a request is running does not change its mode. Choose **Agent mode** to allow actions according to the separate permission setting. Unrestricted Turbo is inactive for a Plan-mode request. A plan is advice, not a guarantee that later actions are safe.

Use Enter to review a request and Shift+Enter for a newline. Local commands: `/help`, `/clear`, `/copy`, `/settings`, `/tools`, `/plan [question]`, `/act [question]`, and `/scope page|selection|none`. `/plan` and `/act` switch modes and put the optional question in the composer; review and send it separately. Tool activity cards update as each call progresses. Suggested questions populate the composer without sending a request. **Copy recent chat** and `/copy` copy up to the last 12 conversation messages (not tool activity) to the clipboard on request; clipboard access depends on browser permissions. Fenced code in responses appears as text with a copy button; clipboard access depends on the browser and page.

This remains an in-page bookmarklet, not a local coding agent: it cannot access your project files or terminal and does not provide Claude Code's tooling or compatibility.

## Important security and privacy limitations

**A bookmarklet runs in the inspected page's JavaScript environment. The page may observe or manipulate the key, UI, network, code or results. Shadow DOM isolates styles, not secrets or trust.** Key entry uses a browser prompt (the key is visible while typing); the host page can replace or intercept that prompt. Forget clears the saved key. With the standard bookmark, the saved key lives only in a JavaScript closure and the request authorization header, not intentionally in storage, URLs, logs, tool arguments or conversation. The optional personalized bookmark deliberately embeds a reversibly encoded key in its URL, which may be exposed by browser sync or anyone with access to your bookmarks. Do not share it. A hostile page can still access or intercept it. For stronger key protection use a user-controlled backend proxy that holds the provider credential; the page can still observe and manipulate its own requests and context. Do not use the bookmarklet on pages you do not trust with your credentials.

Your question, recent conversation and approved scope are sent to the configured endpoint, and may be forwarded by a proxy to its provider. Additional tool calls can read fresh content within the approved scope after review, so a changing page can return different content. The built-in inspector runs on request, not in the background; code run in Unrestricted Turbo can do anything page scripts can, including setting background timers or reading beyond the selected scope. The visible-page scope is capped at 8,000 characters, 4,000 visited text nodes, 1,000 candidate elements and smaller per-tool limits. Truncation is marked; selected text is also capped. The page may contain private information even in visible text. Review it carefully. The link, table, list, image-metadata and element-search tools return bounded visible results for the visible-page scope. Image inspection reads alt text and dimensions only, not pixels, so it cannot visually describe an image; link destinations omit query strings and fragments but can still contain sensitive path information. The ordinary visible-text inspector skips hidden content, form values, editable content, scripts, frames and password values; it does not access cookies, storage, history or other tabs. Visibility is best-effort: CSS clipping, overlays, unusual layouts, shadow roots and hostile page scripts may cause imperfect results. The inspector does not enter iframes, including same-origin ones. Page content and tool results are treated as untrusted, but prompt injection remains a risk; verify answers.

Read-only and Ask modes do not expose an arbitrary-code tool. Unrestricted Turbo deliberately exposes an unsandboxed model-generated JavaScript tool, so built-in tool restrictions and the selected scope are not security boundaries in that mode. Tool names and arguments are validated, results are capped, references are generated by the application and rechecked before use, agent calls and request runtime are limited, and denied/failed actions are returned honestly. These limits cannot reliably stop code that has already started or prevent its side effects. Scroll is an observable page change; its final position cannot always be verified, so the result says it was requested, not guaranteed. Unrestricted Turbo automatically approves actions and can execute code in the page environment without further confirmation. In Turbo with visible-page scope reviewed, the agent may also fetch and send up to 8,000 bytes of the current page’s raw HTML, including inline scripts and hidden data, to the provider without another prompt. The source is not included in the preview. The fetch is a separate same-page GET without cookies or redirects, so it may fail for authenticated pages or differ from the current DOM; external scripts and frames are not fetched. Source can contain private values and hostile instructions. Selection-only and no-context scopes disable the dedicated source-fetching tool, but cannot prevent code in Unrestricted Turbo from reading or fetching page data. Field edits and checkbox clicks dispatch page events, which can trigger arbitrary site behavior including consequential side effects despite the application’s best-effort restrictions. Immediate value or checked-state verification does not prove there were no other effects.

## Build, artifacts and publishing

Requires Node.js 20+ and npm. From this directory:

```sh
npm ci
npm run build
npm run verify
npm test
npm run typecheck
```

Builds are deterministic for the same source, lockfile, Node/tool versions and `PAYLOAD_URL`. Outputs:

- `dist/payload.min.js`: minified standalone injected payload.
- `dist/bookmarklet.txt`: one-line bookmarklet. With no `PAYLOAD_URL`, it directly executes the bundled payload without fetching a data URL or using dynamic `Function` at launch. It is **large**, not a compact remote loader.
- `dist/bookmarklet-offline.txt`: self-contained, percent-encoded bookmarklet; identical to the default bookmarklet and performs no payload fetch. Provider requests still require a network unless your proxy is local.
- `dist/personalize.html`: local generator for an optional personalized bookmark; no key is included in the repository.
- `dist/build-info.json`: records the configured payload URL or embedded mode.

To make a **compact remote loader**, first publish `payload.min.js` to a user-controlled HTTPS location that serves its exact bytes with CORS allowing the origins where it will run (for example `Access-Control-Allow-Origin: *`, without credentials). Prefer an immutable, versioned release asset rather than a mutable branch. Then rebuild using its actual URL:

```sh
PAYLOAD_URL='https://your-payload-host.example/releases/v0.1.0/payload.min.js' npm run build
npm run verify
```

The example address is illustrative, not a deployed service; replace it with your published URL. Publish the payload generated from the same source and lockfile as the loader. The loader fetches **and executes remote code on every launch**; whoever controls that URL can change code executed on every page where the bookmarklet is used. Pin releases and protect the hosting account. `PAYLOAD_URL` must be HTTPS without credentials, query or fragment. The default embedded loader and offline bookmarklet may exceed browser URL limits. A hosted loader is much shorter but depends on availability and CORS. The verifier checks syntax, encoding, URL, payload mounting and duplicate launch in jsdom; it does not prove a hosted URL is reachable or correctly configured.

## Compatibility and diagnostics

Some browser internal pages, extension stores or sites block bookmarklets. If you used an older personalized bookmark that fetched a `data:` URL, regenerate it with the current `dist/personalize.html` and replace the old bookmark. Site CSP can block inline bookmarklet execution, fetching, styles, or dynamic `Function` execution. Network policy and CORS can block fetching or provider calls. The remote loader reports failures via a console error and an alert when it is able to execute; if the browser blocks the bookmarklet before any code runs, it cannot report that failure itself. For example, a page with a `connect-src` that excludes the configured AI provider will block provider calls even if the self-contained overlay opens. Only a service explicitly allowed by that page’s policy can be reached; this project cannot override the site’s CSP. Direct provider requests may also be blocked by CORS or provider restrictions; no silent fallback occurs. Only the OpenAI-compatible non-streaming chat-completions wire format is implemented; individual providers, models and proxy configurations have not been verified. The proxy must allow browser requests from the page's origin and implement that format. Stop aborts fetch and tool work; the provider may already have received data.

Automated tests use jsdom and mocked provider responses, not a real browser or live provider. No claim of universal browser, site, CSP, CORS or provider compatibility is made. Manual browser testing should include launch/relaunch/close on different sites and viewports, CSP-blocked sites, a real CORS-enabled endpoint, cancellation, selection, and approval/denial. Browser bookmark length limits vary.

## Structure

`src/index.ts` owns the singleton lifecycle, `ui.ts` the overlay, `inspector.ts` bounded page reads and references, `tools.ts` schemas and permission enforcement, `source.ts` the bounded page-source fetch, `agent.ts` the limited loop, and `provider.ts` transport and error redaction. Build and verification scripts are in `scripts/`; automated tests are in `tests/`. Licensed under GPL-3.0; see LICENSE.
