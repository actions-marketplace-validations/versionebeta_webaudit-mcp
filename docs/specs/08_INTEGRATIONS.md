# Client integrations

Primary contract: local stdio server from built package, CLI from same version. No VPS needed. Test direct executable or absolute node path; npm examples use placeholder scope until reserved. Pin release version in production. Build and use node /absolute/path/webaudit-mcp/packages/mcp-server/dist/index.js. Verify package availability before installing from a registry. Browser setup via documented `webaudit doctor` / install instructions; do not auto-download browser without clear consent, especially in CI. Tool timeout and browser dependencies documented.

| Client | Intended integration | Acceptance |
|---|---|---|
| Codex CLI/editor | MCP stdio config + AGENTS.md | list server/tools, fixture audit, inspect and verify |
| Claude Code | stdio config / .mcp.json + CLAUDE.md | same flow using actual client |
| VS Code/GitHub Copilot | .vscode/mcp.json, explicit trust | same; distinguish IDE from cloud coding agent |
| Cursor | project/user MCP config | same if available |
| Claude Desktop | local config; verify current client support | list/call, no claims until tested |
| Gemini CLI/Windsurf | standard local MCP config per official docs | smoke if available |
| GitHub Actions | CLI / local or published Action | CI fixture pass/fail |
| ChatGPT/Work or remote clients | optional supported plugin/HTTP integration | HTTPS auth/client compatibility; entitlement/access may vary |

Examples are version-dependent. Verify current official docs and actual config syntax at implementation. Do not assume Work can attach local MCP or terminal, or that browser access includes git credentials. Use the actual GitHub connector, git runtime or browser where supported. Provide a copyable local setup and a separate remote setup. No automatic installation or configuration of agents without user approval. Agent workflow: audit -> summary -> finding/evidence -> edit source externally -> verify_fix/compare -> report unresolved. Include reusable skills as plain markdown instructions and platform wrappers only when verified.
