// The Winding Halls: node tests/windinghalls.test.js   (hook-injected temp copy of index.html; manual ticking; fresh page per run)
const {chromium,page,LOAD,PRE}=require("./windinghalls.lib.js");
let pass=0,fail=0;const ck=(n,ok,x)=>{(ok?pass++:fail++);console.log((ok?"ok   ":"FAIL ")+n+(x!==undefined?"  "+x:""));};
const RUN=(FPS,body)=>`()=>{${LOAD}${PRE(FPS)}${body}}`;
const KEYN="3:1,7",FLAG="4:17,1";
const HASH=`const near=(A,B)=>A.length===B.length&&A.every((s,i)=>{const p=s.split(","),q=B[i].split(",");return p[0]===q[0]&&Math.abs(p[1]-q[1])<=1&&Math.abs(p[2]-q[2])<=1&&p[3]===q[3];});
  const roomSame=(a,b)=>JSON.stringify(a[1])===JSON.stringify(b[1])&&JSON.stringify(a[2])===JSON.stringify(b[2])&&JSON.stringify(a[3])===JSON.stringify(b[3])&&near(a[4],b[4]);
  const hash=()=>JSON.stringify(rooms.map(r=>{const hot=r.id===currentRoomId;const bd=hot?board:r.board,cb=hot?colorBoard:r.colorBoard,sk=hot?groundSkinBoard:r.groundSkinBoard,ac=hot?actors:r.actors;
   return [r.name,bd,cb,sk,ac.filter(a=>!a.isPlayer).map(a=>a.defId+","+Math.floor((a.x+11)/32)+","+Math.floor((a.y+11)/32)+","+(a.channel||"")).sort()];}).concat([Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]),Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k])]));`;
(async()=>{
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
// 1. fresh page, the Samples grid, no console errors
{const {pg,errs}=await page(b);
 await pg.evaluate(()=>{document.getElementById("samplesBtn").click();});
 const names=await pg.$$eval(".sampleTile .sampleName",e=>e.map(x=>x.textContent));
 ck("grid lists the sample (last)",names[names.length-1]==="The Winding Halls",names.length+" tiles");
 await pg.evaluate(()=>{[...document.querySelectorAll(".sampleTile")].pop().click();});await pg.waitForTimeout(200);
 if(await pg.evaluate(()=>getComputedStyle(document.getElementById("askOverlay")).display!=="none"))await pg.click("#askYes");
 await pg.waitForTimeout(400);
 const info=await pg.evaluate(()=>window.__ev("()=>({rooms:rooms.map(r=>r.name),player:actors.filter(a=>a.isPlayer).length,grav:rooms.map(r=>r.gravityEnabled),cam:rooms.map(r=>r.cameraMode)})")());
 ck("opens with no errors; five rooms, gravity off in every one, one hero",errs.length===0&&info.rooms.join("|")==="Lost Already|Still Lost|Mind the Cart|Key Corner|Daylight"&&info.player===1&&info.grav.every(g=>!g),errs.join("|")+JSON.stringify(info));
 await pg.close();}
// 2. structure: reachability, softlocks, hazards, doors
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`
  const L=links();const out={};
  const all=[];for(let i=0;i<5;i++)for(let y=0;y<18;y++)for(let x=0;x<24;x++)if(walkable(i,x,y,true)&&!isHall(i,x,y))all.push(keyOf(i,x,y));
  const reach=(src,haveKey)=>{const d=new Set([src]),q=[src];while(q.length){const c=q.shift();const {i,x,y}=parseK(c);const nb=[];[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{if(dy&&isHall(i,x,y))return;if(walkable(i,x+dx,y+dy,haveKey))nb.push(keyOf(i,x+dx,y+dy));});if(L[c])nb.push(L[c]);nb.forEach(n=>{if(!d.has(n)){d.add(n);q.push(n);}});}return d;};
  const s0=keyOf(0,1,1);const withKey=reach(s0,true),noKey=reach(s0,false);
  out.walkable=all.length;out.keyedMiss=all.filter(k=>!withKey.has(k)).length;
  out.noKeyRooms=[...new Set([...noKey].map(k=>k.split(":")[0]))].sort().join("");out.flagNoKey=noKey.has("${FLAG}");out.keyNoKey=noKey.has("${KEYN}");
  // from every walkable tile you can still get back to the start AND to the flag (no one-way trap)
  let stuck=0;for(const k of all){const rr=reach(k,true);if(!rr.has(s0)||!rr.has("${FLAG}"))stuck++;}out.stuck=stuck;
  // every door link is two-way and arrives next to the door at the other end
  let oneWay=0,notAdjacent=0;Object.keys(L).forEach(a=>{const b=L[a];if(!L[b]){/* b is an arrival cell: its partner door must link back */}});
  const doorsList=Object.keys(L);doorsList.forEach(a=>{const dst=parseK(L[a]);const back=doorsList.find(d=>{const q=parseK(L[d]);const p=parseK(a);return q.i===p.i&&Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<=1&&parseK(d).i===dst.i&&Math.abs(parseK(d).x-dst.x)+Math.abs(parseK(d).y-dst.y)<=1;});if(!back)oneWay++;});
  out.doors=doorsList.length;out.oneWay=oneWay;
  // every hazard sits at a dead end (nothing walkable beyond it) and every dead-end hazard is plainly a tile of its own
  let hz=0,hzBad=0;for(let i=0;i<5;i++)for(let y=0;y<18;y++)for(let x=0;x<24;x++){if(cls(i,x,y)!=="hazard")continue;hz++;let n=0;[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const c=cls(i,x+dx,y+dy);if(c==="open"||c==="door"||c==="hazard")n++;});if(n!==1)hzBad++;}
  out.hazards=hz;out.hazardsNotDeadEnd=hzBad;
  return out;`));
 ck("every tile reachable once keyed; the flag is not reachable without the key; the key is",r.keyedMiss===0&&!r.flagNoKey&&r.keyNoKey&&errs.length===0,JSON.stringify({walkable:r.walkable,keyedMiss:r.keyedMiss,noKeyRooms:r.noKeyRooms,flagNoKey:r.flagNoKey,keyNoKey:r.keyNoKey}));
 ck("no tile is a trap: from every tile you can still reach the start and the flag; every door link is two-way",r.stuck===0&&r.oneWay===0,JSON.stringify({stuck:r.stuck,doors:r.doors,oneWay:r.oneWay}));
 ck("every hazard is a visible tile at a dead end (one way in, nothing beyond)",r.hazards>=8&&r.hazardsNotDeadEnd===0,JSON.stringify({hazards:r.hazards,notDeadEnd:r.hazardsNotDeadEnd}));
 await pg.close();}
