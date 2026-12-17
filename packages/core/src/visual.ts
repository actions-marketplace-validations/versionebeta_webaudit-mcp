import { chromium } from "playwright";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { createScopedProxy } from "./proxy.js";
import { robotsPolicy } from "./robots.js";
import { safeUrl, type NetworkOptions } from "./policy.js";

export type VisualCapture = {
  png: Buffer;
  metadata: { url: string; device: string; browser: string; schemaVersion: 1 };
};
export async function captureVisual(
  url: string,
  device: "desktop" | "mobile",
  options: NetworkOptions,
): Promise<VisualCapture> {
  const robots = await robotsPolicy(url, options);
  if (!robots(url)) throw new Error("Target disallowed by robots.txt");
  const proxy = await createScopedProxy(url, options);
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    browser = await chromium.launch({
      chromiumSandbox: true,
      proxy: { server: proxy.url, bypass: "<-loopback>" },
      ...(process.env.WEBAUDIT_CHROMIUM_PATH
        ? { executablePath: process.env.WEBAUDIT_CHROMIUM_PATH }
        : {}),
      args: [
        "--disable-http2",
        "--disable-quic",
        "--disable-background-networking",
      ],
    });
    const context = await browser.newContext({
      viewport:
        device === "mobile"
          ? { width: 390, height: 844 }
          : { width: 1365, height: 768 },
      serviceWorkers: "block",
      acceptDownloads: false,
      reducedMotion: "reduce",
    });
    const origin = new URL(url).origin;
    await context.route("**/*", async (route) => {
      const req = route.request();
      try {
        if (
          new URL(req.url()).origin !== origin ||
          !["GET", "HEAD"].includes(req.method())
        )
          await route.abort();
        else await route.continue();
      } catch {
        await route.abort().catch(() => undefined);
      }
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();
    const response = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    if (!response || !response.ok() || new URL(page.url()).origin !== origin)
      throw new Error("Visual capture failed");
    const png = await page.screenshot({
      animations: "disabled",
      timeout: 10000,
    });
    return {
      png,
      metadata: {
        schemaVersion: 1,
        url: safeUrl(url),
        device,
        browser: browser.version(),
      },
    };
  } finally {
    await browser?.close().catch(() => undefined);
    await proxy.close();
  }
}

export function compareVisual(baseline: VisualCapture, current: VisualCapture) {
  if (JSON.stringify(baseline.metadata) !== JSON.stringify(current.metadata))
    return {
      comparable: false as const,
      reason: "Incompatible capture environment",
    };
  const a = PNG.sync.read(baseline.png),
    b = PNG.sync.read(current.png);
  if (a.width !== b.width || a.height !== b.height)
    return { comparable: false as const, reason: "Different dimensions" };
  const diff = new PNG({ width: a.width, height: a.height });
  const changed = pixelmatch(a.data, b.data, diff.data, a.width, a.height, {
    threshold: 0.1,
  });
  return {
    comparable: true as const,
    changed,
    ratio: changed / (a.width * a.height),
    diff: PNG.sync.write(diff),
  };
}
