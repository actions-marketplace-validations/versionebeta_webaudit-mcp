# Client setup

For complete step-by-step instructions, see [Codex](CODEX.md) and [Claude Code](CLAUDE.md).

Build the workspace and replace the example path with the absolute path to `packages/mcp-server/dist/index.js`. Configure local origins in the server environment only when needed. Review any stdio command before trusting it.

## Codex

Add to the Codex configuration

```toml
[mcp_servers.webaudit]
command = "node"
args = ["/absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js"]
startup_timeout_sec = 60
tool_timeout_sec = 420
```

Alternatively use `codex mcp add webaudit -- node /absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js`.

## Claude Code

```sh
claude mcp add --transport stdio webaudit -- node /absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js
```

A project `.mcp.json` can use the portable `mcpServers` format below. Claude Desktop and Gemini CLI use a similar configuration in their respective settings locations. Verify current client documentation before configuring.

```json
{
  "mcpServers": {
    "webaudit": {
      "command": "node",
      "args": ["/absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js"]
    }
  }
}
```

## VS Code and Copilot

Place this in `.vscode/mcp.json` and review the trust prompt

```json
{
  "servers": {
    "webaudit": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js"]
    }
  }
}
```

Cursor and Windsurf can use a local stdio server configuration in their MCP settings. Client availability and exact configuration locations vary by version. See [ChatGPT integration](CHATGPT.md) for remote connection options, security requirements and current limitations.

## Workflow

List capabilities, start an audit, poll status, list findings, inspect evidence, fix source in the project, and call verify_fix. A finding is resolved only when its rule was evaluated again. The server emits protocol messages on stdout and diagnostics on stderr.

## Verification

The SDK stdio integration test exercises initialize, list, call, evidence and CLI parity. Codex CLI configuration was checked in an isolated home. Interactive agent sessions and other client applications remain unverified. See [compatibility](COMPATIBILITY.md) for verification details.
