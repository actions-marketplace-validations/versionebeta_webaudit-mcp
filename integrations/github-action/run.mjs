import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const out = process.env.WA_OUT ?? "webaudit-results";
if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(out)) {
  console.error("output-dir must be a simple relative directory");
  process.exit(2);
}
const url = process.env.WA_URL ?? "";
const profile = process.env.WA_PROFILE ?? "ci";
const pages = process.env.WA_PAGES ?? "1";
const args = [
  path.join(root, "packages/cli/dist/index.js"),
  "scan",
  url,
  "--profile",
  profile,
  "--max-pages",
  pages,
  "--out",
  out,
];
if (process.env.WA_LOCAL === "true") args.push("--local");
const result = spawnSync(process.execPath, args, {
  stdio: "inherit",
  timeout: 420000,
});
const status = result.status ?? 2;
if (process.env.GITHUB_OUTPUT)
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    "status=" +
      status +
      "\nreport-path=" +
      out +
      "/report.html\njson-path=" +
      out +
      "/report.json\nsummary-path=" +
      out +
      "/summary.md\n",
  );
if (process.env.GITHUB_STEP_SUMMARY && existsSync(path.join(out, "summary.md")))
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    readFileSync(path.join(out, "summary.md"), "utf8").slice(0, 20000) + "\n",
  );
process.exitCode = status;
