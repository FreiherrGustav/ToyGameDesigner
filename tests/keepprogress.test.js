// Keep-progress death reset: a room with "stays gone" enemies keeps dead enemies dead and broken tiles broken across a death.
// node tests/keepprogress.test.js [project.json]   (default: examples/rampart-2.json)
const path = require("path");
const L = require("./p28.lib.js");
const proj = process.argv[2] || path.join(__dirname, "..", "examples", "rampart-2.json");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL", m); } };
(async () => {
  const { b, page, errs, tmp } = await L.open(proj);
  const r = await page.evaluate(() => {
    const m = window.__m, out = {};
    m.enterPlayMode(); m.setReady(-1);
    const p = m.player; const defs = m.actorDefs();
    const alive = () => m.actors.filter(a => !a.isPlayer && defs[a.defId].staysGone && !a.destroyed).length;
    out.start = alive();
    // kill three enemies by removing them like a lava death would, and break one tile
    const gone = m.actors.filter(a => !a.isPlayer && defs[a.defId].staysGone).slice(0, 3);
    gone.forEach(a => m.actors.splice(m.actors.indexOf(a), 1));
    let broken = null;
    for (let y = 0; y < m.board.length && !broken; y++) for (let x = 0; x < m.board[y].length; x++) { const c = m.board[y][x]; if (c && String(c).startsWith("solid") && !String(c).includes("indestructible")) { broken = [x, y]; break; } }
    m.board[broken[1]][broken[0]] = null;
    // move a surviving enemy away from its spawn, and give the player a heart so we can see state restore
    const surv = m.actors.find(a => !a.isPlayer && defs[a.defId].staysGone); surv.x += 200; surv.y -= 40;
    out.afterKill = alive();
    // force a death: three lives, hit by a lethal reaction through the real path
    const lives0 = m.lives;
    p.invulnT = 0; p.hazardCooldown = 0;
    window.__kill();
    let minD = 1e9;
    for (let f = 0; f < 60; f++) { m.tick(1 / 60); const q = m.actors.find(a => a.id === surv.id); if (f > 38 && q) minD = Math.min(minD, Math.hypot(q.x - q.spawnX, q.y - q.spawnY)); }   // past the 650 ms reset delay (game clock)
    out.lives = [lives0, m.lives];
    out.afterDeath = alive();
    out.tileStillBroken = !m.board[broken[1]][broken[0]];
    out.survAtSpawn = minD < 6; out.minD = minD;
    out.grace = m.player.invulnT;
    out.pos = [m.player.x, m.player.y, m.cp.x, m.cp.y];
    return out;
  });
  console.log(JSON.stringify(r));
  ok(r.afterKill === r.start - 3, "3 killed");
  ok(r.lives[1] === r.lives[0] - 1, "one life lost");
  ok(r.afterDeath === r.afterKill, "dead enemies stay dead after the death reset (" + r.afterDeath + " vs " + r.afterKill + ")");
  ok(r.tileStillBroken, "broken tile stays broken");
  ok(r.survAtSpawn, "a surviving enemy is back at its spawn");
  ok(r.grace > 1500, "grace window set");
  ok(Math.abs(r.pos[0] - r.pos[2]) < 40, "player back at checkpoint");
  ok(errs.length === 0, "no page errors " + errs.join("|"));
  // the same thing in an exported game
  const fs = require("fs"), os = require("os");
  const page2 = await (await b.newContext({ acceptDownloads: true })).newPage(); const e2 = []; page2.on("pageerror", e => e2.push(String(e))); page2.on("dialog", d => d.accept());
  await page2.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page2.goto("file://" + tmp + "#t"); await page2.waitForFunction(() => window.__m);
  await page2.evaluate((j) => { const d = JSON.parse(j).data; window.__m.restoreProjectSnapshot(structuredClone(d)); window.__m.activateRoom(d.currentRoomId != null ? d.currentRoomId : d.rooms[0].id); }, fs.readFileSync(proj, "utf8"));
  const [dl] = await Promise.all([page2.waitForEvent("download"), page2.click("#exportBtn")]);
  const f2 = path.join(os.tmpdir(), "keepprog_export.html"); await dl.saveAs(f2);
  let html = fs.readFileSync(f2, "utf8");
  const anchorX = "playReadyUntil = gameNow() + READY_DURATION_MS; cloudDriftT0 = gameNow();\n  renderPlayHUD();";
  if (!html.includes(anchorX)) throw new Error("export anchor missing");
  html = html.replace(anchorX, anchorX + " window.__x = { tick, kill: () => consumeLifeIfPlaying(false), alive: () => actors.filter(a => !a.isPlayer && actorDefs[a.defId].staysGone).length, get lives() { return lives; }, rm: n => { const l = actors.filter(a => !a.isPlayer && actorDefs[a.defId].staysGone).slice(0, n); l.forEach(a => actors.splice(actors.indexOf(a), 1)); }, get grace() { return actors.find(a => a.isPlayer).invulnT; } };");
  fs.writeFileSync(f2, html);
  const x = await (await b.newContext()).newPage(); const xe = []; x.on("pageerror", e => xe.push(String(e)));
  await x.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await x.goto("file://" + f2); await x.waitForFunction(() => window.__x);
  const ex = await x.evaluate(() => { const X = window.__x; const a0 = X.alive(); X.rm(4); const a1 = X.alive(); X.kill(); for (let f = 0; f < 60; f++) X.tick(1 / 60); return { a0, a1, a2: X.alive(), lives: X.lives, grace: X.grace }; });
  console.log("export", JSON.stringify(ex));
  ok(ex.a1 === ex.a0 - 4 && ex.a2 === ex.a1, "export: dead enemies stay dead after a death");
  ok(ex.lives === 2, "export: lost one life");
  ok(xe.length === 0, "export: no page errors " + xe.join("|"));
  console.log(pass + " passed, " + fail + " failed"); await b.close(); process.exit(fail ? 1 : 0);
})();
