// node tests/downinthekeep.shots.js : screenshots of the Samples grid and each room (real page, real rAF), 1366x768 and 1920x1080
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
 await pg.evaluate(()=>[...document.querySelectorAll(".sampleTile")].pop().click());await pg.waitForTimeout(300);
 if(await pg.evaluate(()=>getComputedStyle(document.getElementById("askOverlay")).display!=="none"))await pg.click("#askYes");
 await pg.waitForTimeout(500);
 for(let i=0;i<5;i++){
  await pg.evaluate(i=>window.__ev(`()=>{snapshotCurrentRoomState();activateRoom(rooms[${i}].id);renderAll();}`)(),i);await pg.waitForTimeout(250);
  await pg.screenshot({path:`prototypes/halls-shots/room${i+1}-build-${w}x${h}.png`});
 }
 console.log(w+"x"+h,"errors",errs.length);await pg.close();}
await b.close();})();
