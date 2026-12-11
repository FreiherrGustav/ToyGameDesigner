// node tests/windinghalls.shots.js : screenshots of the Samples grid and each room in Build and in Play (real page, real rAF), 1366x768 and 1920x1080
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const fs=require("fs"),os=require("os"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"halls_shots.html");fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
for(const [w,h] of [[1366,768],[1920,1080]]){
 const pg=await b.newPage({viewport:{width:w,height:h}});const errs=[];pg.on("pageerror",e=>errs.push(String(e)));pg.on("dialog",d=>d.accept());
 await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);
 await pg.evaluate(()=>document.getElementById("samplesBtn").click());await pg.waitForTimeout(300);
 await pg.screenshot({path:`prototypes/halls-shots/grid-${w}x${h}.png`});
 await pg.evaluate(()=>{const c=document.getElementById("samplesModalCard");c.scrollTop=c.scrollHeight;});await pg.waitForTimeout(150);
 await pg.screenshot({path:`prototypes/halls-shots/grid-bottom-${w}x${h}.png`});
 await pg.evaluate(()=>[...document.querySelectorAll(".sampleTile")].find(t=>t.textContent.includes("The Winding Halls")).click());await pg.waitForTimeout(300);
 if(await pg.evaluate(()=>getComputedStyle(document.getElementById("askOverlay")).display!=="none"))await pg.click("#askYes");
 await pg.waitForTimeout(500);
 for(let i=0;i<4;i++){
  await pg.evaluate(i=>window.__ev(`()=>{snapshotCurrentRoomState();activateRoom(rooms[${i}].id);editorPanCol=0;renderAll();}`)(),i);await pg.waitForTimeout(250);
  await pg.screenshot({path:`prototypes/halls-shots/room${i+1}-build-${w}x${h}.png`});
 }
 // Play: the hero in each room (room 4: next to the hidden passage)
 await pg.evaluate(()=>window.__ev(`()=>{activateRoom(rooms[0].id);enterPlayMode();playReadyUntil=null;}`)());await pg.waitForTimeout(400);
 for(let i=0;i<4;i++){
  await pg.evaluate(i=>window.__ev(`()=>{const p=actors.find(a=>a.isPlayer);snapshotCurrentRoomState();const from=rooms.find(r=>r.id===currentRoomId);from.actors=from.actors.filter(a=>a!==p);activateRoom(rooms[${i}].id);actors.push(p);const s=rooms[${i}].startPos;p.x=s.x;p.y=s.y;p.vx=p.vy=0;playerRoomId=currentRoomId;playReadyUntil=null;cameraX=0;}`)(),i);await pg.waitForTimeout(700);
  await pg.screenshot({path:`prototypes/halls-shots/room${i+1}-play-${w}x${h}.png`});
 }
 console.log(w+"x"+h,"errors",errs.length);await pg.close();}
await b.close();})();
