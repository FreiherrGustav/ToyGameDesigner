// Lava and spikes cost a spare heart before a life (not deployed). Usage: node tests/lavaheart.test.js
const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const REPO = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
const anchor = 'if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
if (!src.includes(anchor)) throw new Error("anchor missing");
const tmp = path.join(os.tmpdir(), "lavaheart_hooked.html");
fs.writeFileSync(tmp, src.replace(anchor, anchor + `window.__ev=f=>eval("("+f+")");`));
let pass = 0; const fails = [];
const ok = (c, m) => { if (c) { pass++; console.log("ok  ", m); } else { fails.push(m); console.log("FAIL", m); } };
const run = (pg, fn, arg) => pg.evaluate(([s, a]) => window.__ev(s)(a), [fn.toString(), arg]);
(async () => {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const errors = []; page.on("pageerror", e => errors.push(String(e))); page.on("dialog", d => d.accept());
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto("file://" + tmp + "#t"); await page.waitForFunction(() => window.__ev);
  // scene: a floor with a lava gap, hero standing on the left, nothing else
  const setup = (hearts, o = {}) => run(page, ([hearts, o]) => {
    if (appMode === "play") exitToBuildMode();
    loadExampleGame(buildCloudHopperGame, "x", { skipConfirm: true });
    const keepPlayer = actors.find(a => a.isPlayer);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < board[0].length; x++) { board[y][x] = null; groundSkinBoard[y][x] = null; }
    actors.length = 0; actors.push(keepPlayer);
    cameraMode = "fixed";
    for (let x = 2; x <= 21; x++) board[10][x] = "solid:none";
    for (let x = 10; x <= 12; x++) board[10][x] = o.spikes ? "solid:lethal" : "none:lethal";
    if (o.spikes) { /* spikes sit ON the floor row so the hero lands on top */ }
    keepPlayer.x = 4 * TILE + 5; keepPlayer.y = 10 * TILE - keepPlayer.h; keepPlayer.vx = 0; keepPlayer.vy = 0; keepPlayer.spawnX = keepPlayer.x; keepPlayer.spawnY = keepPlayer.y;
    startPos.x = keepPlayer.x; startPos.y = keepPlayer.y;
    enterPlayMode(); playReadyUntil = null;
    for (const k in keys) keys[k] = false;
    spareHearts = hearts;
    window.__logs = []; const ol = log; if (!window.__logw) { window.__logw = true; window.__origLog = ol; log = function (m) { window.__logs.push(String(m)); return ol(m); }; }
    return true; }, [hearts, o]);
  const ticks = (n) => run(page, (n) => { for (let i = 0; i < n; i++) tick(1 / 60); return true; }, n);
  const state = () => run(page, () => { const p = actors.find(a => a.isPlayer); return { lives, spare: spareHearts, x: p.x, y: p.y, vx: p.vx, vy: p.vy, grace: p.lethalGraceT || 0, inv: p.invulnT || 0, ended: playSessionEnded, trail: (p.lsTrail || []).length, logs: window.__logs.slice() }; });
  const intoLava = () => run(page, () => { const p = actors.find(a => a.isPlayer); p.x = 11 * TILE + 5; p.y = 10 * TILE + 2; p.vx = 0; p.vy = 0; p.hazardCooldown = 0; return true; });

  // 1. no heart: a life is lost (unchanged behaviour)
  await setup(0); await ticks(60); await intoLava(); await ticks(3);
  let s = await state(); ok(s.lives === 2, "no heart: lava costs a life (lives " + s.lives + ")");

  // 2. one heart: no life lost, heart spent, hero put back on solid ground left of the lava
  await setup(1); await ticks(90);
  s = await state(); ok(s.trail > 3, "a trail of safe spots is recorded while standing (" + s.trail + ")");
  await intoLava(); await ticks(2); s = await state();
  ok(s.lives === 3, "one heart: lava costs no life (lives " + s.lives + ")");
  ok(s.spare === 0, "the heart is spent (" + s.spare + ")");
  ok(s.x < 10 * 32 - 10 && s.y < 10 * 32, "hero is put back left of the lava, above the floor (x " + s.x.toFixed(0) + " y " + s.y.toFixed(0) + ")");
  ok(s.grace > 0 && s.inv > 0, "flicker/grace window is running");
  ok(s.logs.some(l => l.includes("heart pulled you out")), "log says a heart pulled you out");
  // touching lava again inside the grace window is harmless
  await intoLava(); await ticks(3); s = await state();
  ok(s.lives === 3, "lava during the grace window does nothing (lives " + s.lives + ")");
  // after the grace window with no hearts left: a life is lost
  await ticks(90); await intoLava(); await ticks(3); s = await state();
  ok(s.lives === 2, "after the grace window, no heart left: lava costs a life (lives " + s.lives + ")");

  // 3. two hearts: two lava touches absorbed, the third costs a life
  await setup(2); await ticks(60);
  await intoLava(); await ticks(2); await ticks(80);
  await intoLava(); await ticks(2); s = await state();
  ok(s.lives === 3 && s.spare === 0, "two hearts absorb two lava touches (lives " + s.lives + ", spare " + s.spare + ")");
  await ticks(90); await intoLava(); await ticks(3); s = await state();
  ok(s.lives === 2, "the third lava touch costs a life");

  // 4. no trail yet (straight into lava on the first frame): still rescued, to the start
  await setup(1); await intoLava(); await ticks(2); s = await state();
  ok(s.lives === 3 && s.spare === 0 && s.x < 9 * 32, "no trail yet: a heart still rescues (to the start) (x " + s.x.toFixed(0) + ")");

  // 5. star: unchanged (nothing happens, heart not spent)
  await setup(1); await run(page, () => { starTimer = 3000; return true; }); await ticks(30); await intoLava(); await ticks(3); s = await state();
  ok(s.lives === 3 && s.spare === 1, "star: lava does nothing and the heart is kept");

  // 6. Runner camera fail line is NOT paid by a heart
  await setup(1); await run(page, () => { const p = actors.find(a => a.isPlayer); p.hazardCooldown = 0; triggerLethalHazard(p, "runner"); return true; }); await ticks(2); s = await state();
  ok(s.lives === 2 && s.spare === 1, "runner chase line still costs a life and keeps the heart (lives " + s.lives + ", spare " + s.spare + ")");

  // 7. spikes (solid:lethal) landed on
  await setup(1, { spikes: true }); await run(page, () => { const p = actors.find(a => a.isPlayer); p.x = 11 * TILE + 5; p.y = 8 * TILE; p.vx = 0; p.vy = 0; return true; });
  await ticks(40); s = await state();
  ok(s.lives === 3 && s.spare === 0, "spikes landed on: the heart pays (lives " + s.lives + ", spare " + s.spare + ")");
  ok(s.x < 10 * 32 || s.x > 13 * 32, "hero is put clear of the spikes (x " + s.x.toFixed(0) + ")");

  // 8. Build mode never touches hearts
  await run(page, () => { exitToBuildMode(); return true; });
  s = await run(page, () => ({ spare: spareHearts, mode: appMode }));
  ok(s.mode === "build", "back in build");

  // 9. after a normal death restart the trail is cleared (no stale spot)
  await setup(0); await ticks(90); await intoLava(); await ticks(3);
  await run(page, () => { advanceGameClock(0.8); return true; }); await ticks(5);
  s = await run(page, () => { const p = actors.find(a => a.isPlayer); return { trail: p.lsTrail ? p.lsTrail.length : 0 }; });
  ok(s.trail <= 3, "trail was reset by the restart (" + s.trail + ")");

  // 10. exported game: same behaviour
  await setup(0); await run(page, () => { exitToBuildMode(); log = window.__origLog; window.__logw = false; return true; });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#exportBtn")]);
  const f = path.join(os.tmpdir(), "lavaheart_export.html"); await dl.saveAs(f);
  const html = fs.readFileSync(f, "utf8");
  ok(html.includes("function trackLavaSafe") && html.includes("function lavaRescue") && html.includes("LAVA_RESCUE_GRACE_MS"), "export contains the lava-rescue code and constants");
  const anchor2 = "cloudDriftT0 = gameNow();\n  renderPlayHUD();";
  ok(html.includes(anchor2), "export boot anchor present");
  const hooked = path.join(os.tmpdir(), "lavaheart_export_hooked.html");
  fs.writeFileSync(hooked, html.replace(anchor2, anchor2 + " window.__ev = f => eval('(' + f + ')');"));
  const q = await browser.newPage(); const qerr = []; q.on("pageerror", e => qerr.push(String(e)));
  await q.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await q.goto("file://" + hooked); await q.waitForFunction(() => window.__ev, null, { timeout: 5000 }).catch(() => { console.log("export errors:", qerr); });
  const ex = await q.evaluate(() => window.__ev(`()=>{ playReadyUntil = null; spareHearts = 1; const p = actors.find(a => a.isPlayer);
    for (let i = 0; i < 90; i++) tick(1 / 60);
    p.x = 11 * TILE + 5; p.y = 10 * TILE + 2; p.vx = 0; p.vy = 0; p.hazardCooldown = 0;
    for (let i = 0; i < 3; i++) tick(1 / 60); return { lives, spareHearts, x: p.x }; }`)());
  ok(ex.lives === 3 && ex.spareHearts === 0 && ex.x < 10 * 32, `exported game: a heart pays for lava (lives ${ex.lives}, spare ${ex.spareHearts}, x ${ex.x.toFixed(0)})`);
  ok(qerr.length === 0, "export: no errors " + qerr.join(";"));

  ok(errors.length === 0, "no page errors" + (errors.length ? " " + errors[0] : ""));
  console.log(`\n${pass} passed, ${fails.length} failed`); if (fails.length) console.log(fails.join("\n"));
  await browser.close(); process.exit(fails.length ? 1 : 0);
})();
