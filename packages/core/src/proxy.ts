import http from "node:http";
import net from "node:net";
import {
  AuditError,
  parseTarget,
  pinTarget,
  type NetworkOptions,
} from "./policy.js";

// The browser can only connect through this origin-bound proxy. DNS is resolved
// once and connections use the pinned address, including HTTPS CONNECT tunnels.
export async function createScopedProxy(
  target: string,
  options: NetworkOptions,
) {
  const pinned = await pinTarget(target, options);
  const origin = pinned.url.origin;
  const port = Number(
    pinned.url.port || (pinned.url.protocol === "https:" ? 443 : 80),
  );
  const sockets = new Set<net.Socket>();
  const server = http.createServer((req, res) => {
    try {
      const url = parseTarget(req.url ?? "");
      if (
        url.origin !== origin ||
        url.protocol !== "http:" ||
        !["GET", "HEAD"].includes(req.method ?? "")
      )
        throw new AuditError("POLICY_DENIED", "Request denied");
      const headers: http.OutgoingHttpHeaders = {
        ...req.headers,
        host: url.host,
      };
      delete headers["proxy-authorization"];
      delete headers["proxy-connection"];
      delete headers.authorization;
      const upstream = http.request(
        {
          hostname: pinned.address,
          family: pinned.family,
          port,
          path: url.pathname + url.search,
          method: req.method,
          headers,
          timeout: 15000,
        },
        (incoming) => {
          res.writeHead(incoming.statusCode ?? 502, incoming.headers);
          incoming.pipe(res);
        },
      );
      upstream.on("timeout", () => upstream.destroy());
      upstream.on("error", () => {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      });
      upstream.end();
    } catch {
      res.writeHead(403);
      res.end();
    }
  });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  server.on("connect", (req, client, head) => {
    const expected =
      pinned.url.host.includes(":") && !pinned.url.port
        ? pinned.url.host + ":443"
        : pinned.url.host + (pinned.url.port ? "" : ":443");
    if (pinned.url.protocol !== "https:" || req.url !== expected) {
      client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return;
    }
    const upstream = net.connect({
      host: pinned.address,
      port,
      family: pinned.family,
    });
    sockets.add(upstream);
    upstream.on("close", () => sockets.delete(upstream));
    upstream.on("connect", () => {
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length) upstream.write(head);
      client.pipe(upstream);
      upstream.pipe(client);
    });
    upstream.on("error", () => client.destroy());
    client.on("error", () => upstream.destroy());
    client.on("close", () => upstream.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Proxy failed to start");
  return {
    url: "http://127.0.0.1:" + address.port,
    async close() {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
