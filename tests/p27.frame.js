// For each cannon: put the hero at a standable cell next to it, let the camera settle, report frame vs landing x. node tests/p27.frame.js <project>
const fs=require("fs"),os=require("os"),path=require("path");const {chromium}=require("/opt/node22/lib/node_modules/playwright");
let src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const a='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
src=src.replace(a,a+'window.__m={restoreProjectSnapshot,enterPlayMode,tick,keys,get cx(){return cameraX},get view(){return viewCameraX()},get actors(){return actors},get board(){return board},get lives(){return lives},clearReady(){playReadyUntil=null},isCellBlocking,get spawnerRuntime(){return spawnerRuntime}};\n').replace("requestAnimationFrame(frame);","/*raf off*/");
const tmp=path.join(os.tmpdir(),"p27frame.html");fs.writeFileSync(tmp,src);
const LAND={"12,3":19.7,"55,4":62.9,"25,7":27.7,"7,8":15.1,"36,9":43.7,"8,11":17.1,"26,14":25.3,"34,14":32.3,"48,14":55.7};
(async()=>{const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});const p=await b.newPage();p.on("pageerror",e=>console.log("ERR",String(e)));
await p.goto("file://"+tmp+"#t");await p.waitForFunction(()=>window.__m);
const out=await p.evaluate(([json,LAND])=>{const m=window.__m,T=32,res=[];m.restoreProjectSnapshot(JSON.parse(json).data);m.enterPlayMode();m.clearReady();
const step=n=>{for(let i=0;i<n;i++)m.tick(1/60)};const pl=()=>m.actors.find(a=>a.isPlayer);
const cannons=[];m.board.forEach((row,y)=>row.forEach((c,x)=>{if(c&&String(c).startsWith("cannon2"))cannons.push([x,y,String(c).slice(8,10)])}));
for(const [cx,cy,dir] of cannons){
 // standable cell: beside the cannon (opposite its firing side, then the other side), scan down to a floor
 let spot=null;for(const dx of (dir==="ne"?[-1,-2,1]:[1,2,-1])){const x=cx+dx;for(let y=cy;y<17;y++){if(!m.isCellBlocking(x,y,{isPlayer:true})&&m.isCellBlocking(x,y+1,{isPlayer:true})&&!m.isCellBlocking(x,y-1,{isPlayer:true})){spot=[x,y];break}}if(spot)break}
 if(!spot){res.push({cannon:cx+","+cy,note:"no standable spot"});continue}
 for(const mode of ["teleport","walkR","walkL"]){
  m.restoreProjectSnapshot(JSON.parse(json).data);m.enterPlayMode();m.clearReady();const h=pl();
  const from=mode==="teleport"?0:(mode==="walkR"?-8:8);
  h.x=(spot[0]+(mode==="teleport"?0:from))*T+5;h.y=spot[1]*T;h.vx=h.vy=0;
  if(mode==="teleport"){m.actors.splice(0,0);}
  step(60);
  if(mode!=="teleport"){ // approach by walking toward the spot; stop at it
   m.keys[mode==="walkR"?"ArrowRight":"ArrowLeft"]=true;let f=0;while(f<300&&Math.abs((pl().x+11)/T-spot[0]-0.5)>0.4){step(1);f++}m.keys.ArrowRight=m.keys.ArrowLeft=false;step(90);}
  else step(120);
  const L=m.view/T,land=LAND[cx+","+cy];
  const enemiesNear=m.actors.filter(e=>!e.isPlayer&&e.defId&&Math.abs((e.x+11)/T-land)<6).length;
  res.push({cannon:cx+","+cy,mode,spot:spot.join(","),hero:+((pl().x+11)/T).toFixed(1)+","+(((pl().y+11)/T)).toFixed(1),frame:L.toFixed(1)+"-"+(L+24).toFixed(1),landing:land,landingInFrame:land>=L+0.5&&land<=L+23.5,lives:m.lives});
 }}
return res},[fs.readFileSync(process.argv[2],"utf8"),LAND]);
out.forEach(r=>console.log(JSON.stringify(r)));await b.close()})();
