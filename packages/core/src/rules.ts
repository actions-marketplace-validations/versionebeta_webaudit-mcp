import { createHash } from "node:crypto";
import type { Snapshot } from "./browser.js";
import type { AuditModule, Check, Finding, Severity } from "./schema.js";

export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
type Rule = {
  id: string;
  module: AuditModule;
  title: string;
  severity: Severity;
  selector: string;
  expected: string;
  remediation: string;
  test: (p: Snapshot, pages: Snapshot[]) => boolean | null;
  heuristic?: boolean;
};
export const rules: Rule[] = [
  {
    id: "PWA-MANIFEST-VALID-001",
    module: "pwa",
    title: "Manifest metadata incomplete or invalid",
    severity: "low",
    selector: "link[rel=manifest]",
    expected: "A readable manifest with name, start_url and icons",
    remediation:
      "Validate the manifest JSON and provide the required metadata and icons.",
    test: (p) => p.manifestValid,
  },
  {
    id: "PRIV-COOKIES-001",
    module: "privacy",
    title: "Cookies observed in a fresh context",
    severity: "info",
    selector: "browser:cookies",
    expected: "Review cookies set before interaction",
    remediation:
      "Review observed cookie purposes and consent requirements with your privacy adviser.",
    test: (p) => p.cookies === 0,
    heuristic: true,
  },
  {
    id: "PRIV-STORAGE-001",
    module: "privacy",
    title: "Browser storage observed before interaction",
    severity: "info",
    selector: "browser:storage",
    expected: "Review storage use",
    remediation: "Review storage purposes and consent requirements.",
    test: (p) => p.storageItems === 0,
    heuristic: true,
  },
  {
    id: "PRIV-THIRDPARTY-001",
    module: "privacy",
    title: "Third-party requests attempted before interaction",
    severity: "info",
    selector: "network:third-party",
    expected: "Review third-party requests",
    remediation:
      "Review the purpose of third-party resources. Requests were blocked by the audit policy.",
    test: (p) => p.thirdPartyRequests === 0,
    heuristic: true,
  },
  {
    id: "SEO-TITLE-001",
    module: "seo",
    title: "Page title missing",
    severity: "medium",
    selector: "title",
    expected: "A descriptive title",
    remediation: "Add a unique descriptive title.",
    test: (p) => !!p.title.trim(),
  },
  {
    id: "SEO-DESCRIPTION-001",
    module: "seo",
    title: "Meta description missing",
    severity: "low",
    selector: "meta[name=description]",
    expected: "A page description",
    remediation: "Add a concise relevant meta description.",
    test: (p) => !!p.description.trim(),
  },
  {
    id: "SEO-CANONICAL-001",
    module: "seo",
    title: "Conflicting canonical links",
    severity: "medium",
    selector: "link[rel=canonical]",
    expected: "At most one valid canonical",
    remediation: "Use a single valid canonical URL.",
    test: (p) => p.canonical.length <= 1 && !p.canonical.includes("invalid"),
  },
  {
    id: "SEO-H1-001",
    module: "seo",
    title: "Primary heading missing",
    severity: "low",
    selector: "h1",
    expected: "A descriptive primary heading",
    remediation: "Add a clear primary heading.",
    test: (p) => p.headings.some((h) => h.startsWith("H1:")),
  },
  {
    id: "SEO-LANG-001",
    module: "seo",
    title: "Document language missing",
    severity: "medium",
    selector: "html",
    expected: "A document language",
    remediation: "Set the html lang attribute.",
    test: (p) => !!p.lang,
  },
  {
    id: "SEO-ALT-001",
    module: "seo",
    title: "Images lack alt attributes",
    severity: "medium",
    selector: "img:not([alt])",
    expected: "Images have alt attributes",
    remediation:
      "Provide appropriate alt text or an empty alt for decorative images.",
    test: (p) => p.imagesWithoutAlt === 0,
  },
  {
    id: "SEO-DUPTITLE-001",
    module: "seo",
    title: "Duplicate page title",
    severity: "medium",
    selector: "title",
    expected: "Distinct titles across crawled pages",
    remediation: "Give each page a distinct title.",
    test: (p, pages) =>
      pages.length < 2 || !p.title
        ? null
        : pages.filter((x) => x.title === p.title).length === 1,
  },
  {
    id: "SEC-CONTENTTYPE-001",
    module: "security",
    title: "Content type sniffing protection absent",
    severity: "low",
    selector: "response:x-content-type-options",
    expected: "nosniff",
    remediation: "Set X-Content-Type-Options to nosniff.",
    test: (p) =>
      p.headers["x-content-type-options"]?.toLowerCase() === "nosniff",
  },
  {
    id: "SEC-HSTS-001",
    module: "security",
    title: "HSTS absent on HTTPS",
    severity: "medium",
    selector: "response:strict-transport-security",
    expected: "HSTS header on HTTPS",
    remediation: "Configure HSTS after verifying HTTPS deployment.",
    test: (p) =>
      p.url.startsWith("https:")
        ? !!p.headers["strict-transport-security"]
        : null,
  },
  {
    id: "FUNC-HTTP-001",
    module: "functional",
    title: "Page returned an error status",
    severity: "high",
    selector: "response:status",
    expected: "Successful HTTP response",
    remediation: "Repair the failing route or response.",
    test: (p) => p.status >= 200 && p.status < 400,
  },
  {
    id: "FUNC-CONSOLE-001",
    module: "functional",
    title: "Browser errors observed",
    severity: "medium",
    selector: "console",
    expected: "No browser errors",
    remediation: "Inspect browser console and uncaught errors.",
    test: (p) => p.consoleErrors === 0,
  },
  {
    id: "FUNC-REQUEST-001",
    module: "functional",
    title: "Failed browser requests",
    severity: "medium",
    selector: "network",
    expected: "Requests complete successfully",
    remediation:
      "Inspect failed requests and blocked third-party dependencies.",
    test: (p) => p.failedRequests === 0,
  },
  {
    id: "RESP-VIEWPORT-001",
    module: "responsive",
    title: "Viewport metadata missing",
    severity: "medium",
    selector: "meta[name=viewport]",
    expected: "A viewport meta tag",
    remediation: "Set width=device-width in the viewport metadata.",
    test: (p) => p.viewport,
  },
  {
    id: "RESP-OVERFLOW-001",
    module: "responsive",
    title: "Horizontal overflow observed",
    severity: "low",
    selector: "html",
    expected: "Content fits the viewport",
    remediation: "Inspect fixed-width content and intentional scroll regions.",
    test: (p) => !p.overflow,
    heuristic: true,
  },
  {
    id: "GEO-TEXT-001",
    module: "geo",
    title: "Little visible text observed",
    severity: "info",
    selector: "body",
    expected: "Visible textual content",
    remediation: "Ensure important information is available as readable text.",
    test: (p) => p.text.trim().length >= 100,
    heuristic: true,
  },
  {
    id: "AEO-QUESTIONS-001",
    module: "aeo",
    title: "Question headings lack a nearby answer",
    severity: "info",
    selector: "h1,h2,h3,h4,h5,h6",
    expected: "Visible question headings have a nearby answer",
    remediation:
      "Review question headings and place a concise factual answer nearby where appropriate.",
    test: (p) =>
      !p.answerSignals?.questionHeadings
        ? null
        : p.answerSignals.answeredHeadings === p.answerSignals.questionHeadings,
    heuristic: true,
  },
  {
    id: "AEO-FAQ-001",
    module: "aeo",
    title: "Declared FAQ structured data is incomplete",
    severity: "info",
    selector: "script[type=application/ld+json]",
    expected:
      "FAQPage entries contain named Questions and accepted Answer text",
    remediation:
      "Validate the declared FAQPage structure and ensure it matches visible content.",
    test: (p) =>
      !p.answerSignals?.faqPages
        ? null
        : p.answerSignals.validFaqPages === p.answerSignals.faqPages,
    heuristic: true,
  },
  {
    id: "AEO-JSONLD-001",
    module: "aeo",
    title: "Invalid JSON-LD observed",
    severity: "info",
    selector: "script[type=application/ld+json]",
    expected: "Declared JSON-LD parses as JSON",
    remediation:
      "Inspect and validate the JSON-LD scripts in the rendered page.",
    test: (p) =>
      !p.answerSignals ||
      (!p.answerSignals.faqPages && !p.answerSignals.invalidJson)
        ? null
        : p.answerSignals.invalidJson === 0,
    heuristic: true,
  },
  {
    id: "AGENT-NAME-001",
    module: "agentic",
    title: "Potentially unnamed actions",
    severity: "low",
    selector: "button,a,input",
    expected: "Actions have accessible names",
    remediation:
      "Provide meaningful labels and inspect the accessibility tree.",
    test: (p) => p.actionsWithoutName === 0,
    heuristic: true,
  },
];

