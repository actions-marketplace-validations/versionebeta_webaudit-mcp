import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  audit,
  compareRuns,
  renderHtml,
  type Run,
} from "../packages/core/src/index.js";
import { createFixture } from "../fixtures/server.mjs";

const exec = promisify(execFile);
const browserTests =
  process.env.WEBAUDIT_BROWSER_TESTS === "1" ? describe : describe.skip;
browserTests("real browser and adapters", () => {
  let server: ReturnType<typeof createFixture>;
  let origin: string;
  let dir: string;
  beforeAll(async () => {
    server = createFixture();
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("No port");
    origin = "http://127.0.0.1:" + addr.port;
    dir = await mkdtemp(path.join(tmpdir(), "webaudit-test-"));
  });
  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  });
  it("audits real pages, detects failures and compares fixes", async () => {
    const operator = { localOrigins: [origin], storeDir: dir };
    const good = await audit({ url: origin + "/good" }, operator);
    const bad = await audit({ url: origin + "/missing-label" }, operator);
    expect(good.gate.passed).toBe(true);
    expect(bad.findings.some((f) => f.ruleId.includes("label"))).toBe(true);
    expect(
      renderHtml({ ...bad, target: "<script>alert(1)</script>" } as Run),
    ).not.toContain("<script>");
    const missing = await audit({ url: origin + "/missing" }, operator);
    expect(missing.gate.passed).toBe(false);
    const again = await audit({ url: origin + "/missing" }, operator);
    expect(compareRuns(missing, again).comparable).toBe(true);
    expect(compareRuns(good, bad).comparable).toBe(false);
  }, 90000);
  it("keeps CLI and MCP findings equivalent", async () => {
    const env = {
      ...process.env,
      WEBAUDIT_LOCAL_ORIGINS: origin,
      WEBAUDIT_STORE: dir,
    };
    const url = origin + "/missing-label";
    try {
      await exec(
        process.execPath,
        ["packages/cli/dist/index.js", "scan", url, "--out", dir],
        { env },
      );
    } catch (error) {
      expect((error as { code: number }).code).toBe(1);
    }
    const cli = JSON.parse(
      await readFile(path.join(dir, "report.json"), "utf8"),
    ) as Run;
    const client = new Client({ name: "webaudit-test", version: "1.0.0" });
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: ["packages/mcp-server/dist/index.js"],
      env: env as Record<string, string>,
    });
    await client.connect(transport);
    try {
      const tools = await client.listTools();
      expect(tools.tools.some((t) => t.name === "start_audit")).toBe(true);
      const call = async (name: string, args: Record<string, unknown>) => {
        const response = await client.callTool({ name, arguments: args });
        const item = response.content as { type: string; text: string }[];
        return JSON.parse(item[0]!.text);
      };
      const started = await call("start_audit", { url });
      let status = await call("get_audit_status", { runId: started.runId });
      for (let i = 0; status.state === "running" && i < 120; i++) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        status = await call("get_audit_status", { runId: started.runId });
      }
      expect(status.state).toBe("completed");
      const listed = await call("list_findings", {
        runId: started.runId,
        limit: 100,
      });
      expect(
        listed.findings
          .map((f: { fingerprint: string }) => f.fingerprint)
          .sort(),
      ).toEqual(cli.findings.map((f) => f.fingerprint).sort());
      const evidence = await call("get_evidence", {
        runId: started.runId,
        evidenceId: listed.findings[0].evidenceIds[0],
      });
      expect(evidence.evidence.text).toBeTruthy();
    } finally {
      await client.close();
    }
  }, 90000);
});

browserTests("safe journeys and visual baselines", () => {
  it("only navigates within scope and checks visible elements", async () => {
    const { testJourney } = await import("../packages/core/src/index.js");
    const server = createFixture();
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("No port");
    const origin = "http://127.0.0.1:" + addr.port;
    try {
      const result = await testJourney(
        origin,
        [
          { action: "navigate", path: "/booking-demo" },
          { action: "assertVisible", role: "heading", name: "Book a room" },
          { action: "stop" },
        ],
        { localOrigins: [origin] },
      );
      expect(result.results.map((r) => r.status)).toEqual([
        "pass",
        "pass",
        "stopped",
      ]);
      await expect(
        testJourney(
          origin,
          [{ action: "navigate", path: "//169.254.169.254/" }],
          { localOrigins: [origin] },
        ),
      ).rejects.toThrow();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 90000);
  it("compares a captured baseline only with compatible metadata", async () => {
    const { captureVisual, compareVisual } =
      await import("../packages/core/src/index.js");
    const server = createFixture();
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("No port");
    const origin = "http://127.0.0.1:" + addr.port;
    try {
      const capture = await captureVisual(origin + "/good", "desktop", {
        localOrigins: [origin],
      });
      const same = compareVisual(capture, capture);
      expect(same.comparable && same.changed).toBe(0);
      expect(
        compareVisual(capture, {
          ...capture,
          metadata: { ...capture.metadata, browser: "other" },
        }).comparable,
      ).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 90000);
});

browserTests("crawler scope", () => {
  it("visits a broken internal link within the page budget", async () => {
    const server = createFixture();
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("No port");
    const origin = "http://127.0.0.1:" + addr.port;
    try {
      const result = await audit(
        { url: origin + "/broken-link", maxPages: 2, modules: ["functional"] },
        { localOrigins: [origin] },
      );
      expect(result.pages.succeeded).toBe(4);
      expect(result.device).toBe("both");
      expect(result.deviceResults?.desktop?.pages.succeeded).toBe(2);
      expect(result.deviceResults?.mobile?.pages.succeeded).toBe(2);
      expect(new Set(result.findings.map((f) => f.device))).toEqual(
        new Set(["desktop", "mobile"]),
      );
      expect(new Set(result.findings.map((f) => f.id)).size).toBe(
        result.findings.length,
      );
      expect(result.findings.some((f) => f.ruleId === "FUNC-HTTP-001")).toBe(
        true,
      );
      expect(result.gate.passed).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 90000);
});
