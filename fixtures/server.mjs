import http from "node:http";
const good =
  '<!doctype html><html lang="en"><head><title>Fixture home</title><meta name="description" content="A synthetic test page for WebAudit."><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main><h1>Fixture home</h1><p>Local synthetic content for a reproducible website audit. This page contains no real customer data.</p><a href="/good">Home</a></main></body></html>';
const routes = {
  "/good": good,
  "/": good,
  "/broken-link": good.replace('href="/good"', 'href="/missing"'),
  "/missing-label": good.replace("</main>", '<input id="arrival"></main>'),
  "/duplicate-title": good.replace(
    "</main>",
    '<a href="/good">Next</a></main>',
  ),
  "/canonical-conflict": good.replace(
    "</head>",
    '<link rel="canonical" href="/good"><link rel="canonical" href="/other"></head>',
  ),
  "/overflow": good.replace(
    "</main>",
    '<div style="width:2000px">Wide</div></main>',
  ),
  "/js-rendered": good.replace(
    "</main>",
    '<script>document.querySelector("h1").textContent="Rendered heading"</script></main>',
  ),
  "/form": good.replace(
    "</main>",
    '<form><label for="date">Arrival</label><input id="date"><button type="button">Check availability</button></form></main>',
  ),
  "/booking-demo": good.replace(
    "</main>",
    '<h2>Book a room</h2><label>Arrival date<input></label><button type="button">Check availability</button></main>',
  ),
  "/cookie-consent": good.replace(
    "</main>",
    '<button type="button">Reject cookies</button><button type="button">Accept cookies</button></main>',
  ),
  "/manifest": good.replace(
    "</head>",
    '<link rel="manifest" href="/manifest.json"></head>',
  ),
  "/offline": good,
};
export function createFixture() {
  return http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (url.pathname === "/bench") {
      res.end(
        good.replace(
          "</main>",
          Array.from(
            { length: 30 },
            (_, i) => '<a href="/bench/' + i + '">Page ' + i + "</a>",
          ).join("") + "</main>",
        ),
      );
      return;
    }
    if (/^\/bench\/([0-9]|[12][0-9])$/.test(url.pathname)) {
      res.end(good.replace("Fixture home", "Fixture " + url.pathname));
      return;
    }
    if (url.pathname === "/redirect-loop") {
      res.writeHead(302, { location: "/redirect-loop" });
      res.end();
      return;
    }
    if (url.pathname === "/robots.txt") {
      res.setHeader("Content-Type", "text/plain");
      res.end("User-agent: *\nAllow: /\n");
      return;
    }
    if (url.pathname === "/slow") {
      setTimeout(() => res.end(good), 25000);
      return;
    }
    if (url.pathname === "/manifest.json") {
      res.setHeader("Content-Type", "application/manifest+json");
      res.end(
        JSON.stringify({
          name: "Fixture",
          short_name: "Fixture",
          start_url: "/good",
          display: "standalone",
          icons: [],
        }),
      );
      return;
    }
    if (!routes[url.pathname]) {
      res.writeHead(404);
      res.end(
        '<html lang="en"><title>Not found</title><h1>Not found</h1></html>',
      );
      return;
    }
    res.end(routes[url.pathname]);
  });
}
if (
  process.argv[1] &&
  import.meta.url === new URL("file://" + process.argv[1]).href
) {
  createFixture().listen(Number(process.env.PORT ?? 4173), "127.0.0.1", () =>
    console.error("Fixture listening"),
  );
}
