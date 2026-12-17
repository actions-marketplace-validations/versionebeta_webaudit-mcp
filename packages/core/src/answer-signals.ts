// Bounded inspection of declared FAQ markup. These signals do not predict AI citations.
export function inspectAnswerSignals(input: {
  headings: boolean[];
  jsonLd: string[];
}) {
  let faqPages = 0;
  let validFaqPages = 0;
  let invalidJson = 0;
  const object = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const hasType = (v: unknown, type: string) => {
    const types = Array.isArray(v) ? v : [v];
    return types.some(
      (t) => typeof t === "string" && t.split(/[\/#]/).pop() === type,
    );
  };
  const nonempty = (v: unknown) => typeof v === "string" && v.trim().length > 0;
  const visit = (v: unknown, depth: number) => {
    if (depth > 8) return;
    if (Array.isArray(v)) {
      for (const item of v.slice(0, 100)) visit(item, depth + 1);
    } else if (object(v)) {
      if (hasType(v["@type"], "FAQPage")) {
        faqPages++;
        const questions = Array.isArray(v.mainEntity)
          ? v.mainEntity
          : [v.mainEntity];
        if (
          questions.length > 0 &&
          questions.every(
            (q) =>
              object(q) &&
              hasType(q["@type"], "Question") &&
              nonempty(q.name) &&
              object(q.acceptedAnswer) &&
              hasType(q.acceptedAnswer["@type"], "Answer") &&
              nonempty(q.acceptedAnswer.text),
          )
        )
          validFaqPages++;
      }
      if (v["@graph"]) visit(v["@graph"], depth + 1);
    }
  };
  for (const raw of input.jsonLd.slice(0, 20)) {
    try {
      visit(JSON.parse(raw.slice(0, 65536)) as unknown, 0);
    } catch {
      invalidJson++;
    }
  }
  return {
    questionHeadings: input.headings.length,
    answeredHeadings: input.headings.filter(Boolean).length,
    faqPages,
    validFaqPages,
    invalidJson,
  };
}
