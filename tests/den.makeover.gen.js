// Dev tool (not shipped): builds examples/monsters-den-makeover.json from the current built-in Monster's Den
// (MONSTERS_DEN_PROJECT in index.html). Gameplay layers (tiles, colors, actors, channels) are copied untouched;
// only the Paint layer, the ground-skin layer and the defs for them are rewritten.  node tests/den.makeover.gen.js [out.json]
const fs = require("fs"), path = require("path");
const LAIR = !!process.env.LAIR; // LAIR=1 also adds the new first room (the Monster's Lair entrance) and writes examples/monsters-den-lair.json
const out = process.argv[2] || path.join(__dirname, "..", "examples", LAIR ? "monsters-den-lair.json" : "monsters-den-makeover.json");
const src = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const k = "const MONSTERS_DEN_PROJECT = ", i0 = src.indexOf(k) + k.length;
let d = 0, j = i0; for (; j < src.length; j++) { const c = src[j]; if (c === "{") d++; else if (c === "}") { d--; if (d === 0) break; } }
const P = JSON.parse(src.slice(i0, j + 1));
const R = P.rooms[0], W = 24, H = 18;

// ---------- tiny art helpers ----------
const hex = c => [1, 3, 5].map(o => parseInt(c.slice(o, o + 2), 16));
const toHex = a => "#" + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, n) => v + (y[n] - v) * t)); };
const hash = (...n) => { let h = 2166136261; for (const v of n) { h ^= (v | 0) + 0x9e3779b9; h = Math.imul(h, 16777619); h ^= h >>> 13; } return (h >>> 0); };
const rnd = (...n) => hash(...n) / 4294967296;
const blank = () => new Array(64).fill(null);
const px = (a, x, y, c) => { if (x >= 0 && x < 8 && y >= 0 && y < 8) a[y * 8 + x] = c; };

// ---------- palettes ----------
const FLOOR = { // b base, l light, d dark, m mortar
  entry: { b: "#4b3d38", l: "#5a4a43", d: "#3a2e2a", m: "#2a211f" },
  hall:  { b: "#3d414f", l: "#4a4f60", d: "#2f3340", m: "#222530" },
  big:   { b: "#343b4b", l: "#414a5d", d: "#282e3b", m: "#1d222d" },
  den:   { b: "#4a2f35", l: "#5b3b42", d: "#392328", m: "#2a171b" },
  vault: { b: "#25345a", l: "#314577", d: "#1b2849", m: "#121b33" },
  gems:  { b: "#56472b", l: "#6a5934", d: "#43381f", m: "#2d2410" },
  cell:  { b: "#3f3b3a", l: "#4d4847", d: "#312e2d", m: "#222020" },
  lower: { b: "#2e4a3f", l: "#3a5b4d", d: "#233a30", m: "#17261f" },
};
const WALL = { // b brick, l top-light, m mortar
  stone: { b: "#5c6376", l: "#707890", m: "#2d313d" },
  warm:  { b: "#6b564b", l: "#80695b", m: "#33261f" },
  dark:  { b: "#2d3039", l: "#3a3e4a", m: "#16181e" },
  den:   { b: "#603b42", l: "#774a52", m: "#2d171c" },
  vault: { b: "#3c4e80", l: "#4c63a0", m: "#18213d" },
  gold:  { b: "#7b6638", l: "#957d45", m: "#35290f" },
  green: { b: "#42604f", l: "#527a63", m: "#17261f" },
};
const MOOD_WALL = { entry: "warm", hall: "stone", big: "stone", den: "den", vault: "vault", gems: "gold", cell: "stone", lower: "green" };
const CH = { red: "#ef5350", blue: "#42a5f5", orange: "#ffa726", green: "#66bb6a" };

