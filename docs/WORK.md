# ChatGPT Work

## Start with the ZIP

1. [Download WebAudit_MCP_Work_Kit.zip](https://github.com/versionebeta/webaudit-mcp/raw/refs/heads/main/downloads/WebAudit_MCP_Work_Kit.zip), or generate it from a Git checkout as described below.
2. Open a new Work task and attach the ZIP.
3. Copy the prompt below into the message and send it with the attachment. Work can run commands in its available environment when permissions and tools permit.
4. Review the returned reports and the list of checks that could not run.

## Prompt to copy

```text
Extract the attached WebAudit MCP archive and work from the webaudit-mcp directory. Read README.md, AGENTS.md and docs/WORK.md first.

1. Check Node.js, pnpm and browser availability. Use Node.js 24 and pnpm 11.25.0. If permitted, install dependencies with pnpm install --frozen-lockfile and install matching Chromium with pnpm --filter @webaudit-mcp/core exec playwright install --with-deps chromium. Avoid global changes when possible.
2. Run pnpm build, pnpm typecheck, pnpm lint, pnpm format:check and pnpm test. Run WEBAUDIT_BROWSER_TESTS=1 pnpm test if Chromium can launch.
3. Start node fixtures/server.mjs in the background. Scan http://127.0.0.1:4173/good with node packages/cli/dist/index.js scan http://127.0.0.1:4173/good --local --out webaudit-results/good. Repeat for /missing with --profile ci and a separate output directory. A gate failure may return exit code 1. Stop the fixture when finished.
4. Verify MCP stdio initialization and tool discovery if possible. Return available HTML and JSON reports, findings, coverage and actual test results.
5. If network access or Chromium is unavailable, complete independent checks and report the exact failures. A browser available to the assistant may support a separate visual review of an authorized, reachable site. It cannot be assumed to provide Playwright, axe or Lighthouse results. Never mark skipped tests as passed.

Do not deploy, publish private data or scan external sites without authorization. If no target URL was provided, ask for an authorized URL before scanning a real site.
```

The same prompt is stored in [WORK_START.txt](WORK_START.txt). The kit generator puts a copy at the ZIP root.

## Generate the kit

From a Git checkout with Python 3 and Git installed, after committing the desired changes

```sh
python3 scripts/package-work.py
```

The output is `WebAudit_MCP_Work_Kit.zip` in the current directory. The script packages the committed `HEAD` revision and refuses to overwrite an existing file. To select a revision and a new filename

```sh
python3 scripts/package-work.py --ref main --output WebAudit_Work_main.zip
```

The archive contains `WORK_START.txt` and the tracked source under `webaudit-mcp/`. Uncommitted changes, installed dependencies and local reports are excluded. Review tracked files for secrets before sharing.

GitHub's Download ZIP also provides source, but the prompt will be under `docs/WORK_START.txt`. Attach the archive and paste that prompt into Work.

## Environment and limitations

Work can install dependencies and run the CLI if its environment permits network access, package installation and browser execution. Use Node.js 24 and pnpm 11.25.0. Chromium and OS dependencies may be unavailable in a restricted environment. Ask Work to report skipped checks and return available results.

A cloud loopback address refers to the cloud environment. To audit a preview on your own computer, use desktop Work with access to the project and run the preview in that environment, or arrange a separately authorized reachable endpoint.

Local execution can still send tool results and task context to the cloud. Review reports before sharing and avoid credentials and private data.

## Choosing an execution environment

Cloud browser access and shell networking are separate capabilities. Check the environment's permitted network destinations and browser installation support. An assistant's cloud browser has no documented Playwright executable or CDP endpoint available to this project.

Availability varies by task. If DNS resolution or the Chromium download fails, report the failure and complete independent checks. Browser tests require a working Playwright browser.

For full automated audits, use a supported environment with a working Playwright Chromium sandbox and authorized network access. Desktop Work can use an approved local project folder where available. A separately connected computer must remain online. See [OpenAI environment guidance](https://help.openai.com/en/articles/20001275-agentic-tools-in-chatgpt) and [cloud browser guidance](https://help.openai.com/en/articles/20001280-using-cloud-browser-in-chatgpt).

## Native MCP tools

The kit runs the CLI and can test the local stdio server. A ZIP does not register native ChatGPT MCP tools. See [ChatGPT integration](CHATGPT.md) for supported connection options. No remote endpoint or deployment is configured.

## Work browser fallback

When Playwright Chromium cannot launch, use the Work browser for a separate visual inspection if the target is reachable from that browser and the owner has authorized access. Check page navigation, visible content, layout and obvious broken interactions. Record the URL, observations and any available screenshots.

The Work cloud browser runs on a separate computer. It may not reach the task's loopback fixture. The documented browser interface does not provide a Playwright executable or a CDP endpoint to the project. Do not assume it can replace the Chromium process used by the engine.

Do not mark Playwright, axe, Lighthouse, crawler, visual baseline or MCP browser integration tests as passed based on visual inspection. Run those checks in a supported environment with matching Chromium and a working sandbox. Do not expose a local server publicly just to make the browser reach it.

See [OpenAI cloud browser guidance](https://help.openai.com/en/articles/20001280-using-cloud-browser-in-chatgpt).
