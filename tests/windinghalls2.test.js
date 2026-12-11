// The Winding Halls, part 2: the covers (Paint in front) behave, the locked door, Reset, restart, a full exploration
const {chromium,page,LOAD,PRE}=require("./windinghalls.lib.js");
let pass=0,fail=0;const ck=(n,ok,x)=>{(ok?pass++:fail++);console.log((ok?"ok   ":"FAIL ")+n+(x!==undefined?"  "+x:""));};
const RUN=(FPS,body)=>`()=>{${LOAD}${PRE(FPS)}${body}}`;
// patch of the game canvas for one tile (in cell coordinates), as a flat array
const PATCH=`const patch=(cx,cy)=>{const c=document.getElementById("gameCanvas");const d=c.getContext("2d").getImageData(cx*32-(appMode==="build"?editorPanCol*32:Math.round(viewCameraX())),cy*32,32,32).data;return Array.from(d);};
  const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n;};
  const draw=()=>{renderGame();};`;
const HASH=`const near=(A,B)=>A.length===B.length&&A.every((s,i)=>{const p=s.split(","),q=B[i].split(",");return p[0]===q[0]&&Math.abs(p[1]-q[1])<=1&&Math.abs(p[2]-q[2])<=1&&p[3]===q[3];});
  const hash=()=>JSON.stringify(rooms.map(r=>{const hot=r.id===currentRoomId;const bd=hot?board:r.board,cb=hot?colorBoard:r.colorBoard,sk=hot?groundSkinBoard:r.groundSkinBoard,ac=hot?actors:r.actors;
   return [r.name,bd,cb,sk,ac.filter(a=>!a.isPlayer).map(a=>a.defId+","+Math.floor((a.x+11)/32)+","+Math.floor((a.y+11)/32)+","+(a.channel||"")).sort(),r.frontPaint||{}];}).concat([Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]).join(),Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).join()]));
  const roomSame=(a,b)=>JSON.stringify(a[1])===JSON.stringify(b[1])&&JSON.stringify(a[2])===JSON.stringify(b[2])&&JSON.stringify(a[3])===JSON.stringify(b[3])&&near(a[4],b[4])&&JSON.stringify(a[5])===JSON.stringify(b[5]);`;
