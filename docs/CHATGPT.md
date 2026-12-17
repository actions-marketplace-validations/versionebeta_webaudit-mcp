# ChatGPT integration

WebAudit currently exposes a local MCP stdio server and a CLI. ChatGPT cannot connect directly to a process on your computer through a stdio command. A ChatGPT integration needs a compatible Streamable HTTP MCP endpoint or supported secure tunnel. The local server remains the default.

For running the CLI inside a Work task, see [ChatGPT Work](WORK.md).

## Available paths

- **Codex or Claude Code** can run the local stdio server. See [Codex](CODEX.md) and [Claude Code](CLAUDE.md).
- **ChatGPT custom app** can connect to a supported remote MCP endpoint or Secure MCP Tunnel where available. Availability depends on account, workspace permissions and product surface. Consult [OpenAI's connection guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt).
- **Manual use** remains available by running the CLI locally and sharing only a reviewed, redacted report with ChatGPT.

The repository does not include an HTTP adapter or configured tunnel. A local stdio process alone cannot establish a native ChatGPT connection.

## References

- [Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)
- [OpenAI plugin connection and testing](https://developers.openai.com/plugins/deploy/connect-chatgpt)
- [OpenAI MCP server guidance](https://developers.openai.com/api/docs/guides/tools-connectors-mcp)
