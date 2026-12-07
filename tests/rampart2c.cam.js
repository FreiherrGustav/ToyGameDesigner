// Dev check for examples/rampart-2c.json: for each cannon, hero walks to a spot beside it from either side; report camera frame vs the fortress columns the cannon's crate lands in.
const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const proj = process.argv[2] || path.join(__dirname, "..", "examples", "rampart-2c.json");
let src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const anchor = 'if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src = src.replace(anchor, anchor + `window.__m = { restoreProjectSnapshot, enterPlayMode, tick, keys, get cx() { return cameraX; }, get actors() { return actors; }, clearReady() { playReadyUntil = null; }, get board() { return board; }, geometryAt };\n`);
src = src.replace("requestAnimationFrame(frame);", "/*raf off*/");
const tmp = path.join(os.tmpdir(), "r2c.cam.html"); fs.writeFileSync(tmp, src);
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }); const p = await b.newPage();
  p.on("pageerror", e => console.log("ERR", String(e))); p.on("dialog", d => d.accept());
  await p.goto("file://" + tmp + "#t"); await p.waitForFunction(() => window.__m);
  const res = await p.evaluate((json) => {
    const m = window.__m, T = 32, out = [];
    m.restoreProjectSnapshot(JSON.parse(json).data); m.enterPlayMode(); m.clearReady();
    const pl = () => m.actors.find(a => a.isPlayer);
    const step = n => { for (let i = 0; i < n; i++) m.tick(1 / 60); };
    const cams = [];
    // cannon cells
    const cn = []; m.board.forEach((row, y) => row.forEach((c, x) => { if (c && /cannon/.test(c)) cn.push({ x, y, g: c.split(":")[0] }); }));
    for (const c of cn) {
      for (const side of [-2, 2]) {
        const sx = c.x + side, standY = c.y; // hero stands on cannon's row level, beside it
        // find ground below (sx, standY)
        let gy = standY; while (gy < 17 && !/^solid|^cannon/.test((m.board[gy][sx] || ""))) gy++;
        if (!m.board[gy][sx] || /lethal/.test(m.board[gy][sx])) { continue; }
        for (const dir of [1, -1]) {
          const a = pl(); a.x = (sx - dir * 9) * T + 5; a.y = (gy - 1) * T - 2; a.vx = a.vy = 0;
          step(5); // let camera snap/settle at start
          step(60);
          m.keys[dir > 0 ? "ArrowRight" : "ArrowLeft"] = true;
          let f = 0; while (f < 300 && ((pl().x + 11) / T - sx) * dir < 0) { step(1); f++; }
          m.keys.ArrowRight = m.keys.ArrowLeft = false; step(90);
          out.push({ cannon: c.x + "," + c.y + c.g.slice(-2), spot: sx, from: dir > 0 ? "W" : "E", hero: +((pl().x + 11) / T).toFixed(1), camL: +(m.cx / T).toFixed(1) });
        }
      }
    }
    return out;
  }, fs.readFileSync(proj, "utf8"));
  res.forEach(r => console.log(JSON.stringify(r))); await b.close();
})();
