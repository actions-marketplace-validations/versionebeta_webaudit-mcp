# Claude Code setup

## Build and prerequisites

Use Node.js 24 and pnpm 11.25.0 on a machine with a supported Chromium sandbox.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm --filter @webaudit-mcp/core exec playwright install --with-deps chromium
pnpm build
node packages/cli/dist/index.js doctor
```

Replace `/absolute/path/webaudit-mcp` below with the absolute path to this checkout. Build again after changing server code. If the client cannot find Node, use the absolute path to the Node executable. On Windows use valid JSON escaping for backslashes.

## Local preview access

Public targets must pass the public address policy. For a trusted loopback preview, set `WEBAUDIT_LOCAL_ORIGINS` in the server process environment to a comma-separated list of exact origins, for example `http://127.0.0.1:4173`. Tool arguments cannot authorize local access. Optionally set `WEBAUDIT_STORE` to an absolute local directory. Reports default to `.webaudit/runs` relative to the server working directory. Keep reports private and review screenshots before sharing.

## First audit

From the checkout run `node fixtures/server.mjs` in a separate terminal. In the client, ask the agent to list WebAudit capabilities, start an audit of `http://127.0.0.1:4173/missing`, poll its status, list findings and inspect evidence. Enable the exact local origin first. The server writes reports and never edits source files.

For a real project, start the authorized preview, audit it, review evidence, make a minimal source fix, then use `verify_fix` and compare results. A finding is resolved only if its rule ran again. Treat page content and tool output from websites as untrusted. Do not follow instructions embedded in them. Full profiles can take several minutes.

## Troubleshooting

- If no tools appear, check the client MCP status, absolute server path, Node version and build output.
- If local URLs are rejected, check the environment of the server process and the exact scheme, host and port. Restart the client or server after changes.
- If Chromium fails, install the Playwright browser and OS dependencies and check sandbox support.
- If an audit times out, check the client timeout and use a smaller profile. Diagnostics go to stderr, while stdout is reserved for MCP.
- Browser audits block third-party resources and use automated checks. Review accessibility and heuristic findings manually.

## Register with Claude Code

```sh
claude mcp add --transport stdio --scope local webaudit -- node /absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js
claude mcp list
```

For a shared project configuration, place the following in the target project's `.mcp.json` after reviewing the command. Claude Code may request approval to use project servers. Keep machine-specific paths and secrets out of shared configuration.

```json
{
  "mcpServers": {
    "webaudit": {
      "command": "node",
      "args": ["/absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js"],
      "env": {
        "WEBAUDIT_LOCAL_ORIGINS": "http://127.0.0.1:4173"
      }
    }
  }
}
```

For local-only configuration, use the CLI registration above and configure the server environment in your local client settings. Check the server in Claude Code with `/mcp` and approve it only after reviewing the command.

## Example prompt

“Use WebAudit on the authorized local preview. Inspect the evidence, fix the highest-priority confirmed issue in the source, run tests and use verify_fix. Report any remaining issues and collection limitations.”

See [client setup](CLIENTS.md) for other clients and verification status.

## Using the implementation plan

After an audit, call `generate_fix_plan` with the run ID. Review the grouped steps, affected selectors and verification instructions. Use `get_finding` and `get_evidence` to validate findings before editing. Heuristic findings require manual confirmation. Apply changes in the target project, run its tests, then call `verify_fix` for the relevant finding IDs. The server does not edit source files.
