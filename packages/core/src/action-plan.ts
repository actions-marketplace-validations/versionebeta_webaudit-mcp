import type { Finding, Run, Severity } from "./schema.js";

const severityRank: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

// Instructions are maintained by WebAudit. Target-derived evidence stays separate.
const guidance: Record<string, { steps: string[]; verify: string }> = {
  "SEO-TITLE-001": {
    steps: [
      "Find the route template that renders the document head.",
      "Set a descriptive, page-specific title from the page content.",
    ],
    verify:
      "Inspect the rendered title and rerun the SEO audit for each affected route.",
  },
  "SEO-DESCRIPTION-001": {
    steps: [
      "Locate the metadata generation for the affected routes.",
      "Add a concise description that accurately summarizes each page.",
    ],
    verify: "Inspect the rendered meta description and rerun the SEO audit.",
  },
  "SEO-CANONICAL-001": {
    steps: [
      "Inspect all canonical tags in the rendered head.",
      "Remove conflicting tags and set the intended canonical URL in the shared metadata template.",
    ],
    verify:
      "Confirm the rendered page has at most one valid canonical and rerun the audit.",
  },
  "SEO-DUPTITLE-001": {
    steps: [
      "Identify routes sharing a title.",
      "Generate distinct titles from each route's primary content.",
    ],
    verify:
      "Crawl the affected routes again and compare their rendered titles.",
  },
  "SEO-H1-001": {
    steps: [
      "Identify the primary content of each affected route.",
      "Add a descriptive H1 in the relevant page template.",
    ],
    verify: "Inspect the rendered heading structure and rerun the SEO check.",
  },
  "SEO-LANG-001": {
    steps: [
      "Identify the actual language of the document.",
      "Set the html lang attribute in the document template and update it for localized routes.",
    ],
    verify:
      "Inspect the rendered html element for each locale and rerun the check.",
  },
  "SEO-ALT-001": {
    steps: [
      "Inspect images without alt attributes.",
      "Add meaningful alternative text for informative images and empty alt attributes for decorative images.",
    ],
    verify:
      "Review image semantics manually and rerun the SEO and accessibility checks.",
  },
  "SEC-CONTENTTYPE-001": {
    steps: [
      "Locate the web server or CDN response-header configuration.",
      "Set X-Content-Type-Options to nosniff and verify content types are correct.",
    ],
    verify: "Inspect response headers and rerun the security audit.",
  },
  "RESP-VIEWPORT-001": {
    steps: [
      "Inspect the document head on affected routes.",
      "Add a viewport meta tag with width=device-width, initial-scale=1.",
    ],
    verify: "Rerun the responsive audit and inspect the page at mobile widths.",
  },
  "RESP-OVERFLOW-001": {
    steps: [
      "Reproduce the overflow at the audited viewport and identify the overflowing element.",
      "Adjust fixed widths or layout constraints. Preserve intentional scroll regions.",
    ],
    verify:
      "Inspect the layout at multiple widths and rerun the responsive check.",
  },
  "SEC-HSTS-001": {
    steps: [
      "Confirm HTTPS works across the intended hostnames before changing headers.",
      "Configure Strict-Transport-Security on HTTPS responses at the web server or CDN. Start with a short max-age and increase it after validation.",
      "Enable includeSubDomains or preload only after reviewing all affected subdomains.",
    ],
    verify:
      "Inspect the HTTPS response headers and rerun the security audit for the affected URLs.",
  },
  "AGENT-NAME-001": {
    steps: [
      "Inspect the reported buttons, links and inputs in the accessibility tree. The check is heuristic and may flag controls with names it cannot detect.",
      "Give each confirmed unnamed control a meaningful visible label or an appropriate accessible name. Associate form labels with their inputs.",
      "Keep icon-only controls understandable to keyboard and screen-reader users.",
    ],
    verify:
      "Inspect accessible names in browser developer tools and rerun the agentic and accessibility checks.",
  },
  "AEO-FAQ-001": {
    steps: [
      "Inspect the FAQPage JSON-LD on the affected routes.",
      "Provide a Question name and acceptedAnswer with Answer text for each declared entry.",
      "Keep the markup consistent with the visible page content.",
    ],
    verify: "Validate the rendered JSON-LD and rerun the AEO checks.",
  },
  "AEO-JSONLD-001": {
    steps: [
      "Locate the rendered application/ld+json scripts in the affected template.",
      "Fix JSON syntax and use a serializer for dynamic values.",
    ],
    verify: "Parse each rendered JSON-LD script and rerun the audit.",
  },
  "AEO-QUESTIONS-001": {
    steps: [
      "Review whether visitors actually need answers to recurring questions on these pages.",
      "Where useful, add concise factual answers under descriptive headings. Avoid adding repetitive questions solely to satisfy the check.",
    ],
    verify:
      "Review the content manually. This heuristic does not predict search rankings or AI citations.",
  },
  "PRIV-COOKIES-001": {
    steps: [
      "Inventory cookies observed before interaction and identify their purpose, provider and lifetime.",
      "Review whether consent is required with the responsible privacy professional. Adjust the consent configuration where needed.",
    ],
    verify:
      "Compare a fresh browser session before and after consent. Cookie presence alone does not establish a violation.",
  },
  "PRIV-STORAGE-001": {
    steps: [
      "Identify the local and session storage entries created before interaction.",
      "Review their purposes and consent requirements with the responsible privacy professional.",
    ],
    verify:
      "Inspect storage in a fresh session and compare behavior after consent.",
  },
  "PRIV-THIRDPARTY-001": {
    steps: [
      "Identify the third-party resources the page attempted to request.",
      "Review their purpose and consent configuration. The audit blocks third-party requests.",
    ],
    verify:
      "Review browser network activity under the intended consent states.",
  },
  "PERF-LCP-001": {
    steps: [
      "Inspect the Lighthouse LCP element and its request waterfall in a comparable environment.",
      "Optimize the dominant delay. For an image, check sizing, compression and loading priority; for text, inspect fonts and render-blocking CSS.",
    ],
    verify:
      "Repeat Lighthouse under the same conditions and compare LCP. Check field data when available.",
  },
  "PERF-CLS-001": {
    steps: [
      "Inspect layout shifts in browser performance tools.",
      "Reserve space for images, embeds and dynamic content. Review font loading.",
    ],
    verify: "Repeat the lab measurement and inspect remaining layout shifts.",
  },
  "PERF-TBT-001": {
    steps: [
      "Inspect long tasks in the performance trace.",
      "Reduce or defer nonessential JavaScript and split expensive work into smaller tasks.",
    ],
    verify:
      "Repeat Lighthouse under comparable conditions and compare total blocking time.",
  },
};

