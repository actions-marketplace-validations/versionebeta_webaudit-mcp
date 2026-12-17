import { describe, expect, it } from "vitest";
import {
  compareRuns,
  renderHtml,
  renderMarkdown,
  type Run,
} from "../packages/core/src/index.js";

const base: Run = {
  schemaVersion: 1,
  id: "a",
  startedAt: "",
  finishedAt: "",
  state: "completed",
  target: "https://example.com/",
  profile: "quick",
  device: "desktop",
  configHash: "same",
  pages: { attempted: 1, succeeded: 1, failed: 0 },
  checks: [],
  findings: [],
  evidence: [],
  scores: {},
  coverage: 1,
  warnings: [],
  gate: { passed: true, reasons: [] },
};
describe("reports", () => {
  it("escapes target content in offline HTML", () => {
    expect(
      renderHtml({ ...base, target: "<img src=x onerror=alert(1)>" }),
    ).not.toContain("<img");
    expect(renderHtml(base)).toContain("Content-Security-Policy");
    expect(renderMarkdown(base)).toContain("Gate: PASS");
  });
  it("does not resolve findings from missing or incomplete coverage", () => {
    const finding = {
      id: "1",
      fingerprint: "f",
      ruleId: "R",
      ruleVersion: "1",
      module: "seo" as const,
      severity: "low" as const,
      confidence: "confirmed" as const,
      url: base.target,
      selector: "title",
      title: "Title",
      expected: "Title",
      observed: "Missing",
      remediation: "Add title",
      evidenceIds: [],
    };
    const old = { ...base, findings: [finding] };
    expect(compareRuns(old, base).resolved).toEqual([]);
    const current = {
      ...base,
      checks: [
        {
          ruleId: "R",
          url: base.target,
          module: "seo" as const,
          status: "pass" as const,
        },
      ],
    };
    expect(compareRuns(old, current).resolved).toHaveLength(1);
    expect(
      compareRuns(old, { ...current, state: "partial" }).resolved,
    ).toHaveLength(0);
    expect(
      compareRuns(old, { ...current, configHash: "other" }).comparable,
    ).toBe(false);
  });
});

describe("implementation plans", () => {
  const finding = {
    id: "one",
    fingerprint: "one",
    ruleId: "SEC-HSTS-001",
    ruleVersion: "1.0.0",
    module: "security" as const,
    severity: "medium" as const,
    confidence: "confirmed" as const,
    url: "https://example.com/",
    selector: "response:strict-transport-security",
    title: "HSTS absent on HTTPS",
    expected: "HSTS header",
    observed: "Header missing",
    remediation: "Configure HSTS",
    evidenceIds: [],
  };
  it("groups repeated findings and includes steps and verification in both formats", async () => {
    const { buildFixPlan } = await import("../packages/core/src/index.js");
    const run = {
      ...base,
      findings: [
        finding,
        { ...finding, id: "two", url: "https://example.com/contact" },
      ],
    };
    const plan = buildFixPlan(run);
    expect(plan).toHaveLength(1);
    expect(plan[0]?.affectedPages).toHaveLength(2);
    expect(plan[0]?.steps.join(" ")).toContain("max-age");
    expect(plan[0]?.verification).toContain("headers");
    expect(renderMarkdown(run)).toContain("Implementation");
    expect(renderMarkdown(run)).toContain("Verification");
    expect(renderHtml(run)).toContain("Module scores");
    expect(renderHtml(run)).toContain("Evidence and affected locations");
  });
  it("marks heuristics for review and escapes target-derived HTML", async () => {
    const { buildFixPlan } = await import("../packages/core/src/index.js");
    const run = {
      ...base,
      findings: [
        {
          ...finding,
          confidence: "heuristic" as const,
          title: "<script>alert(1)</script>",
          selector: "<img onerror=alert(1)>",
        },
      ],
    };
    expect(buildFixPlan(run)[0]?.requiresReview).toBe(true);
    const html = renderHtml(run);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img onerror");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Content-Security-Policy");
  });
});