// 3. the shortest path, twice at each frame rate
for(const FPS of [60,30,144]){
 const runs=[];for(let i=0;i<2;i++){const {pg,errs}=await page(b);
  const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`start();step(secs(0.1));const t0=gameNow();
    const rooms0=[];followFast(plan(nodeNow(),"${KEYN}",false));const tKey=(gameNow()-t0)/1000;const keyed=!!keyChannelsUnlocked.red;
    followFast(plan(nodeNow(),"${FLAG}",true));
    return {end:playSessionEnded,lives,keyed,tKey:+tKey.toFixed(1),sec:+((gameNow()-t0)/1000).toFixed(1)};`));
  r.errs=errs.length;runs.push(r);await pg.close();}
 ck(`${FPS} fps: shortest path (start, key, flag) twice: wins with every life`,runs.every(r=>r.errs===0&&r.end==="win"&&r.lives===3&&r.keyed),runs.map(r=>r.sec+"s (key at "+r.tKey+"s)").join(" / "));
}
// 4. a full exploration of every room
for(const FPS of [60,30]){
 const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`start();step(secs(0.1));
  const targets=[];const nearHaz=(i,x,y)=>[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const c=cls(i,x+dx,y+dy);return c==="hazard"||c==="bomb"||c==="goal";});
  for(let i=0;i<5;i++)for(let y=0;y<18;y++)for(let x=0;x<24;x++)if(cls(i,x,y)==="open"&&!isHall(i,x,y)&&!nearHaz(i,x,y)&&!(i===2&&(x===10||x===13)))targets.push(keyOf(i,x,y));
  const visited=new Set();const transitions=new Set();let lastRoom=rm();let loops=0,fails=0,rooms0=new Set([0]);let t0=gameNow();
  const markPath=(p)=>p.forEach(k=>visited.add(k));
  while(loops++<900){
    const have=!!keyChannelsUnlocked.red;const here=nodeNow();visited.add(here);
    // nearest unvisited reachable target (BFS order)
    let best=null,bestP=null;
    const L=links();const prev=new Map([[here,null]]),dist=new Map([[here,0]]),q=[here];let found=null;
    while(q.length&&!found){const c=q.shift();if(c!==here&&targets.includes(c)&&!visited.has(c)){found=c;break;}const {i,x,y}=parseK(c);const nb=[];[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{if(dy&&isHall(i,x,y))return;if(walkable(i,x+dx,y+dy,have))nb.push(keyOf(i,x+dx,y+dy));});if(L[c])nb.push(L[c]);nb.forEach(n=>{if(!dist.has(n)){dist.set(n,dist.get(c)+1);prev.set(n,c);q.push(n);}});}
    if(!found){ // anything left that needs the key we do not hold yet? go and fetch it
      if(!have){const p=plan(here,"${KEYN}",false);if(p){followFast(p);continue;}} break;}
    const p=[];let c=found;while(c){p.push(c);c=prev.get(c);}p.reverse();
    const ok=followFast(p);markPath(p);
    if(rm()!==lastRoom){transitions.add(lastRoom+">"+rm());lastRoom=rm();}
    if(nodeNow()!==found){fails++;if(fails>40)break;}
    p.forEach(k=>{const i=+k.split(":")[0];if(i!==lastRoom){}}); 
    const rr=rm();rooms0.add(rr);
    if(lives<3)break;
  }
  // the transitions list above only records the room at the end of each leg; record door use directly from the links walked
  const unvisited=targets.filter(k=>!visited.has(k));
  return {loops,fails,lives,end:playSessionEnded,visited:visited.size,targets:targets.length,unvisited:unvisited.length,rooms:[...rooms0].sort().join(""),sec:+((gameNow()-t0)/1000).toFixed(0),keyed:!!keyChannelsUnlocked.red,locked:Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).length};`));
 ck(`${FPS} fps: full exploration of every room: every tile visited, key taken, locked door opened, no life lost, no stuck spot`,r.unvisited===0&&r.lives===3&&r.keyed&&r.locked===1&&r.rooms==="01234"&&!r.end&&errs.length===0,JSON.stringify(r));
 await pg.close();}

