# Compatibility matrix

| Client or environment                        | Verification                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| MCP SDK 1.32.2 stdio                         | Real initialize, list, call, status, evidence and CLI parity tested                               |
| Codex CLI 0.172.0-alpha.2                    | Isolated configuration add/list tested. Interactive tool invocation untested                      |
| Claude Code 2.1.350                          | Isolated configuration add and MCP health connection tested. Interactive tool invocation untested |
| VS Code / Copilot                            | Configuration provided. Application untested                                                      |
| Cursor, Windsurf, Gemini CLI, Claude Desktop | Portable configuration guidance. Applications untested                                            |
| Linux                                        | Local browser, CLI, MCP, visual and journey fixtures tested                                       |
| Windows, macOS                               | CI matrix defined. CI execution must be verified on each release                                  |
| Docker                                       | Dockerfile provided. Image build and runtime unverified                                           |
| Remote MCP                                   | Deferred. No endpoint or deployment                                                               |

Browser tests used a local Chromium executable because the standard Playwright browser download was denied by the execution environment. CI is configured to install the matching Playwright browser. Results may differ across browser builds and operating systems.
