// Dev tool: builds examples/rampart-2a.json from the user's own project (their art and enemy defs are kept; the level is replaced).
// Rampart 2a = ONE 72-wide room with the FOLLOW camera. The fortresses sit where the camera is guaranteed to frame them:
//   - The Ledges at the far LEFT (camera clamped at column 0: the frame is columns 0-23 for every hero spot on the firing platform, cols 1-10).
//   - The Strongrooms at the far RIGHT (camera clamped at column 48: the frame is columns 48-71 for every hero spot on the right platform, cols 61-70).
// The hero fires NE cannons from the left platform, clears the ledges, breaks the trap wall (col 23), walks the corridor, climbs a stair to a high
// bridge (row 3, above every arc) that crosses over the Strongrooms, drops onto the right platform and fires NW cannons west.
// node tests/rampart2a.gen.js <user project json> [out.json]
const fs = require("fs"), path = require("path");
const inFile = process.argv[2], out = process.argv[3] || path.join(__dirname, "..", "examples", "rampart-2a.json");
const file = JSON.parse(fs.readFileSync(inFile, "utf8")); const P = file.data;
const src = P.rooms[0];
const W = 72, H = 18;
const grid = (v) => Array.from({ length: H }, () => Array.from({ length: W }, () => v));
const skyOf = (y) => { const c = {}; src.backgroundBoard[y].forEach(id => { if (/^bgSky\d?$/.test(id)) c[id] = (c[id] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || "bgSky"; };
const board = grid(null), skin = grid(null), rot = grid(0), bgb = grid(null), col = grid(null);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) bgb[y][x] = skyOf(y);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (src.backgroundBoard[y][x % 24] === "bgCloud") bgb[y][x] = "bgCloud";
const solid = (x, y, s, m) => { board[y][x] = "solid:" + (m || "none"); skin[y][x] = s || "gndStone"; };
const IND = "indestructible";
// frame: floor rows 15-17, ceiling row 0, side walls
for (let x = 0; x < W; x++) { for (let y = 15; y < H; y++) solid(x, y, "gndStone", IND); solid(x, 0, "gndBrick", IND); }
for (let y = 0; y < H; y++) { solid(0, y, "gndBrick", IND); solid(W - 1, y, "gndBrick", IND); }
// ---- LEFT: firing platform (row 9, cols 1-10), stair down, cannons NE at 4 and 9, crate spawner above
for (let x = 1; x <= 10; x++) solid(x, 9, "gndBrick", IND);
for (let y = 10; y <= 14; y++) solid(1, y, "gndStone", IND);
solid(11, 11, "gndStone", IND); for (let y = 12; y <= 14; y++) solid(11, y, "gndStone", IND);
solid(12, 13, "gndStone", IND); solid(12, 14, "gndStone", IND);
[4, 9].forEach(x => { board[8][x] = "cannon2-ne:none"; });
board[2][7] = "spawner-s:none";
// the Ledges
[[13, 17, 12], [18, 21, 13]].forEach(([x0, x1, r]) => { for (let x = x0; x <= x1; x++) solid(x, r, "gndStone", IND); solid(x0, r - 1, "gndBrick", IND); solid(x1, r - 1, "gndBrick", IND); });
// the east wall of the Ledges arena: tall and solid, but its lowest tile is a trap the hero breaks by touching it (enemies stay in until then)
for (let y = 6; y <= 13; y++) solid(23, y, "gndBrick", IND); solid(23, 14, "gndStone", "trap");
// ---- MIDDLE: corridor along the floor, then a stair of 2-tile steps up to the bridge (row 3)
[[41, 13], [42, 11], [43, 9], [44, 7], [45, 5], [46, 3]].forEach(([x, r]) => { for (let y = r; y <= 14; y++) solid(x, y, "gndStone", IND); });
for (let x = 47; x <= 60; x++) solid(x, 3, "gndBrick", IND);
// ---- RIGHT: firing platform (row 9, cols 61-70), stair, cannons NW at 67 and 62, crate spawner, the Strongrooms (2b's third room, mirrored; the closets sit where the NW arcs land: 56.9 and 51.9)
for (let x = 61; x <= 70; x++) solid(x, 9, "gndBrick", IND);
for (let y = 10; y <= 14; y++) solid(70, y, "gndStone", IND);
for (let y = 10; y <= 14; y++) solid(61, y, "gndStone", IND);
[67, 62].forEach(x => { board[8][x] = "cannon2-nw:none"; });
board[2][64] = "spawner-s:none";
[[55, 59], [50, 54]].forEach(([x0, x1]) => {
  for (let y = 12; y <= 14; y++) { solid(x0, y, "gndBrick", IND); solid(x1, y, "gndBrick", IND); }
  for (let x = x0 + 1; x < x1; x++) { solid(x, 12, "gndStone", "trap"); for (let y = 13; y <= 14; y++) bgb[y][x] = "rpWall"; }
});
// decoration
[3, 7, 63, 68].forEach(x => { bgb[7][x] = "rpTorch"; }); bgb[6][2] = "rpFlagPole"; bgb[6][69] = "rpFlagPole";
// actors
let nextActor = P.nextActorInstId || 1000;
const template = src.actors.find(a => a.defId === "customA"), playerT = src.actors.find(a => a.isPlayer);
const mk = (t, cx, cy, extra) => Object.assign(structuredClone(t), { id: nextActor++, x: cx * 32 + 5, y: cy * 32 + 5, spawnX: cx * 32 + 5, spawnY: cy * 32 + 5, vx: 0, vy: 0 }, extra || {});
const actors = [];
const p = mk(playerT, 2, 8); p.defId = "player"; actors.push(p);
[[14, 11], [16, 11], [19, 12], [20, 12], [15, 14], [20, 14], [51, 14], [52, 14], [53, 14], [56, 14], [57, 14], [58, 14]].forEach(([x, y]) => actors.push(mk(template, x, y)));
const room = { id: 1, name: "The Rampart", board, backgroundBoard: bgb, colorBoard: col, groundSkinBoard: skin, groundSkinRotationBoard: rot, actors,
  startPos: { x: 2 * 32, y: 8 * 32 }, gravityEnabled: true, gravityDir: "down", wrapHEnabled: false, wrapVEnabled: false, cameraMode: "follow", editorPanCol: 0 };
P.rooms = [room]; P.doorLinks = {}; P.spawnerContents = { "1:7,2": "pushable", "1:64,2": "pushable" };
P.nextRoomId = 2; P.currentRoomId = 1; P.playerRoomId = 1; P.nextActorInstId = nextActor + 10; P.switchChannels = {};
fs.writeFileSync(out, JSON.stringify(file));
console.log("wrote", out, actors.length - 1, "enemies");
