import http from "node:http";
import https from "node:https";
import { createRequire } from "node:module";
const robotsParser = createRequire(import.meta.url)("robots-parser") as (
  url: string,
  text: string,
) => { isAllowed(url: string, agent: string): boolean | undefined };
import { AuditError, pinTarget, type NetworkOptions } from "./policy.js";

export async function robotsPolicy(target: string, options: NetworkOptions) {
  const url = new URL("/robots.txt", target);
  const pinned = await pinTarget(url.href, options);
  const body = await new Promise<string>((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;
    const req = transport.request(
      {
        hostname: pinned.address,
        family: pinned.family,
        port: url.port || undefined,
        path: "/robots.txt",
        method: "GET",
        headers: { host: url.host, "user-agent": "WebAudit/0.1" },
        ...(url.protocol === "https:"
          ? { servername: url.hostname.replace(/^\[|\]$/g, "") }
          : {}),
        timeout: 5000,
      },
      (res) => {
        if (res.statusCode === 404 || res.statusCode === 410) {
          res.resume();
          resolve("");
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(
            new AuditError("POLICY_DENIED", "robots.txt could not be verified"),
          );
          return;
        }
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          text += chunk;
          if (text.length > 512000)
            req.destroy(new Error("robots.txt exceeds limit"));
        });
        res.on("end", () => resolve(text));
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new Error("robots.txt timeout")));
    req.on("error", reject);
    req.end();
  });
  const robots = robotsParser(url.href, body);
  return (page: string) => robots.isAllowed(page, "WebAudit") !== false;
}
