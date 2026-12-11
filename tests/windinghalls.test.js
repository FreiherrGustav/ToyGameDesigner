// The Winding Halls (four rooms, hidden doors, Paint in front): node tests/windinghalls.test.js   (hook-injected temp copy of index.html; manual ticking; fresh page per run)
const {chromium,page,LOAD,PRE}=require("./windinghalls.lib.js");
let pass=0,fail=0;const ck=(n,ok,x)=>{(ok?pass++:fail++);console.log((ok?"ok   ":"FAIL ")+n+(x!==undefined?"  "+x:""));};
const RUN=(FPS,body)=>`()=>{${LOAD}${PRE(FPS)}${body}}`;
// a tile-graph BFS over every room (doors are links), optionally with some cells treated as walls
const GRAPH=`const reach=(src,haveKey,block)=>{const L=links();const seen=new Set([src]),q=[src];while(q.length){const c=q.shift();const {i,x,y}=parseK(c);const nb=[];
   [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const k=keyOf(i,x+dx,y+dy);if(block&&block.has(k))return;if(walkable(i,x+dx,y+dy,haveKey))nb.push(k);});if(L[c])nb.push(L[c]);
   nb.forEach(n=>{if(!seen.has(n)){seen.add(n);q.push(n);}});}return seen;};
  const frontOf=i=>rooms[i].frontPaint||{};`;
