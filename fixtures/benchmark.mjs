import { cpus, totalmem, platform, arch } from "node:os";
import { createRequire } from "node:module";
import { createFixture } from "./server.mjs";
import { audit } from "../packages/core/dist/index.js";
const require = createRequire(
  new URL("../packages/core/package.json", import.meta.url),
);
const { chromium } = require("playwright");
const browser = await chromium.launch({
  chromiumSandbox: true,
  ...(process.env.WEBAUDIT_CHROMIUM_PATH
    ? { executablePath: process.env.WEBAUDIT_CHROMIUM_PATH }
    : {}),
});
const version = browser.version();
await browser.close();
const server = createFixture();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
const samples = [];
try {
  for (const pages of [1, 10, 30])
    for (let iteration = 0; iteration < 2; iteration++) {
      const start = performance.now(),
        cpu = process.cpuUsage();
      const result = await audit(
        { url: origin + "/bench", maxPages: pages, modules: ["seo"] },
        { localOrigins: [origin] },
      );
      if (result.pages.succeeded !== pages)
        throw new Error("Unexpected page count");
      samples.push({
        pages: result.pages.succeeded,
        elapsedMs: Math.round(performance.now() - start),
        nodeCpuMicros: process.cpuUsage(cpu),
        nodeMaxRssKiB: process.resourceUsage().maxRSS,
      });
    }
  console.log(
    JSON.stringify(
      {
        node: process.version,
        browser: version,
        platform: platform(),
        arch: arch(),
        cpu: cpus()[0]?.model,
        totalMemory: totalmem(),
        samples,
        limitation:
          "CPU and peak RSS are for Node only; browser child process resources are excluded.",
      },
      null,
      2,
    ),
  );
} finally {
  await new Promise((r) => server.close(r));
}