(async()=>{
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
// A. covers: a door hides until touched, then lifts and comes back; a hidden passage hides the hero; the veil shows the hero in dots; a hidden trap is revealed when it hurts
{const {pg,errs}=await page(b,{width:1366,height:768});
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`${PATCH}start();step(secs(0.1));const out={};
   // Lost Already: the east door at (23,3). From a distance it looks exactly like the wall around it.
   draw();const doorCell=patch(23,3),wallCell=patch(23,5);out.doorLooksLikeWall=diff(doorCell,wallCell);
   // touch it from one step away (the box is 22px; stand 2px from the door's edge, not overlapping)
   const p=P();p.x=23*32-p.w-2;p.y=3*32+5;p.vx=0;p.vy=0;step(1);draw();out.revealedFlag=Object.keys(frontRevealAt).length;const lifted=patch(23,3);out.liftedDiffers=diff(lifted,wallCell);
   p.x=2*32;p.y=15*32+5;step(secs(0.9));draw();out.coveredAgain=diff(patch(23,3),wallCell);
   return out;`));
 ck("a hidden door looks exactly like wall; touching it lifts the cover; a moment later it is covered again",r.doorLooksLikeWall<=10&&r.revealedFlag===1&&r.liftedDiffers>80&&r.coveredAgain<=10,JSON.stringify(r));
 const r2=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`${PATCH}start();step(secs(0.1));const out={};
   // Daylight: stand the hero in the hidden passage cell (a covered open cell): it must not be visible there
   const fr=rooms[3].frontPaint,cell=Object.keys(fr).map(k=>k.split(",").map(Number)).find(([x,y])=>cls(3,x,y)==="open");
   warpTo(3,cell[0],cell[1]);step(2);draw();const withHero=patch(cell[0],cell[1]);
   const p=P();p.vortexHidden=true;draw();const without=patch(cell[0],cell[1]);p.vortexHidden=false;
   out.cell=cell;out.heroHiddenDiff=diff(withHero,without);
   // Hide and Seek: the same in a veil cell shows the hero through the pinholes (some, not all of it)
   warpTo(2,1,15);step(2);draw();const v1=patch(1,15);const q=P();q.x=20*32;q.y=2*32;step(2);draw();const v0=patch(1,15);out.veilDots=diff(v1,v0);
   return out;`));
 ck("a hero standing in a hidden passage cannot be seen; in the pinhole veil the hero shows through as dots (some pixels, not most)",r2.heroHiddenDiff<=10&&r2.veilDots>=6&&r2.veilDots<420,JSON.stringify(r2));
 const r3=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`${PATCH}start();step(secs(0.1));const out={};
   // a hidden trap in Still Lost: from a distance, a few holes hint at it; stepping on it hurts and lifts its cover
   const fr=rooms[1].frontPaint,tr=Object.keys(fr).map(k=>k.split(",").map(Number)).find(([x,y])=>cls(1,x,y)==="hazard");
   warpTo(1,tr[0],tr[1]);const p=P();p.x=1*32;p.y=1*32;step(2);
   cameraX=Math.max(0,Math.min(tr[0]*32-300,72*32-768));draw();
   const trapCell=patch(tr[0],tr[1]);out.tr=tr;
   // compare with a neighbouring ordinary floor cell on the same row (an open neighbour)
   const nb=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>[tr[0]+dx,tr[1]+dy]).find(([x,y])=>cls(1,x,y)==="open");
   out.hintVisible=diff(trapCell,patch(nb[0],nb[1]));
   const L0=lives;warpTo(1,nb[0],nb[1]);step(1);const q=P();q.x=tr[0]*32+5;q.y=tr[1]*32+5;q.vx=0;q.vy=0;step(2);draw();out.hurt=lives<L0||hazardCooldownOf(q)>0;out.revealed=Object.keys(frontRevealAt).some(k=>k.endsWith(":"+tr[0]+","+tr[1]));
   return out;function hazardCooldownOf(a){return a.hazardCooldown||0;}`));
 ck("a hidden trap looks different from open floor (holes hint at it); stepping on it hurts and lifts its cover",r3.hintVisible>=6&&r3.hurt&&r3.revealed&&errs.length===0,JSON.stringify(r3)+errs.join(";"));
 await pg.close();}
// B. the red Locked Door (Daylight, final southward stretch): blocked without the key, opens with it; visible (not covered)
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`start();step(secs(0.1));warpTo(3,25,3);step(secs(0.2));
   K("ArrowDown",true);for(let i=0;i<secs(2);i++)step(1);rel();const blocked=rm()===3&&P().y/32<4.2;
   keyChannelsUnlocked.red=true;K("ArrowDown",true);for(let i=0;i<secs(2);i++)step(1);rel();step(secs(0.4));
   const open=Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).length;
   return {blocked,passed:P().y/32>4.6,opened:open,covered:!!(rooms[3].frontPaint||{})["25,4"]};`));
 ck("red Locked Door in Daylight: no key = blocked, with the key = opens and you walk on toward the flag; it is visible",r.blocked&&r.passed&&r.opened===1&&!r.covered&&errs.length===0,JSON.stringify(r));await pg.close();}
