// A bomb actor sent into a cannon tile: does the cannon survive? node tests/p27.bombcannon.js <project> <cx> <cy>
const fs=require("fs"),os=require("os"),path=require("path");const {chromium}=require("/opt/node22/lib/node_modules/playwright");
let src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const a='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src=src.replace(a,a+'window.__m={restoreProjectSnapshot,enterPlayMode,tick,keys,get actors(){return actors},get board(){return board},clearReady(){playReadyUntil=null},placeCarryableActor,CARRY_BOMB2_DEF_ID,startOrResumeBombFuse,detonateCarriedBombAt,get currentRoomId(){return currentRoomId},triggerCannon};\n').replace("requestAnimationFrame(frame);","/*raf off*/");
const tmp=path.join(os.tmpdir(),"p27bc.html");fs.writeFileSync(tmp,src);
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const p=await b.newPage();p.on("pageerror",e=>console.log("ERR",String(e)));
await p.goto("file://"+tmp+"#t");await p.waitForFunction(()=>window.__m);
const [cx,cy]=[+process.argv[3],+process.argv[4]];
const out=await p.evaluate(([json,cx,cy])=>{const m=window.__m,T=32,res=[];
for(const [label,mode] of [["bomb loaded in the cannon, then goes off","load"],["bomb loaded in the cannon, a second bomb goes off next to it","chain"],["bomb detonates resting right beside the cannon","beside"]]){
 m.restoreProjectSnapshot(JSON.parse(json).data);m.enterPlayMode();m.clearReady();
 const h=m.actors.find(a=>a.isPlayer);h.x=1*T;h.y=1*T;const before=m.board[cy][cx];
 const bm=m.placeCarryableActor(m.CARRY_BOMB2_DEF_ID,(cx+(mode==="beside"?-1:0))*T+16,cy*T+16);
 if(mode==="load"||mode==="chain"){m.triggerCannon(bm,before.split(":")[0],cx,cy);m.tick(1/60);}
 let other=null;if(mode==="chain"){other=m.placeCarryableActor(m.CARRY_BOMB2_DEF_ID,(cx-1)*T+16,cy*T+16);other.x=(cx-1)*T+5;other.y=cy*T+5}
 m.detonateCarriedBombAt(m.currentRoomId,(other||bm).id);
 for(let f=0;f<30;f++)m.tick(1/60);
 res.push(`${label}: cell before=${before} after=${m.board[cy][cx]}`)}
return res},[fs.readFileSync(process.argv[2],"utf8"),cx,cy]);out.forEach(r=>console.log(r));await b.close()})();