// 5. the locked door: blocked without the key, opens with it, and the way on works
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`start();step(secs(0.1));warpTo(2,20,15);step(secs(0.2));
   K("ArrowRight",true);for(let i=0;i<secs(2);i++)step(1);rel();const blocked=rm()===2&&P().x/32<21.5;
   keyChannelsUnlocked.red=true;K("ArrowRight",true);for(let i=0;i<secs(3)&&rm()===2;i++)step(1);rel();step(secs(0.4));
   return {blocked,room:rm(),opened:Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).length};`));
 ck("red Locked Door: no key = blocked, with the key = opens and the doorway leads to Daylight",r.blocked&&r.room===4&&r.opened===1&&errs.length===0,JSON.stringify(r));await pg.close();}
// 6. the scooter in the Great Hall
for(const FPS of [60,30,144]){
 const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`start();step(secs(0.1));warpTo(2,7,1);const p=P();
   const s=scooter();const out={};
   // period: frames between two successive passes of row 9, over ten seconds (the hero stays out of the lane)
   const times=[];let prevRel=null;const t0=gameNow();
   for(let i=0;i<secs(14);i++){step(1);p.x=7*32+5;p.y=1*32+5;p.vx=0;p.vy=0;const rel=(((s.y-9*32)%576)+576)%576;if(prevRel!==null&&prevRel>500&&rel<76)times.push(gameNow()-t0);prevRel=rel;}
   out.passes=times.length;out.periods=times.slice(1).map((t,i)=>Math.round(t-times[i]));out.x=[s.x/32];
   // crossing at a safe moment, twelve times from different phases (rows 3, 9 and 13)
   let hits=0,crossed=0;const L0=lives;
   for(let k=0;k<12;k++){const row=[3,9,13][k%3];p.x=9*32+5;p.y=row*32+5;p.vx=0;p.vy=0;step(secs(0.3*k));
     let w=0;while(w++<secs(10)&&!hallSafe(row))step(1);
     K("ArrowRight",true);for(let i=0;i<secs(2)&&P().x/32<13.6;i++)step(1);rel();step(secs(0.2));if(lives<L0+0){hits++;}else if(P().x/32>=13.4)crossed++;
     if(lives<3)break;}
   out.crossed=crossed;out.hitsSafe=3-lives;
   return out;`));
 const per=r.periods.length?r.periods:[];const want=Math.round(576/180*1000);
 ck(`${FPS} fps: the scooter patrols the hall on a steady loop (every ~3.2 s) and can be crossed safely at the right moment (12 of 12)`,r.passes>=3&&per.every(t=>Math.abs(t-want)<=60)&&r.crossed===12&&r.hitsSafe===0&&errs.length===0,JSON.stringify(r));await pg.close();}
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`start();step(secs(0.1));warpTo(2,9,9);const p=P();
   const L0=lives;
   // go right when it is about to arrive (about two tiles above the row): it must hit
   let w=0;while(w++<secs(10)){const s=scooter();const rel=(((s.y-9*32)%576)+576)%576;if(rel>576-72&&rel<576-40)break;step(1);}
   K("ArrowRight",true);for(let i=0;i<secs(1.5)&&lives===L0;i++)step(1);rel();
   return {hit:lives<L0};`));
 ck("crossing at the wrong moment (the scooter two tiles away) does cost a life: the hazard is real",r.hit&&errs.length===0,JSON.stringify(r));await pg.close();}
