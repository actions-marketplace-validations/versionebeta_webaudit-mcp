import { chromium, devices, type Browser } from "playwright";
import axe from "axe-core";
import { inspectAnswerSignals } from "./answer-signals.js";
import { createScopedProxy } from "./proxy.js";
import { robotsPolicy } from "./robots.js";
import { parseTarget, safeUrl, type NetworkOptions } from "./policy.js";

export type Snapshot = {
  url: string;
  status: number;
  title: string;
  description: string;
  canonical: string[];
  robots: string;
  lang: string;
  headings: string[];
  links: string[];
  imagesWithoutAlt: number;
  viewport: boolean;
  overflow: boolean;
  manifest: string | null;
  manifestValid: boolean | null;
  text: string;
  actionsWithoutName: number;
  unnamedActionSelectors?: string[];
  questions: number;
  answerSignals?: {
    questionHeadings: number;
    answeredHeadings: number;
    faqPages: number;
    validFaqPages: number;
    invalidJson: number;
  };
  headers: Record<string, string>;
  consoleErrors: number;
  failedRequests: number;
  cookies: number;
  storageItems: number;
  thirdPartyRequests: number;
  axePassed: string[];
  axeIncomplete: string[];
  axe: { id: string; impact: string | null; nodes: string[] }[];
};