export function evaluateRules(pages: Snapshot[], selected: AuditModule[]) {
  const checks: Check[] = [],
    findings: Finding[] = [],
    evidence: { id: string; text: string }[] = [];
  function record(
    ruleId: string,
    module: AuditModule,
    url: string,
    selector: string,
    title: string,
    severity: Severity,
    expected: string,
    remediation: string,
    result: boolean | null,
    heuristic = false,
  ) {
    checks.push({
      ruleId,
      module,
      url,
      status: result === null ? "not_applicable" : result ? "pass" : "fail",
    });
    if (result !== false) return;
    const fingerprint = hash(JSON.stringify([ruleId, url, selector]));
    const text = title + " at " + selector;
    const evidenceId = hash(text + url);
    evidence.push({ id: evidenceId, text });
    findings.push({
      id: fingerprint.slice(0, 20),
      fingerprint,
      ruleId,
      ruleVersion: "1.0.0",
      module,
      severity,
      confidence: heuristic ? "heuristic" : "confirmed",
      url,
      selector,
      title,
      expected,
      observed: text,
      remediation,
      evidenceIds: [evidenceId],
    });
  }
  for (const p of pages) {
    for (const r of rules.filter((r) => selected.includes(r.module))) {
      const result = r.test(p, pages);
      if (
        r.id === "AGENT-NAME-001" &&
        result === false &&
        p.unnamedActionSelectors?.length
      ) {
        for (const selector of p.unnamedActionSelectors)
          record(
            r.id,
            r.module,
            p.url,
            selector,
            r.title,
            r.severity,
            r.expected,
            r.remediation,
            false,
            true,
          );
      } else {
        record(
          r.id,
          r.module,
          p.url,
          r.selector,
          r.title,
          r.severity,
          r.expected,
          r.remediation,
          result,
          r.heuristic,
        );
      }
    }
    if (selected.includes("accessibility")) {
      for (const id of p.axePassed)
        checks.push({
          ruleId: "A11Y-AXE-" + id,
          module: "accessibility",
          url: p.url,
          status: "pass",
        });
      for (const id of p.axeIncomplete)
        checks.push({
          ruleId: "A11Y-AXE-" + id,
          module: "accessibility",
          url: p.url,
          status: "not_run",
        });
      for (const v of p.axe) {
        const severity: Severity =
          v.impact === "critical"
            ? "critical"
            : v.impact === "serious"
              ? "high"
              : v.impact === "moderate"
                ? "medium"
                : "low";
        for (const selector of v.nodes)
          record(
            "A11Y-AXE-" + v.id,
            "accessibility",
            p.url,
            selector,
            "Accessibility violation: " + v.id,
            severity,
            "No violation of axe rule " + v.id,
            "Review the axe rule guidance at https://dequeuniversity.com/rules/axe/ and fix the affected element.",
            false,
          );
      }
    }
  }
  return { checks, findings, evidence };
}