// C. Reset to start (Build) and Play restart: key, locked door, covers
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${HASH}
  const h0=JSON.parse(hash());const out={};
  followFast(plan(nodeNow(),KEYN,false));out.keyTaken=!!keyChannelsUnlocked.red;out.inRoom=rm();
  document.getElementById("resetBtn").click();
  out.keyBack=roomSame(JSON.parse(hash())[1],h0[1])&&Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]).length===0;
  out.frontKept=JSON.stringify(rooms.map(r=>r.frontPaint||{}))===JSON.stringify(h0.slice(0,4).map(x=>x[5]));
  return out;}`);
 ck("Build mode Reset to start in Still Lost brings the key back; the covers are untouched",r.keyTaken&&r.inRoom===1&&r.keyBack&&r.frontKept&&errs.length===0,JSON.stringify(r));await pg.close();}
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${HASH}
  start();step(secs(0.1));const h0=JSON.parse(hash());const out={};
  followFast(plan(nodeNow(),KEYN,false));followFast(plan(nodeNow(),FLAG,true));out.end=playSessionEnded;
  restartPlaySessionFromSnapshot();playReadyUntil=null;roomTransition=null;step(secs(0.1));
  const now=JSON.parse(hash());out.restart=[0,1,2,3].every(i=>roomSame(now[i],h0[i]))&&now[4]===""&&now[5]==="";out.room=rm();
  return out;}`);
 ck("after a whole run a Play restart restores every room, the key, the locked door and every cover",r.end==="win"&&r.restart&&r.room===0&&errs.length===0,JSON.stringify(r));await pg.close();}
// D. a full exploration of every open tile (no hazard neighbours): no life lost, no stuck spot
for(const FPS of [60]){
 const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`start();step(secs(0.1));
  const targets=new Set();const nearHaz=(i,x,y)=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const c=cls(i,x+dx,y+dy);return c==="hazard"||c==="goal";});
  for(let i=0;i<4;i++)for(let y=0;y<18;y++)for(let x=0;x<WID(i);x++)if(cls(i,x,y)==="open"&&!nearHaz(i,x,y))targets.add(keyOf(i,x,y));
  const visited=new Set();let loops=0,fails=0;const t0=gameNow();const roomsSeen=new Set([0]);
  while(loops++<4000&&lives===3){
    const have=!!keyChannelsUnlocked.red;const here=nodeNow();visited.add(here);
    const L=links();const prev=new Map([[here,null]]),q=[here];let found=null;
    while(q.length&&!found){const c=q.shift();if(c!==here&&targets.has(c)&&!visited.has(c)){found=c;break;}const {i,x,y}=parseK(c);const nb=[];[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{if(walkable(i,x+dx,y+dy,have))nb.push(keyOf(i,x+dx,y+dy));});if(L[c])nb.push(L[c]);nb.forEach(n=>{if(!prev.has(n)){prev.set(n,c);q.push(n);}});}
    if(!found){if(!have){const p=plan(here,KEYN,false);if(p){followFast(p);continue;}}break;}
    const p=[];let c=found;while(c){p.push(c);c=prev.get(c);}p.reverse();
    followFast(p);p.forEach(k=>visited.add(k));roomsSeen.add(rm());
    if(nodeNow()!==found){fails++;if(fails>60)break;}
  }
  const unvisited=[...targets].filter(k=>!visited.has(k));
  return {loops,fails,lives,end:playSessionEnded,visited:visited.size,targets:targets.size,unvisited:unvisited.length,sample:unvisited.slice(0,5),rooms:[...roomsSeen].sort().join(""),sec:+((gameNow()-t0)/1000).toFixed(0),here:nodeNow(),p01:(plan(nodeNow(),"0:3,1",true)||[]).length,p01n:(plan(nodeNow(),"0:3,1",false)||[]).length,haveNow:!!keyChannelsUnlocked.red,blueNow:!!keyChannelsUnlocked.blue,keyed:!!keyChannelsUnlocked.red,locked:Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).length};`));
 ck(`${FPS} fps: full exploration: every open tile visited, key taken, locked door opened, no life lost, no stuck spot`,r.unvisited===0&&r.lives===3&&r.keyed&&r.locked===2&&r.rooms==="0123"&&errs.length===0,JSON.stringify(r)+errs.join(";"));
 await pg.close();}
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);})();
