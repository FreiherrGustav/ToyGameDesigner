// Dev tool: rebuilds examples/rampart-2b.json from the user's own project (their art, enemy and spawner defs are kept; the level is replaced).
// Three fixed-camera rooms ("sections"), each one screen: the hero stands on a high firing platform at the left and LOOKS DOWN on the
// targets; a stair leads down to the arena floor and the exit door. Cannon arcs land 11 to 12 tiles away and well below the platform, so
// the player always sees what they are shooting at. Supply: a crate spawner in the ceiling above the platform.
// node tests/rampart2.gen.js <user project json> [out.json]
const fs = require("fs"), path = require("path");
const inFile = process.argv[2], out = process.argv[3] || path.join(__dirname, "..", "examples", "rampart-2b.json");
const file = JSON.parse(fs.readFileSync(inFile, "utf8")); const P = file.data;
const src = P.rooms[0];
const W = 72, H = 18, COLS = 24;
const grid = (v) => Array.from({ length: H }, () => Array.from({ length: W }, () => v));
const skyOf = (y) => { const c = {}; src.backgroundBoard[y].forEach(id => { if (/^bgSky\d?$/.test(id)) c[id] = (c[id] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || "bgSky"; };
const CFG = {
  1: { name: "The Yard", cannons: [4, 9], rooms: [], ledges: [], enemies: [[14, 14], [16, 14], [18, 14], [20, 14], [21, 14]] },
  2: { name: "The Ledges", cannons: [4, 9], ledges: [[13, 17, 12], [18, 21, 13]], enemies: [[14, 11], [16, 11], [19, 12], [20, 12], [15, 14], [20, 14]] },
  3: { name: "The Strongrooms", cannons: [4, 9], strong: [[13, 17], [18, 22]], enemies: [[14, 14], [15, 14], [16, 14], [19, 14], [20, 14], [21, 14]] },
};
const CFGO = process.env.CFG ? JSON.parse(process.env.CFG) : null;
const rooms = [];
const template = src.actors.find(a => a.defId === "customA");
const playerT = src.actors.find(a => a.isPlayer);
let nextActor = P.nextActorInstId || 1000;
const spawnerContents = {};
P.doorLinks = {};
[1, 2, 3].forEach(id => {
  const c = Object.assign({}, CFG[id], CFGO && CFGO[id] || {});
  const board = grid(null), skin = grid(null), rot = grid(0), bgb = grid(null), col = grid(null);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) bgb[y][x] = skyOf(y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (src.backgroundBoard[y][x] === "bgCloud" && x < COLS) bgb[y][x] = "bgCloud";
  const solid = (x, y, s, m) => { board[y][x] = "solid:" + (m || "none"); skin[y][x] = s || "gndStone"; };
  // frame
  for (let x = 0; x < COLS; x++) { for (let y = 15; y < H; y++) solid(x, y, "gndStone", "indestructible"); }
  for (let y = 0; y < H; y++) { solid(0, y, "gndBrick", "indestructible"); solid(COLS - 1, y, "gndBrick", "indestructible"); }
  for (let x = 0; x < COLS; x++) solid(x, 0, "gndBrick", "indestructible");
  // the firing platform (tile row 9, hero stands on row 8), a two-step stair down to the floor
  for (let x = 1; x <= 10; x++) { solid(x, 9, "gndBrick", "indestructible"); for (let y = 10; y <= 14; y++) if (x <= 1) solid(x, y, "gndStone", "indestructible"); }
  solid(11, 11, "gndStone", "indestructible"); solid(12, 13, "gndStone", "indestructible");
  for (let y = 12; y <= 14; y++) solid(11, y, "gndStone", "indestructible");
  solid(12, 14, "gndStone", "indestructible");
  // cannons + supply
  c.cannons.forEach(x => { board[8][x] = "cannon2-ne:none"; });
  const sx = Math.round((c.cannons[0] + c.cannons[1]) / 2) + (c.spawnX || 0);
  board[2][sx] = "spawner-s:none"; spawnerContents[id + ":" + sx + ",2"] = "pushable";
  // targets
  (c.ledges || []).forEach(([x0, x1, r]) => { for (let x = x0; x <= x1; x++) solid(x, r, "gndStone", "indestructible"); solid(x0, r - 1, "gndBrick", "indestructible"); solid(x1, r - 1, "gndBrick", "indestructible"); });
  (c.strong || []).forEach(([x0, x1]) => {
    for (let y = 12; y <= 14; y++) { solid(x0, y, "gndBrick", "indestructible"); solid(x1, y, "gndBrick", "indestructible"); }
    for (let x = x0 + 1; x < x1; x++) { solid(x, 12, "gndStone", "trap"); for (let y = 13; y <= 14; y++) bgb[y][x] = "rpWall"; }
    solid(x0, 12, "gndBrick", "indestructible"); solid(x1, 12, "gndBrick", "indestructible");
  });
  // doors: arrive on the platform from the previous room, leave from the floor at the right
  if (id > 1) { board[8][1] = "door:none"; col[8][1] = id === 2 ? "red" : "blue"; }
  if (id < 3) { board[14][22] = "door:none"; col[14][22] = id === 1 ? "red" : "blue"; }
  // decoration
  for (let y = 1; y <= 8; y++) if (!board[y][0]) bgb[y][0] = bgb[y][0];
  [3, 7].forEach(x => { bgb[7][x] = "rpTorch"; });
  bgb[6][2] = "rpFlagPole";
  // actors
  const actors = [];
  const mk = (t, cx, cy, extra) => Object.assign(structuredClone(t), { id: nextActor++, x: cx * 32 + 5, y: cy * 32 + 5, spawnX: cx * 32 + 5, spawnY: cy * 32 + 5, vx: 0, vy: 0 }, extra || {});
  if (id === 1) { const p = mk(playerT, 2, 8); p.defId = "player"; actors.push(p); }
  c.enemies.forEach(([x, y]) => actors.push(mk(template, x, y)));
  rooms.push({ id, name: c.name, board: board, backgroundBoard: bgb, colorBoard: col, groundSkinBoard: skin, groundSkinRotationBoard: rot, actors,
    startPos: { x: 2 * 32, y: 8 * 32 }, gravityEnabled: true, gravityDir: "down", wrapHEnabled: false, wrapVEnabled: false, cameraMode: "fixed", editorPanCol: 0 });
});
const key = (r, x, y) => r + ":" + x + "," + y;
P.doorLinks[key(1, 22, 14)] = { toRoomId: 2, toX: 2, toY: 8 }; P.doorLinks[key(2, 1, 8)] = { toRoomId: 1, toX: 21, toY: 14 };
P.doorLinks[key(2, 22, 14)] = { toRoomId: 3, toX: 2, toY: 8 }; P.doorLinks[key(3, 1, 8)] = { toRoomId: 2, toX: 21, toY: 14 };
P.rooms = rooms; P.spawnerContents = spawnerContents; P.nextRoomId = 4; P.currentRoomId = 1; P.playerRoomId = 1; P.nextActorInstId = nextActor + 10; P.switchChannels = {};
fs.writeFileSync(out, JSON.stringify(file));
console.log("wrote", out, rooms.map(r => r.name + ":" + r.actors.length).join(" "));
