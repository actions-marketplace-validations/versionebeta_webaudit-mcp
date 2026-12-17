# Publishing the npm package and MCP registry entry

The npm package contains the built MCP server and its core. Chromium is installed separately.

## Build and verify

```sh
pnpm install --frozen-lockfile
pnpm package:npm
cd .release/npm
npm pack --dry-run
```

Install the generated tarball in a clean directory and verify MCP initialization and tool discovery. The package name and version must be available on npm. The npm account must own or be authorized to publish the package.

## Publish

After authenticating with your own npm account, publish from `.release/npm`

```sh
npm login
npm whoami
npm publish --access public
```

Then return to the repository root. Install the official [MCP publisher](https://github.com/modelcontextprotocol/registry) and authenticate with the GitHub account that owns the `io.github.versionebeta` namespace

```sh
mcp-publisher login github
mcp-publisher validate
mcp-publisher publish
```

The version and `mcpName` in the npm package must match `server.json`. Increment versions for subsequent releases. Registry publication requires a publicly available npm version. Never commit tokens or credentials.
