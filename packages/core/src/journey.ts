import { chromium } from "playwright";
import { z } from "zod";
import { createScopedProxy } from "./proxy.js";
import { robotsPolicy } from "./robots.js";
import { AuditError, parseTarget, type NetworkOptions } from "./policy.js";

export const JourneySteps = z
  .array(
    z.discriminatedUnion("action", [
      z
        .object({
          action: z.literal("navigate"),
          path: z.string().min(1).max(1024),
        })
        .strict(),
      z
        .object({
          action: z.literal("assertVisible"),
          role: z.enum(["heading", "textbox", "button", "link"]),
          name: z.string().min(1).max(150),
        })
        .strict(),
      z.object({ action: z.literal("stop") }).strict(),
    ]),
  )
  .min(1)
  .max(20);

export async function testJourney(
  target: string,
  steps: z.input<typeof JourneySteps>,
  options: NetworkOptions,
) {
  const validated = JourneySteps.parse(steps);
  const url = parseTarget(target);
  const robots = await robotsPolicy(target, options);
  const proxy = await createScopedProxy(target, options);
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
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    await context.route("**/*", async (route) => {
      const request = route.request();
      try {
        if (
          new URL(request.url()).origin !== url.origin ||
          !["GET", "HEAD"].includes(request.method())
        )
          await route.abort();
        else await route.continue();
      } catch {
        await route.abort().catch(() => undefined);
      }
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();
    const results: { index: number; status: "pass" | "fail" | "stopped" }[] =
      [];
    for (const [index, step] of validated.entries()) {
      if (step.action === "stop") {
        results.push({ index, status: "stopped" });
        break;
      }
      if (step.action === "navigate") {
        const next = new URL(step.path, url);
        if (
          !step.path.startsWith("/") ||
          step.path.startsWith("//") ||
          next.origin !== url.origin ||
          !robots(next.href)
        )
          throw new AuditError(
            "POLICY_DENIED",
            "Journey navigation outside scope",
          );
        const response = await page.goto(next.href, {
          waitUntil: "domcontentloaded",
          timeout: 15000,
        });
        results.push({ index, status: response?.ok() ? "pass" : "fail" });
      } else {
        const visible = await page
          .getByRole(step.role, { name: step.name, exact: true })
          .isVisible();
        results.push({ index, status: visible ? "pass" : "fail" });
      }
      if (results.at(-1)?.status === "fail") break;
    }
    await context.close();
    return { results };
  } finally {
    await browser?.close().catch(() => undefined);
    await proxy.close();
  }
}