(async()=>{
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
// 1. fresh page, the Samples grid, no console errors
{const {pg,errs}=await page(b);
 await pg.evaluate(()=>{document.getElementById("samplesBtn").click();});
 const names=await pg.$$eval(".sampleTile .sampleName",e=>e.map(x=>x.textContent));
 ck("the Samples grid lists The Winding Halls",names.includes("The Winding Halls"),names.length+" tiles");
 await pg.evaluate(()=>{[...document.querySelectorAll(".sampleTile")].find(t=>t.textContent.includes("The Winding Halls")).click();});await pg.waitForTimeout(200);
 if(await pg.evaluate(()=>getComputedStyle(document.getElementById("askOverlay")).display!=="none"))await pg.click("#askYes");
 await pg.waitForTimeout(400);
 const info=await pg.evaluate(()=>window.__ev("()=>({rooms:rooms.map(r=>r.name),player:rooms.reduce((n,r)=>n+(r.id===currentRoomId?actors:r.actors).filter(a=>a.isPlayer).length,0),grav:rooms.map(r=>r.gravityEnabled),cam:rooms.map(r=>r.cameraMode)})")());
 ck("opens with no errors; four rooms (fixed, follow, fixed, follow), gravity off in every one, one hero",errs.length===0&&info.rooms.join("|")==="Lost Already|Still Lost|Hide and Seek|Daylight"&&info.player===1&&info.grav.every(g=>!g)&&info.cam.join()==="fixed,follow,fixed,follow",JSON.stringify(info)+" "+errs.join(";"));
 await pg.close();}
// 2. structure: reachability, softlocks, hazards, doors, the hidden things
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`${GRAPH}
  const out={};const all=[];for(let i=0;i<4;i++)for(let y=0;y<18;y++)for(let x=0;x<WID(i);x++)if(walkable(i,x,y,true))all.push(keyOf(i,x,y));
  const s0=keyOf(0,1,1);const withKey=reach(s0,true),noKey=reach(s0,false);
  out.walkable=all.length;out.keyedMiss=all.filter(k=>!withKey.has(k)).length;out.flagNoKey=noKey.has(FLAG);out.keyNoKey=noKey.has(KEYN);out.flagRoom=FLAG.split(":")[0];out.keyRoom=KEYN.split(":")[0];
  out.noKeyRooms=[...new Set([...noKey].map(k=>k.split(":")[0]))].sort().join("");
  let stuck=0;for(const k of all){const rr=reach(k,true);if(!rr.has(s0)||!rr.has(FLAG))stuck++;}out.stuck=stuck;
  // doors: every link two-way (the Daylight back door pair is two-way), every Door tile and the Locked Door carries a cover (Paint in front) and no ground skin
  const L=links();const ks=Object.keys(L);let oneWay=0;ks.forEach(a=>{const dst=parseK(L[a]),p=parseK(a);const back=ks.find(d=>{const q=parseK(L[d]);const e=parseK(d);return q.i===p.i&&Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<=2&&e.i===dst.i&&Math.abs(e.x-dst.x)+Math.abs(e.y-dst.y)<=2;});if(!back)oneWay++;});
  out.doorLinks=ks.length;out.oneWay=oneWay;
  let doorTiles=0,doorsCovered=0;for(let i=0;i<4;i++)for(let y=0;y<18;y++)for(let x=0;x<WID(i);x++){const g=bd(i)[y][x];if(g&&(g.startsWith("door")||g.startsWith("lockeddoor"))){doorTiles++;if(frontOf(i)[x+","+y]&&!rooms[i].groundSkinBoard[y][x])doorsCovered++;}}
  out.doorTiles=doorTiles;out.doorsCovered=doorsCovered;
  // hidden traps: a lethal tile with a cover; each is avoidable (nothing needed lies beyond it: every walkable tile is reached with every hazard blocked, which walkable() already does)
  let hid=0,vis=0;for(let i=0;i<4;i++)for(let y=0;y<18;y++)for(let x=0;x<WID(i);x++){if(cls(i,x,y)!=="hazard")continue;if(frontOf(i)[x+","+y])hid++;else vis++;}
  out.hiddenTraps=hid;out.visibleTraps=vis;
  // hidden passages: covered cells that are open ground. Room 4's is a bridge (the flag side cannot be reached without it); room 2's is a shortcut
  const passages=[];for(let i=0;i<4;i++)Object.keys(frontOf(i)).forEach(k=>{const [x,y]=k.split(",").map(Number);if(cls(i,x,y)==="open"&&i!==2)passages.push(keyOf(i,x,y));});
  out.passages=passages;
  out.bridge=passages.map(k=>({k,flagLost:!reach(s0,true,new Set([k])).has(FLAG),keyLost:!reach(s0,true,new Set([k])).has(KEYN),allLost:all.filter(a=>!reach(s0,true,new Set([k])).has(a)).length}));
  // room 3: the path is almost all veil
  let open3=0,veil3=0;for(let y=1;y<17;y++)for(let x=1;x<22;x++){if(cls(2,x,y)==="open"||cls(2,x,y)==="hazard"){open3++;if(frontOf(2)[x+","+y])veil3++;}}out.open3=open3;out.veil3=veil3;
  out.cams=rooms.map(r=>r.cameraMode);
  return out;`));
 const p2=r.bridge.filter(x=>x.k.startsWith("1:")),p4=r.bridge.filter(x=>x.k.startsWith("3:"));
 ck("every tile reachable once keyed; the flag (room "+(+r.flagRoom+1)+") is not reachable without the key; the key (room "+(+r.keyRoom+1)+") is",r.keyedMiss===0&&!r.flagNoKey&&r.keyNoKey&&r.flagRoom==="3"&&r.keyRoom==="1"&&r.noKeyRooms==="0123"&&errs.length===0,JSON.stringify({walkable:r.walkable,keyedMiss:r.keyedMiss,noKeyRooms:r.noKeyRooms}));
 ck("from every tile you can still reach the start and the flag; every door link is two-way",r.stuck===0&&r.oneWay===0,JSON.stringify({stuck:r.stuck,links:r.doorLinks,oneWay:r.oneWay}));
 ck("every Door and Locked Door is covered by Paint in front and has no skin, except the four that are deliberately visible (Daylight's back door and its blue Locked Door, the red Locked Door, Still Lost's door to the pocket)",r.doorTiles===13&&r.doorsCovered===9,r.doorsCovered+"/"+r.doorTiles);
 ck("hidden traps exist (at least 8, in the wide rooms and Hide and Seek); a few visible ones remain",r.hiddenTraps>=8&&r.visibleTraps>=3,JSON.stringify({hidden:r.hiddenTraps,visible:r.visibleTraps}));
 ck("a completely hidden passage in Daylight is required (the flag is lost without it); Still Lost's hidden passage is only a shortcut (nothing is lost)",p4.length===1&&p2.length===2&&p2.every(q=>!q.flagLost&&!q.keyLost&&q.allLost<=3),JSON.stringify(r.bridge));
 ck("Hide and Seek: nearly the whole path is veiled (at least 90% of its open tiles)",r.veil3/r.open3>=0.9,r.veil3+"/"+r.open3);
 await pg.close();}
// 3. the shortest path, twice at each frame rate (through the hidden doors, the hidden passage, the key and the locked door)
for(const FPS of [60,30,144]){
 const runs=[];for(let i=0;i<2;i++){const {pg,errs}=await page(b);
  const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`start();step(secs(0.1));const t0=gameNow();
    const p1=plan(nodeNow(),KEYN,false);followFast(p1);const tKey=(gameNow()-t0)/1000;const keyed=!!keyChannelsUnlocked.red;
    const p2=plan(nodeNow(),FLAG,true);followFast(p2);
    return {end:playSessionEnded,lives,keyed,tKey:+tKey.toFixed(1),sec:+((gameNow()-t0)/1000).toFixed(1),tiles:p1.length+p2.length};`));
  r.errs=errs.length;runs.push(r);await pg.close();}
 ck(`${FPS} fps: shortest path (start, key, flag) twice: wins with every life`,runs.every(r=>r.errs===0&&r.end==="win"&&r.lives===3&&r.keyed),runs.map(r=>r.sec+"s, "+r.tiles+" tiles (key at "+r.tKey+"s)").join(" / "));
}
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);})();
