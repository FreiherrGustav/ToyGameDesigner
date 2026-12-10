// Dev tool (not shipped): reworks the Lair's puzzle so ALL THREE plates must be held, and adds a crate to the Den's lower hall.
// Usage: git checkout examples/monsters-den-lair.json && node tests/den.lair2.patch.js && node <embed script>   (edits the example in place)
//  Lair: three plates, three gate colors in series before the door (yellow x19, orange x20, green x21).
//   - orange plate at (1,14) by the start (crates at (2,14) and (4,14), hero between them at (3,14)): a crate dropped there holds the orange gate
//   - the yellow weight pad (11..12,14) before the step: the second crate, carried across the plank bridge
//   - the golden idol on the green plate in a niche over the tunnel's middle tooth (16,13): leave it there; taking it drops the green gate for good
//  Den: one more crate in the bottom hall near the green gates (12..13,13).
const fs = require("fs");
const F = "examples/monsters-den-lair.json";
const j = JSON.parse(fs.readFileSync(F, "utf8")); const d = j.data;
const lair = d.rooms[0], den = d.rooms[1];
const set = (L, x, y, v) => { lair[L][y][x] = v; };
// the idol's old plate in the tunnel goes; the niche above the tunnel gets the green plate
set("board", 16, 14, null); set("colorBoard", 16, 14, null);
set("board", 16, 13, "plate:none"); set("colorBoard", 16, 13, "green"); set("groundSkinBoard", 16, 13, null); set("groundSkinRotationBoard", 16, 13, 0);
// orange plate by the start
set("board", 1, 14, "plate:none"); set("colorBoard", 1, 14, "orange");
// gates in series: x19 yellow (exists), x20 orange, x21 green
for (let y = 1; y <= 14; y++) {
  set("board", 20, y, "barrier-n:none"); set("colorBoard", 20, y, "orange");
  set("board", 21, y, "barrier-n:none"); set("colorBoard", 21, y, "green");
}
// Paint under the plates and a green rune at the tunnel mouth
set("backgroundBoard", 1, 14, "mdpad_orange"); set("backgroundBoard", 16, 14, "tlb_2");
set("backgroundBoard", 16, 13, "mdpad_green"); set("backgroundBoard", 14, 14, "mdrune_green");
// actors: crates at x2 and x4 (hero stays at x3), the idol in the niche
const crates = lair.actors.filter(a => a.defId === "pushable");
[2, 4].forEach((cx, i) => { crates[i].x = crates[i].spawnX = cx * 32 + 5; });
const idol = lair.actors.find(a => a.defId === "colIdol");
idol.x = idol.spawnX = 16 * 32 + 5; idol.y = idol.spawnY = 13 * 32 + 5;
// Den: one more crate in the bottom hall near the green gates
if (!den.actors.some(a => a.spawnX === 14 * 32 + 5 && a.spawnY === 15 * 32 + 5)) {
  const c = JSON.parse(JSON.stringify(den.actors.find(a => a.defId === "pushable")));
  c.id = d.nextActorInstId++; c.x = c.spawnX = 14 * 32 + 5; c.y = c.spawnY = 15 * 32 + 5; c.vx = c.vy = 0;
  den.actors.push(c);
}
fs.writeFileSync(F, JSON.stringify(j));
console.log("ok", lair.actors.length, den.actors.length);
