// Dev check for examples/rampart-2a.json: camera framing on both firing platforms + a scripted walk A -> corridor -> stair -> bridge -> platform C.
// node tests/rampart2a.cam.js [project.json]
const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const proj = process.argv[2] || path.join(__dirname, "..", "examples", "rampart-2a.json");
let src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const anchor = 'if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src = src.replace(anchor, anchor + `window.__m = { restoreProjectSnapshot, enterPlayMode, tick, keys, get cx() { return cameraX; }, get actors() { return actors; }, get ready() { return playReadyUntil; }, clearReady() { playReadyUntil = null; }, get lives() { return lives; } };\n`);
src = src.replace("requestAnimationFrame(frame);", "/*raf off*/");
const tmp = path.join(os.tmpdir(), "r2cam.html"); fs.writeFileSync(tmp, src);
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }); const p = await b.newPage();
  p.on("pageerror", e => console.log("ERR", String(e))); p.on("dialog", d => d.accept());
  await p.goto("file://" + tmp + "#t"); await p.waitForFunction(() => window.__m);
  const res = await p.evaluate((json) => {
    const m = window.__m, T = 32, out = [];
    m.restoreProjectSnapshot(JSON.parse(json).data); m.enterPlayMode(); m.clearReady();
    const pl = () => m.actors.find(a => a.isPlayer), col = () => +((pl().x + 11) / T).toFixed(1), row = () => +((pl().y + 11) / T).toFixed(1);
    const step = (n) => { for (let i = 0; i < n; i++) m.tick(1 / 60); };
    const cam = () => +(m.cx / T).toFixed(1);
    const log = (k) => out.push(k + " hero(" + col() + "," + row() + ") camL=" + cam() + " frame=[" + cam() + "," + (cam() + 24).toFixed(1) + "]");
    step(30); log("start");
    // walk along platform A, stop at several spots
    const hold = (key, frames) => { m.keys[key] = true; step(frames); m.keys[key] = false; };
    hold("ArrowRight", 30); step(40); log("A walk to ~cannon");
    hold("ArrowRight", 25); step(60); log("A east end");
    hold("ArrowLeft", 40); step(60); log("A back west");
    // teleport past the Ledges wall, walk the corridor, climb the stair, cross the bridge
    const tp = (cx, cy) => { const a = pl(); a.x = cx * T + 5; a.y = cy * T + 5; a.vx = 0; a.vy = 0; };
    tp(30, 14); step(20); m.keys.ArrowRight = true;
    let f = 0, lastLog = 0;
    while (f < 2400 && col() < 60.4) { if (f % 14 === 0) m.keys[" "] = true; else m.keys[" "] = false; step(1); f++; if (f - lastLog >= 150) { log("walk f" + f); lastLog = f; } }
    m.keys.ArrowRight = false; m.keys[" "] = false; step(90); log("arrived (f=" + f + ")");
    const check = (what) => { const L = cam(); out.push(what + ": hero " + col() + " camL " + L + " strongrooms 50-59 in frame: " + (L <= 50 && L + 24 >= 60)); };
    for (const x of [63.5, 66, 69.5, 63.5, 69.5, 65]) { tp(x, 8); step(120); check("C spot " + x); }
    // and arriving from the west at the platform's near end with the camera as late as possible
    out.push("lives " + m.lives);
    return out;
  }, fs.readFileSync(proj, "utf8"));
  res.forEach(r => console.log(r)); await b.close();
})();
