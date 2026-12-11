// Paint in front (the Paint tab's "in front" toggle): node tests/frontpaint.test.js   (hook-injected temp copy of index.html; real clicks; one export)
const fs=require("fs"),os=require("os"),path=require("path");
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"frontpaint_test.html");fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
let pass=0,fail=0;const ck=(n,ok,x)=>{(ok?pass++:fail++);console.log((ok?"ok   ":"FAIL ")+n+(x!==undefined?"  "+x:""));};
(async()=>{
const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
const ctx=await b.newContext({viewport:{width:1366,height:768},acceptDownloads:true});const pg=await ctx.newPage();const errs=[];
pg.on("pageerror",e=>errs.push(String(e)));pg.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))errs.push(m.text());});pg.on("dialog",d=>d.accept());
await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);
const E=(code)=>pg.evaluate(f=>window.__ev(f)(),`()=>{${code}}`);
// canvas position of a board cell (Build mode, 100% or any fit scale)
const cellXY=async(cx,cy)=>pg.evaluate(([cx,cy])=>{const c=document.getElementById("gameCanvas"),r=c.getBoundingClientRect(),bw=parseFloat(getComputedStyle(c).borderLeftWidth)||0,k=(r.width-2*bw)/768;return {x:r.left+bw+(cx*32+16)*k,y:r.top+bw+(cy*32+16)*k};},[cx,cy]);
const clickCell=async(cx,cy)=>{const p=await cellXY(cx,cy);await pg.mouse.click(p.x,p.y);};
// a fresh project, a floor, a Door in the middle of it, a hero, and two kinds of Paint
await E(`document.getElementById("newBtn")&&0;`);
await E(`gravityEnabled=true;for(let x=0;x<24;x++)board[15][x]=gameplayKey("solid","none");board[14][10]=gameplayKey("door","none");backgroundTileDefs.tA={name:"stone",art:bdArt(()=>"#556677")};backgroundTileDefs.tB={name:"moss",art:bdArt((x,y)=>(x+y)%2?"#335533":null)};nextBackgroundId=nextBackgroundId||3;renderAll();`);
await pg.click("#modePaint");
const sw=await pg.$$eval("#paintFrontRow .swatch",e=>e.map(x=>({title:x.title,text:x.textContent,sel:x.classList.contains("selected")})));
ck("the Paint tab shows an \"in front\" toggle, off by default",sw.length===1&&/^paint in front/i.test(sw[0].title)&&!sw[0].sel&&/in front/.test(sw[0].text),JSON.stringify(sw));
await pg.click("#paintFrontRow .swatch");
ck("clicking it turns it on (label and highlight)",await pg.$eval("#paintFrontRow .swatch",e=>e.classList.contains("selected")&&/on/.test(e.textContent)));
await pg.click('#backgroundSwatches .swatch[title="stone"]');
await pg.click("#paintFrontRow .swatch");await pg.click("#paintFrontRow .swatch");   // (toggle off and on again: stays consistent)
await clickCell(10,14);await clickCell(12,13);
let st=await E(`const f=rooms.find(r=>r.id===currentRoomId).frontPaint||{};return {keys:Object.keys(f).sort(),bg:[backgroundBoard[14][10],backgroundBoard[13][12]]};`);
ck("painting with the toggle on marks the cells (over the door and over an empty cell) and sets the Paint picture",JSON.stringify(st.keys)==='["10,14","12,13"]'&&st.bg.join()==="tA,tA",JSON.stringify(st));
// Build shows the cover see-through with a gold outline so it can still be edited; the door is still there
const gold=await E(`renderGame();const c=document.getElementById("gameCanvas").getContext("2d");const d=c.getImageData(10*32,14*32,32,1).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>200&&d[i+1]>150&&d[i+2]<130)n++;return {n,door:board[14][10]};`);
ck("Build mode outlines covered cells in gold and the door tile is untouched underneath",gold.n>=20&&gold.door==="door:none",JSON.stringify(gold));
// Play: the cell looks exactly like the Paint around it, the door is invisible; it still works
const play=await E(`${"const px=(cx,cy)=>{const d=document.getElementById('gameCanvas').getContext('2d').getImageData(cx*32+8,cy*32+8,16,16).data;return Array.from(d);};"}
  placeExampleActor(playerDefId,3,14);enterPlayMode();playReadyUntil=null;tick(1/60);renderGame();
  const door=px(10,14),paint=px(12,13);let same=0;for(let i=0;i<door.length;i++)if(door[i]===paint[i])same++;return {sameFrac:same/door.length,doorGeom:board[14][10]};`);
