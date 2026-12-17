import { describe, expect, it } from "vitest";
import { inspectAnswerSignals } from "../packages/core/src/answer-signals.js";

describe("answer signals", () => {
  it("reports no applicable signals for ordinary pages", () => {
    expect(
      inspectAnswerSignals({ headings: [], jsonLd: ['{"@type":"WebPage"}'] }),
    ).toEqual({
      questionHeadings: 0,
      answeredHeadings: 0,
      faqPages: 0,
      validFaqPages: 0,
      invalidJson: 0,
    });
  });
  it("checks FAQ graphs and malformed JSON independently", () => {
    const faq = {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "When?",
          acceptedAnswer: { "@type": "Answer", text: "Tomorrow." },
        },
      ],
    };
    expect(
      inspectAnswerSignals({
        headings: [true, false],
        jsonLd: [JSON.stringify({ "@graph": [faq] }), "{"],
      }),
    ).toEqual({
      questionHeadings: 2,
      answeredHeadings: 1,
      faqPages: 1,
      validFaqPages: 1,
      invalidJson: 1,
    });
    expect(
      inspectAnswerSignals({
        headings: [],
        jsonLd: ['{"@type":"FAQPage","mainEntity":[]}'],
      }).validFaqPages,
    ).toBe(0);
  });
});
