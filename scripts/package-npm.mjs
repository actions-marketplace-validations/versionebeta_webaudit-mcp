import {
  chmod,
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, ".release", "npm");
const readManifest = async (name) =>
  JSON.parse(
    await readFile(path.join(root, "packages", name, "package.json"), "utf8"),
  );
const core = await readManifest("core");
const server = await readManifest("mcp-server");

await rm(output, { recursive: true, force: true });
await mkdir(path.join(output, "dist", "core"), { recursive: true });
for (const name of await readdir(path.join(root, "packages", "core", "dist"))) {
  if (name.endsWith(".js"))
    await copyFile(
      path.join(root, "packages", "core", "dist", name),
      path.join(output, "dist", "core", name),
    );
}
const entry = (
  await readFile(
    path.join(root, "packages", "mcp-server", "dist", "index.js"),
    "utf8",
  )
)
  .replaceAll('"@webaudit-mcp/core"', '"./core/index.js"')
  .replace(/\n\/\/# sourceMappingURL=.*$/m, "");
await writeFile(path.join(output, "dist", "index.js"), entry);
await chmod(path.join(output, "dist", "index.js"), 0o755);
const dependencies = { ...core.dependencies, ...server.dependencies };
delete dependencies["@webaudit-mcp/core"];
const manifest = {
  name: "webaudit-mcp",
  version: server.version,
  description: "Local-first website quality audits via MCP stdio.",
  mcpName: "io.github.versionebeta/webaudit-mcp",
  type: "module",
  license: "MIT",
  repository: {
    type: "git",
    url: "git+https://github.com/versionebeta/webaudit-mcp.git",
  },
  engines: { node: ">=22" },
  bin: { "webaudit-mcp": "dist/index.js" },
  files: ["dist"],
  dependencies,
};
await writeFile(
  path.join(output, "package.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
await copyFile(path.join(root, "LICENSE"), path.join(output, "LICENSE"));
await copyFile(
  path.join(root, "docs", "NPM.md"),
  path.join(output, "README.md"),
);
console.log(output);