// ---------- floor (Paint) tiles ----------
function floorTile(mood, v, shade, glow) {
  const F = FLOOR[mood], a = new Array(64).fill(F.b);
  const jc = [0, 3, 5][v % 3];
  for (let x = 0; x < 8; x++) a[x] = F.m;                       // mortar along the top
  for (let y = 1; y < 8; y++) a[y * 8 + jc] = F.m;              // one vertical joint
  for (let n = 0; n < 5; n++) { const x = (hash(v, n, mood.length) % 8), y = 1 + (hash(n, v, 7) % 7); if (x !== jc) a[y * 8 + x] = n % 2 ? F.l : F.d; }
  if (shade) for (let y = 1; y <= 2; y++) for (let x = 0; x < 8; x++) if (a[y * 8 + x] !== F.m) a[y * 8 + x] = mix(a[y * 8 + x], F.m, y === 1 ? 0.5 : 0.25);
  if (glow) for (let q = 0; q < 64; q++) a[q] = mix(a[q], "#ff8a1e", glow);
  return a;
}
const decoTile = (mood, kind, v) => { // a floor tile with a small decoration
  const a = floorTile(mood, v, false), F = FLOOR[mood];
  const set = (x, y, c) => px(a, x, y, c);
  if (kind === "bones") { const c = "#d8d2c0"; set(2, 3, c); set(3, 4, c); set(4, 5, c); set(5, 4, c); set(5, 6, c); set(3, 6, "#a8a290"); }
  else if (kind === "skull") { const c = "#d8d2c0"; [[2, 2], [3, 2], [4, 2], [2, 3], [3, 3], [4, 3], [3, 4]].forEach(([x, y]) => set(x, y, c)); set(2, 3, "#1b1417"); set(4, 3, "#1b1417"); }
  else if (kind === "straw") { const c = "#b79b4a"; [[1, 3], [2, 4], [3, 3], [4, 5], [5, 4], [6, 5], [2, 6], [5, 2]].forEach(([x, y]) => set(x, y, c)); }
  else if (kind === "claw") { const c = F.l; [[2, 2], [3, 3], [4, 4], [5, 5], [4, 2], [5, 3], [6, 4], [6, 2], [7, 3]].forEach(([x, y]) => set(x, y, mix(c, "#000000", 0.2))); }
  else if (kind === "crack") { const c = F.m; [[3, 2], [3, 3], [4, 4], [4, 5], [5, 6], [2, 4]].forEach(([x, y]) => set(x, y, c)); }
  else if (kind === "rubble") { [[2, 3], [3, 3], [3, 4], [5, 5], [6, 5], [5, 2]].forEach(([x, y], n) => set(x, y, n % 2 ? F.l : F.d)); }
  else if (kind === "puddle") { const c = mix(F.b, "#6aa6ff", 0.25); [[2, 4], [3, 4], [4, 4], [3, 5], [4, 5], [5, 5]].forEach(([x, y]) => set(x, y, c)); set(3, 4, mix(c, "#ffffff", 0.2)); }
  else if (kind === "moss") { const c = mix(F.b, "#5fae6a", 0.4); [[1, 2], [2, 2], [2, 3], [5, 5], [6, 5], [6, 6], [4, 3]].forEach(([x, y]) => set(x, y, c)); }
  else if (kind === "ash") { const c = "#2a2523"; [[2, 3], [3, 3], [3, 5], [5, 4], [6, 5], [4, 2]].forEach(([x, y]) => set(x, y, c)); }
  return a;
};
const padTile = (col, ring) => { // dark inlay with a colored rectangle: marks a plate / switch / gate threshold
  const a = new Array(64).fill("#1f232c"); const c = CH[col], dark = mix(c, "#000000", 0.55);
  for (let y = 1; y <= 6; y++) for (let x = 1; x <= 6; x++) a[y * 8 + x] = (x === 1 || x === 6 || y === 1 || y === 6) ? c : (ring ? dark : "#1f232c");
  return a;
};
const runeTile = (col) => { // small diamond glyph in a channel color, on a plain floor
  const a = floorTile("big", 1, false), c = CH[col], dk = mix(c, "#000000", 0.5);
  [[3, 1], [4, 1], [2, 2], [5, 2], [1, 3], [6, 3], [1, 4], [6, 4], [2, 5], [5, 5], [3, 6], [4, 6]].forEach(([x, y]) => px(a, x, y, c));
  [[3, 2], [4, 2], [2, 3], [5, 3], [2, 4], [5, 4], [3, 5], [4, 5]].forEach(([x, y]) => px(a, x, y, dk));
  [[3, 3], [4, 3], [3, 4], [4, 4]].forEach(([x, y]) => px(a, x, y, mix(c, "#ffffff", 0.35)));
  return a;
};

