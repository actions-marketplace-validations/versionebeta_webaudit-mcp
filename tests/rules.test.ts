import { describe, expect, it } from "vitest";
import { rules } from "../packages/core/src/index.js";
import type { Snapshot } from "../packages/core/src/browser.js";

const base: Snapshot = {
  url: "http://127.0.0.1/good",
  status: 200,
  title: "Good",
  description: "Description",
  canonical: [],
  robots: "",
  lang: "en",
  headings: ["H1: Good"],
  links: [],
  imagesWithoutAlt: 0,
  viewport: true,
  overflow: false,
  manifest: "manifest.json",
  manifestValid: true,
  text: "x".repeat(120),
  actionsWithoutName: 0,
  questions: 1,
  answerSignals: {
    questionHeadings: 1,
    answeredHeadings: 1,
    faqPages: 1,
    validFaqPages: 1,
    invalidJson: 0,
  },
  headers: { "x-content-type-options": "nosniff" },
  consoleErrors: 0,
  failedRequests: 0,
  cookies: 0,
  storageItems: 0,
  thirdPartyRequests: 0,
  axe: [],
  axePassed: [],
  axeIncomplete: [],
};
const failing: Record<string, Partial<Snapshot>> = {
  "PWA-MANIFEST-VALID-001": { manifestValid: false },
  "PRIV-COOKIES-001": { cookies: 1 },
  "PRIV-STORAGE-001": { storageItems: 1 },
  "PRIV-THIRDPARTY-001": { thirdPartyRequests: 1 },
  "SEO-TITLE-001": { title: "" },
  "SEO-DESCRIPTION-001": { description: "" },
  "SEO-CANONICAL-001": {
    canonical: ["https://example.com/a", "https://example.com/b"],
  },
  "SEO-H1-001": { headings: [] },
  "SEO-LANG-001": { lang: "" },
  "SEO-ALT-001": { imagesWithoutAlt: 1 },
  "SEC-CONTENTTYPE-001": { headers: {} },
  "SEC-HSTS-001": { url: "https://example.com/", headers: {} },
  "FUNC-HTTP-001": { status: 404 },
  "FUNC-CONSOLE-001": { consoleErrors: 1 },
  "FUNC-REQUEST-001": { failedRequests: 1 },
  "RESP-VIEWPORT-001": { viewport: false },
  "RESP-OVERFLOW-001": { overflow: true },
  "GEO-TEXT-001": { text: "" },
  "AEO-QUESTIONS-001": {
    answerSignals: {
      questionHeadings: 1,
      answeredHeadings: 0,
      faqPages: 1,
      validFaqPages: 1,
      invalidJson: 0,
    },
  },
  "AEO-FAQ-001": {
    answerSignals: {
      questionHeadings: 1,
      answeredHeadings: 1,
      faqPages: 1,
      validFaqPages: 0,
      invalidJson: 0,
    },
  },
  "AEO-JSONLD-001": {
    answerSignals: {
      questionHeadings: 1,
      answeredHeadings: 1,
      faqPages: 1,
      validFaqPages: 1,
      invalidJson: 1,
    },
  },
  "AGENT-NAME-001": { actionsWithoutName: 1 },
  "PWA-MANIFEST-001": { manifest: null },
};
describe("rule catalogue", () => {
  for (const rule of rules) {
    it(rule.id + " evaluates fixture states", () => {
      if (rule.id === "SEO-DUPTITLE-001") {
        expect(rule.test(base, [base, { ...base, title: "Other" }])).toBe(true);
        expect(
          rule.test(base, [base, { ...base, url: "http://127.0.0.1/other" }]),
        ).toBe(false);
        expect(rule.test(base, [base])).toBe(null);
        return;
      }
      const pass =
        rule.id === "SEC-HSTS-001"
          ? {
              ...base,
              url: "https://example.com/",
              headers: { "strict-transport-security": "max-age=300" },
            }
          : base;
      expect(rule.test(pass, [pass])).toBe(true);
      expect(rule.test({ ...base, ...failing[rule.id] }, [base])).toBe(false);
      if (rule.id.startsWith("AEO-"))
        expect(rule.test({ ...base, answerSignals: undefined }, [base])).toBe(
          null,
        );
      if (rule.id === "SEC-HSTS-001" || rule.id.startsWith("PWA-"))
        expect(
          rule.test({ ...base, manifest: null, manifestValid: null }, [base]),
        ).toBe(null);
    });
  }
});
