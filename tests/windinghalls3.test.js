// The Winding Halls, part 3: the layout edits (exits, false exits, hidden passage, decoys, the back door in Daylight)
const {chromium,page,LOAD,PRE}=require("./windinghalls.lib.js");
let pass=0,fail=0;const ck=(n,ok,x)=>{(ok?pass++:fail++);console.log((ok?"ok   ":"FAIL ")+n+(x!==undefined?"  "+x:""));};
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const {pg,errs}=await page(b,{width:1366,height:768});
const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}
 const id=i=>rooms[i].id,k=(i,x,y)=>id(i)+":"+x+","+y,tile=(i,x,y)=>rooms[i].board[y][x]||"",isDoor=(i,x,y)=>tile(i,x,y).startsWith("door"),isLocked=(i,x,y)=>tile(i,x,y).startsWith("lockeddoor");
 const fr=(i,x,y)=>!!(rooms[i].frontPaint||{})[x+","+y],bg=(i,x,y)=>rooms[i].backgroundBoard[y][x]||"";
 const out={};
 out.r1={exit:isDoor(0,11,17)&&!!doorLinks[k(0,11,17)],link:JSON.stringify(doorLinks[k(0,11,17)]),open:!tile(0,11,16),hidden:fr(0,11,17),fake:isDoor(0,23,3)&&!doorLinks[k(0,23,3)]&&fr(0,23,3)};
 out.r2={passage:!tile(1,1,2)&&fr(1,1,2),back:JSON.stringify(doorLinks[k(1,0,3)])};
 out.r3={exit:isDoor(2,10,8)&&fr(2,10,8),link:JSON.stringify(doorLinks[k(2,10,8)]),east:!tile(2,11,8),westWall:!!tile(2,9,8),fakeE:isDoor(2,23,3)&&!doorLinks[k(2,23,3)],fakeB:isDoor(2,15,17)&&!doorLinks[k(2,15,17)]&&!tile(2,15,16),noLocked:!Object.keys(rooms[2].board).length||!rooms[2].board.some(r=>r.some(c=>c&&c.startsWith("lockeddoor")))};
 let decoys=0,lanes=0;for(let y=1;y<17;y++)for(let x=1;x<22;x++){const c=tile(2,x,y);if(c==="solid:indestructible"&&fr(2,x,y)&&bg(2,x,y).startsWith("whVeil"))decoys++;if(!c&&fr(2,x,y)&&bg(2,x,y).startsWith("whCover"))lanes++;}
 out.r3.decoys=decoys;out.r3.lanes=lanes;
 out.r3.cells={wall67:[tile(2,6,7),bg(2,6,7),fr(2,6,7)],a:[tile(2,1,6),bg(2,1,6)],b:[tile(2,3,10),bg(2,3,10)],traps:[...Array(24).keys()].flatMap(x=>[...Array(18).keys()].map(y=>[x,y])).filter(([x,y])=>(tile(2,x,y)||"").startsWith("none:lethal")).map(([x,y])=>bg(2,x,y)&&bg(2,x,y).slice(0,6)+"|"+fr(2,x,y))};
 const act=(i,def)=>rooms[i].actors.filter(a=>a.defId===def).map(a=>({x:Math.floor((a.x+11)/32),y:Math.floor((a.y+11)/32),ch:a.channel}));
 out.keys=[act(1,"colKey"),act(3,"colKey")];
 out.r4={red:[...Array(18).keys()].flatMap(y=>[...Array(72).keys()].filter(x=>isLocked(3,x,y)).map(x=>x+","+y+":"+rooms[3].colorBoard[y][x]+":"+fr(3,x,y))),back:JSON.stringify(doorLinks[k(3,23,0)]),backDoorVisible:isDoor(3,23,0)&&!fr(3,23,0),r2door:isDoor(1,33,13)&&!fr(1,33,13),r2link:JSON.stringify(doorLinks[k(1,33,13)])};
 return out;}`);
console.log(JSON.stringify(r,null,1));
ck("room 1: the real exit is a hidden door in the middle of the bottom wall, leading to Still Lost; the old east door is a hidden false exit",r.r1.exit&&r.r1.open&&r.r1.hidden&&r.r1.fake&&/"toX":1,"toY":3/.test(r.r1.link));
ck("room 2: a hidden (covered, open) passage right north of the arrival cell",r.r2.passage);
ck("room 3: the exit door is at column 11, row 10 from the bottom (1-based), hidden, entered from the open tile to its east; the west side is wall",r.r3.exit&&r.r3.east&&r.r3.westWall&&/"toX":1,"toY":3/.test(r.r3.link));
ck("room 3: the old east door and a new bottom door are false exits (no link); no Locked Door is left in the room",r.r3.fakeE&&r.r3.fakeB&&r.r3.noLocked);
ck("room 3: (7th col, 8th row) is a solid peek-through wall, (2nd col, 7th row) and (4th col, 11th row) are wall-looking and walkable, every trap wears the peek-through picture",(()=>{const c=r.r3.cells;return c.wall67[0]==="solid:indestructible"&&c.wall67[1].startsWith("whVeil")&&c.wall67[2]&&!c.a[0]&&c.a[1].startsWith("whCover")&&!c.b[0]&&c.b[1].startsWith("whCover")&&c.traps.length===3&&c.traps.every(t=>t.startsWith("whVeil"));})(),JSON.stringify(r.r3.cells));
ck("room 3: some wall squares wear the peek-through picture, a few path squares are solid-looking",r.r3.decoys>=10&&r.r3.lanes>=5,JSON.stringify({decoys:r.r3.decoys,lanes:r.r3.lanes}));
ck("room 4: red Locked Door in the final southward stretch, blue Locked Door in front of a visible door; the door goes to Still Lost column 33",r.r4.red.length===2&&r.r4.red.every(s=>s.endsWith(":false"))&&r.r4.backDoorVisible&&r.r4.r2door&&/"toX":23,"toY":1/.test(r.r4.r2link)&&/"toX":33,"toY":15/.test(r.r4.back),JSON.stringify(r.r4));
ck("keys: the red key is in Still Lost, a blue key sits at the start of Daylight",r.keys[0].length===1&&r.keys[0][0].ch==="red"&&r.keys[1].length===1&&r.keys[1][0].ch==="blue"&&r.keys[1][0].y===5&&r.keys[1][0].x===1,JSON.stringify(r.keys));
ck("no page errors",errs.length===0,errs.join(";"));
console.log(pass+" passed, "+fail+" failed");await b.close();process.exit(fail?1:0);})();