// ---------- wall (ground skin) tiles ----------
function wallTile(theme, v, deco) {
  const T = WALL[theme], a = new Array(64).fill(T.b);
  for (let x = 0; x < 8; x++) { a[x] = T.m; a[4 * 8 + x] = T.m; }          // two brick courses
  for (let y = 1; y < 4; y++) a[y * 8] = T.m;                                // joints, staggered
  for (let y = 5; y < 8; y++) a[y * 8 + 4] = T.m;
  for (let x = 1; x < 8; x++) { a[8 + x] = T.l; }                            // lit top of each brick
  for (let x = 0; x < 8; x++) if (x !== 4) a[5 * 8 + x] = T.l;
  for (let n = 0; n < 4; n++) { const x = hash(v, n, theme.length) % 8, y = hash(n, v, 3) % 8; if (a[y * 8 + x] === T.b) a[y * 8 + x] = mix(T.b, T.m, 0.35); }
  if (v === 1) { px(a, 3, 2, T.m); px(a, 3, 3, T.m); px(a, 4, 3, T.m); }       // a crack
  if (v === 2) { px(a, 6, 3, mix(T.b, "#5fae6a", 0.45)); px(a, 7, 3, mix(T.b, "#5fae6a", 0.45)); px(a, 6, 7, mix(T.b, "#5fae6a", 0.45)); }
  if (deco) deco(a, T);
  return a;
}
const torchFrames = theme => [0, 1].map(f => wallTile(theme, 0, (a, T) => {
  for (let y = 1; y < 7; y++) for (let x = 2; x < 6; x++) a[y * 8 + x] = mix(T.b, T.m, 0.6);           // dark niche
  px(a, 3, 6, "#6b4a2a"); px(a, 4, 6, "#6b4a2a"); px(a, 3, 5, "#6b4a2a"); px(a, 4, 5, "#6b4a2a");      // sconce
  const fl = f ? [[3, 3], [4, 3], [3, 4], [4, 4], [4, 2]] : [[3, 3], [4, 3], [3, 4], [4, 4], [3, 2]];
  fl.forEach(([x, y]) => px(a, x, y, "#ff9a1f")); px(a, 3, 4, "#ffe36a"); px(a, 4, 4, "#ffe36a");
}));
const bonesWall = theme => wallTile(theme, 1, (a, T) => { const c = "#d8d2c0"; [[2, 2], [3, 3], [4, 3], [5, 2], [3, 6], [4, 6]].forEach(([x, y]) => px(a, x, y, c)); });
const clawWall = theme => wallTile(theme, 0, (a, T) => { const c = mix(T.m, "#000000", 0.3); [[2, 1], [3, 2], [3, 3], [4, 4], [5, 5], [5, 1], [6, 2], [6, 3], [7, 4]].forEach(([x, y]) => px(a, x, y, c)); });
const runeWall = (theme, glow) => wallTile(theme, 0, (a, T) => { const c = mix("#6fb4ff", "#ffffff", glow); [[3, 1], [4, 1], [3, 2], [4, 3], [3, 4], [4, 4], [3, 5], [4, 6]].forEach(([x, y]) => px(a, x, y, c)); px(a, 2, 3, c); px(a, 5, 3, c); });
const goldWall = theme => wallTile(theme, 2, (a, T) => { [[2, 2], [5, 3], [3, 6], [6, 6]].forEach(([x, y]) => px(a, x, y, "#ffd54a")); });
const bannerWall = theme => wallTile(theme, 0, (a, T) => { for (let y = 1; y < 7; y++) for (let x = 2; x < 6; x++) a[y * 8 + x] = (y > 4 && (x === 2 || x === 5)) ? T.b : "#a62b2b"; px(a, 3, 3, "#f2c94c"); px(a, 4, 3, "#f2c94c"); });
const emberTile = frame => { // the brick stubs between the start-room flames
  const a = wallTile("den", 0, null); for (let q = 0; q < 64; q++) a[q] = mix(a[q], "#1a0d0d", 0.35);
  [[1, 2], [6, 6], [5, 2]].forEach(([x, y]) => px(a, x, y, frame ? "#ff7a2a" : "#c0451d")); return a;
};

