import { chromium } from "playwright";
import { launch } from "chrome-launcher";
import { createScopedProxy } from "./proxy.js";
import type { NetworkOptions } from "./policy.js";

export type LabSample = {
  device?: "desktop" | "mobile";
  lighthouseVersion: string;
  score: number | null;
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
};
// Lighthouse's native performance score is distinct from the fraction of
// advisory checks passing. Require both samples for the aggregate.
export function performanceScore(samples: LabSample[]): number | undefined {
  const values = samples.map((s) => s.score);
  if (
    values.length !== 2 ||
    values.some((s) => s === null || !Number.isFinite(s) || s < 0 || s > 1)
  )
    return undefined;
  return Math.round(
    (100 * ((values[0] as number) + (values[1] as number))) / 2,
  );
}

export async function measurePerformance(
  url: string,
  device: "desktop" | "mobile",
  options: NetworkOptions,
  signal?: AbortSignal,
): Promise<LabSample[]> {
  const proxy = await createScopedProxy(url, options);
  const samples: LabSample[] = [];
  try {
    const { default: lighthouse } = await import("lighthouse");
    const { default: desktopConfig } =
      await import("lighthouse/core/config/desktop-config.js");
    for (let i = 0; i < 2; i++) {
      if (signal?.aborted) throw new Error("Cancelled");
      const chrome = await launch({
        chromePath:
          process.env.WEBAUDIT_CHROMIUM_PATH ?? chromium.executablePath(),
        chromeFlags: [
          "--headless",
          "--disable-gpu",
          "--disable-http2",
          "--disable-quic",
          "--disable-background-networking",
          "--proxy-server=" + proxy.url,
          "--proxy-bypass-list=<-loopback>",
        ],
        ignoreDefaultFlags: true,
        logLevel: "silent",
        handleSIGINT: false,
      });
      const stop = () => chrome.kill();
      signal?.addEventListener("abort", stop, { once: true });
      const timer = setTimeout(stop, 90000);
      try {
        const result = await lighthouse(
          url,
          {
            port: chrome.port,
            onlyCategories: ["performance"],
            formFactor: device,
            throttlingMethod: "simulate",
            maxWaitForLoad: 45000,
            logLevel: "silent",
          },
          device === "desktop" ? desktopConfig : undefined,
        );
        if (!result || result.lhr.runtimeError)
          throw new Error("Lighthouse failed");
        const lhr = result.lhr;
        const metric = (key: string) => lhr.audits[key]?.numericValue ?? null;
        samples.push({
          device,
          lighthouseVersion: lhr.lighthouseVersion,
          score: lhr.categories.performance?.score ?? null,
          lcpMs: metric("largest-contentful-paint"),
          cls: metric("cumulative-layout-shift"),
          tbtMs: metric("total-blocking-time"),
        });
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", stop);
        chrome.kill();
      }
    }
  } finally {
    await proxy.close();
  }
  return samples;
}
