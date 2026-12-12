// One Little Push lesson (hook-injected temp copy). node tests/olplesson.test.js
const {chromium}=require('/opt/node22/lib/node_modules/playwright');const fs=require('fs');
let src=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
src=src.replace('  // ===== TELEMETRY (removable) =====','window.__t={tut:()=>tutorial,mode:()=>appMode,hero:()=>actors.find(a=>a.isPlayer),tutNow,isOn:c=>isChannelOn(c),cell:(x,y)=>board[y][x],ended:()=>playSessionEnded,rect:()=>{const r=document.getElementById("gameCanvas").getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}}};\n  // ===== TELEMETRY (removable) =====');
const tmp=require('os').tmpdir()+'/olp_copy.html';fs.writeFileSync(tmp,src);
let ok=0,bad=0;const chk=(n,c,x)=>{if(c){ok++}else{bad++;console.log('FAIL',n,x===undefined?'':JSON.stringify(x))}};
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const p=await b.newPage({viewport:{width:1366,height:768}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+tmp);await p.waitForTimeout(1200);
await p.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await p.click('#landingShowBtn');await p.waitForTimeout(300);
chk('4 tiles',(await p.$$('#learnGrid .sampleTile')).length===4);
await p.click('#learnTile_olp');await p.waitForTimeout(2000);
const step=()=>p.evaluate(()=>__t.tut()&&__t.tut().curName);
chk('step see',await step()==='see',await step());
chk('cannon removed',await p.evaluate(()=>__t.cell(4,10)===null));
await p.click('#tutNote .skip');await p.waitForTimeout(900);
chk('step pick',await step()==='pick',await step());
await p.screenshot({path:'/tmp/olp_pick.png'});
await p.click('#objectSwatches .swatch[data-name="cannon"]');await p.waitForTimeout(700);
chk('step place',await step()==='place',await step());
const r=await p.evaluate(()=>__t.rect());const s=r.w/ (24*32+6); 
const cx=r.l+ (3+ (4+0.5)*32)*s*1, cy=r.t+(3+(10+0.5)*32)*s;
await p.mouse.click(cx,cy);await p.waitForTimeout(700);
chk('cannon placed ne',await p.evaluate(()=>String(__t.cell(4,10)).startsWith('cannon2-ne')),await p.evaluate(()=>__t.cell(4,10)));
chk('step play',await step()==='play',await step());
await p.screenshot({path:'/tmp/olp_play.png'});
await p.click('#modePlayBtn');await p.waitForTimeout(1800);
chk('step run',await step()==='run',await step());
await p.keyboard.down('ArrowRight');await p.waitForTimeout(1800);await p.keyboard.up('ArrowRight');
let green=false;for(let i=0;i<40&&!green;i++){await p.waitForTimeout(500);green=await p.evaluate(()=>__t.isOn('green'))}
chk('chain opened green gate',green);
await p.screenshot({path:'/tmp/olp_run.png'});
await p.keyboard.down('ArrowRight');
for(let i=0;i<40&&!(await p.evaluate(()=>__t.ended()));i++)await p.waitForTimeout(300);
await p.keyboard.up('ArrowRight');
chk('won',await p.evaluate(()=>__t.ended())==='win',await p.evaluate(()=>__t.ended()));
await p.waitForTimeout(5000);
chk('card back + tick',await p.evaluate(()=>document.getElementById('learnOverlay').style.display==='flex'&&!!document.querySelector('#learnTile_olp .tick')));
// hint levels in a fresh run: quit and restart, check hint text
await p.click('#learnClose');await p.waitForTimeout(200);
console.log('errors',errs);console.log(ok,'passed',bad,'failed');await b.close()})()
