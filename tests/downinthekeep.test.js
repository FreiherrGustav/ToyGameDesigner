// Down in the Keep: node tests/downinthekeep.test.js   (hook-injected temp copy of index.html; manual ticking; fresh page per run)
const {chromium,page,LOAD,PRE,SOLVE}=require("./downinthekeep.lib.js");
let pass=0,fail=0;const ck=(n,ok,x)=>{(ok?pass++:fail++);console.log((ok?"ok   ":"FAIL ")+n+(x!==undefined?"  "+x:""));};
const RUN=(FPS,body)=>`()=>{${LOAD}${PRE(FPS)}${SOLVE(FPS)}${body}}`;
// reach a given room by the intended solutions, quickly, to test things from there
const TO2=`start();step(secs(0.1));const r1=solve1();step(secs(0.6));`;
const TO3_TRAP=`${"start();step(secs(0.1));solve1();step(secs(0.6));solve2trap();step(secs(1));"}`;
const HASH=`const near=(A,B)=>A.length===B.length&&A.every((s,i)=>{const p=s.split(","),q=B[i].split(",");return p[0]===q[0]&&Math.abs(p[1]-q[1])<=1&&Math.abs(p[2]-q[2])<=1&&p[3]===q[3]&&p[4]===q[4];});
  const roomSame=(a,b)=>JSON.stringify(a[1])===JSON.stringify(b[1])&&JSON.stringify(a[2])===JSON.stringify(b[2])&&near(a[3],b[3]);const hash=()=>JSON.stringify(rooms.map(r=>{const hot=r.id===currentRoomId;const bd=hot?board:r.board,cb=hot?colorBoard:r.colorBoard,ac=hot?actors:r.actors;
  return [r.name,bd.map(row=>row.map(k=>k&&k.startsWith("bomb2")?null:k)),cb,ac.filter(a=>!a.isPlayer).map(a=>(a.defId==="carrybomb2"?"bomb":a.defId)+","+Math.floor((a.x+11)/32)+","+Math.floor((a.y+11)/32)+","+(a.channel||"")+","+(a.destroyed?1:0)).sort().concat(bd.flatMap((row,y)=>row.map((k,x)=>k&&k.startsWith("bomb2")?"bomb,"+x+","+y+",,0":null)).filter(Boolean)).sort()];}).concat([Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]),Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k])]));`;
