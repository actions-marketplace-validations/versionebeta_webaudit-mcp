import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  AuditInput,
  modules,
  type AuditModule,
  type AuditOptions,
  type Run,
} from "./schema.js";
import {
  measurePerformance,
  performanceScore,
  type LabSample,
} from "./performance.js";
import { collectPages } from "./browser.js";
import { evaluateRules, hash } from "./rules.js";
import {
  AuditError,
  parseTarget,
  safeUrl,
  type NetworkOptions,
} from "./policy.js";

export * from "./schema.js";
export * from "./policy.js";
export { rules } from "./rules.js";
export { buildFixPlan, type FixAction } from "./action-plan.js";
export { renderHtml, renderMarkdown, compareRuns } from "./reports.js";

export type OperatorOptions = NetworkOptions & {
  storeDir?: string;
  runId?: string;
};
const defaults: Record<string, AuditModule[]> = {
  quick: ["seo", "accessibility", "security", "functional"],
  ci: ["seo", "accessibility", "security", "functional", "responsive"],
  full: [...modules],
  agentic: ["agentic", "accessibility", "functional", "seo"],
};

// A combined run keeps device-specific evidence and stable, distinct finding IDs.
export async function audit(
  input: AuditOptions,
  operator: OperatorOptions = {},
  signal?: AbortSignal,
): Promise<Run> {
  const config = AuditInput.parse(input);
  if (config.device !== "both") return auditSingle(config, operator, signal);
  const startedAt = new Date().toISOString();
  const transient = { ...operator, storeDir: undefined, runId: undefined };
  const desktop = await auditSingle(
    { ...config, device: "desktop" },
    transient,
    signal,
  );
  const mobile = await auditSingle(
    { ...config, device: "mobile" },
    transient,
    signal,
  );
  const runs = { desktop, mobile };
  const devices = ["desktop", "mobile"] as const;
  const scores: Run["scores"] = {};
  for (const module of modules) {
    const values = devices.flatMap((d) =>
      runs[d].scores[module] === undefined ? [] : [runs[d].scores[module]!],
    );
    if (values.length === devices.length)
      scores[module] = Math.round(
        values.reduce((a, b) => a + b, 0) / values.length,
      );
  }
  const findings = devices.flatMap((device) =>
    runs[device].findings.map((f) => {
      const fingerprint = hash(f.fingerprint + ":" + device);
      return { ...f, device, fingerprint, id: fingerprint.slice(0, 20) };
    }),
  );
  const deviceResults = Object.fromEntries(
    devices.map((d) => {
      const r = runs[d];
      return [
        d,
        {
          pages: r.pages,
          scores: r.scores,
          coverage: r.coverage,
          gate: r.gate,
          state: r.state,
        },
      ];
    }),
  ) as NonNullable<Run["deviceResults"]>;
  const run: Run = {
    schemaVersion: 1,
    id: operator.runId ?? randomUUID(),
    startedAt,
    finishedAt: new Date().toISOString(),
    state: devices.some((d) => runs[d].state === "partial")
      ? "partial"
      : "completed",
    target: desktop.target,
    profile: config.profile,
    device: "both",
    configHash: hash(JSON.stringify(devices.map((d) => runs[d].configHash))),
    pages: {
      attempted: desktop.pages.attempted + mobile.pages.attempted,
      succeeded: desktop.pages.succeeded + mobile.pages.succeeded,
      failed: desktop.pages.failed + mobile.pages.failed,
    },
    checks: devices.flatMap((device) =>
      runs[device].checks.map((c) => ({ ...c, device })),
    ),
    findings,
    evidence: [
      ...new Map(
        devices.flatMap((d) => runs[d].evidence).map((e) => [e.id, e]),
      ).values(),
    ],
    scores,
    coverage: (desktop.coverage + mobile.coverage) / 2,
    warnings: [...new Set(devices.flatMap((d) => runs[d].warnings))],
    gate: {
      passed: devices.every((d) => runs[d].gate.passed),
      reasons: devices.flatMap((d) =>
        runs[d].gate.reasons.map((r) => d + ": " + r),
      ),
    },
    deviceResults,
    ...(desktop.performance || mobile.performance
      ? {
          performance: [
            ...(desktop.performance ?? []),
            ...(mobile.performance ?? []),
          ],
        }
      : {}),
  };
  if (operator.storeDir) await saveRun(run, operator.storeDir);
  return run;
}

