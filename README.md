# WebAudit MCP

Local-first website quality audits for developers, coding agents and CI. A shared TypeScript engine powers the CLI and MCP stdio server with Playwright, axe and optional Lighthouse lab measurements.

[MIT License](LICENSE) · [Client setup](docs/CLIENTS.md) · [Contributing](CONTRIBUTING.md)

## Quick start

Requirements are Node.js 24, pnpm 11.25.0 and a supported Chromium sandbox.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm --filter @webaudit-mcp/core exec playwright install --with-deps chromium
pnpm build
node packages/cli/dist/index.js doctor
node fixtures/server.mjs
```

In another terminal, scan the local fixture

```sh
node packages/cli/dist/index.js scan http://127.0.0.1:4173/good --local --out webaudit-results/good
node packages/cli/dist/index.js scan http://127.0.0.1:4173/missing --local --profile ci --out webaudit-results/missing
```

For an authorized public site, replace the URL and omit `--local`. Reports include JSON, offline HTML, Markdown and JUnit. Exit codes are 0 for pass, 1 for gate failure, 2 for invalid input or execution failure, and 3 for incomplete collection. A failed gate still writes reports.

Audits run on desktop and mobile by default. Page limits apply per device. Use `--device desktop` or `--device mobile` for a single device. The full profile runs Lighthouse twice per device with simulated throttling. Its lab results can differ from PageSpeed Insights, especially when third-party resources are blocked. No CrUX field data is collected.

## What it checks

- SEO, accessibility with axe, functional links, responsive and passive security signals.
- Optional Lighthouse lab measurements and visual baseline comparisons.
- GEO, AEO, agentic, privacy and PWA signals with documented applicability and limitations.
- Bounded same-origin crawling, evidence, comparisons and quality gates.

Automated observations require review. Heuristics do not predict rankings, AI citations or legal compliance. Third-party resources are blocked, which can affect results. Field INP is unavailable. See [security](SECURITY.md) and [architecture](docs/ADR.md).

## Coding agents

Build the workspace, then register the local server with your client

```sh
codex mcp add webaudit -- node /absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js
claude mcp add --transport stdio --scope local webaudit -- node /absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js
```

Replace the path with your checkout. See [Codex](docs/CODEX.md), [Claude Code](docs/CLAUDE.md) and [other clients](docs/CLIENTS.md). The agent can inspect evidence and verify fixes after editing the project. The server does not edit source files.

[ChatGPT Work setup](docs/WORK.md) explains how to run the CLI in an available execution environment. [Download the Work ZIP](https://github.com/versionebeta/webaudit-mcp/raw/refs/heads/main/downloads/WebAudit_MCP_Work_Kit.zip) and copy the included English prompt. [Native ChatGPT MCP connections](docs/CHATGPT.md) require a compatible remote integration, which is not included.

## CI and configuration

See [GitHub Actions setup](docs/ACTIONS.md) for a consumer workflow. Pin the action to a reviewed full commit SHA. Use isolated runners and upload reports even when the gate fails.

```yaml
version: 1
profile: ci
maxPages: 10
maxDepth: 3
device: desktop
qualityGate:
  failOn: high
  minimumCoverage: 0.9
  requiredModules: [seo, accessibility, functional]
```

Pass `--config examples/webaudit.config.yml` with the target URL. Profiles are quick, ci, full and agentic. Full includes two Lighthouse runs. Use `--baseline report.json` with a compatible retained report to compare runs.

## Package distribution

The npm package can be built with `pnpm package:npm`. See [release instructions](docs/RELEASING.md) for verification and MCP Registry publication.

## Development

```sh
pnpm format:check
pnpm lint
pnpm build
pnpm typecheck
pnpm test
WEBAUDIT_BROWSER_TESTS=1 pnpm test
```

Browser tests require Chromium and a working sandbox. `WEBAUDIT_CHROMIUM_PATH` selects a trusted local executable. See the [compatibility matrix](docs/COMPATIBILITY.md), [roadmap](ROADMAP.md) and [design specifications](docs/specs/01_MASTER_PLAN.md).

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report vulnerabilities through the private channel described in [SECURITY.md](SECURITY.md).
