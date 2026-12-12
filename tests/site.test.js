// node tests/site.test.js [enforce|report]  -- serves site/ with its own _headers (CSP enforced by default) and checks it
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const MODE = process.argv[2] || "enforce";
const SITE = path.resolve("site");
const hdrTxt = fs.readFileSync(SITE + "/_headers", "utf8");
const rules = []; let cur = null;
hdrTxt.split("\n").forEach(l => { if (!l.trim()) return; if (!/^\s/.test(l)) { cur = { pat: l.trim(), h: {} }; rules.push(cur); } else { const i = l.indexOf(":"); cur.h[l.slice(0, i).trim()] = l.slice(i + 1).trim(); } });
const match = (pat, url) => new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(url);
const MIME = { ".html": "text/html; charset=utf-8", ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain", ".xml": "application/xml" };
const hits = [];
const srv = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split("?")[0]); let f = path.join(SITE, u);
  if (f.endsWith("/")) f += "index.html";
  else if (fs.existsSync(f) && fs.statSync(f).isDirectory()) { res.writeHead(301, { Location: u + "/" }); return res.end(); }
  hits.push(u);
  if (!fs.existsSync(f) || !f.startsWith(SITE)) { const b = fs.readFileSync(SITE + "/404.html"); res.writeHead(404, { "Content-Type": MIME[".html"] }); return res.end(b); }
  const h = { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" };
  rules.forEach(r => { if (match(r.pat, u)) Object.assign(h, r.h); });
  if (MODE === "report" && h["Content-Security-Policy"]) { h["Content-Security-Policy-Report-Only"] = h["Content-Security-Policy"]; delete h["Content-Security-Policy"]; }
  res.writeHead(200, h); res.end(fs.readFileSync(f));
});
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL", m); } };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = "http://127.0.0.1:" + srv.address().port;
  const br = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const pages = ["/", "/play/", "/teachers/", "/privacy/", "/404.html"];
  const info = {};
  for (const w of [1440, 390]) {
    const ctx = await br.newContext({ viewport: { width: w, height: 800 } });
    for (const p of pages) {
      const pg = await ctx.newPage(); const errs = [], bad = [], reqs = [];
      pg.on("console", m => { if (m.type() === "error" || /Content Security|Refused/i.test(m.text())) errs.push(m.text()); });
      pg.on("pageerror", e => errs.push("pageerror " + e.message));
      pg.on("response", r => { if (r.status() >= 400 && !p.includes("404")) bad.push(r.status() + " " + r.url()); });
      pg.on("request", r => { if (!r.url().startsWith(base) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) reqs.push(r.url()); });
      await pg.goto(base + p, { waitUntil: "load" }); await pg.waitForTimeout(p === "/play/" ? 2500 : 300);
      ok(errs.length === 0, `${w} ${p} console errors: ${errs.join(" | ").slice(0, 300)}`);
      ok(bad.length === 0, `${w} ${p} bad responses ${bad}`);
      ok(reqs.length === 0, `${w} ${p} external requests ${reqs}`);
      if (p !== "/play/") { const sw = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(sw <= 0, `${w} ${p} horizontal scroll ${sw}`); }
      if (w === 1440) {
        const d = await pg.evaluate(() => ({ title: document.title, desc: (document.querySelector('meta[name=description]') || {}).content, canon: (document.querySelector('link[rel=canonical]') || {}).href,
          ogimg: (document.querySelector('meta[property="og:image"]') || {}).content, ogurl: (document.querySelector('meta[property="og:url"]') || {}).content,
          h1: document.querySelectorAll("h1").length, robots: (document.querySelector('meta[name=robots]') || {}).content, lang: document.documentElement.lang,
          ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => { try { return JSON.parse(s.textContent)["@type"]; } catch (e) { return "BAD"; } }),
          links: [...document.querySelectorAll("a[href]")].map(a => a.getAttribute("href")).filter(h => h.startsWith("/")) }));
        info[p] = d;
        ok(d.lang === "en", p + " lang"); ok(d.canon === "https://thingamabox.app" + (p === "/404.html" ? "/404.html" : p), p + " canonical " + d.canon);
        ok(d.ogurl === d.canon, p + " og:url=canonical"); ok(!d.ld.includes("BAD"), p + " json-ld parses");
        ok(p === "/play/" ? true : d.h1 === 1, p + " h1 count " + d.h1);
        ok(d.robots === (p === "/404.html" ? "noindex" : "index,follow"), p + " robots " + d.robots);
      }
      await pg.close();
    }
    await ctx.close();
  }
  const titles = pages.map(p => info[p].title), descs = pages.map(p => info[p].desc);
  ok(new Set(titles).size === pages.length, "titles unique"); ok(new Set(descs).size === pages.length, "descriptions unique");
  console.log("--- head summary");
  pages.forEach(p => console.log(p, "| title", info[p].title.length, "| desc", info[p].desc.length, "| h1", info[p].h1, "| ld", info[p].ld.join(","), "\n   og:image", info[p].ogimg, "\n   og:url  ", info[p].ogurl));
  // internal links resolve
  const all = new Set(); pages.forEach(p => info[p].links.forEach(l => all.add(l.split("#")[0])));
  for (const l of all) { const r = await (await br.newContext()).request.get(base + l); ok(r.status() === 200, "link " + l + " -> " + r.status()); }
  // sitemap urls
  const sm = fs.readFileSync(SITE + "/sitemap.xml", "utf8"); const urls = [...sm.matchAll(/<loc>https:\/\/thingamabox\.app([^<]*)<\/loc>/g)].map(m => m[1]);
  for (const u of urls) { const r = await (await br.newContext()).request.get(base + u); ok(r.status() === 200, "sitemap " + u + " " + r.status()); }
  const r404 = await (await br.newContext()).request.get(base + "/nope"); ok(r404.status() === 404, "404 status");
  const hh = (await (await br.newContext()).request.get(base + "/play/")).headers(); console.log("play headers CSP?", MODE, !!(hh["content-security-policy"] || hh["content-security-policy-report-only"]));
  // ---- the game under /play/ (and under the CSP)
  const ctx = await br.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true }); const pg = await ctx.newPage();
  const cspErr = [], pe = [], ext = [];
  pg.on("console", m => { if (/Content Security|Refused to/i.test(m.text())) cspErr.push(m.text().slice(0, 200)); });
  pg.on("pageerror", e => pe.push(e.message)); pg.on("request", r => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) ext.push(r.url()); });
  pg.on("dialog", d => d.accept());
  await pg.goto(base + "/play/?study=1"); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => document.title) === "ThingamaBox: A Tiny Game Maker for Kids and Curious Grown-Ups", "runtime document.title");
  ok(await pg.evaluate(() => document.getElementById("landingAbout").offsetHeight > 0), "intro text visible");
  ok(await pg.evaluate(() => (document.getElementById("landingWordmark").textContent || (document.querySelector("#landingWordmark img") || {}).alt)) === "ThingamaBox", "wordmark text/alt");
  ok(await pg.evaluate(() => document.getElementById("landingPrivacy").getAttribute("href")) === "/privacy/", "privacy link");
  ok(await pg.evaluate(() => document.getElementById("landingContact").getAttribute("href")) === "mailto:hello@thingamabox.app", "contact link");
  await pg.screenshot({ path: "/tmp/we/site-play-landing.png" });
  await pg.click("#landingMakeBtn"); await pg.waitForTimeout(800);
  // place the hero by clicking the canvas: use the real UI
  const hero = await pg.$("#characterSwatches .swatch"); if (!hero) { await pg.click("#modeCharacter"); }
  await pg.click("#modeCharacter"); await pg.waitForTimeout(200); await pg.click("#characterSwatches .swatch"); 
  const box = await (await pg.$("#gameCanvas")).boundingBox(); await pg.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5); await pg.waitForTimeout(400);
  const n0 = await pg.evaluate(() => document.getElementById("undoBtn").disabled); ok(n0 === false, "an edit enabled Undo");
  await pg.waitForTimeout(4600); // autosave runs every 4 s
  // save -> download
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#saveProjectBtn")]); const sp = await dl.path(); const saved = fs.readFileSync(sp, "utf8"); ok(saved.includes('"rooms"'), "save file has rooms");
  // reload and check autosave is back, then clear + load
  await pg.goto(base + "/play/?study=1"); await pg.waitForTimeout(1200);
  const hasWork = await pg.evaluate(() => document.body.classList.contains("landing")); ok(hasWork === false, "reload restores autosave (no landing)");
  fs.writeFileSync("/tmp/we/site-save.json", saved);
  await pg.setInputFiles("#loadProjectInput", "/tmp/we/site-save.json"); await pg.waitForTimeout(600); if (await pg.$("#askOverlay.open")) { await pg.click("#askYes"); await pg.waitForTimeout(600); }
  // samples grid
  await pg.click("#samplesBtn"); await pg.waitForTimeout(500); const tiles = await pg.$$eval(".sampleTile", e => e.length); ok(tiles >= 15, "samples grid tiles " + tiles);
  await pg.click(".sampleTile"); await pg.waitForTimeout(800); if (await pg.$("#askOverlay.open")) { await pg.click("#askYes"); } await pg.waitForTimeout(1200);
  await pg.click("#modePlayBtn"); await pg.waitForTimeout(2500); await pg.keyboard.down("ArrowRight"); await pg.waitForTimeout(1500); await pg.keyboard.up("ArrowRight");
  await pg.screenshot({ path: "/tmp/we/site-play-sample.png" });
  // share (export)
  await pg.click("#modeBuildBtn"); const [dl2] = await Promise.all([pg.waitForEvent("download"), pg.click("#exportBtn")]); const ex = fs.readFileSync(await dl2.path(), "utf8"); ok(ex.includes("<title>My Game — made with ThingamaBox</title>"), "export title");
  // telemetry silent even with ?study=1
  ok(ext.length === 0, "no external requests with ?study=1: " + ext);
  ok(cspErr.length === 0, "CSP violations: " + cspErr.join(" || "));
  ok(pe.length === 0, "page errors " + pe);
  await br.close(); srv.close();
  console.log(`site tests (${MODE}): ${pass} passed, ${fail} failed; ${hits.length} server hits`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log("ERR", e); process.exit(2); });
