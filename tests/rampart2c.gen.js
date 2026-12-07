// Dev tool: builds examples/rampart-2c.json from the user's original Rampart 2 (surprise-sources/Rampart_2.json).
// Same level, minus the opening section: original columns 3..14 (the long block and the tall wall that had to be bombed) are cut and everything
// east of them moves 12 columns left, so the first fortress is on screen (columns 10-24 of the 24-wide view) from the start.
// node tests/rampart2c.gen.js [src.json] [out.json]
const fs = require("fs"), path = require("path");
const src = process.argv[2] || path.join(__dirname, "..", "surprise-sources", "Rampart_2.json");
const out = process.argv[3] || path.join(__dirname, "..", "examples", "rampart-2c.json");
const file = JSON.parse(fs.readFileSync(src, "utf8")); const P = file.data; const r = P.rooms[0];
const CUT0 = 3, CUT1 = 14, SH = CUT1 - CUT0 + 1, W = 72, H = 18;
const mapCol = (x) => x < CUT0 ? x : x > CUT1 ? x - SH : null;
for (const k of ["board", "backgroundBoard", "colorBoard", "groundSkinBoard", "groundSkinRotationBoard"]) {
  const fill = k === "backgroundBoard" ? null : (k === "groundSkinRotationBoard" ? 0 : null);
  r[k] = r[k].map((row, y) => { const n = []; for (let x = 0; x < W; x++) { const ox = x < CUT0 ? x : x + SH; n.push(ox < W ? row[ox] : (k === "backgroundBoard" ? row[W - 2] : fill)); } return n; });
}
// the right strip left over (new columns W-SH .. W-1): a plain wall like the old end wall, so the camera never shows void
const wallCell = r.board[5][W - SH - 1], wallSkin = r.groundSkinBoard[5][W - SH - 1];
for (let x = W - SH; x < W; x++) for (let y = 0; y < H; y++) {
  if (y === H - 1 && r.board[y][W - SH - 1]) { r.board[y][x] = r.board[y][W - SH - 1]; r.groundSkinBoard[y][x] = r.groundSkinBoard[y][W - SH - 1]; }
  else { r.board[y][x] = wallCell; r.groundSkinBoard[y][x] = wallSkin; }
}
const T = 32;
r.actors.forEach(a => {
  const cx = Math.floor((a.x + 11) / T);
  if (cx > CUT1) { a.x -= SH * T; a.spawnX -= SH * T; }
});
r.startPos = { x: 2 * T, y: 4 * T };
const pl = r.actors.find(a => a.isPlayer); pl.x = pl.spawnX = 2 * T + 5; pl.y = pl.spawnY = 4 * T;
const sc = {}; Object.keys(P.spawnerContents || {}).forEach(k => { const m = /^(\d+):(\d+),(\d+)$/.exec(k); const nx = mapCol(+m[2]); if (nx != null) sc[m[1] + ":" + nx + "," + m[3]] = P.spawnerContents[k]; });
P.spawnerContents = sc;
// Second change: insert INS plain columns at x=INS_AT so fortress 3 and the cannons that shoot at it sit at the right end of the room, where the Follow camera clamps and frames them.
const INS_AT = +(process.env.INS_AT || 35), INS = +(process.env.INS || 12);
for (const k of ["board", "backgroundBoard", "colorBoard", "groundSkinBoard", "groundSkinRotationBoard"]) {
  r[k] = r[k].map((row, y) => { const n = row.slice(0, INS_AT); const tmpl = row[INS_AT - 1 + 6];
    for (let i = 0; i < INS; i++) {
      let v = row[INS_AT + 2]; if (k === "board" || k === "groundSkinBoard") { v = null; if (y === 15) v = row[41]; if (y === 16) v = row[40]; if (y === 17) v = row[40]; if (k === "groundSkinBoard") v = row[y === 15 ? 41 : y >= 16 ? 40 : INS_AT + 2] || null; }
      if (k === "backgroundBoard") v = row[INS_AT + 2]; if (k === "colorBoard") v = null; if (k === "groundSkinRotationBoard") v = 0;
      n.push(v); }
    return n.concat(row.slice(INS_AT, 72 - INS)); });
}
r.actors.forEach(a => { const cx = Math.floor((a.x + 11) / T); if (!a.isPlayer && cx >= INS_AT) { a.x += INS * T; a.spawnX += INS * T; } });
const sc2 = {}; Object.keys(P.spawnerContents).forEach(k => { const m = /^(\d+):(\d+),(\d+)$/.exec(k); const nx = +m[2] >= INS_AT ? +m[2] + INS : +m[2]; sc2[m[1] + ":" + nx + "," + m[3]] = P.spawnerContents[k]; });
P.spawnerContents = sc2;
fs.writeFileSync(out, JSON.stringify(file));
console.log("wrote", out);