(async()=>{
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
// 1. fresh page, the Samples grid, no console errors
{const {pg,errs}=await page(b);
 await pg.evaluate(()=>{document.getElementById("samplesBtn").click();});
 const names=await pg.$$eval(".sampleTile .sampleName",e=>e.map(x=>x.textContent));
 ck("grid lists the sample",names.includes("Down in the Keep"),names.length+" tiles");
 await pg.evaluate(()=>{[...document.querySelectorAll(".sampleTile")].find(t=>t.textContent.includes("Down in the Keep")).click();});await pg.waitForTimeout(200);
 if(await pg.evaluate(()=>getComputedStyle(document.getElementById("askOverlay")).display!=="none"))await pg.click("#askYes");
 await pg.waitForTimeout(400);
 const info=await pg.evaluate(()=>window.__ev("()=>({rooms:rooms.map(r=>r.name),guards:actors.filter(a=>a.defId==='dkGuard').length,player:actors.filter(a=>a.isPlayer).length})")());
 ck("opens with no errors; three rooms; one hero; room 1 has its guard",errs.length===0&&info.rooms.join("|")==="Mind the Gap|Key Party|Crowd Control"&&info.player===1&&info.guards===1,errs.join("|")+JSON.stringify(info));
 await pg.close();}
// 2. every intended solution, twice per frame rate, whole game start to flag
for(const FPS of [60,30,144]) for(const route of ["trap","bomb"]) {
 const runs=[];for(let i=0;i<2;i++){const {pg,errs}=await page(b);
  const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`start();const t0=gameNow();
    step(secs(0.1));const a=solve1();step(secs(0.6));const c=solve2${route}();step(secs(1));const d=solve3(4);
    return {r1:a,r2:c,r3:d,room:rm(),sec:+((gameNow()-t0)/1000).toFixed(1),lives,guards:guards().length};`));
  r.errs=errs.length;runs.push(r);await pg.close();}
 const ok=runs.every(r=>r.errs===0&&r.r3.end==="win"&&r.lives===3&&r.r1.room===2&&r.r2.room===3&&r.r2.guardDead<3);
 ck(`${FPS} fps, Room 2 by the ${route}: two full runs win with every life`,ok,runs.map(r=>r.sec+"s used "+r.r3.used+" bombs").join(" / "));
}
// 3. fairness and softlocks
for(const FPS of [60,30]){
 // Room 1: standing still lets the guard catch you: one life lost, the room restarts, then it solves normally
 {const {pg,errs}=await page(b);
  const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`start();step(secs(0.1));for(let n=0;n<secs(4)&&lives===3;n++)step(1);step(secs(1.2));
    const afterLives=lives,g=guards().length,hx=+(P().x/32).toFixed(1);const s=solve1();return {afterLives,g,hx,s,lives};`));
  ck(`${FPS} fps Room 1 standing still: one life lost, room restarted (guard back, hero at the start), then solvable`,r.afterLives===2&&r.g===1&&r.hx>8&&r.hx<10&&r.s.room===2&&errs.length===0,JSON.stringify(r));await pg.close();}
 // Room 2: hopping down on the guard's side costs a life and restarts the room (guard, key, bomb back)
 {const {pg,errs}=await page(b);
  const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`${TO2}hopOnWall();K("ArrowRight",true);for(let n=0;n<secs(6)&&lives===3;n++)step(1);rel();step(secs(1.2));
    const out={lives,g:guards().length,key:actors.filter(a=>a.defId==="colKey").length,bomb:bombsLeft(),hx:+(P().x/32).toFixed(1),hy:+(P().y/32).toFixed(1),room:rm()};
    const s=solve2trap();out.s=s;return out;`));
  ck(`${FPS} fps Room 2 stepping off the wall onto the guard: one life lost, room back to its start (guard, key, bomb), then solvable`,r.lives===2&&r.g===1&&r.key===1&&r.bomb===1&&r.room===2&&r.hx<5&&r.s.room===3&&errs.length===0,JSON.stringify(r));await pg.close();}
 // Room 2: the bomb wasted somewhere harmless, the trap route still opens the way
 {const {pg,errs}=await page(b);
  const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`${TO2}hopOnWall();grabBomb();K("ArrowLeft",true);step(secs(0.2));rel();tap("e");step(secs(2.5));
    const out={bombLeft:bombsLeft(),g:guards().length,room:rm(),lives};const s=solve2trap();out.s=s;return out;`));
  ck(`${FPS} fps Room 2 with the bomb wasted: the trap route still opens the way`,r.bombLeft===0&&r.g===1&&r.s.room===3&&r.s.lives===3&&errs.length===0,JSON.stringify(r));await pg.close();}
}
// Room 3: a wasted bomb is survivable; how many bombs does the pile take? (10 runs per rate)
for(const FPS of [60,30,144]){
 const need=[];let wins=0,errsN=0;
 for(let i=0;i<10;i++){const {pg,errs}=await page(b);
  const r=await pg.evaluate(f=>window.__ev(f)(),RUN(FPS,`${TO3_TRAP}const s=solve3(4);return s;`));
  need.push(r.used);if(r.end==="win"&&r.lives===3)wins++;errsN+=errs.length;await pg.close();}
 ck(`${FPS} fps Room 3 by bombs only: 10 of 10 runs win using 3 or 4 of the 4 bombs`,wins===10&&errsN===0&&need.every(n=>n<=4),"bombs used "+need.join(","));
}
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`${TO3_TRAP}// waste one bomb: grab it and drop it on the ledge, away from the pile
   K("ArrowLeft",true);for(let i=0;i<secs(3)&&P().x/32>2.3;i++)step(1);rel();step(secs(0.1));grabBomb();K("ArrowRight",true);for(let i=0;i<secs(2)&&P().x/32<4.3;i++)step(1);rel();step(secs(0.1));tap("e");step(secs(2.5));
   const left=board.flat().filter(k=>k&&k.startsWith("bomb2")).length+actors.filter(a=>a.defId==="carrybomb2").length;const s=solve3(3);return {left,s};`));
 ck("Room 3 with one bomb wasted: three bombs left are still enough",r.s.end==="win"&&errs.length===0,JSON.stringify(r));await pg.close();}
// the locked doors really are locked, and really open with their key
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`${TO2}actors.filter(a=>a.defId==="dkGuard").forEach(g=>actors.splice(actors.indexOf(g),1));
   goto(5,15);P().vy=0;step(secs(0.2));K("ArrowLeft",true);let i=0;for(;i<secs(3);i++)step(1);rel();const blocked=rm()===2&&P().x/32>3.4;
   keyChannelsUnlocked.red=true;K("ArrowLeft",true);for(i=0;i<secs(4)&&rm()===2;i++)step(1);rel();return {blocked,thenRoom:rm()};`));
 ck("red Locked Door: no key = blocked, with the key = opens and the doorway leads on",r.blocked&&r.thenRoom===3&&errs.length===0,JSON.stringify(r));await pg.close();}
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),RUN(60,`${TO3_TRAP}for(const g of guards())g.defId="dkGuard";
   actors.filter(a=>a.defId==="dkGuard").forEach(g=>{const i=actors.indexOf(g);actors.splice(i,1);});goto(18.6,15);P().vy=0;
   K("ArrowRight",true);let i=0;for(;i<secs(3);i++)step(1);rel();const blocked=!playSessionEnded&&P().x/32<19.7;
   keyChannelsUnlocked.blue=true;K("ArrowRight",true);for(i=0;i<secs(4)&&!playSessionEnded;i++)step(1);rel();return {blocked,end:playSessionEnded};`));
 ck("blue Locked Door: no key = blocked, with the key = opens and the flag wins",r.blocked&&r.end==="win"&&errs.length===0,JSON.stringify(r));await pg.close();}
