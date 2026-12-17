import type { Run } from "./schema.js";
import { buildFixPlan } from "./action-plan.js";

const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const markdownText = (s: string) =>
  s.replace(/[\r\n]/g, " ").replace(/[\\`*_[\]<>|]/g, "\\$&");
const severities = ["critical", "high", "medium", "low", "info"] as const;
const percent = (n: number) =>
  Number.isFinite(n) ? Math.round(Math.max(0, Math.min(1, n)) * 100) : 0;

export function renderMarkdown(run: Run): string {
  const plan = buildFixPlan(run);
  const lines = [
    "# WebAudit report",
    "",
    "Target: " + markdownText(run.target),
    "State: " + run.state,
    "Gate: " + (run.gate.passed ? "PASS" : "FAIL"),
    "Pages: " + run.pages.succeeded + "/" + run.pages.attempted,
    "Coverage: " + percent(run.coverage) + "%",
    "Profile: " +
      markdownText(run.profile) +
      " · Device: " +
      markdownText(run.device),
    "",
    "## Module scores",
    ...Object.entries(run.scores).map(
      ([m, score]) => "- " + markdownText(m) + ": " + score + "/100",
    ),
    "",
    "## Implementation plan",
    "Priorities are grouped by rule. Review heuristic findings before making changes.",
  ];
  if (run.deviceResults) {
    lines.push(
      "",
      "## Desktop and mobile comparison",
      "Page counts represent device-specific visits.",
      ...(["desktop", "mobile"] as const).flatMap((device) => {
        const r = run.deviceResults?.[device];
        return r
          ? [
              "- " +
                device +
                ": " +
                r.pages.succeeded +
                "/" +
                r.pages.attempted +
                " pages, " +
                percent(r.coverage) +
                "% coverage, gate " +
                (r.gate.passed ? "PASS" : "FAIL") +
                "; scores: " +
                Object.entries(r.scores)
                  .map(([m, v]) => m + " " + v + "/100")
                  .join(", "),
            ]
          : [];
      }),
    );
  }
  if (run.performance?.length) {
    lines.push(
      "",
      "## Lighthouse lab samples",
      "Simulated throttling. Third-party resources are blocked. These are lab measurements, not CrUX field data.",
      ...run.performance.map(
        (s, i) =>
          "Sample " +
          (i + 1) +
          (s.device ? " (" + s.device + ")" : "") +
          " · LCP: " +
          (s.lcpMs === null ? "unavailable" : Math.round(s.lcpMs) + " ms") +
          " · CLS: " +
          (s.cls === null ? "unavailable" : s.cls.toFixed(3)) +
          " · TBT: " +
          (s.tbtMs === null ? "unavailable" : Math.round(s.tbtMs) + " ms") +
          " · Lighthouse: " +
          (s.score === null ? "unavailable" : percent(s.score) + "/100"),
      ),
    );
  }
  if (!plan.length) lines.push("No findings recorded in the evaluated checks.");
  for (const action of plan) {
    lines.push(
      "",
      "### " + markdownText(action.ruleId + " · " + action.title),
      "Severity: " +
        action.severity +
        " · Confidence: " +
        action.confidence +
        " · Affected pages: " +
        action.affectedPages.length,
      "",
      "**Implementation**",
      ...action.steps.map((step) => "- " + markdownText(step)),
      "",
      "**Verification** " + markdownText(action.verification),
      "",
      "**Affected locations**",
      ...action.findings.map(
        (f) =>
          "- " +
          markdownText(
            f.url +
              (f.device ? " · " + f.device : "") +
              " · " +
              f.selector +
              " · " +
              f.observed,
          ) +
          " (ID: " +
          markdownText(f.id) +
          ")",
      ),
    );
  }
  lines.push(
    "",
    "## Limitations",
    ...run.warnings.map((w) => "- " + markdownText(w)),
  );
  return lines.join("\n");
}

export function renderHtml(run: Run): string {
  const plan = buildFixPlan(run);
  const scores = Object.entries(run.scores);
  const counts = severities.map((s) => ({
    severity: s,
    count: run.findings.filter((f) => f.severity === s).length,
  }));
  const palette = ["#a32235", "#c64a37", "#ac6715", "#496cbb", "#697a96"];
  let position = 0;
  const segments = counts
    .map(({ count }, i) => {
      const start = position;
      position += run.findings.length ? (count / run.findings.length) * 100 : 0;
      return palette[i] + " " + start + "% " + position + "%";
    })
    .join(",");
  const severityChart = run.findings.length
    ? '<div class="donut" role="img" aria-label="Findings by severity" style="background:conic-gradient(' +
      segments +
      ')"><div><strong>' +
      run.findings.length +
      "</strong><small>findings</small></div></div>"
    : '<div class="empty-chart">No findings</div>';
  const gateGroups = new Map<string, number>();
  for (const reason of run.gate.reasons) {
    const key = reason.replace(/https?:\/\/\S+/g, "").trim();
    gateGroups.set(key, (gateGroups.get(key) ?? 0) + 1);
  }
  const gateSummary = gateGroups.size
    ? '<ul class="gate-list">' +
      [...gateGroups]
        .map(
          ([reason, count]) =>
            "<li>" +
            escape(reason) +
            (count > 1 ? " · " + count + " occurrences" : "") +
            "</li>",
        )
        .join("") +
      "</ul>"
    : '<p class="muted">No blocking conditions were recorded.</p>';
  const unavailable = [
    ...new Set(
      run.checks.filter((c) => c.module === "aeo").map((c) => c.module),
    ),
  ]
    .filter((name) => run.scores[name] === undefined)
    .map(
      () =>
        '<p class="muted">AEO · Not applicable — no evaluable answer signals were available.</p>',
    )
    .join("");
  const scoreBars = scores
    .map(([name, value]) => {
      const n = Math.round(
        Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)),
      );
      return (
        '<div class="metric"><div class="metric-label"><span>' +
        escape(name) +
        "</span><strong>" +
        n +
        '/100</strong></div><div class="track" role="meter" aria-label="' +
        escape(name) +
        '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        n +
        '"><span style="width:' +
        n +
        '%"></span></div></div>'
      );
    })
    .join("");
  const distribution = counts
    .map(
      ({ severity, count }) =>
        '<div class="metric"><div class="metric-label"><span>' +
        severity +
        "</span><strong>" +
        count +
        '</strong></div><div class="track severity" aria-hidden="true"><span class="' +
        severity +
        '" style="width:' +
        (run.findings.length ? percent(count / run.findings.length) : 0) +
        '%"></span></div></div>',
    )
    .join("");
  const actions = plan
    .map(
      (a, i) =>
        '<article class="card action" id="action-' +
        i +
        '"><div class="eyebrow">' +
        escape(a.ruleId) +
        " · " +
        escape(a.severity) +
        " · " +
        escape(a.confidence) +
        "</div><h3>" +
        escape(a.title) +
        '</h3><p class="muted">' +
        a.affectedPages.length +
        " affected pages" +
        (a.requiresReview ? " · Review before changing" : "") +
        "</p><h4>Implementation</h4><ol>" +
        a.steps.map((s) => "<li>" + escape(s) + "</li>").join("") +
        "</ol><h4>Verification</h4><p>" +
        escape(a.verification) +
        "</p><details><summary>Evidence and affected locations (" +
        a.findings.length +
        ')</summary><div class="locations">' +
        a.findings
          .map(
            (f) =>
              '<div class="location"><strong>' +
              escape(f.url + (f.device ? " · " + f.device : "")) +
              "</strong><p><code>" +
              escape(f.selector) +
              "</code></p><p>" +
              escape(f.observed) +
              "</p><small>Finding " +
              escape(f.id) +
              "</small></div>",
          )
          .join("") +
        "</div></details></article>",
    )
    .join("");
  const deviceComparison = run.deviceResults
    ? '<section class="card"><h2>Desktop and mobile comparison</h2><p class="muted">Each device is measured independently. Page counts are device-specific visits.</p><div class="table-wrap"><table><thead><tr><th>Device</th><th>Pages</th><th>Coverage</th><th>Performance</th><th>Gate</th></tr></thead><tbody>' +
      (["desktop", "mobile"] as const)
        .map((device) => {
          const r = run.deviceResults?.[device];
          if (!r) return "";
          return (
            '<tr><th scope="row">' +
            device +
            "</th><td>" +
            r.pages.succeeded +
            "/" +
            r.pages.attempted +
            "</td><td>" +
            percent(r.coverage) +
            "%</td><td>" +
            (r.scores.performance === undefined
              ? "Not measured"
              : r.scores.performance + "/100") +
            "</td><td>" +
            (r.gate.passed ? "PASS" : "FAIL") +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table></div></section>"
    : "";
  const perf = run.performance?.length
    ? '<section class="card"><h2>Performance lab samples</h2><p class="muted">Simulated throttling. Third-party resources are blocked. Field data is not collected.</p><div class="table-wrap"><table><thead><tr><th>Sample</th><th>Device</th><th>LCP</th><th>CLS</th><th>TBT</th><th>Lighthouse score</th></tr></thead><tbody>' +
      run.performance
        .map(
          (s, i) =>
            "<tr><td>" +
            (i + 1) +
            "</td><td>" +
            escape(s.device ?? run.device) +
            "</td><td>" +
            (s.lcpMs === null ? "Unavailable" : Math.round(s.lcpMs) + " ms") +
            "</td><td>" +
            (s.cls === null ? "Unavailable" : s.cls.toFixed(3)) +
            "</td><td>" +
            (s.tbtMs === null ? "Unavailable" : Math.round(s.tbtMs) + " ms") +
            "</td><td>" +
            (s.score === null ? "Unavailable" : percent(s.score) + "/100") +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table></div></section>"
    : '<p class="muted">Lighthouse lab measurements were not collected in this run.</p>';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>WebAudit report</title>
<style>
:root{color-scheme:light;--bg:#f4f6fb;--surface:#fff;--ink:#17243c;--muted:#52627a;--line:#dce2ed;--primary:#3455a4;--soft:#e6ecfa;--good:#166544;--bad:#a32235}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
header{background:#17284b;color:white;padding:2.4rem max(1.25rem,calc((100vw - 1120px)/2)) 2rem}header p{overflow-wrap:anywhere;margin:.4rem 0;color:#e0e8fa}
.brand,.eyebrow{font-size:.77rem;letter-spacing:.08em;text-transform:uppercase;font-weight:700}.brand{color:#c3d3ff}
h1{font-size:clamp(2rem,4vw,3rem);line-height:1.15;margin:.5rem 0}h2{font-size:1.45rem;margin:0 0 1rem}h3{font-size:1.2rem;margin:.35rem 0}h4{margin:1rem 0 .3rem}
nav{display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1.2rem}nav a{color:white;border:1px solid #7284aa;border-radius:20px;padding:.35rem .85rem;text-decoration:none}
a:focus-visible,summary:focus-visible{outline:3px solid #648aff;outline-offset:3px}
main{max-width:1160px;margin:auto;padding:1.5rem 1.25rem 3rem}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:1rem;margin-bottom:1.25rem}
.card,.tile{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:1.25rem;box-shadow:0 2px 6px #17243c0b}
.tile strong{display:block;font-size:1.8rem;line-height:1.3}.muted,.eyebrow,small{color:var(--muted)}.good{color:var(--good)}.bad{color:var(--bad)}
section{margin:1.5rem 0;scroll-margin-top:1rem}.metric{margin:.75rem 0}.metric-label{display:flex;justify-content:space-between;gap:1rem;text-transform:capitalize}.track{height:10px;border-radius:10px;overflow:hidden;background:var(--soft);margin-top:.3rem}.track span{display:block;height:100%;border-radius:10px;background:var(--primary)}
.track .critical,.track .high{background:#b53549}.track .medium{background:#ad6713}.track .low{background:#496cbb}.track .info{background:#697a96}
.action{margin:1rem 0}.action ol{padding-left:1.4rem}.action li{margin:.35rem 0}details{border-top:1px solid var(--line);padding-top:.8rem}summary{cursor:pointer;color:var(--primary);font-weight:650}.location{border-left:3px solid var(--line);padding:.5rem .85rem;margin:.75rem 0;overflow-wrap:anywhere}.location p{margin:.2rem 0}code{background:var(--soft);padding:.15rem .3rem;border-radius:4px;overflow-wrap:anywhere}
.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left}th,td{padding:.5rem;border-bottom:1px solid var(--line)}footer{color:var(--muted);font-size:.9rem}
 .gate-panel{border-left:5px solid var(--primary)}.gate-list{padding-left:1.4rem;margin:.5rem 0}.gate-list li{overflow-wrap:anywhere}
.chart-layout{display:grid;grid-template-columns:minmax(100px,160px) minmax(0,1fr);align-items:center;gap:1.25rem}
.donut{aspect-ratio:1;border-radius:50%;display:grid;place-items:center;box-shadow:inset 0 0 0 1px #17243c12}
.donut>div{width:72%;aspect-ratio:1;border-radius:50%;background:var(--surface);display:flex;flex-direction:column;justify-content:center;align-items:center}
.donut strong{font-size:clamp(1.2rem,3vw,2rem);line-height:1.2}.empty-chart{border:2px dashed var(--line);border-radius:50%;aspect-ratio:1;display:grid;place-items:center;color:var(--muted)}
.action{border-left:4px solid var(--primary)}.action h4{font-size:.9rem;text-transform:uppercase;letter-spacing:.05em;color:var(--primary)}
@media(max-width:520px){.chart-layout{grid-template-columns:1fr}.donut,.empty-chart{width:140px;margin:auto}.card,.tile{padding:1rem}header{padding:1.5rem 1rem}}
@media print{body{background:white}header{background:white;color:var(--ink);padding:1rem}header p,.brand{color:var(--ink)}nav{display:none}.card,.tile{box-shadow:none}details{display:block}}
</style></head><body>
<header><div class="brand">WebAudit · Quality dashboard</div><h1>Website audit</h1>
<p>${escape(run.target)}</p><p>${escape(run.profile)} · ${escape(run.device)} · ${escape(run.state)}</p>
<nav aria-label="Report sections"><a href="#overview">Overview</a><a href="#analysis">Analysis</a><a href="#plan">Implementation plan</a><a href="#limits">Limitations</a></nav></header>
<main><section id="overview" aria-label="Audit overview"><div class="grid">
<div class="tile"><span class="muted">Quality gate</span><strong class="${run.gate.passed ? "good" : "bad"}">${run.gate.passed ? "PASS" : "FAIL"}</strong></div>
<div class="tile"><span class="muted">Pages collected</span><strong>${run.pages.succeeded}/${run.pages.attempted}</strong></div>
<div class="tile"><span class="muted">Coverage</span><strong>${percent(run.coverage)}%</strong></div>
<div class="tile"><span class="muted">Prioritized actions</span><strong>${plan.length}</strong></div></div>
<div class="card gate-panel"><h2>Quality gate decision</h2>${gateSummary}<p class="muted">The default gate blocks confirmed high or critical findings and insufficient audit coverage. Custom thresholds may differ.</p></div></section>
<section id="analysis"><div class="grid"><div class="card"><h2>Module scores</h2>${scoreBars || '<p class="muted">No module scores available.</p>'}${unavailable}<p class="muted">Scores reflect applicable evaluated rules. AEO uses limited content signals and does not predict AI citations.</p></div>
<div class="card"><h2>Findings by severity</h2><div class="chart-layout">${severityChart}<div>${distribution}</div></div><p class="muted">Counts include repeated findings across pages.</p></div></div>${deviceComparison}${perf}</section>
<section id="plan"><h2>Implementation plan</h2><p class="muted">Grouped by rule and ordered by severity. Review heuristic findings before editing.</p>${actions || '<div class="card">No findings recorded in the evaluated checks.</div>'}</section>
<section id="limits" class="card"><h2>Limitations</h2>${run.warnings.map((w) => "<p>" + escape(w) + "</p>").join("")}
${run.gate.reasons.length ? "<h3>Gate reasons</h3><ul>" + run.gate.reasons.map((r) => "<li>" + escape(r) + "</li>").join("") + "</ul>" : ""}</section>
<footer>WebAudit · Offline report · ${escape(run.id)}</footer></main></body></html>`;
}

export function compareRuns(baseline: Run, current: Run) {
  if (
    baseline.schemaVersion !== current.schemaVersion ||
    baseline.configHash !== current.configHash
  )
    return {
      comparable: false,
      introduced: [],
      resolved: [],
      persistent: [],
      reason: "Incompatible configuration",
    };
  const old = new Set(baseline.findings.map((f) => f.fingerprint));
  const now = new Set(current.findings.map((f) => f.fingerprint));
  const checked = new Set(
    current.checks.map((c) => c.ruleId + " " + c.url + " " + (c.device ?? "")),
  );
  return {
    comparable: true,
    introduced: current.findings.filter((f) => !old.has(f.fingerprint)),
    resolved: baseline.findings.filter(
      (f) =>
        !now.has(f.fingerprint) &&
        checked.has(f.ruleId + " " + f.url + " " + (f.device ?? "")) &&
        current.state === "completed",
    ),
    persistent: current.findings.filter((f) => old.has(f.fingerprint)),
  };
}

export function renderJunit(run: Run): string {
  const cases = run.checks
    .map(
      (c) =>
        '<testcase classname="' +
        escape(c.module) +
        '" name="' +
        escape(c.ruleId + " " + c.url + " " + (c.device ?? "")) +
        '">' +
        (c.status === "fail"
          ? '<failure message="Rule failed"/>'
          : c.status !== "pass"
            ? '<skipped message="' + escape(c.status) + '"/>'
            : "") +
        "</testcase>",
    )
    .join("");
  return (
    '<?xml version="1.0" encoding="UTF-8"?><testsuite name="WebAudit" tests="' +
    run.checks.length +
    '" failures="' +
    run.checks.filter((c) => c.status === "fail").length +
    '">' +
    cases +
    "</testsuite>"
  );
}

export function applyBaseline(baseline: Run, current: Run): Run {
  const diff = compareRuns(baseline, current);
  if (!diff.comparable) {
    current.state = "partial";
    current.gate = {
      passed: false,
      reasons: [...current.gate.reasons, "Incompatible baseline"],
    };
    return current;
  }
  const introduced = diff.introduced.filter(
    (f) =>
      f.confidence === "confirmed" && ["high", "critical"].includes(f.severity),
  );
  const reasons = introduced.map((f) => "New " + f.ruleId + " " + f.url);
  if (current.state === "partial") reasons.push("Required audit incomplete");
  current.gate = { passed: reasons.length === 0, reasons };
  return current;
}
