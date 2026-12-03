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
  await page.route(/https:\/\/(site\.api\.espn\.com|a\.espncdn\.com)\//, async (route) => {
    const url = route.request().url();
    const file = path.join(recorded, keyFor(url));
    if (mode === "replay") {
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
      const { type, body } = JSON.parse(fs.readFileSync(file, "utf8"));
      return route.fulfill({ contentType: type, body: Buffer.from(body, "base64"), headers: { "access-control-allow-origin": "*" } });
    }
    try {
      const r = await fetch(url);
      const body = Buffer.from(await r.arrayBuffer());
      const type = r.headers.get("content-type") || "application/octet-stream";
      if (mode === "record" && r.ok) {
        fs.mkdirSync(recorded, { recursive: true });
        fs.writeFileSync(file, JSON.stringify({ url, type, body: body.toString("base64") }));
      }
      await route.fulfill({ status: r.status, contentType: type, body, headers: { "access-control-allow-origin": "*" } });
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
