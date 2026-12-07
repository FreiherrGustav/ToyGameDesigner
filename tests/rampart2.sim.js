// Dev check for examples/rampart-2b.json (or pass a project path): per room, fires a crate from each cannon (one crate at a time, fresh room) and reports where it lands and what dies.
// node tests/rampart2.sim.js [project.json]
const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const proj = process.argv[2] || path.join(__dirname, "..", "examples", "rampart-2b.json");
let src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const anchor = 'if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src = src.replace(anchor, anchor + `window.__m = { restoreProjectSnapshot, activateRoom, tick, rooms: () => rooms, get actors() { return actors; }, get board() { return board; }, triggerCannon, placeNewActor, setSel: d => { selectedActorDefId = d; }, PUSHABLE_DEF_ID, actorDefs: () => actorDefs };\n`);
src = src.replace("requestAnimationFrame(frame);", "/*raf off*/");
const tmp = path.join(os.tmpdir(), "r2sim.html"); fs.writeFileSync(tmp, src);
(async () => {
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }); const p = await b.newPage();
  p.on("pageerror", e => console.log("ERR", String(e)));
  await p.goto("file://" + tmp + "#t"); await p.waitForFunction(() => window.__m);
  const res = await p.evaluate((json) => {
    const m = window.__m, T = 32, out = [], snap0 = JSON.parse(json).data;
    for (let ri = 0; ri < snap0.rooms.length; ri++) {
      const cannons = []; snap0.rooms[ri].board.forEach((row, y) => row.forEach((c, x) => { if (c && String(c).startsWith("cannon2")) cannons.push([x, y, String(c).split(":")[0]]); }));
      for (const [cx, cy, geo] of cannons) {
        const s = structuredClone(snap0); s.spawnerContents = {}; s.rooms[ri].actors = s.rooms[ri].actors.filter(a => !a.isPlayer);
        const total = s.rooms[ri].actors.length;
        m.restoreProjectSnapshot(s); m.activateRoom(s.rooms[ri].id);
        m.setSel(m.PUSHABLE_DEF_ID); m.placeNewActor(cx * T + 16, (cy - 1) * T + 16); const crate = m.actors[m.actors.length - 1];
        m.triggerCannon(crate, geo, cx, cy);
        let land = null, hit = false;
        for (let f = 0; f < 60 * 8; f++) { m.tick(1 / 60); if (f > 60 && crate.grounded && !crate.ballistic) { land = +((crate.x + 11) / T).toFixed(1); break; } }
        for (let f = 0; f < 60; f++) m.tick(1 / 60);
        const left = m.actors.filter(a => !a.isPlayer && a !== crate && m.actorDefs()[a.defId].staysGone).length;
        out.push({ room: snap0.rooms[ri].name, cannon: cx + "," + cy, landX: land, landRow: +((crate.y + 11) / T).toFixed(1), killed: total - left, of: total, crateGone: !m.actors.includes(crate) });
      }
    }
    return out;
  }, fs.readFileSync(proj, "utf8"));
  res.forEach(r => console.log(JSON.stringify(r))); await b.close();
})();
