// shared helpers for The Winding Halls tests (hook-injected temp copy of index.html, manual ticking)
const fs=require("fs"),os=require("os"),path=require("path");
const {chromium}=require("/opt/node22/lib/node_modules/playwright");
const src=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const anchor='if (loadAutosave()) log("Welcome back! Restored your last auto-saved session.");\n  updateUndoRedoButtons();\n';
const tmp=path.join(os.tmpdir(),"halls_test.html");
fs.writeFileSync(tmp,src.replace(anchor,anchor+`window.__ev=f=>eval("("+f+")");`));
async function page(b,vp){const pg=await b.newPage(vp?{viewport:vp}:{});const errs=[];pg.on("pageerror",e=>errs.push(String(e)));
 pg.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))errs.push(m.text());});
 pg.on("dialog",d=>d.accept());
 await pg.addInitScript(()=>{window.requestAnimationFrame=()=>0;});await pg.goto("file://"+tmp+"#t");await pg.waitForFunction(()=>window.__ev);return {pg,errs};}
const LOAD=`loadExampleGame(SAMPLE_GAMES.find(s=>s.id==="the-winding-halls").builder,"x",{skipConfirm:true});`;
module.exports={chromium,page,LOAD};
// in-page helpers: stepping (with room transitions), keys, a tile graph over all rooms, and a path-following bot
module.exports.PRE=(FPS)=>`
 const dt=1/${FPS};const P=()=>actors.find(a=>a.isPlayer);
 const step=(n)=>{for(let i=0;i<n;i++){ if(roomTransition){advanceGameClock(dt);if(gameNow()-roomTransition.startedAt>=ROOM_TRANSITION_MS)roomTransition=null;continue;} playReadyUntil=null; tick(dt);} };
 const secs=s=>Math.round(s*${FPS});
 const held=new Set();
 const K=(k,v)=>{ if(v&&!held.has(k)){held.add(k);window.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true}));} else if(!v&&held.has(k)){held.delete(k);window.dispatchEvent(new KeyboardEvent("keyup",{key:k,bubbles:true}));} };
 const rel=()=>{[...held].forEach(k=>K(k,false));};
 const rm=()=>rooms.findIndex(r=>r.id===currentRoomId);
 const start=()=>{${"loadExampleGame(SAMPLE_GAMES.find(s=>s.id===\"the-winding-halls\").builder,\"x\",{skipConfirm:true});"}enterPlayMode();playReadyUntil=null;roomTransition=null;};
 const R=()=>rooms;const idxOf={};rooms.forEach((r,i)=>idxOf[r.id]=i);
 const bd=(i)=>i===rm()?board:rooms[i].board;const bd2=(i)=>i===rm()?actors:rooms[i].actors;
 const WID=(i)=>rooms[i].cameraMode==="follow"?72:24;const cls=(i,x,y)=>{if(x<0||y<0||x>=WID(i)||y>=18)return "wall";const k=bd(i)[y][x];if(!k)return "open";const [g,m]=k.split(":");if(g==="solid")return "wall";if(g==="door")return "door";if(g==="lockeddoor")return "locked";if(g==="goal")return "goal";if(g.startsWith("bomb"))return "bomb";if(m==="lethal")return "hazard";return "other";};
 const keyOf=(i,x,y)=>i+":"+x+","+y;const KEYN=(()=>{for(let i=0;i<rooms.length;i++){const a=bd2(i).find(a=>a.defId==="colKey");if(a)return i+":"+Math.floor((a.x+11)/32)+","+Math.floor((a.y+11)/32);}})();const FLAG=(()=>{for(let i=0;i<rooms.length;i++)for(let y=0;y<18;y++)for(let x=0;x<WID(i);x++)if(bd(i)[y][x]==="goal:none")return keyOf(i,x,y);})();const parseK=k=>{const [i,xy]=k.split(":");const [x,y]=xy.split(",").map(Number);return {i:+i,x,y};};
 const links=()=>{const L={};Object.keys(doorLinks).forEach(k=>{const [rid,xy]=k.split(":");const [x,y]=xy.split(",").map(Number);const l=doorLinks[k];L[keyOf(idxOf[rid],x,y)]=keyOf(idxOf[l.toRoomId],l.toX,l.toY);});return L;};
 const walkable=(i,x,y,haveKey)=>{const c=cls(i,x,y);return c==="open"||c==="door"||c==="goal"||(c==="locked"&&haveKey&&rooms[i].colorBoard[y][x]==="red");};
 const isHall=()=>false;
 const plan=(from,to,haveKey)=>{const L=links();const prev=new Map([[from,null]]);const q=[from];while(q.length){const c=q.shift();if(c===to)break;const {i,x,y}=parseK(c);
   const nb=[];[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{if(dy&&isHall(i,x,y))return;if(dy&&isHall(i,x+dx,y+dy)&&!isHall(i,x,y)&&false)return;if(walkable(i,x+dx,y+dy,haveKey))nb.push(keyOf(i,x+dx,y+dy));});if(L[c])nb.push(L[c]);
   nb.forEach(n=>{if(!prev.has(n)){prev.set(n,c);q.push(n);}});}
   if(!prev.has(to))return null;const p=[];let c=to;while(c){p.push(c);c=prev.get(c);}return p.reverse();};
 const hc=()=>({x:P().x+P().w/2,y:P().y+P().h/2});
 const scooter=()=>null;
 // is it safe to enter the Great Hall at row y right now? (the scooter must be well clear above and already past below)
 const hallSafe=(y)=>{const s=scooter();if(!s)return true;const rel=((s.y-y*32)%576+576)%576;return rel>=80&&rel<=576-256;};
 // walk to a tile centre along one axis (the other axis is already aligned within a few px)
 const moveTo=(tx,ty,room)=>{const cx=tx*32+16,cy=ty*32+16;let g=0;
   while(g++<secs(12)){ if(rm()!==room||roomTransition)return false; const h=hc();const ex=cx-h.x,ey=cy-h.y;
     if(Math.abs(ex)<2.5&&Math.abs(ey)<2.5)break;
     const ax=Math.abs(ex)>=Math.abs(ey)?"x":"y";const e=ax==="x"?ex:ey;const kp=ax==="x"?(e>0?"ArrowRight":"ArrowLeft"):(e>0?"ArrowDown":"ArrowUp");
     const other=ax==="x"?["ArrowUp","ArrowDown"]:["ArrowLeft","ArrowRight"];other.forEach(o=>K(o,false));
     const v=ax==="x"?P().vx:P().vy;
     if(Math.abs(e)>14+Math.abs(v)*Math.abs(v)/3600){K(kp,true);step(1);}
     else{K(kp,false);K(kp==="ArrowRight"?"ArrowLeft":kp==="ArrowLeft"?"ArrowRight":kp==="ArrowUp"?"ArrowDown":"ArrowUp",false);
       if(Math.abs(v)<25&&Math.abs(e)>2.5){K(kp,true);step(1);K(kp,false);step(2);}else step(1);}
   } rel();return true;};
 // follow a node path: compress straight runs into corners, wait for the scooter before each hall crossing
 const follow=(path)=>{let i=0;
   while(i<path.length-1){const a=parseK(path[i]);let j=i+1;
     // extend while still the same direction inside the same room
     const b0=parseK(path[j]);if(b0.i!==a.i){ // a door link: walk onto the door tile first (it is the node before the jump)
        i=j;continue;}
     const dx=b0.x-a.x,dy=b0.y-a.y;while(j+1<path.length){const n=parseK(path[j+1]),c=parseK(path[j]);if(n.i!==c.i||n.x-c.x!==dx||n.y-c.y!==dy)break;j++;}
     const b=parseK(path[j]);
     // hall crossing: wait at the opening until it is safe
     if(a.i===2&&dy===0&&((a.x<11&&b.x>=11)||(a.x>12&&b.x<=12))){let w=0;while(w++<secs(10)&&!hallSafe(a.y))step(1);}
     const room=a.i;moveTo(b.x,b.y,room);
     i=j;
     // doors: the next node is in another room (we stepped onto the door tile); wait for the transition and arrival
     if(i<path.length-1&&parseK(path[i+1]).i!==b.i){let w=0;while(w++<secs(3)&&rm()===b.i){K(dx>0?"ArrowRight":dx<0?"ArrowLeft":dy>0?"ArrowDown":"ArrowUp",true);step(1);}rel();step(secs(0.5));i++;}
   } rel();};
 // a faster, human-like follower: hold the key along each straight run and turn at the corner without braking (the wall stops the old direction)
 const KEYS={"1,0":"ArrowRight","-1,0":"ArrowLeft","0,1":"ArrowDown","0,-1":"ArrowUp"};
 const corners=(path)=>{const out=[];let i=0;while(i<path.length-1){const a=parseK(path[i]);let j=i+1;const b0=parseK(path[j]);if(b0.i!==a.i){out.push({link:true,from:a});i=j;continue;}
   const dx=b0.x-a.x,dy=b0.y-a.y;while(j+1<path.length){const n=parseK(path[j+1]),c=parseK(path[j]);if(n.i!==c.i||n.x-c.x!==dx||n.y-c.y!==dy)break;j++;}
   const b=parseK(path[j]);out.push({room:a.i,ax:a.x,ay:a.y,x:b.x,y:b.y,dx,dy,last:j===path.length-1});i=j;}return out;};
 const followFast=(path)=>{const segs=corners(path);let lastKey=null;
   for(let si=0;si<segs.length;si++){const sg=segs[si];
     if(sg.link){ // we stand on a door tile's far side already? the previous segment ended on the door tile: wait for the transition
        let w=0;while(w++<secs(3)&&rm()===sg.from.i){step(1);} rel();step(secs(0.45));lastKey=null;continue;}
     if(rm()!==sg.room)return false;
     if(sg.room===2&&sg.dy===0&&((sg.ax<11&&sg.x>=11)||(sg.ax>12&&sg.x<=12))){rel();let w=0;while(w++<secs(10)&&!hallSafe(sg.ay))step(1);}
     const k=KEYS[sg.dx+","+sg.dy];Object.values(KEYS).forEach(o=>{if(o!==k)K(o,false);});K(k,true);
     const cx=sg.x*32+16,cy=sg.y*32+16;let g=0;
     for(;g<secs(12);g++){const h=hc();const e=sg.dx?cx-h.x:cy-h.y;const dir=sg.dx||sg.dy;
       if(rm()!==sg.room||roomTransition)break;
       const nextIsLink=segs[si+1]&&segs[si+1].link;
       if(e*dir<=(sg.last?14:12)&&!nextIsLink){break;} if(nextIsLink&&e*dir<=-2)break;
       step(1);}
     if(sg.last){rel();for(let t=0;t<secs(0.5);t++){const h=hc();const ex=cx-h.x,ey=cy-h.y;if(Math.abs(ex)<3&&Math.abs(ey)<3)break;const ax=Math.abs(ex)>Math.abs(ey)?"x":"y";const e=ax==="x"?ex:ey;const kk=ax==="x"?(e>0?"ArrowRight":"ArrowLeft"):(e>0?"ArrowDown":"ArrowUp");K(kk,true);step(1);K(kk,false);step(2);}}
   if(window.__segLog)window.__segLog.push([si,sg.room,sg.ax+","+sg.ay+">"+sg.x+","+sg.y,hc().x.toFixed(0),hc().y.toFixed(0),g]);
   } rel();return true;};
 const warpTo=(ri,x,y)=>{const p=P();snapshotCurrentRoomState();const from=rooms[rm()];from.actors=from.actors.filter(a=>a!==p);activateRoom(rooms[ri].id);actors.push(p);p.x=x*32+5;p.y=y*32+5;p.vx=0;p.vy=0;playerRoomId=currentRoomId;};
 const nodeNow=()=>{const h=hc();return keyOf(rm(),Math.floor(h.x/32),Math.floor(h.y/32));};
`;
