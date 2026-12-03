// Renders cards to a PNG. Usage:
//   node test/screenshot.cjs cases.json out.png            live data from ESPN
//   node test/screenshot.cjs cases.json out.png --record   live, and saves ESPN's answers to test/recorded/
//   node test/screenshot.cjs cases.json out.png --replay   uses test/recorded/ only, no network
// cases.json is a list of { label, dark?, config }.
const { chromium } = require("playwright");
const path = require("path");
const http = require("http");
const fs = require("fs");
const crypto = require("crypto");

const root = path.resolve(__dirname, "..");
const [casesFile, out = "preview.png"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const mode = process.argv.includes("--replay") ? "replay" : process.argv.includes("--record") ? "record" : "live";
const recorded = path.join(__dirname, "recorded");
const keyFor = (url) => crypto.createHash("sha1").update(url).digest("hex").slice(0, 16);

(async () => {
  const cases = JSON.parse(fs.readFileSync(casesFile, "utf8"));
  const server = http
    .createServer((req, res) => {
      const file = path.join(root, decodeURIComponent(req.url.split("?")[0]));
      if (!file.startsWith(root) || !fs.existsSync(file)) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { "Content-Type": file.endsWith(".js") ? "text/javascript" : "text/html" });
      fs.createReadStream(file).pipe(res);
    })
    .listen(0);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1330, height: 800 }, deviceScaleFactor: Number(process.env.SCALE || 2) });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  page.on("pageerror", (e) => console.log("pageerror:", e.message));

  // The browser can't use the machine's proxy, so ESPN requests go through Node.
  // A browser may only read an ESPN answer that carries ESPN's CORS header.
  // Playwright adds that header to every answer it fulfills, so refuse a fetch
  // that came without it here, just as Home Assistant's browser would.
  const cors = (value) => (value ? { "access-control-allow-origin": value } : {});
  const blocked = (route, acao, url) => {
    if (acao || route.request().resourceType() !== "fetch") return false;
    console.log("blocked by CORS:", url);
    route.abort("accessdenied");
    return true;
  };
  await page.route(/https:\/\/(site\.api\.espn\.com|a\.espncdn\.com)\//, async (route) => {
    const url = route.request().url();
    const file = path.join(recorded, keyFor(url));
    if (mode === "replay") {
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
      const { type, body, acao } = JSON.parse(fs.readFileSync(file, "utf8"));
      if (blocked(route, acao, url)) return;
      return route.fulfill({ contentType: type, body: Buffer.from(body, "base64"), headers: cors(acao) });
    }
    try {
      const r = await fetch(url, { headers: { Origin: new URL(page.url()).origin } });
      const acao = r.headers.get("access-control-allow-origin");
      const body = Buffer.from(await r.arrayBuffer());
      const type = r.headers.get("content-type") || "application/octet-stream";
      if (mode === "record" && r.ok) {
        fs.mkdirSync(recorded, { recursive: true });
        fs.writeFileSync(file, JSON.stringify({ url, type, body: body.toString("base64"), acao }));
      }
      if (blocked(route, acao, url)) return;
      await route.fulfill({ status: r.status, contentType: type, body, headers: cors(acao) });
    } catch (e) {
      console.log("fetch failed:", url, e.message);
      await route.abort();
    }
  });

  await page.goto(`http://localhost:${server.address().port}/test/preview.html#${encodeURIComponent(JSON.stringify(cases))}`);
  await page.waitForFunction(() => window.ready);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  await page.screenshot({ path: out, fullPage: true, animations: "disabled" });
  await browser.close();
  server.close();
})();
