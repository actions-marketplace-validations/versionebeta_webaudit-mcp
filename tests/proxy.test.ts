import { expect, it } from "vitest";
import http from "node:http";
import { createScopedProxy } from "../packages/core/src/proxy.js";
it("rejects requests outside the pinned origin and mutation methods", async () => {
  const origin = "http://127.0.0.1:4173";
  const proxy = await createScopedProxy(origin, { localOrigins: [origin] });
  const request = (url: string, method: string) =>
    new Promise<number>((resolve, reject) => {
      const p = new URL(proxy.url);
      const req = http.request(
        { hostname: p.hostname, port: p.port, path: url, method },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        },
      );
      req.on("error", reject);
      req.end();
    });
  try {
    expect(
      await request("http://169.254.169.254/latest/meta-data/", "GET"),
    ).toBe(403);
    expect(await request(origin + "/submit", "POST")).toBe(403);
    expect(await request("http://127.0.0.1:4174/", "GET")).toBe(403);
  } finally {
    await proxy.close();
  }
});