// ---------- region map ----------
const inR = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const isWall = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return true; const g = R.board[y][x]; return !!g && g.startsWith("solid:"); };
function moodAt(x, y) {
  if (inR(x, y, 6, 11, 7, 12)) return "vault";
  if (inR(x, y, 9, 11, 10, 12)) return "gems";
  if (inR(x, y, 15, 4, 20, 6)) return "den";
  if (inR(x, y, 1, 14, 4, 16)) return "cell";
  if (inR(x, y, 6, 14, 22, 16)) return "lower";
  if (inR(x, y, 1, 1, 4, 6)) return "entry";
  if (y >= 8 || inR(x, y, 1, 7, 6, 7) && false) return "big";
  if (inR(x, y, 1, 10, 4, 12)) return "big";
  return "hall";
}
function themeFor(x, y) { // a wall takes the look of the room it faces (south, north, east, west)
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !isWall(nx, ny)) return MOOD_WALL[moodAt(nx, ny)]; }
  return "dark";
}

// ---------- build defs ----------
const bgDefs = {}, gnDefs = {};
const addBg = (id, name, art, frames, ms, hidden) => { const dd = { name, art }; if (frames) { dd.frames = frames; dd.frameMs = ms; } if (hidden) dd.hidden = true; bgDefs[id] = dd; return id; };
const addGn = (id, name, frames, ms, geometry, modifier) => { gnDefs[id] = { name, frames, frameMs: ms || 0, geometry: geometry || "solid", modifier: modifier || "none" }; return id; };

// floors: mood x variant x shade
const floorId = (mood, v, shade) => addBg(`mdf_${mood}_${v}${shade ? "s" : ""}`, `${mood} floor`, floorTile(mood, v, shade), null, 0, !(v === 0 && !shade));
const decoId = (mood, kind, v) => addBg(`mdd_${mood}_${kind}`, `${mood} ${kind}`, decoTile(mood, kind, v), null, 0, true);
// the start room's floor glows with the flames (two frames, same pace as the fire)
const glowId = (v, shade) => { const f0 = floorTile("entry", v, shade, 0.03), f1 = floorTile("entry", v, shade, 0.09); return addBg(`mdg_${v}${shade ? "s" : ""}`, "firelit floor", f0, [f0, f1], 300, true); };
for (const c of Object.keys(CH)) { addBg(`mdpad_${c}`, `${c} pad`, padTile(c, true), null, 0, true); addBg(`mdrune_${c}`, `${c} rune`, runeTile(c), null, 0, true); }

const wallId = (theme, v) => { const id = `mdw_${theme}_${v}`; if (!gnDefs[id]) addGn(id, `${theme} wall`, [wallTile(theme, v)]); return id; };
const torchId = theme => { const id = `mdtorch_${theme}`; if (!gnDefs[id]) addGn(id, "torch wall", torchFrames(theme), 220); return id; };
const decoWall = (kind, theme) => {
  const id = `mdwd_${kind}_${theme}`; if (gnDefs[id]) return id;
  if (kind === "bones") addGn(id, "bones wall", [bonesWall(theme)]);
  else if (kind === "claw") addGn(id, "claw wall", [clawWall(theme)]);
  else if (kind === "rune") addGn(id, "rune wall", [runeWall(theme, 0), runeWall(theme, 0.5), runeWall(theme, 1), runeWall(theme, 0.5)], 400);
  else if (kind === "gold") addGn(id, "gold wall", [goldWall(theme)]);
  else if (kind === "banner") addGn(id, "banner wall", [bannerWall(theme)]);
  return id;
};
const emberId = addGn("mdEmber", "ember brick", [emberTile(0), emberTile(1)], 300, "solid", "lethal");

