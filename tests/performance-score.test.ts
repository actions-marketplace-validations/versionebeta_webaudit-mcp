import { describe, expect, it } from "vitest";
import {
  performanceScore,
  type LabSample,
} from "../packages/core/src/performance.js";

const sample: LabSample = {
  lighthouseVersion: "test",
  score: 0.9,
  lcpMs: 2000,
  cls: 0.02,
  tbtMs: 100,
};
describe("Lighthouse score aggregation", () => {
  it("uses the native score across both samples", () => {
    expect(performanceScore([sample, { ...sample, score: 0.7 }])).toBe(80);
  });
  it("does not invent a score for incomplete or invalid measurements", () => {
    expect(performanceScore([sample])).toBeUndefined();
    expect(
      performanceScore([sample, { ...sample, score: null }]),
    ).toBeUndefined();
    expect(
      performanceScore([sample, { ...sample, score: NaN }]),
    ).toBeUndefined();
  });
});