async function auditSingle(
  input: AuditOptions,
  operator: OperatorOptions = {},
  signal?: AbortSignal,
): Promise<Run> {
  const config = AuditInput.parse(input);
  if (config.device === "both")
    throw new AuditError("INVALID_INPUT", "Expected one device");
  const target = parseTarget(config.url);
  const selected = [...new Set(config.modules ?? defaults[config.profile]!)];
  const startedAt = new Date().toISOString();
  const collected = await collectPages(
    target.href,
    config.maxPages,
    config.device,
    operator,
    signal,
    config.maxDepth,
  );
  const result = evaluateRules(collected.pages, selected);
  let performance: LabSample[] | undefined;
  let performanceFailed = false;
  if (
    selected.includes("performance") &&
    collected.pages.length &&
    !signal?.aborted
  ) {
    try {
      performance = await measurePerformance(
        target.href,
        config.device,
        operator,
        signal,
      );
      const metrics = [
        { key: "lcpMs" as const, id: "PERF-LCP-001", limit: 2500, unit: "ms" },
        { key: "cls" as const, id: "PERF-CLS-001", limit: 0.1, unit: "" },
        { key: "tbtMs" as const, id: "PERF-TBT-001", limit: 200, unit: "ms" },
      ];
      for (const metric of metrics) {
        const values = performance
          .map((s) => s[metric.key])
          .filter((v): v is number => v !== null)
          .sort((a, b) => a - b);
        const value =
          values.length === 2 ? (values[0]! + values[1]!) / 2 : undefined;
        const url = safeUrl(target.href);
        const status =
          value === undefined
            ? "not_run"
            : value <= metric.limit
              ? "pass"
              : "fail";
        result.checks.push({
          ruleId: metric.id,
          module: "performance",
          url,
          status,
        });
        if (status === "fail") {
          const fingerprint = hash(
            JSON.stringify([metric.id, url, "lighthouse"]),
          );
          const evidenceId = hash(fingerprint + "lab");
          const observed =
            String(Math.round(value! * 1000) / 1000) +
            metric.unit +
            " (mean of two lab samples)";
          result.evidence.push({ id: evidenceId, text: observed });
          result.findings.push({
            id: fingerprint.slice(0, 20),
            fingerprint,
            ruleId: metric.id,
            ruleVersion: "1.0.0",
            module: "performance",
            severity: "medium",
            confidence: "likely",
            url,
            selector: "lighthouse:" + metric.key,
            title: "Lab metric exceeds advisory budget",
            expected: "At most " + metric.limit + metric.unit,
            observed,
            remediation:
              "Investigate the metric in a controlled environment and validate with field data where available.",
            evidenceIds: [evidenceId],
          });
        }
      }
    } catch {
      performanceFailed = true;
      result.checks.push({
        ruleId: "PERF-LAB-001",
        module: "performance",
        url: safeUrl(target.href),
        status: "error",
      });
    }
  }
  const scores: Run["scores"] = {};
  for (const module of selected) {
    if (module === "performance") {
      const score = performance && performanceScore(performance);
      if (score !== undefined) scores.performance = score;
      continue;
    }
    const grouped = new Map<string, (typeof result.checks)[number]>();
    for (const check of result.checks.filter((c) => c.module === module)) {
      const key = check.ruleId + " " + check.url;
      if (!grouped.has(key) || check.status === "fail") grouped.set(key, check);
    }
    const evaluated = [...grouped.values()].filter((c) =>
      ["pass", "fail"].includes(c.status),
    );
    if (evaluated.length)
      scores[module] = Math.round(
        (100 * evaluated.filter((c) => c.status === "pass").length) /
          evaluated.length,
      );
  }
  const succeeded = collected.pages.length;
  const applicable = result.checks.filter((c) => c.status !== "not_applicable");
  const evaluatedCount = applicable.filter(
    (c) => c.status === "pass" || c.status === "fail",
  ).length;
  const coverage =
    collected.attempted && applicable.length
      ? (succeeded / collected.attempted) * (evaluatedCount / applicable.length)
      : 0;
  let partial =
    performanceFailed ||
    collected.errors.length > 0 ||
    !!signal?.aborted ||
    succeeded === 0;
  const levels = ["info", "low", "medium", "high", "critical"];
  const threshold = levels.indexOf(config.qualityGate?.failOn ?? "high");
  const reasons = result.findings
    .filter(
      (f) =>
        f.confidence === "confirmed" && levels.indexOf(f.severity) >= threshold,
    )
    .map((f) => f.ruleId + " " + f.url);
  if (coverage < (config.qualityGate?.minimumCoverage ?? 0.9)) partial = true;
  if (performanceFailed) reasons.push("Lighthouse measurement failed");
  if (collected.errors.length)
    reasons.push(
      "Page collection failed for " + collected.errors.length + " page(s)",
    );
  if (signal?.aborted) reasons.push("Audit cancelled");
  if (!succeeded) reasons.push("No pages collected");
  if (partial) reasons.push("Required audit incomplete");
  if (coverage < (config.qualityGate?.minimumCoverage ?? 0.9))
    reasons.push("Coverage below configured minimum");
  for (const module of config.qualityGate?.requiredModules ?? [])
    if (
      !result.checks.some(
        (c) => c.module === module && ["pass", "fail"].includes(c.status),
      )
    ) {
      reasons.push("Required module not evaluated: " + module);
      partial = true;
    }
  const run: Run = {
    schemaVersion: 1,
    id: operator.runId ?? randomUUID(),
    startedAt,
    finishedAt: new Date().toISOString(),
    state: partial ? "partial" : "completed",
    target: safeUrl(target.href),
    profile: config.profile,
    device: config.device,
    configHash: hash(
      JSON.stringify({
        ...config,
        url: safeUrl(target.href),
        modules: selected,
      }),
    ),
    pages: {
      attempted: collected.attempted,
      succeeded,
      failed: collected.attempted - succeeded,
    },
    ...result,
    scores,
    coverage,
    ...(performance ? { performance } : {}),
    warnings: [
      ...collected.errors,
      ...(selected.includes("performance")
        ? [
            "Performance uses two Lighthouse lab runs with simulated throttling. Third-party resources are blocked by the audit proxy; results can differ from PageSpeed Insights and real-user CrUX data.",
          ]
        : []),
      ...(performanceFailed ? ["Lighthouse measurement failed"] : []),
      "Automated checks do not certify accessibility, legal compliance or search rankings.",
    ],
    gate: { passed: reasons.length === 0, reasons },
  };
  if (operator.storeDir) await saveRun(run, operator.storeDir);
  return run;
}

function runPath(dir: string, id: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      id,
    )
  )
    throw new AuditError("INVALID_INPUT", "Invalid run ID");
  return path.join(path.resolve(dir), id + ".json");
}
export async function saveRun(run: Run, dir: string) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = runPath(dir, run.id);
  const temp = file + "." + randomUUID() + ".tmp";
  await writeFile(temp, JSON.stringify(run, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
  await rename(temp, file);
}
export async function loadRun(dir: string, id: string): Promise<Run> {
  const file = runPath(dir, id);
  try {
    return JSON.parse(await readFile(file, "utf8")) as Run;
  } catch {
    throw new AuditError("NOT_FOUND", "Run not found");
  }
}
export function localOperator(): OperatorOptions {
  const origins = (process.env.WEBAUDIT_LOCAL_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    localOrigins: origins,
    storeDir: process.env.WEBAUDIT_STORE ?? path.resolve(".webaudit/runs"),
  };
}
export { captureVisual, compareVisual, type VisualCapture } from "./visual.js";
export { testJourney, JourneySteps } from "./journey.js";
export { renderJunit, applyBaseline } from "./reports.js";