// ---------- paint everything ----------
const skin = Array.from({ length: R.board.length }, () => new Array(R.board[0].length).fill(null));
const rot = Array.from({ length: R.board.length }, () => new Array(R.board[0].length).fill(0));
const back = Array.from({ length: R.board.length }, () => new Array(R.board[0].length).fill(null));
// special spots: torches, banners, den and vault wall decoration (all on wall cells)
const TORCH = ["14,3", "14,7", "16,3", "19,3", "8,13", "17,13", "1,13", "3,13", "5,10", "11,10", "21,2", "22,0", "13,0", "8,0", "2,17", "12,17", "19,17", "0,8", "23,10", "0,15", "7,7", "3,7"];
const BANNER = ["10,0", "6,0", "18,0"];
const CLAW = ["21,4", "21,5", "21,6", "15,3", "17,3", "20,3"], BONES = ["16,7", "18,7", "20,7", "21,7"];
const RUNE = ["6,10", "7,10", "8,11", "8,12", "6,13", "7,13"], GOLD = ["9,10", "10,10", "9,13", "10,13", "8,10", "11,13"];
const has = (list, x, y) => list.includes(x + "," + y);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const g = R.board[y][x];
  if (g && !g.startsWith("solid:") && R.groundSkinBoard[y][x]) { skin[y][x] = R.groundSkinBoard[y][x]; rot[y][x] = R.groundSkinRotationBoard[y][x] || 0; } // keep the flame skins
  if (g && g.startsWith("solid:")) {
    if (g === "solid:lethal") { skin[y][x] = emberId; continue; }
    const theme = themeFor(x, y), v = hash(x, y, 11) % 3;
    let id;
    if (has(TORCH, x, y) && themeFor(x, y) !== "dark") id = torchId(theme);
    else if (has(BANNER, x, y)) id = decoWall("banner", theme);
    else if (has(CLAW, x, y)) id = decoWall("claw", theme);
    else if (has(BONES, x, y)) id = decoWall("bones", theme);
    else if (has(RUNE, x, y)) id = decoWall("rune", "vault");
    else if (has(GOLD, x, y)) id = decoWall("gold", "gold");
    else id = wallId(theme, v);
    skin[y][x] = id;
  }
  // Paint under every cell (walls hide it; open floor and tile cells show it)
  const mood = moodAt(x, y), v = hash(x, y, 5) % 3, shade = isWall(x, y - 1);
  let id;
  if (mood === "entry" && (x === 2 || x === 3)) id = glowId(v, shade);
  else id = floorId(mood, v, shade);
  const r = rnd(x, y, 99);
  if (!isWall(x, y) && r < 0.14 && !shade) {
    const kinds = { den: ["bones", "straw", "claw", "skull", "straw"], hall: ["crack", "rubble", "puddle"], big: ["crack", "rubble", "puddle"], lower: ["moss", "puddle", "moss"], entry: ["ash"], cell: ["straw", "crack"], vault: [], gems: [] }[mood];
    if (kinds.length) { const kind = kinds[hash(x, y, 3) % kinds.length]; id = decoId(mood, kind, v); }
  }
  back[y][x] = id;
}
// channel pads under plates/switch/gates, and a rune on the floor where each pair is approached
const padAt = (x, y, c) => { back[y][x] = `mdpad_${c}`; };
const runeAt = (x, y, c) => { back[y][x] = `mdrune_${c}`; };
[[14, 4], [14, 5], [14, 6], [2, 13], [7, 12]].forEach(([x, y]) => padAt(x, y, "red"));
[[5, 11], [5, 12], [20, 8]].forEach(([x, y]) => padAt(x, y, "blue"));
[[11, 11], [11, 12], [2, 15]].forEach(([x, y]) => padAt(x, y, "orange"));
[[12, 13], [13, 13], [20, 12]].forEach(([x, y]) => padAt(x, y, "green"));
runeAt(13, 5, "red"); runeAt(2, 12, "red");
runeAt(4, 11, "blue"); runeAt(19, 8, "blue");
runeAt(12, 11, "orange"); runeAt(3, 15, "orange");
runeAt(12, 12, "green"); runeAt(13, 12, "green"); runeAt(19, 12, "green");

// ---------- assemble ----------
const Q = JSON.parse(JSON.stringify(P));
const room = Q.rooms[0];
room.backgroundBoard = back; room.groundSkinBoard = skin; room.groundSkinRotationBoard = rot;
Object.assign(Q.backgroundTileDefs, bgDefs);
Object.assign(Q.groundTileDefs, gnDefs);
["mdw_stone_0", "mdw_warm_0", "mdtorch_stone"].forEach(id => { if (gnDefs[id] && !Q.groundSlotIds.includes(id)) Q.groundSlotIds.push(id); });
room.name = "The Monster's Den";
if (LAIR) require("./den.lair.part.js")({ Q, R, hash, rnd, mix, px, floorTile, wallTile, torchFrames, bonesWall, goldWall, padTile, runeTile, CH, FLOOR, WALL, bgDefs, gnDefs });
fs.writeFileSync(out, JSON.stringify({ format: "toygamedesigner-project", version: 1, data: Q }));
console.log("wrote", out, "bg defs", Object.keys(bgDefs).length, "ground defs", Object.keys(gnDefs).length);
