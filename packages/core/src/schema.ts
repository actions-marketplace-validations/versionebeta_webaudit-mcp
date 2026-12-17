import { z } from "zod";

export const modules = [
  "seo",
  "accessibility",
  "performance",
  "privacy",
  "security",
  "functional",
  "responsive",
  "geo",
  "aeo",
  "agentic",
  "pwa",
] as const;
export const ModuleSchema = z.enum(modules);
export type AuditModule = z.infer<typeof ModuleSchema>;
export const AuditInput = z
  .object({
    version: z.literal(1).default(1),
    url: z.string().min(1).max(2048),
    profile: z.enum(["quick", "ci", "full", "agentic"]).default("quick"),
    modules: z.array(ModuleSchema).min(1).max(modules.length).optional(),
    maxPages: z.number().int().min(1).max(100).default(1),
    device: z.enum(["desktop", "mobile", "both"]).default("both"),
    maxDepth: z.number().int().min(0).max(5).default(3),
    qualityGate: z
      .object({
        failOn: z
          .enum(["info", "low", "medium", "high", "critical"])
          .default("high"),
        minimumCoverage: z.number().min(0).max(1).default(0.9),
        requiredModules: z.array(ModuleSchema).max(modules.length).default([]),
      })
      .strict()
      .optional(),
  })
  .strict();
export type AuditOptions = z.input<typeof AuditInput>;
export type Status = "pass" | "fail" | "not_applicable" | "not_run" | "error";
export type Severity = "info" | "low" | "medium" | "high" | "critical";
export type Finding = {
  id: string;
  fingerprint: string;
  ruleId: string;
  ruleVersion: string;
  module: AuditModule;
  severity: Severity;
  confidence: "confirmed" | "likely" | "heuristic";
  url: string;
  selector: string;
  title: string;
  expected: string;
  observed: string;
  remediation: string;
  evidenceIds: string[];
  device?: "desktop" | "mobile";
};
export type Check = {
  ruleId: string;
  url: string;
  module: AuditModule;
  status: Status;
  device?: "desktop" | "mobile";
};
export type Run = {
  schemaVersion: 1;
  id: string;
  startedAt: string;
  finishedAt: string;
  state: "completed" | "partial";
  target: string;
  profile: string;
  device: string;
  configHash: string;
  pages: { attempted: number; succeeded: number; failed: number };
  checks: Check[];
  findings: Finding[];
  evidence: { id: string; text: string }[];
  scores: Partial<Record<AuditModule, number>>;
  coverage: number;
  warnings: string[];
  gate: { passed: boolean; reasons: string[] };
  performance?: import("./performance.js").LabSample[];
  deviceResults?: Partial<
    Record<
      "desktop" | "mobile",
      {
        pages: Run["pages"];
        scores: Run["scores"];
        coverage: number;
        gate: Run["gate"];
        state: Run["state"];
      }
    >
  >;
};