const axeSpecific: Record<string, { steps: string[]; verify: string }> = {
  "A11Y-AXE-aria-hidden-focus": {
    steps: [
      "Inspect the reported element and its ancestors for aria-hidden and focusable descendants.",
      "For closed panels, use the hidden attribute or inert to remove descendants from keyboard navigation. Restore focusability when opening.",
      "Keep focus on a visible control when closing the panel and verify keyboard navigation in both states.",
    ],
    verify:
      "Rerun axe and manually open, navigate and close the affected component with a keyboard.",
  },
  "A11Y-AXE-color-contrast": {
    steps: [
      "Inspect the computed foreground and background colors of the reported text, including overlays.",
      "Adjust the shared color token or background to meet the applicable WCAG contrast threshold.",
      "Check hover, focus and disabled states in the affected component.",
    ],
    verify:
      "Measure contrast in the rendered states and rerun the accessibility audit.",
  },
  "A11Y-AXE-label-content-name-mismatch": {
    steps: [
      "Compare the visible label with the computed accessible name of the reported control.",
      "Include the visible label in the accessible name and remove conflicting aria-label values where possible.",
    ],
    verify:
      "Inspect the accessibility tree and rerun axe for the affected control.",
  },
};

const axeGuidance = {
  steps: [
    "Inspect the affected element and the axe rule guidance in the finding.",
    "Apply the appropriate semantic HTML or accessibility attribute fix in the shared component where possible.",
    "Check keyboard and assistive-technology behavior for the changed control.",
  ],
  verify:
    "Rerun the accessibility audit and manually verify the affected interaction.",
};

export type FixAction = {
  ruleId: string;
  title: string;
  module: Finding["module"];
  severity: Severity;
  confidence: Finding["confidence"];
  requiresReview: boolean;
  steps: string[];
  verification: string;
  affectedPages: string[];
  findings: {
    id: string;
    url: string;
    selector: string;
    observed: string;
    device?: "desktop" | "mobile";
  }[];
};

export function buildFixPlan(run: Pick<Run, "findings">): FixAction[] {
  const groups = new Map<string, FixAction>();
  for (const f of run.findings) {
    const key = f.ruleId;
    let action = groups.get(key);
    if (!action) {
      const guide =
        guidance[key] ??
        axeSpecific[key] ??
        (key.startsWith("A11Y-AXE-") ? axeGuidance : undefined);
      action = {
        ruleId: key,
        title: f.title,
        module: f.module,
        severity: f.severity,
        confidence: f.confidence,
        requiresReview: f.confidence !== "confirmed",
        steps: guide?.steps ?? [
          f.remediation,
          "Inspect the affected page and locate the responsible template, component or server configuration before editing.",
        ],
        verification:
          guide?.verify ??
          "Rerun WebAudit for the affected URLs and confirm the same rule passes. Review remaining findings.",
        affectedPages: [],
        findings: [],
      };
      groups.set(key, action);
    }
    if (severityRank[f.severity] < severityRank[action.severity])
      action.severity = f.severity;
    if (f.confidence !== "confirmed") action.requiresReview = true;
    if (!action.affectedPages.includes(f.url)) action.affectedPages.push(f.url);
    action.findings.push({
      id: f.id,
      url: f.url,
      selector: f.selector,
      observed: f.observed,
      ...(f.device ? { device: f.device } : {}),
    });
  }
  return [...groups.values()].sort(
    (a, b) =>
      severityRank[a.severity] - severityRank[b.severity] ||
      Number(a.requiresReview) - Number(b.requiresReview) ||
      b.affectedPages.length - a.affectedPages.length ||
      a.ruleId.localeCompare(b.ruleId),
  );
}
