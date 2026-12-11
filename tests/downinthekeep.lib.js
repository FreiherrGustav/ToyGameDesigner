// shared helpers for the Down in the Keep tests (hook-injected temp copy of index.html, manual ticking)
const fs=require("fs"),os=require("os"),path=require("path");
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"keep_test.html");
fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
async function page(b,vp){const pg=await b.newPage(vp?{viewport:vp}:{});const errs=[];pg.on("pageerror",e=>errs.push(String(e)));
 pg.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))errs.push(m.text());});
 pg.on("dialog",d=>d.accept());
 await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0;});await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);return {pg,errs};}
const LOAD=`loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="down-in-the-keep").builder,"x",{skipConfirm:true});`;
module.exports={chromium,page,LOAD};
// in-page prelude: a step function that handles room transitions, key helpers, and a "go through the door in room 1" helper
module.exports.PRE=(FPS)=>`
 const dt=1/${FPS};const P=()=>actors.find(a=>a.isPlayer);
 const step=(n)=>{for(let i=0;i<n;i++){ if(roomTransition){advanceGameClock(dt);if(gameNow()-roomTransition.startedAt>=ROOM_TRANSITION_MS)roomTransition=null;continue;} playReadyUntil=null; tick(dt);} };
 const secs=s=>Math.round(s*${FPS});
 const held=new Set();
 const K=(k,v)=>{ if(v&&!held.has(k)){held.add(k);window.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true}));} else if(!v&&held.has(k)){held.delete(k);window.dispatchEvent(new KeyboardEvent("keyup",{key:k,bubbles:true}));} };
 const rel=()=>{[...held].forEach(k=>K(k,false));};
 const tap=(k)=>{K(k,true);K(k,false);};
 const rm=()=>rooms.findIndex(r=>r.id===currentRoomId)+1;
 const guards=()=>actors.filter(a=>a.defId==="dkGuard");
 const goto=(x,y)=>{const p=P();p.x=x*32+5;p.y=y*32+5;p.vx=0;p.vy=0;};
 const tillRoom=(n,max)=>{for(let i=0;i<max&&rm()!==n;i++)step(1);};
`;
// in-page solvers: each returns a small log; they assume the hero is where the previous room left it
module.exports.SOLVE=(FPS)=>`
 const guardsLeft=()=>guards().length;
 const untilGuardsDead=(max)=>{let i=0;for(;i<max&&guardsLeft();i++)step(1);return i/${FPS};};
 // Room 1: run right and hop the pit; the guard, a few tiles behind, follows the hero into it
 const solve1=()=>{K("ArrowRight",true);let jumped=false,n=0;
   for(;n<secs(8)&&rm()===1;n++){step(1);const x=P().x/32;if(!jumped&&x>=13.9&&P().grounded){K(" ",true);jumped=true;} if(jumped&&!P().grounded)K(" ",false);}
   const t=untilGuardsDead(secs(0.01));rel();return {room:rm(),lives,n:+(n/${FPS}).toFixed(1)};};
 // Room 2 moves
 const grabBomb=()=>{tap("e");step(3);return P().carrying!=null;};
 const hopOnWall=()=>{K("ArrowRight",true);let i=0;for(;i<secs(2)&&P().x/32<4.9;i++)step(1);K(" ",true);step(secs(0.32));K("ArrowRight",false);K(" ",false);
   for(i=0;i<secs(1.5)&&!P().grounded;i++)step(1);rel();step(secs(0.15));return P().y/32<14.6&&P().x/32>6.9;};
 // from the wall: walk to its right end, then one jump holding Right takes the hero up onto the walkway, along it, off the end and onto the key
 const toKey=()=>{K("ArrowRight",true);let i=0;for(;i<secs(2)&&P().x/32<8.3;i++)step(1);K(" ",true);step(2);K(" ",false);
   for(i=0;i<secs(14)&&!keyChannelsUnlocked.red;i++)step(1);rel();return !!keyChannelsUnlocked.red;};
 // back: up onto the walkway's end, along it, onto the wall, over the bomb's cell to the floor, to the red door and through the doorway
 const backToDoor=()=>{K("ArrowLeft",true);let i=0;for(;i<secs(3)&&P().x/32>20.4;i++)step(1);K(" ",true);step(2);K(" ",false);
   for(i=0;i<secs(1.5)&&!(P().grounded&&P().y/32<13.7);i++)step(1);
   for(i=0;i<secs(4)&&P().x/32>11.5;i++)step(1);K(" ",true);step(2);K(" ",false);for(i=0;i<secs(1.5)&&!P().grounded;i++)step(1);rel();step(secs(0.1));
   K("ArrowLeft",true);K(" ",true);step(secs(0.3));K(" ",false);for(i=0;i<secs(10)&&rm()===2;i++)step(1);
   rel();return {room:rm(),lives};};
 const finish2=()=>{const k=toKey();const r=backToDoor();r.key=k;return r;};
 const solve2trap=()=>{const h=hopOnWall();const t=untilGuardsDead(secs(0));const r=finish2();r.hop=h;r.guardDead=(guardsLeft()===0);return r;};
 const solve2bomb=(delay)=>{const h=hopOnWall();step(secs(delay||0));const c=grabBomb();K("ArrowRight",true);let i=0;for(;i<secs(2)&&P().x/32<8.3;i++)step(1);rel();step(secs(0.1));
   tap("e");step(1);const t=untilGuardsDead(secs(4));for(i=0;i<secs(2)&&!P().grounded;i++)step(1);step(secs(0.4));const r=finish2();r.guardDead=t;r.carried=c;r.hop=h;return r;};
 // Room 3: drop bombs from the ledge's edge onto the pile until it is gone (max n), then jump the mines, key, red... blue door, flag
 const dropOne=()=>{K("ArrowLeft",true);let i=0;for(;i<secs(3)&&P().x/32>2.3;i++)step(1);rel();step(secs(0.1));
   const c=grabBomb();K("ArrowRight",true);for(i=0;i<secs(3)&&P().x/32<6.35;i++)step(1);rel();step(secs(0.12));tap("e");step(2);
   for(i=0;i<secs(4)&&actors.some(a=>a.defId==="carrybomb2"&&a.x/32>6.5);i++)step(1);step(secs(0.6));return c;};
 const bombsLeft=()=>actors.filter(a=>a.defId==="carrybomb2"||(a.defId&&a.defId.startsWith("carrybomb"))).length+board.flat().filter(k=>k&&k.startsWith("bomb2")).length;
 const finish3=()=>{K("ArrowRight",true);let jumped=false,n=0;for(;n<secs(14)&&!playSessionEnded;n++){step(1);const x=P().x/32;
   if(!jumped&&x>=12.9&&P().grounded){K(" ",true);jumped=true;} if(jumped&&!P().grounded)K(" ",false);}
   rel();return {end:playSessionEnded,lives,key:!!keyChannelsUnlocked.blue};};
 const solve3=(max)=>{let used=0;while(guardsLeft()&&used<max){dropOne();used++;}const g=guardsLeft();const r=g?{end:null}:finish3();r.used=used;r.guardsLeft=g;r.lives=lives;return r;};
 const start=()=>{${"loadExampleGame(SAMPLE_GAMES.find(s=>s.id===\"down-in-the-keep\").builder,\"x\",{skipConfirm:true});"}enterPlayMode();playReadyUntil=null;roomTransition=null;};
`;