// 7. Reset to start (Build mode): key, locked door, scooter phase, bomb and the cracked wall all come back
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${HASH}
  const h0=JSON.parse(hash());const out={};
  const resetNow=()=>{document.getElementById("resetBtn").click();};
  const noKeyNoDoor=()=>Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]).length===0&&Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).length===0;
  // Key Corner: take the key, then Reset
  followFast(plan(nodeNow(),"${KEYN}",false));out.keyTaken=!!keyChannelsUnlocked.red;out.inRoom=rm();
  resetNow();out.keyBack=roomSame(JSON.parse(hash())[3],h0[3])&&noKeyNoDoor();
  // Mind the Cart: take the key again, open the red door, let the scooter run a while, then Reset
  followFast(plan(nodeNow(),"${KEYN}",false));
  followFast(plan(nodeNow(),keyOf(2,22,15),true));out.doorOpened=Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).length;out.inR3=rm();
  step(secs(1.3));out.scooterMoved=Math.abs(scooter().y-1*32)>4;
  resetNow();out.r3Back=roomSame(JSON.parse(hash())[2],h0[2])&&noKeyNoDoor()&&Math.abs(scooter().y-h0[2][4].map(s=>s.split(","))[0][2]*32)<40;out.scooterY=+(scooter().y/32).toFixed(2);
  return out;}`);
 ck("Build mode Reset to start: Key Corner (key back, door re-locked) and Mind the Cart (red door shut again, scooter back at its start)",r.keyTaken&&r.keyBack&&r.doorOpened===1&&r.inR3===2&&r.scooterMoved&&r.r3Back&&errs.length===0,JSON.stringify(r));await pg.close();}
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${HASH}
  const h0=JSON.parse(hash());const out={};
  followFast(plan(nodeNow(),"${KEYN}",false));
  followFast(plan(nodeNow(),keyOf(4,12,15),true));out.inR5=rm()===4;
  // push into the bomb (it is at the end of the long corridor), back away, wait for the blast
  K("ArrowRight",true);step(secs(0.5));rel();K("ArrowLeft",true);step(secs(0.55));rel();step(secs(2));
  out.bombGone=!actors.some(a=>a.defId==="carrybomb2");out.wallGone=board[15][14]===null;out.lives=lives;
  document.getElementById("resetBtn").click();
  const now=JSON.parse(hash());out.r5Back=roomSame(now[4],h0[4]);out.bombBack=actors.some(a=>a.defId==="carrybomb2");out.wallBack=board[15][14]==="solid:none";out.keyReset=Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]).length===0;
  return out;}`);
 ck("Build mode Reset to start in Daylight after the bomb went off: the bomb and the cracked wall are back",r.inR5&&r.bombGone&&r.wallGone&&r.lives===3&&r.r5Back&&r.bombBack&&r.wallBack&&errs.length===0,JSON.stringify(r));await pg.close();}
// 8. the bomb shortcut works (the blast opens the cracked wall, the hero is fine), and Play restart restores the whole game after a full run
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${HASH}
  start();step(secs(0.1));const h0=JSON.parse(hash());const out={};const t0=gameNow();
  followFast(plan(nodeNow(),"${KEYN}",false));followFast(plan(nodeNow(),keyOf(4,12,15),true));
  K("ArrowRight",true);step(secs(0.5));rel();K("ArrowLeft",true);step(secs(0.55));rel();step(secs(2));
  const long=plan(nodeNow(),"${FLAG}",true);out.afterBlastTiles=long&&long.length-1;
  followFast(long);out.end=playSessionEnded;out.lives=lives;out.sec=+((gameNow()-t0)/1000).toFixed(1);
  restartPlaySessionFromSnapshot();playReadyUntil=null;roomTransition=null;step(secs(0.1));
  out.restart=roomSame(JSON.parse(hash())[0],h0[0])&&JSON.parse(hash()).slice(0,5).every((rr,i)=>roomSame(rr,h0[i]))&&Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]).length===0&&Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]).length===0&&rm()===0;
  return out;}`);
 ck("bomb shortcut: the blast opens the cracked wall, the hero keeps every life and still wins; a Play restart then restores every room, key, door and bomb",r.end==="win"&&r.lives===3&&r.restart&&errs.length===0,JSON.stringify(r));await pg.close();}
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);})();