// 4. Reset to start (Build mode, always live): per room, and a whole-game Play restart
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${SOLVE(60)}${HASH}
  const dtB=1/60;// Build mode: the room is live; a guard dies in the pit, the hero walks on
  const h0=hash();
  const out={};
  // Room 1: run past the pit (the guard follows it in), stop before the door, then Reset
  K("ArrowRight",true);{let jumped=false;for(let n=0;n<secs(4)&&!(P().x/32>20);n++){step(1);const x=P().x/32;if(!jumped&&x>=13.9&&P().grounded){K(" ",true);jumped=true;}if(jumped&&!P().grounded)K(" ",false);}}rel();untilGuardsDead(secs(4));step(secs(0.2));
  out.g1=guards().length;document.getElementById("resetBtn").click();
  out.r1same=roomSame(JSON.parse(hash())[0],JSON.parse(h0)[0])&&guards().length===1&&Math.abs(P().x/32-9)<0.6;
  // go to room 2 in Build, take the key by the trap route, then Reset there
  const s1=solve1();step(secs(0.6));out.room=rm();
  const h2=JSON.parse(hash())[1];
  hopOnWall();K("ArrowRight",true);{let n=0;for(;n<secs(2)&&P().x/32<8.3;n++)step(1);K(" ",true);step(2);K(" ",false);for(n=0;n<secs(14)&&!keyChannelsUnlocked.red;n++)step(1);}rel();
  out.keyTaken=!!keyChannelsUnlocked.red;document.getElementById("resetBtn").click();
  out.r2same=roomSame(JSON.parse(hash())[1],h2)&&guards().length===1&&!keyChannelsUnlocked.red&&actors.filter(a=>a.defId==="colKey").length===1;
  
  return out;}`);
 ck("Build mode Reset to start: Room 1 and Room 2 return to their starting state (guard, key, locked door)",r.g1===0&&r.r1same&&r.keyTaken&&r.r2same&&errs.length===0,JSON.stringify(r));await pg.close();}
// Build mode Reset in Room 3 after bombs were dropped: guards, bombs and blast tiles all come back
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${SOLVE(60)}${HASH}
  const h3=JSON.parse(hash())[2];step(secs(0.05));solve1();step(secs(0.6));solve2trap();step(secs(1.2));
  const nb0=bombsLeft(),ng0=6,sp=rooms[2].startPos;
  dropOne();dropOne();const mid={g:guards().length,b:bombsLeft()};
  document.getElementById("resetBtn").click();
  const h3b=JSON.parse(hash())[2];
  return {nb0,ng0,mid,same:roomSame(h3b,h3),nb:bombsLeft(),ng:guards().length,hx:+(P().x/32).toFixed(1),sp};}`);
 ck("Build mode Reset to start in Room 3 after bomb drops: guards, bombs and tiles back, hero back on the ledge",r.same&&r.nb===r.nb0&&r.ng===r.ng0&&r.mid.b<r.nb0&&r.hx>1.8&&r.hx<2.6&&errs.length===0,JSON.stringify(r));await pg.close();}
{const {pg,errs}=await page(b);
 const r=await pg.evaluate(f=>window.__ev(f)(),`()=>{${LOAD}${PRE(60)}${SOLVE(60)}${HASH}
  start();step(secs(0.1));const h0=hash();const a=solve1();step(secs(0.6));const c=solve2trap();step(secs(1));const d=solve3(4);
  const before={end:playSessionEnded,rm:rm()};
  restartPlaySessionFromSnapshot();playReadyUntil=null;roomTransition=null;step(secs(0.1));
  return {before,after:rm(),same:hash()===h0,keys:Object.keys(keyChannelsUnlocked).filter(k=>keyChannelsUnlocked[k]),doors:Object.keys(lockedDoorsOpen).filter(k=>lockedDoorsOpen[k]),lives};}`);
 ck("Play restart after a full run: every room, key, door and bomb is back as it started",r.before.end==="win"&&r.same&&r.keys.length===0&&r.doors.length===0&&r.after===1&&errs.length===0,JSON.stringify(r));await pg.close();}
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);})();