export async function collectPages(
  target: string,
  maxPages: number,
  device: "desktop" | "mobile",
  options: NetworkOptions,
  signal?: AbortSignal,
  maxDepth = 3,
): Promise<{ pages: Snapshot[]; attempted: number; errors: string[] }> {
  const start = parseTarget(target);
  const allowedByRobots = await robotsPolicy(target, options);
  if (!allowedByRobots(start.href))
    throw new Error("Target disallowed by robots.txt");
  const proxy = await createScopedProxy(target, options);
  let browser: Browser | undefined;
  const errors: string[] = [];
  const pages: Snapshot[] = [];
  let attempted = 0;
  try {
    browser = await chromium.launch({
      proxy: { server: proxy.url, bypass: "<-loopback>" },
      chromiumSandbox: true,
      ...(process.env.WEBAUDIT_CHROMIUM_PATH
        ? { executablePath: process.env.WEBAUDIT_CHROMIUM_PATH }
        : {}),
      args: [
        "--disable-http2",
        "--disable-quic",
        "--disable-background-networking",
      ],
    });
    let thirdPartyRequests = 0;
    const makeContext = async () => {
      const mobileDevice = devices["Pixel 7"]!;
      const context = await browser!.newContext({
        ...(device === "mobile"
          ? {
              isMobile: true,
              hasTouch: true,
              deviceScaleFactor: mobileDevice.deviceScaleFactor,
            }
          : {}),
        viewport:
          device === "mobile"
            ? { width: 390, height: 844 }
            : { width: 1365, height: 768 },
        serviceWorkers: "block",
        acceptDownloads: false,
        userAgent:
          device === "mobile"
            ? mobileDevice.userAgent + " WebAudit/0.1"
            : "WebAudit/0.1",
      });
      await context.route("**/*", async (route) => {
        const request = route.request();
        try {
          const url = parseTarget(request.url());
          if (url.origin !== start.origin) thirdPartyRequests++;
          if (
            url.origin !== start.origin ||
            !["GET", "HEAD"].includes(request.method())
          ) {
            await route.abort();
            return;
          }
          await route.continue();
        } catch {
          await route.abort().catch(() => undefined);
        }
      });
      await context.routeWebSocket("**/*", (socket) => socket.close());
      return context;
    };
    const queue: { url: string; depth: number }[] = [
      { url: start.href, depth: 0 },
    ];
    const seen = new Set<string>();
    const deadline = Date.now() + 180000;
    while (
      queue.length &&
      attempted < maxPages &&
      Date.now() < deadline &&
      !signal?.aborted
    ) {
      const item = queue.shift()!;
      const current = item.url;
      if (seen.has(current) || !allowedByRobots(current)) continue;
      seen.add(current);
      attempted++;
      thirdPartyRequests = 0;
      const context = await makeContext();
      const page = await context.newPage();
      let consoleErrors = 0;
      let failedRequests = 0;
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors++;
      });
      page.on("pageerror", () => {
        consoleErrors++;
      });
      page.on("requestfailed", (request) => {
        // Policy-blocked requests are intentional and are reported separately.
        try {
          if (
            new URL(request.url()).origin === start.origin &&
            ["GET", "HEAD"].includes(request.method())
          )
            failedRequests++;
        } catch {
          /* Ignore non-HTTP browser URLs. */
        }
      });
      const abort = () => {
        void page.close().catch(() => undefined);
      };
      signal?.addEventListener("abort", abort, { once: true });
      try {
        const response = await page.goto(current, {
          waitUntil: "domcontentloaded",
          timeout: 20000,
        });
        if (!response || parseTarget(page.url()).origin !== start.origin)
          throw new Error("Navigation outside scope");
        const headers = await response.allHeaders();
        const data = await page.evaluate(() => {
          const attr = (selector: string, name: string) =>
            document.querySelector(selector)?.getAttribute(name) ?? "";
          const links = Array.from(
            document.querySelectorAll<HTMLAnchorElement>("a[href]"),
          )
            .slice(0, 1000)
            .map((a) => a.href);
          return {
            title: document.title.slice(0, 300),
            description: attr('meta[name="description" i]', "content").slice(
              0,
              500,
            ),
            canonical: Array.from(
              document.querySelectorAll<HTMLLinkElement>(
                'link[rel="canonical" i]',
              ),
            )
              .slice(0, 10)
              .map((a) => a.href),
            robots: attr('meta[name="robots" i]', "content").slice(0, 300),
            lang: document.documentElement.lang.slice(0, 30),
            headings: Array.from(document.querySelectorAll("h1,h2,h3"))
              .slice(0, 100)
              .map(
                (e) =>
                  e.tagName + ": " + (e.textContent ?? "").trim().slice(0, 120),
              ),
            links,
            imagesWithoutAlt:
              document.querySelectorAll("img:not([alt])").length,
            storageItems: (() => {
              try {
                return localStorage.length + sessionStorage.length;
              } catch {
                return 0;
              }
            })(),
            viewport: !!attr('meta[name="viewport" i]', "content"),
            overflow:
              document.documentElement.scrollWidth > window.innerWidth + 2,
            manifest: attr('link[rel="manifest"]', "href") || null,
            text: (document.body?.innerText ?? "").slice(0, 12000),
            ...(() => {
              const unnamed = Array.from(
                document.querySelectorAll(
                  'button,a[href],input:not([type="hidden"])',
                ),
              )
                .slice(0, 500)
                .filter(
                  (e) =>
                    !(
                      e.getAttribute("aria-label") ||
                      e.getAttribute("aria-labelledby") ||
                      e.textContent?.trim() ||
                      (e as HTMLInputElement).labels?.length ||
                      e.getAttribute("title") ||
                      e.querySelector("img[alt]:not([alt=''])") ||
                      (e instanceof HTMLInputElement &&
                        ["submit", "reset", "button"].includes(e.type) &&
                        e.value)
                    ),
                );
              const selector = (element: Element) => {
                if (element.id) return "#" + CSS.escape(element.id);
                const parts: string[] = [];
                let node: Element | null = element;
                while (
                  node &&
                  node !== document.documentElement &&
                  parts.length < 6
                ) {
                  const siblings = node.parentElement
                    ? Array.from(node.parentElement.children).filter(
                        (s) => s.tagName === node!.tagName,
                      )
                    : [node];
                  parts.unshift(
                    node.tagName.toLowerCase() +
                      ":nth-of-type(" +
                      (siblings.indexOf(node) + 1) +
                      ")",
                  );
                  node = node.parentElement;
                }
                return parts.join(" > ");
              };
              return {
                actionsWithoutName: unnamed.length,
                unnamedActionSelectors: unnamed.slice(0, 10).map(selector),
              };
            })(),
            answerMarkup: {
              headings: Array.from(
                document.querySelectorAll("h1,h2,h3,h4,h5,h6"),
              )
                .slice(0, 200)
                .filter(
                  (e) =>
                    (e as HTMLElement).getClientRects().length &&
                    e.textContent?.includes("?"),
                )
                .map((e) => {
                  let next = e.nextElementSibling;
                  let found = false;
                  for (
                    let i = 0;
                    next && i < 4;
                    i++, next = next.nextElementSibling
                  ) {
                    if (/^H[1-6]$/.test(next.tagName)) break;
                    if (
                      (next as HTMLElement).getClientRects().length &&
                      (next.textContent ?? "").trim().length >= 30
                    ) {
                      found = true;
                      break;
                    }
                  }
                  return found;
                }),
              jsonLd: Array.from(
                document.querySelectorAll('script[type="application/ld+json"]'),
              )
                .slice(0, 20)
                .map((e) => (e.textContent ?? "").slice(0, 65536)),
            },
            questions: Array.from(
              document.querySelectorAll("h1,h2,h3,h4"),
            ).filter((e) => e.textContent?.includes("?")).length,
          };
        });
        await page.evaluate(axe.source);
        const violations = await page.evaluate(async () => {
          const engine = (
            window as unknown as {
              axe: {
                run: () => Promise<{
                  violations: {
                    id: string;
                    impact: string | null;
                    nodes: { target: string[] }[];
                  }[];
                  passes: { id: string }[];
                  incomplete: { id: string }[];
                }>;
              };
            }
          ).axe;
          const result = await engine.run();
          return {
            violations: result.violations.slice(0, 100).map((v) => ({
              id: v.id,
              impact: v.impact,
              nodes: v.nodes
                .slice(0, 20)
                .map((n) => n.target.join(" ").slice(0, 300)),
            })),
            passed: result.passes.map((v) => v.id),
            incomplete: result.incomplete.map((v) => v.id),
          };
        });
        let manifestValid: boolean | null = null;
        if (data.manifest) {
          manifestValid = await page.evaluate(async (manifest) => {
            try {
              const url = new URL(manifest, location.href);
              if (url.origin !== location.origin) return false;
              const response = await fetch(url.href, {
                signal: AbortSignal.timeout(4000),
              });
              if (!response.ok || !response.body) return false;
              const reader = response.body.getReader();
              let size = 0,
                text = "";
              const decoder = new TextDecoder();
              while (true) {
                const part = await reader.read();
                if (part.done) break;
                size += part.value.byteLength;
                if (size > 65536) {
                  await reader.cancel();
                  return false;
                }
                text += decoder.decode(part.value, { stream: true });
              }
              text += decoder.decode();
              const data = JSON.parse(text) as {
                name?: unknown;
                short_name?: unknown;
                start_url?: unknown;
                icons?: unknown;
              };
              return (
                !!(data.name || data.short_name) &&
                typeof data.start_url === "string" &&
                Array.isArray(data.icons) &&
                data.icons.length > 0
              );
            } catch {
              return false;
            }
          }, data.manifest);
        }
        const answerSignals = inspectAnswerSignals(data.answerMarkup);
        const { answerMarkup: _answerMarkup, ...pageData } = data;
        void _answerMarkup;
        const links = data.links.flatMap((link) => {
          try {
            const url = parseTarget(link);
            // Query variants can create unbounded crawl spaces.
            if (
              url.origin !== start.origin ||
              url.search ||
              /\.(?:pdf|zip|jpe?g|png|gif|webp|svg|mp[34]|webm|docx?|xlsx?|pptx?|xml|json|css|js|ico|woff2?)$/i.test(
                url.pathname,
              ) ||
              !allowedByRobots(url.href)
            )
              return [];
            return [url.href];
          } catch {
            return [];
          }
        });
        for (const link of links)
          if (
            item.depth < maxDepth &&
            queue.length < 1000 &&
            !seen.has(link) &&
            !queue.some((q) => q.url === link)
          )
            queue.push({ url: link, depth: item.depth + 1 });
        const selectedHeaders = Object.fromEntries(
          [
            "content-security-policy",
            "x-content-type-options",
            "strict-transport-security",
            "x-frame-options",
            "content-type",
          ]
            .filter((k) => headers[k])
            .map((k) => [k, headers[k]!.slice(0, 1000)]),
        );
        pages.push({
          ...pageData,
          answerSignals,
          url: safeUrl(page.url()),
          status: response.status(),
          links: links.map(safeUrl),
          canonical: data.canonical.map((v) => {
            try {
              return safeUrl(v);
            } catch {
              return "invalid";
            }
          }),
          headers: selectedHeaders,
          consoleErrors,
          failedRequests,
          manifestValid,
          cookies: (await context.cookies()).length,
          thirdPartyRequests,
          axe: violations.violations,
          axePassed: violations.passed,
          axeIncomplete: violations.incomplete,
        });
      } catch {
        errors.push("Page collection failed for " + safeUrl(current));
      } finally {
        signal?.removeEventListener("abort", abort);
        await context.close().catch(() => undefined);
      }
    }
  } finally {
    await browser?.close().catch(() => undefined);
    await proxy.close();
  }
  return { pages, attempted, errors };
}
