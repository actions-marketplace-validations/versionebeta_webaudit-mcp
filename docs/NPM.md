# WebAudit MCP

Local-first website quality audits over MCP stdio. Audit only sites you are authorized to test.

Requires Node.js 22 or newer and a supported Chromium sandbox. Node.js 24 is the development baseline.

Install the matching browser before running the server

```sh
npx --yes --package=playwright@1.66.0 playwright install chromium
```

Register with Codex

```sh
codex mcp add webaudit -- npx --yes webaudit-mcp
```

Register with Claude Code

```sh
claude mcp add --transport stdio webaudit -- npx --yes webaudit-mcp
```

The server uses stdout for MCP messages. Browser installation may require system dependencies on Linux. For local targets, explicitly configure the server's `WEBAUDIT_LOCAL_ORIGINS` environment variable. Review reports before sharing.

Source and client instructions are at https://github.com/versionebeta/webaudit-mcp.
