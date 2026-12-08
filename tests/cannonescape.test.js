// 3 backward taps unload a hero from a cannon (not deployed). Usage: node tests/cannonescape.test.js
const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const anchor = 'if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp = path.join(os.tmpdir(), "cannonescape_hooked.html");
fs.writeFileSync(tmp, src.replace(anchor, anchor + `window.__ev=f=>eval("("+f+")");`));
let pass = 0; const fails = []; const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fails.push(m); console.log("FAIL", m); } };
const run = (pg, fn, arg) => pg.evaluate(([s, a]) => window.__ev(s)(a), [fn.toString(), arg]);
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const page = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  const errors = []; page.on("pageerror", e => errors.push(String(e))); page.on("dialog", d => d.accept());
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto("file://" + tmp + "#t"); await page.waitForFunction(() => window.__ev);
  const setup = (geom) => run(page, (geom) => {
    if (appMode === "play") exitToBuildMode();
    loadExampleGame(buildCloudHopperGame, "x", { skipConfirm: true });
    const p = actors.find(a => a.isPlayer);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < board[0].length; x++) { board[y][x] = null; groundSkinBoard[y][x] = null; }
    actors.length = 0; actors.push(p); cameraMode = "fixed";
    for (let x = 2; x <= 21; x++) board[10][x] = "solid:none";
    board[9][8] = gameplayKey(geom, "none");
    p.x = 6 * TILE + 5; p.y = 10 * TILE - p.h; p.vx = 0; p.vy = 0; p.spawnX = p.x; p.spawnY = p.y; startPos.x = p.x; startPos.y = p.y;
    enterPlayMode(); playReadyUntil = null; for (const k in keys) keys[k] = false;
    // load the hero directly (as a bump would)
    triggerCannon(actors.find(a => a.isPlayer), geom, 8, 9);
    return true; }, geom);
  const key = (k, repeat) => run(page, ([k, r]) => { window.dispatchEvent(new KeyboardEvent("keydown", { key: k, repeat: !!r })); window.dispatchEvent(new KeyboardEvent("keyup", { key: k })); return true; }, [k, repeat]);
  const ticks = (n) => run(page, (n) => { for (let i = 0; i < n; i++) tick(1 / 60); return true; }, n);
  const st = () => run(page, () => { const p = actors.find(a => a.isPlayer); return { loaded: !!p.cannonLoad, vx: p.vx, vy: p.vy, x: p.x, noload: p.cannonNoLoadT || 0, logs: 0, shotT: p.ballistic }; });
  // east-firing cannon: Left is backward
  await setup("cannon2-ne");
  await key("ArrowLeft"); await key("ArrowLeft"); let s = await st(); ok(s.loaded, "two taps: still loaded");
  await key("ArrowLeft"); s = await st(); ok(!s.loaded && s.vx < 0 && s.vy < 0, "three backward taps unload with a backward hop");
  await ticks(40); s = await st(); ok(!s.loaded && !s.shotT, "not reloaded or fired afterwards");
  await setup("cannon2-ne"); await key("ArrowRight"); await key("ArrowRight"); await key("ArrowRight"); s = await st(); ok(s.loaded, "forward taps do not count");
  await setup("cannon2-ne"); await key("ArrowLeft"); await key("ArrowRight"); await key("ArrowLeft"); await key("ArrowLeft"); s = await st(); ok(s.loaded, "a forward tap resets the count");
  await setup("cannon2-ne"); for (let i = 0; i < 5; i++) await key("ArrowLeft", true); s = await st(); ok(s.loaded, "held-key repeats never count");
  await setup("cannon2-ne"); await ticks(25); s = await st(); ok(!s.loaded && s.shotT, "no taps: it still fires (hold time unchanged)");
  // west-firing: Right is backward
  await setup("cannon2-nw"); await key("d"); await key("d"); await key("d"); s = await st(); ok(!s.loaded && s.vx > 0, "west cannon: Right x3 unloads");
  ok(errors.length === 0, "no page errors " + errors.join("|"));
  // export
  const html = await page.evaluate(() => { let out = null; window.__dl = null; return null; });
  await b.close();
  console.log(pass + " passed, " + fails.length + " failed"); process.exit(fails.length ? 1 : 0);
})();