ck("in Play the covered door is drawn as the Paint picture (the same pixels as the plain Paint cell), and is still a door",play.sameFrac>0.99&&play.doorGeom==="door:none",JSON.stringify(play));
// the hero is covered too: stand it in the plain covered cell
const hid=await E(`const px=(cx,cy)=>Array.from(document.getElementById('gameCanvas').getContext('2d').getImageData(cx*32,cy*32,32,32).data);const p=actors.find(a=>a.isPlayer);p.x=12*32+5;p.y=13*32+5;p.vx=p.vy=0;p.vortexHidden=false;renderGame();const a=px(12,13);p.vortexHidden=true;renderGame();const b=px(12,13);p.vortexHidden=false;let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1])n++;return n;`);
ck("a character standing in a covered cell is hidden by it",hid===0,hid+" differing pixels");
await E(`exitToBuildMode&&exitToBuildMode();`);
await pg.click("#modeBtnBuild").catch(()=>{});
// painting the same cell with the toggle off clears the cover; Erase clears it too
await pg.click("#modePaint");await pg.click("#paintFrontRow .swatch");   // off
await clickCell(12,13);
st=await E(`return Object.keys(rooms.find(r=>r.id===currentRoomId).frontPaint||{}).sort();`);
ck("painting the cell again with the toggle off clears the cover (plain Paint again)",JSON.stringify(st)==='["10,14"]',JSON.stringify(st));
await E(`board[14][10]=gameplayKey("goal","none");`);await pg.click("#modeErase");await clickCell(10,14);await clickCell(10,14);   // first click erases the object, second the Paint
st=await E(`return {f:Object.keys(rooms.find(r=>r.id===currentRoomId).frontPaint||{}),door:board[14][10],bg:backgroundBoard[14][10]};`);
ck("Erase removes an object first, then the Paint and its cover",st.f.length===0&&!st.door&&!st.bg,JSON.stringify(st));
// undo / redo
await pg.click("#modePaint");await pg.click("#paintFrontRow .swatch");await clickCell(5,12);
const had=await E(`return Object.keys(rooms.find(r=>r.id===currentRoomId).frontPaint||{}).includes("5,12");`);
await pg.click("#undoBtn");
const undone=await E(`return Object.keys(rooms.find(r=>r.id===currentRoomId).frontPaint||{}).includes("5,12");`);
await pg.click("#redoBtn");
const redone=await E(`return Object.keys(rooms.find(r=>r.id===currentRoomId).frontPaint||{}).includes("5,12");`);
ck("undo removes the cover and redo brings it back",had&&!undone&&redone,[had,undone,redone].join());
// save / load, an old save without the field, duplicate room
const sv=await E(`const snap=JSON.parse(JSON.stringify(captureProjectSnapshot()));const keep=Object.keys(rooms[0].frontPaint||{}).sort().join();
  restoreProjectSnapshot(JSON.parse(JSON.stringify(snap)));const after=Object.keys(rooms[0].frontPaint||{}).sort().join();
  const old=JSON.parse(JSON.stringify(snap));old.rooms.forEach(r=>delete r.frontPaint);restoreProjectSnapshot(old);const oldOk=rooms.every(r=>!r.frontPaint||Object.keys(r.frontPaint).length===0);renderGame();
  restoreProjectSnapshot(JSON.parse(JSON.stringify(snap)));duplicateRoom();const dup=Object.keys(rooms[rooms.length-1].frontPaint||{}).sort().join();
  return {keep,after,oldOk,dup};`);
ck("a saved project keeps the covers; an older save without them loads; Duplicate Room copies them",sv.keep&&sv.keep===sv.after&&sv.oldOk&&sv.dup===sv.keep,JSON.stringify(sv));
// export: a covered door and a covered open cell in a real exported game
await E(`restoreProjectSnapshot(JSON.parse(JSON.stringify(captureProjectSnapshot())));`);
await E(`while(rooms.length>1){deleteRoomNow&&deleteRoomNow(rooms[rooms.length-1].id);break;}`).catch(()=>{});
const [dl]=await Promise.all([pg.waitForEvent("download"),pg.click("#exportBtn")]);
const exp=path.join(os.tmpdir(),"frontpaint_export.html");await dl.saveAs(exp);const html=fs.readFileSync(exp,"utf8");
const pe=await ctx.newPage();const e2=[];pe.on("pageerror",e=>e2.push(String(e)));await pe.goto("file://"+exp);await pe.waitForTimeout(1800);
await pe.keyboard.down("ArrowRight");await pe.waitForTimeout(1200);await pe.keyboard.up("ArrowRight");
ck("an exported game contains the covers, plays with a held key and shows no errors",html.includes("renderFrontPaint")&&html.includes("frontPaint")&&e2.length===0,e2.join(";"));
ck("no page errors in the editor",errs.length===0,errs.slice(0,3).join(";"));
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);})();
