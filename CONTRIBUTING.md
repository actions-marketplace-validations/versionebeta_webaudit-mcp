# Contributing

Use Node 24 and pnpm 11.25.0. Install the matching Playwright browser, build, and run the checks described in README.md. Add positive, negative and not-applicable fixtures for new rules. Keep rules in the core and preserve protocol-only stdout in the MCP server. Review network policy and report escaping changes carefully. Update the compatibility matrix and roadmap with actual verification results.

## Pull requests and access

Open a focused branch and pull request. Describe the change, validation commands and any skipped checks. Include tests for changed behavior and avoid committing credentials, private reports or screenshots.

Fork the repository or use a branch if you have write access. Open a pull request against main. Maintainers review changes before merging.

The owner reviews external changes before merging. Treat pull request code and workflows as untrusted. Do not run untrusted code with secrets or privileged tokens. Never use `pull_request_target` to execute code from a contributor's branch. Require successful checks when branch protection is available and configured. See [GitHub collaboration permissions](https://docs.github.com/en/repositories/creating-and-managing-repositories/access-to-repositories).
