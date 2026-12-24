// Gugu: Aurora Isles — open-world penguin adventure.
// Explore 5 zones on foot or by sled, take 12 quests, follow the golden
// route, light lanterns, rescue chicks, dodge blizzards and thin ice.
'use strict';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
let seed = +(params.get('seed') || 7);
function rnd(){ seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const dist = (a,b)=>Math.hypot(a.x-b.x, a.y-b.y);

// ---- world scatter (deterministic) ----
const trees=[], rocks=[], houses=[], cracks=[], wolves=[];
for (let i=0;i<420;i++) trees.push({x:rnd()*WORLD.w, y:rnd()*WORLD.h, s:.7+rnd()*.9});
for (let i=0;i<130;i++) rocks.push({x:rnd()*WORLD.w, y:rnd()*WORLD.h, s:.6+rnd()});
for (let i=0;i<26;i++){ const a=rnd()*6.28, r=180+rnd()*300;
  houses.push({x:1700+Math.cos(a)*r, y:1250+Math.sin(a)*r*.7, c:['#ff8fab','#ffd166','#4cc9f0','#90be6d','#f9c74f'][i%5]}); }
for (let i=0;i<16;i++) cracks.push({x:2400+rnd()*700, y:1550+rnd()*600, r:34+rnd()*30});
for (let i=0;i<7;i++) wolves.push({x:500+rnd()*2400, y:400+rnd()*1600, a:rnd()*6.28, t:rnd()*9});
const items = [];
function scatter(kind,n,cx,cy,r){ for(let i=0;i<n;i++){ const a=rnd()*6.28,d=rnd()*r;
  items.push({kind,x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d*.75,taken:false,bob:rnd()*6}); } }
scatter('fish',60,1700,1250,1500); scatter('crystal',28,2650,520,480);
scatter('pinecone',24,650,560,430); scatter('gear',12,1500,1350,420);
const lanterns=[]; for(let i=0;i<6;i++) lanterns.push({x:330+i*95,y:2070+Math.sin(i)*60,lit:false});
const chicks=[]; for(let i=0;i<5;i++) chicks.push({x:1250+rnd()*800,y:800+rnd()*700,saved:false,a:rnd()*6});
const gates=[]; for(let i=0;i<6;i++) gates.push({x:2450+i*115,y:1750+Math.sin(i*1.4)*190,done:false});

// ---- state ----
const S = {
  mode:'play', t:0, day:.32, weather:'clear', weatherT:20,
  p:{x:1700,y:1320,vx:0,vy:0,face:1,hp:100,stam:100,sled:false,walk:0},
  gold:25, fish:0, crystals:0, score:0, combo:1, comboT:0,
  quest:null, questProg:0, done:new Set(), upgrades:new Set(),
  visited:new Set(['castle']), medals:new Set(), msg:'', msgT:0,
  cam:{x:1700,y:1250}, keys:{}, paused:false, map:false, shop:false,
  route:null, shake:0, festival:false,
};
function say(m){ S.msg=m; S.msgT=4; }
function zoneAt(x,y){ let best=ZONES[0],bd=1e9;
  for(const z of ZONES){ const d=Math.hypot(x-z.x,y-z.y); if(d<bd){bd=d;best=z;} } return best; }
function objective(){
  if(!S.quest) return NPCS.find(n=>QUESTS.some(q=>q.npc===n.id&&!S.done.has(q.id))) || NPCS[0];
  const q=S.quest;
  if(q.kind==='lantern'){ const l=lanterns.find(l=>!l.lit); if(l) return l; }
  if(q.kind==='chick'){ const c=chicks.find(c=>!c.saved); if(c) return c; }
  if(q.kind==='gate'){ const g=gates.find(g=>!g.done); if(g) return g; }
  if(q.kind==='bell') return {x:2920,y:300};
  if(q.kind==='deliver') return NPCS.find(n=>n.id==='luna');
  if(q.kind==='treasure') return {x:900,y:1600};
  if(q.kind==='festival') return {x:1700,y:1080};
  if(q.kind==='photo') return {x:2350,y:760};
  const it=items.find(i=>!i.taken&&i.kind===q.kind); if(it) return it;
  return NPCS.find(n=>n.id===q.npc);
}
function addScore(n,label){ S.score+=n*S.combo; S.combo=Math.min(5,S.combo+ (label?0.25:0)); S.comboT=6; }
function completeQuest(){
  const q=S.quest; S.done.add(q.id); S.gold+=q.reward; addScore(q.reward*4,1);
  say('✅ Quest complete: '+q.title+'  +'+q.reward+' gold!');
  if(S.done.size>=3) S.medals.add('Quest Helper');
  if(q.id===12){ S.festival=true; S.medals.add('Aurora Legend'); }
  S.quest=null; S.questProg=0; save();
}
function progress(n=1){ if(!S.quest) return; S.questProg+=n;
  if(S.questProg>=S.quest.need) completeQuest(); }
function save(){ try{ localStorage.setItem('gugu-isles', JSON.stringify(
  {gold:S.gold,score:S.score,done:[...S.done],up:[...S.upgrades],fish:S.fish})); }catch(e){} }
function load(){ try{ const d=JSON.parse(localStorage.getItem('gugu-isles')||'null');
  if(d){ S.gold=d.gold; S.score=d.score; S.done=new Set(d.done);
    S.upgrades=new Set(d.up); S.fish=d.fish; } }catch(e){} }
load();

// ---- input ----
addEventListener('keydown',e=>{ S.keys[e.key.toLowerCase()]=true;
  if(e.key==='Escape'||e.key.toLowerCase()==='p') S.paused=!S.paused;
  if(e.key.toLowerCase()==='m') S.map=!S.map;
  if(e.key.toLowerCase()==='e') interact();
  if(e.key.toLowerCase()==='f') toggleSled();
  if(e.key.toLowerCase()==='b') S.shop=!S.shop;
  if(['ArrowUp','ArrowDown',' '].includes(e.key)) e.preventDefault();
});
addEventListener('keyup',e=>S.keys[e.key.toLowerCase()]=false);
cv.addEventListener('click',e=>{ const r=cv.getBoundingClientRect();
  const mx=(e.clientX-r.left)*W/r.width, my=(e.clientY-r.top)*H/r.height;
  if(S.shop){ UPGRADES.forEach((u,i)=>{ if(mx>440&&mx<840&&my>170+i*72&&my<232+i*72) buy(u); }); }
  else { S.route={x:S.cam.x+mx-W/2, y:S.cam.y+my-H/2}; say('📍 Route set — follow the golden trail!'); }
});
function buy(u){ if(S.upgrades.has(u.id)) return say('Already owned: '+u.name);
  if(S.gold<u.cost) return say('Need '+u.cost+' gold for '+u.name);
  S.gold-=u.cost; S.upgrades.add(u.id); say('🎉 Bought '+u.name+' — '+u.desc); save(); }
function toggleSled(){ S.p.sled=!S.p.sled; say(S.p.sled?'🛷 On the sled! F to hop off':'🐧 On foot'); }
function interact(){
  const p=S.p;
  for(const n of NPCS){ if(dist(p,n)<90){
    if(S.quest && S.quest.kind==='deliver' && n.id==='luna') return progress(1);
    const q=QUESTS.find(q=>q.npc===n.id&&!S.done.has(q.id));
    if(q && !S.quest){ S.quest=q; S.questProg=0;
      say('📜 '+n.name+': "'+q.title+'" ('+q.need+') → '+q.reward+' gold'); return; }
    return say('💬 '+n.name+' ('+n.role+'): "Safe travels, Gugu!"');
  }}
  for(const l of lanterns) if(!l.lit&&dist(p,l)<70){ l.lit=true; addScore(50,1);
    say('🏮 Lantern lit!'); if(S.quest?.kind==='lantern') progress(1); return; }
  for(const c of chicks) if(!c.saved&&dist(p,c)<70){ c.saved=true; addScore(60,1);
    say('🐣 Chick rescued!'); S.medals.add('Chick Rescuer');
    if(S.quest?.kind==='chick') progress(1); return; }
  if(Math.hypot(p.x-2920,p.y-300)<100){ say('🔔 DONG! The Summit Bell rings over the isles!');
    S.medals.add('Summit Ringer'); addScore(200,1);
    if(S.quest?.kind==='bell') progress(1); return; }
  if(Math.hypot(p.x-900,p.y-1600)<100){ say('💎 Whale Arch Treasure found! +90 gold');
    if(S.quest?.kind==='treasure') progress(1); return; }
  if(Math.hypot(p.x-1700,p.y-1080)<130 && S.quest?.kind==='festival'){
    say('🎆 AURORA FESTIVAL! The whole kingdom celebrates!'); progress(1); return; }
  say('Nothing here — follow the golden route ✨');
}

// ---- update ----
function update(dt){
  if(S.paused||S.map||S.shop) return;
  S.t+=dt; S.day=(S.day+dt/240)%1; S.msgT-=dt; S.comboT-=dt;
  if(S.comboT<0) S.combo=1;
  S.weatherT-=dt;
  if(S.weatherT<0){ S.weather=['clear','snow','blizzard','aurora'][Math.floor(rnd()*4)];
    S.weatherT=18+rnd()*20; if(S.weather==='blizzard') say('🌨️ Blizzard! Find shelter or wear the Aurora Scarf'); }
  const p=S.p, k=S.keys;
  let dx=(k['d']||k['arrowright']?1:0)-(k['a']||k['arrowleft']?1:0);
  let dy=(k['s']||k['arrowdown']?1:0)-(k['w']||k['arrowup']?1:0);
  if(S.route && !dx && !dy){ const d=Math.hypot(S.route.x-p.x,S.route.y-p.y);
    if(d<24) S.route=null; else { dx=(S.route.x-p.x)/d; dy=(S.route.y-p.y)/d; } }
  const onLake = zoneAt(p.x,p.y).id==='lake';
  let speed = p.sled ? (S.upgrades.has('sled')?430:310) : (S.upgrades.has('boots')?235:190);
  if(onLake && S.upgrades.has('skates')) speed*=1.5;
  if(S.weather==='blizzard' && !S.upgrades.has('scarf')) speed*=.55;
  const run = k['shift'] && p.stam>0;
  if(run){ speed*=1.45; p.stam=Math.max(0,p.stam-dt*22); }
  else p.stam=Math.min(100,p.stam+dt*(S.upgrades.has('scarf')?20:13));
  const m=Math.hypot(dx,dy)||1;
  p.vx += ((dx/m)*speed - p.vx)*Math.min(1,dt*6);
  p.vy += ((dy/m)*speed - p.vy)*Math.min(1,dt*6);
  if(!dx&&!dy){ p.vx*=.82; p.vy*=.82; }
  p.x=clamp(p.x+p.vx*dt,40,WORLD.w-40); p.y=clamp(p.y+p.vy*dt,40,WORLD.h-40);
  if(Math.abs(p.vx)>12) p.face=p.vx>0?1:-1;
  p.walk += Math.hypot(p.vx,p.vy)*dt*.055;
  S.cam.x += (p.x-S.cam.x)*Math.min(1,dt*4);
  S.cam.y += (p.y-S.cam.y)*Math.min(1,dt*4);
  const z=zoneAt(p.x,p.y);
  if(!S.visited.has(z.id)){ S.visited.add(z.id); say('🗺️ Discovered '+z.name+'  ('+S.visited.size+'/5 zones)');
    addScore(100,1); if(S.visited.size>=5) S.medals.add('Zone Explorer'); }
  for(const it of items){ if(!it.taken && dist(p,it)<46){ it.taken=true;
    if(it.kind==='fish'){ S.fish++; S.gold+=2; if(S.fish>=10)S.medals.add('Fish Friend'); }
    if(it.kind==='crystal'){ S.crystals++; S.gold+=5; if(S.crystals>=7)S.medals.add('Crystal Collector'); }
    addScore(25,1);
    // Pickup toast carries the running collection total, so the long
    // 60-fish / 28-crystal hunts always show how far along Gugu is;
    // halfway and completion milestones pay a small gold bonus.
    let toast = ({fish:'🐟 Golden fish! +2 gold  ('+S.fish+'/60)',
      crystal:'💎 Crystal! +5 gold  ('+S.crystals+'/28)',
      pinecone:'🌰 Pinecone!',gear:'⚙️ Sled gear!'})[it.kind];
    if(it.kind==='fish' && (S.fish===30 || S.fish===60)){
      S.gold+=25; toast='🎉 '+S.fish+' golden fish! Milestone bonus +25 gold'; }
    if(it.kind==='crystal' && S.crystals===28){
      S.gold+=50; toast='💎 All 28 crystals found! Bonus +50 gold'; }
    say(toast);
    if(S.quest && S.quest.kind===it.kind) progress(1);
  }}
  for(const g of gates) if(!g.done&&dist(p,g)<60){ g.done=true; addScore(70,1);
    say('⛸️ Lake gate cleared!'); if(S.quest?.kind==='gate') progress(1); }
  for(const c of cracks) if(dist(p,c)<c.r && !p.sled){ p.hp=Math.max(20,p.hp-dt*9);
    S.shake=3; if(S.msgT<0) say('⚠️ Thin ice! Keep moving!'); }
  for(const w of wolves){ w.t-=dt; if(w.t<0){ w.a=rnd()*6.28; w.t=2+rnd()*3; }
    const d=dist(p,w);
    if(d<260){ w.x+=(p.x-w.x)/d*95*dt; w.y+=(p.y-w.y)/d*95*dt;
      if(d<52){ p.hp=Math.max(20,p.hp-dt*14); S.shake=4;
        if(S.msgT<0) say('🐺 Snow wolf! Sled away (F) or run (Shift)!'); } }
    else { w.x+=Math.cos(w.a)*42*dt; w.y+=Math.sin(w.a)*42*dt; }
    w.x=clamp(w.x,60,WORLD.w-60); w.y=clamp(w.y,60,WORLD.h-60); }
  p.hp=Math.min(100,p.hp+dt*1.6);
  S.shake=Math.max(0,S.shake-dt*14);
}

// ---- drawing helpers ----
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function penguin(x,y,s,col,crown,face,walk,sled){
  ctx.save(); ctx.translate(x,y); ctx.scale(face*s,s);
  ctx.fillStyle='rgba(10,30,60,.25)'; ctx.beginPath(); ctx.ellipse(0,26,26,8,0,0,7); ctx.fill();
  if(sled){ ctx.fillStyle='#c0392b'; rr(-34,18,68,10,5); ctx.fill();
    ctx.strokeStyle='#7b241c'; ctx.lineWidth=4; ctx.beginPath();
    ctx.moveTo(-38,32); ctx.lineTo(38,32); ctx.stroke(); }
  const bob=Math.sin(walk)*3;
  ctx.fillStyle='#17324f'; ctx.beginPath(); ctx.ellipse(0,bob,24,30,0,0,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(3,bob+6,15,21,0,0,7); ctx.fill();
  ctx.fillStyle=col; ctx.beginPath(); ctx.ellipse(-20,bob+2,8,17,.5,0,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(8,bob-18,7,0,7); ctx.fill();
  ctx.fillStyle='#10233a'; ctx.beginPath(); ctx.arc(10,bob-18,3.4,0,7); ctx.fill();
  ctx.fillStyle='#ff9f1c'; ctx.beginPath(); ctx.moveTo(15,bob-14); ctx.lineTo(27,bob-10);
  ctx.lineTo(15,bob-6); ctx.fill();
  ctx.fillStyle='#ff9f1c'; ctx.beginPath(); ctx.ellipse(-8,28,9,4,0,0,7);
  ctx.ellipse(12,28,9,4,0,0,7); ctx.fill();
  if(crown){ ctx.fillStyle='#ffd60a'; ctx.beginPath();
    ctx.moveTo(-14,bob-34); ctx.lineTo(-14,bob-48); ctx.lineTo(-5,bob-38);
    ctx.lineTo(3,bob-52); ctx.lineTo(10,bob-38); ctx.lineTo(17,bob-48);
    ctx.lineTo(17,bob-34); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#4cc9f0'; ctx.beginPath(); ctx.arc(1,bob-40,4,0,7); ctx.fill(); }
  ctx.restore();
}
function tree(x,y,s){ ctx.fillStyle='rgba(10,30,60,.2)';
  ctx.beginPath(); ctx.ellipse(x,y+16*s,20*s,6*s,0,0,7); ctx.fill();
  ctx.fillStyle='#6b4226'; ctx.fillRect(x-4*s,y,8*s,18*s);
  for(let i=0;i<3;i++){ ctx.fillStyle=['#14532d','#166534','#15803d'][i];
    ctx.beginPath(); const w=(34-i*8)*s, yy=y-i*20*s;
    ctx.moveTo(x-w/2,yy); ctx.lineTo(x+w/2,yy); ctx.lineTo(x,yy-30*s); ctx.fill(); }
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(x,y-52*s,6*s,0,7); ctx.fill(); }
function house(x,y,c){ ctx.fillStyle='rgba(10,30,60,.22)';
  ctx.beginPath(); ctx.ellipse(x,y+34,52,12,0,0,7); ctx.fill();
  ctx.fillStyle='#fdf6ec'; rr(x-42,y-28,84,62,8); ctx.fill();
  ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(x-52,y-26); ctx.lineTo(x,y-66);
  ctx.lineTo(x+52,y-26); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(x-52,y-26); ctx.lineTo(x,y-66);
  ctx.lineTo(x+52,y-26); ctx.lineTo(x+40,y-26); ctx.lineTo(x,y-56);
  ctx.lineTo(x-40,y-26); ctx.fill();
  ctx.fillStyle='#7c4a21'; rr(x-11,y+2,22,32,4); ctx.fill();
  ctx.fillStyle='#ffe08a'; rr(x-32,y-12,16,16,3); ctx.fill(); rr(x+17,y-12,16,16,3); ctx.fill(); }
function landmark(name,x,y,kind){
  ctx.save(); ctx.translate(x,y);
  ctx.fillStyle='rgba(10,30,60,.22)'; ctx.beginPath(); ctx.ellipse(0,44,70,14,0,0,7); ctx.fill();
  if(kind==='castle'){ ctx.fillStyle='#bfe6ff'; rr(-80,-90,160,135,10); ctx.fill();
    for(const dx of [-95,55]){ ctx.fillStyle='#9fd8ff'; rr(dx,-130,42,175,8); ctx.fill();
      ctx.fillStyle='#4361ee'; ctx.beginPath(); ctx.moveTo(dx-6,-128);
      ctx.lineTo(dx+21,-172); ctx.lineTo(dx+48,-128); ctx.fill(); }
    ctx.fillStyle='#4361ee'; ctx.beginPath(); ctx.moveTo(-88,-88); ctx.lineTo(0,-150);
    ctx.lineTo(88,-88); ctx.fill();
    ctx.fillStyle='#4cc9f0'; ctx.beginPath(); ctx.moveTo(0,-205); ctx.lineTo(20,-150);
    ctx.lineTo(0,-128); ctx.lineTo(-20,-150); ctx.fill();
    ctx.fillStyle='#17324f'; rr(-24,-30,48,75,20); ctx.fill();
    ctx.fillStyle='#ffe08a'; for(const dx of [-58,42]){ rr(dx,-70,18,24,4); ctx.fill(); } }
  else if(kind==='light'){ ctx.fillStyle='#fff'; rr(-20,-130,40,175,6); ctx.fill();
    ctx.fillStyle='#e63946'; ctx.fillRect(-20,-105,40,26); ctx.fillRect(-20,-55,40,26);
    ctx.fillStyle='rgba(255,224,138,.55)'; ctx.beginPath(); ctx.moveTo(0,-140);
    ctx.lineTo(190,-95); ctx.lineTo(190,-45); ctx.fill();
    ctx.fillStyle='#ffe08a'; ctx.beginPath(); ctx.arc(0,-140,17,0,7); ctx.fill(); }
  else if(kind==='spire'||kind==='gate'||kind==='shrine'){
    for(const [dx,h,c] of [[-38,95,'#7209b7'],[0,150,'#4cc9f0'],[38,80,'#f72585']]){
      ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(dx-20,45); ctx.lineTo(dx,45-h);
      ctx.lineTo(dx+20,45); ctx.fill(); ctx.fillStyle='rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.moveTo(dx,45-h); ctx.lineTo(dx+20,45); ctx.lineTo(dx+4,45); ctx.fill(); } }
  else if(kind==='obs'){ ctx.fillStyle='#5a4a8a'; rr(-55,-40,110,85,10); ctx.fill();
    ctx.fillStyle='#cfc4ff'; ctx.beginPath(); ctx.arc(0,-42,52,Math.PI,0); ctx.fill();
    ctx.strokeStyle='#ffd60a'; ctx.lineWidth=9; ctx.beginPath();
    ctx.moveTo(8,-78); ctx.lineTo(78,-128); ctx.stroke(); }
  else if(kind==='elder'){ tree(0,30,3.1); }
  else if(kind==='bell'){ ctx.fillStyle='#8a6d3b'; ctx.fillRect(-42,-95,12,140);
    ctx.fillRect(30,-95,12,140); ctx.fillRect(-52,-108,104,16);
    ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(0,-58,34,Math.PI,0);
    ctx.lineTo(38,-22); ctx.lineTo(-38,-22); ctx.fill();
    ctx.beginPath(); ctx.arc(0,-14,9,0,7); ctx.fill(); }
  else if(kind==='arch'){ ctx.strokeStyle='#f4ead5'; ctx.lineWidth=17;
    ctx.beginPath(); ctx.arc(0,45,78,Math.PI,0); ctx.stroke();
    ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(0,-28,13,0,7); ctx.fill(); }
  else if(kind==='falls'){ ctx.fillStyle='#a8dadc'; rr(-46,-110,92,155,12); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=5;
    for(let i=0;i<5;i++){ ctx.beginPath(); ctx.moveTo(-32+i*16,-105);
      ctx.lineTo(-26+i*16,38); ctx.stroke(); } }
  else { house(0,0,'#4361ee'); }
  ctx.font='bold 17px Verdana'; ctx.textAlign='center';
  ctx.fillStyle='rgba(7,20,38,.78)'; const w=ctx.measureText(name).width+22;
  rr(-w/2,52,w,28,14); ctx.fill(); ctx.fillStyle='#fff'; ctx.fillText(name,0,72);
  ctx.restore();
}
function drawWorld(){
  const cam=S.cam, ox=W/2-cam.x+(S.shake?rnd()*S.shake:0), oy=H/2-cam.y;
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#eaf7ff'); g.addColorStop(1,'#cfeaff');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.save(); ctx.translate(ox,oy);
  // sea border + island
  ctx.fillStyle='#1d6fa5'; ctx.fillRect(-700,-700,WORLD.w+1400,WORLD.h+1400);
  ctx.fillStyle='#eef9ff'; rr(0,0,WORLD.w,WORLD.h,180); ctx.fill();
  for(const z of ZONES){ ctx.fillStyle=z.col; ctx.globalAlpha=.75;
    ctx.beginPath(); ctx.ellipse(z.x,z.y,z.r,z.r*.72,0,0,7); ctx.fill(); ctx.globalAlpha=1; }
  // frozen lake
  ctx.fillStyle='#9fdcff'; ctx.beginPath(); ctx.ellipse(2750,1850,470,330,0,0,7); ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.8)'; ctx.lineWidth=3;
  for(let i=0;i<9;i++){ ctx.beginPath(); ctx.ellipse(2750,1850,90+i*44,60+i*32,0,0,7); ctx.stroke(); }
  // roads / route network
  ctx.strokeStyle='#f7d9a0'; ctx.lineCap='round';
  const roads=[[520,1950,1700,1250],[1700,1250,2650,520],[1700,1250,2750,1850],
    [650,560,1700,1250],[650,560,2650,520],[520,1950,2750,1850]];
  for(const [a,b,c,d] of roads){ ctx.lineWidth=34; ctx.beginPath();
    ctx.moveTo(a,b); ctx.quadraticCurveTo((a+c)/2+90,(b+d)/2-70,c,d); ctx.stroke(); }
  ctx.strokeStyle='#e8bd7d'; ctx.lineWidth=3; ctx.setLineDash([16,18]);
  for(const [a,b,c,d] of roads){ ctx.beginPath(); ctx.moveTo(a,b);
    ctx.quadraticCurveTo((a+c)/2+90,(b+d)/2-70,c,d); ctx.stroke(); }
  ctx.setLineDash([]);
  // golden route to objective
  const ob=objective();
  if(ob){ ctx.strokeStyle='rgba(255,183,3,.95)'; ctx.lineWidth=6; ctx.setLineDash([4,20]);
    ctx.lineDashOffset=-S.t*60; ctx.beginPath(); ctx.moveTo(S.p.x,S.p.y);
    ctx.quadraticCurveTo((S.p.x+ob.x)/2,(S.p.y+ob.y)/2-80,ob.x,ob.y); ctx.stroke();
    ctx.setLineDash([]);
    const pu=1+Math.sin(S.t*5)*.18;
    ctx.fillStyle='#ffb703'; ctx.beginPath(); ctx.arc(ob.x,ob.y-56*pu,17*pu,0,7); ctx.fill();
    ctx.fillStyle='#7c4a00'; ctx.font='bold 22px Verdana'; ctx.textAlign='center';
    ctx.fillText('!',ob.x,ob.y-48*pu); }
  for(const c of cracks){ ctx.strokeStyle='rgba(20,80,130,.75)'; ctx.lineWidth=3;
    for(let i=0;i<6;i++){ ctx.beginPath(); ctx.moveTo(c.x,c.y);
      ctx.lineTo(c.x+Math.cos(i)*c.r,c.y+Math.sin(i*2.1)*c.r*.6); ctx.stroke(); } }
  const view=(x,y,m=180)=>x>cam.x-W/2-m&&x<cam.x+W/2+m&&y>cam.y-H/2-m&&y<cam.y+H/2+m;
  for(const h of houses) if(view(h.x,h.y)) house(h.x,h.y,h.c);
  for(const t of trees) if(view(t.x,t.y)) tree(t.x,t.y,t.s);
  for(const r of rocks) if(view(r.x,r.y)){ ctx.fillStyle='#9db4c6';
    ctx.beginPath(); ctx.ellipse(r.x,r.y,22*r.s,15*r.s,0,0,7); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(r.x-4,r.y-8*r.s,14*r.s,7*r.s,0,0,7); ctx.fill(); }
  for(const [n,x,y,k] of LANDMARKS) if(view(x,y,320)) landmark(n,x,y,k);
  for(const l of lanterns){ ctx.fillStyle='#5b3a1e'; ctx.fillRect(l.x-4,l.y-52,8,58);
    ctx.fillStyle=l.lit?'#ffd60a':'#8d99ae'; rr(l.x-15,l.y-82,30,36,7); ctx.fill();
    if(l.lit){ ctx.fillStyle='rgba(255,214,10,.3)';
      ctx.beginPath(); ctx.arc(l.x,l.y-64,52+Math.sin(S.t*4)*6,0,7); ctx.fill(); } }
  for(const g of gates){ ctx.strokeStyle=g.done?'#2ec4b6':'#f72585'; ctx.lineWidth=8;
    ctx.beginPath(); ctx.arc(g.x,g.y,42,Math.PI,0); ctx.stroke();
    ctx.font='bold 20px Verdana'; ctx.textAlign='center'; ctx.fillStyle='#17324f';
    ctx.fillText(g.done?'✓':'⛸️',g.x,g.y-48); }
  for(const it of items){ if(it.taken||!view(it.x,it.y)) continue;
    const bobY=Math.sin(S.t*3+it.bob)*5; ctx.font='27px Verdana'; ctx.textAlign='center';
    ctx.fillStyle='rgba(255,214,10,.35)'; ctx.beginPath();
    ctx.arc(it.x,it.y+bobY,21,0,7); ctx.fill();
    ctx.fillText(({fish:'🐟',crystal:'💎',pinecone:'🌰',gear:'⚙️'})[it.kind],it.x,it.y+9+bobY); }
  for(const c of chicks) if(!c.saved&&view(c.x,c.y))
    penguin(c.x,c.y,.48,'#f9c74f',false,1,S.t*8, false);
  for(const n of NPCS){ if(!view(n.x,n.y)) continue;
    penguin(n.x,n.y,.92,n.col,false,1,S.t*2,false);
    const hasQ=QUESTS.some(q=>q.npc===n.id&&!S.done.has(q.id));
    if(hasQ&&!S.quest){ ctx.fillStyle='#ffb703'; ctx.beginPath();
      ctx.arc(n.x,n.y-72+Math.sin(S.t*5)*4,15,0,7); ctx.fill();
      ctx.fillStyle='#7c4a00'; ctx.font='bold 20px Verdana'; ctx.textAlign='center';
      ctx.fillText('!',n.x,n.y-65+Math.sin(S.t*5)*4); }
    ctx.font='bold 15px Verdana'; ctx.textAlign='center';
    ctx.fillStyle='rgba(7,20,38,.75)'; const w=ctx.measureText(n.name).width+18;
    rr(n.x-w/2,n.y+36,w,24,12); ctx.fill(); ctx.fillStyle='#fff';
    ctx.fillText(n.name,n.x,n.y+53); }
  for(const w of wolves) if(view(w.x,w.y)){ ctx.save(); ctx.translate(w.x,w.y);
    ctx.fillStyle='#5a6b7d'; ctx.beginPath(); ctx.ellipse(0,0,30,16,0,0,7); ctx.fill();
    ctx.beginPath(); ctx.arc(28,-8,13,0,7); ctx.fill();
    ctx.fillStyle='#334155'; ctx.beginPath(); ctx.moveTo(20,-18); ctx.lineTo(26,-32);
    ctx.lineTo(32,-18); ctx.fill();
    ctx.fillStyle='#ff5964'; ctx.beginPath(); ctx.arc(32,-10,3,0,7); ctx.fill();
    ctx.strokeStyle='#5a6b7d'; ctx.lineWidth=7; ctx.beginPath();
    ctx.moveTo(-28,0); ctx.lineTo(-46,-12); ctx.stroke(); ctx.restore(); }
  penguin(S.p.x,S.p.y,1.12,'#e63946',true,S.p.face,S.p.walk,S.p.sled);
  ctx.font='bold 16px Verdana'; ctx.textAlign='center';
  ctx.fillStyle='rgba(7,20,38,.8)'; rr(S.p.x-52,S.p.y-96,104,26,13); ctx.fill();
  ctx.fillStyle='#ffd60a'; ctx.fillText('👑 GUGU',S.p.x,S.p.y-78);
  ctx.restore();
  drawSky();
}
function drawSky(){
  const night = S.day>.72||S.day<.2, dusk = !night&&(S.day>.6||S.day<.3);
  if(night){ ctx.fillStyle=S.upgrades.has('lantern')?'rgba(8,16,54,.34)':'rgba(8,16,54,.5)';
    ctx.fillRect(0,0,W,H);
    for(let i=0;i<70;i++){ ctx.fillStyle='rgba(255,255,255,.85)';
      ctx.fillRect((i*173)%W,(i*97)%300,2.4,2.4); }
    // aurora ribbons
    for(let b=0;b<3;b++){ ctx.strokeStyle=['rgba(64,255,170,.5)','rgba(76,201,240,.45)',
      'rgba(247,37,133,.35)'][b]; ctx.lineWidth=26-b*6; ctx.beginPath();
      for(let x=0;x<=W;x+=40) ctx.lineTo(x,70+b*38+Math.sin(x/190+S.t*.7+b)*34);
      ctx.stroke(); }
    ctx.fillStyle='#fff8d6'; ctx.beginPath(); ctx.arc(1140,86,34,0,7); ctx.fill();
    ctx.fillStyle='rgba(8,16,54,.55)'; ctx.beginPath(); ctx.arc(1124,76,30,0,7); ctx.fill();
  } else if(dusk){ ctx.fillStyle='rgba(255,140,66,.16)'; ctx.fillRect(0,0,W,H); }
  if(S.weather==='snow'||S.weather==='blizzard'){
    ctx.fillStyle='rgba(255,255,255,.9)';
    const n=S.weather==='blizzard'?260:110;
    for(let i=0;i<n;i++){ const x=(i*137+S.t*(S.weather==='blizzard'?260:55))%W;
      const y=(i*89+S.t*130)%H; ctx.beginPath(); ctx.arc(x,y,2.6,0,7); ctx.fill(); }
    if(S.weather==='blizzard'){ ctx.fillStyle='rgba(220,240,255,.22)'; ctx.fillRect(0,0,W,H); } }
  if(S.festival) for(let i=0;i<46;i++){ ctx.fillStyle=['#ffd60a','#f72585','#4cc9f0','#80ffdb'][i%4];
    ctx.fillRect((i*211+S.t*40)%W,(i*67+S.t*90)%H,7,11); }
}
function bar(x,y,w,v,col,label){ ctx.fillStyle='rgba(7,20,38,.72)'; rr(x-6,y-6,w+12,34,12); ctx.fill();
  ctx.fillStyle='#28425f'; rr(x,y,w,13,7); ctx.fill();
  ctx.fillStyle=col; rr(x,y,w*clamp(v,0,100)/100,13,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 13px Verdana'; ctx.textAlign='left';
  ctx.fillText(label,x+4,y+11); }
function drawHUD(){
  const z=zoneAt(S.p.x,S.p.y);
  ctx.fillStyle='rgba(7,20,38,.82)'; rr(16,14,560,74,18); ctx.fill();
  ctx.fillStyle='#ffd60a'; ctx.font='bold 27px Verdana'; ctx.textAlign='left';
  ctx.fillText('👑 Gugu: Aurora Isles',34,48);
  ctx.fillStyle='#fff'; ctx.font='bold 17px Verdana';
  ctx.fillText(z.name+'   ⭐ '+S.score+'   🪙 '+S.gold+'   🐟 '+S.fish+'/60   💎 '+S.crystals,34,76);
  bar(16,104,210,S.p.hp,'#ef476f','❤️ HP '+Math.round(S.p.hp));
  bar(16,146,210,S.p.stam,'#06d6a0','⚡ Stamina');
  // quest card
  ctx.fillStyle='rgba(7,20,38,.85)'; rr(852,14,412,118,18); ctx.fill();
  ctx.fillStyle='#ffd60a'; ctx.font='bold 19px Verdana';
  ctx.fillText(S.quest?'📜 '+S.quest.title:'📜 Find a quest — follow !',872,46);
  ctx.fillStyle='#fff'; ctx.font='16px Verdana';
  const ob=objective(), d=ob?Math.round(dist(S.p,ob)):0;
  ctx.fillText(S.quest?('Progress '+S.questProg+'/'+S.quest.need+
    '  ·  reward '+S.quest.reward+' gold'):('Quests done '+S.done.size+'/12'),872,74);
  ctx.fillText('🧭 Objective '+d+'m · Zones '+S.visited.size+'/5 · Medals '+S.medals.size+'/10',872,100);
  ctx.fillText('🌦️ '+S.weather+' · '+(S.day>.72||S.day<.2?'🌙 Night':'☀️ Day')+
    (S.combo>1?' · 🔥 Combo x'+S.combo.toFixed(2):''),872,122);
  // minimap
  const mx=1032,my=470,mw=232,mh=172;
  ctx.fillStyle='rgba(7,20,38,.85)'; rr(mx-8,my-30,mw+16,mh+42,16); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 15px Verdana'; ctx.fillText('🗺️ Aurora Isles (M)',mx,my-10);
  ctx.fillStyle='#1d6fa5'; rr(mx,my,mw,mh,12); ctx.fill();
  ctx.fillStyle='#eef9ff'; rr(mx+8,my+8,mw-16,mh-16,26); ctx.fill();
  for(const zz of ZONES){ ctx.fillStyle=zz.col;
    ctx.beginPath(); ctx.ellipse(mx+zz.x/WORLD.w*mw,my+zz.y/WORLD.h*mh,26,19,0,0,7); ctx.fill(); }
  if(ob){ ctx.fillStyle='#ffb703'; ctx.beginPath();
    ctx.arc(mx+ob.x/WORLD.w*mw,my+ob.y/WORLD.h*mh,7+Math.sin(S.t*5)*2,0,7); ctx.fill(); }
  ctx.fillStyle='#e63946'; ctx.beginPath();
  ctx.arc(mx+S.p.x/WORLD.w*mw,my+S.p.y/WORLD.h*mh,6,0,7); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
  // controls strip
  ctx.fillStyle='rgba(7,20,38,.78)'; rr(16,664,760,42,14); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 15px Verdana';
  ctx.fillText('WASD move · Shift run · E talk/interact · F sled · M map · B shop · Click set route · P pause',30,691);
  if(S.msgT>0){ ctx.font='bold 21px Verdana'; const w=ctx.measureText(S.msg).width+44;
    ctx.fillStyle='rgba(7,20,38,.9)'; rr(W/2-w/2,600,w,46,23); ctx.fill();
    ctx.fillStyle='#ffe08a'; ctx.textAlign='center'; ctx.fillText(S.msg,W/2,630); ctx.textAlign='left'; }
}
function drawMap(){
  ctx.fillStyle='rgba(5,14,28,.93)'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 38px Verdana'; ctx.textAlign='center';
  ctx.fillText('🗺️ Aurora Isles — 5 Zones · 14 Landmarks · 12 Quests',W/2,58);
  const mx=140,my=92,mw=1000,mh=540;
  ctx.fillStyle='#1d6fa5'; rr(mx,my,mw,mh,24); ctx.fill();
  ctx.fillStyle='#eef9ff'; rr(mx+18,my+18,mw-36,mh-36,70); ctx.fill();
  for(const z of ZONES){ const x=mx+z.x/WORLD.w*mw,y=my+z.y/WORLD.h*mh;
    ctx.fillStyle=z.col; ctx.beginPath(); ctx.ellipse(x,y,118,82,0,0,7); ctx.fill();
    ctx.fillStyle='#17324f'; ctx.font='bold 21px Verdana'; ctx.fillText(z.name,x,y); }
  ctx.strokeStyle='#e8bd7d'; ctx.lineWidth=7; ctx.setLineDash([12,12]);
  const ob=objective();
  if(ob){ ctx.strokeStyle='#ffb703'; ctx.beginPath();
    ctx.moveTo(mx+S.p.x/WORLD.w*mw,my+S.p.y/WORLD.h*mh);
    ctx.lineTo(mx+ob.x/WORLD.w*mw,my+ob.y/WORLD.h*mh); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.font='19px Verdana';
  for(const [n,x,y] of LANDMARKS){ ctx.fillStyle='#4361ee';
    ctx.beginPath(); ctx.arc(mx+x/WORLD.w*mw,my+y/WORLD.h*mh,6,0,7); ctx.fill();
    ctx.fillStyle='#17324f'; ctx.fillText(n,mx+x/WORLD.w*mw,my+y/WORLD.h*mh-12); }
  ctx.fillStyle='#e63946'; ctx.beginPath();
  ctx.arc(mx+S.p.x/WORLD.w*mw,my+S.p.y/WORLD.h*mh,11,0,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 18px Verdana';
  ctx.fillText('👑 YOU',mx+S.p.x/WORLD.w*mw,my+S.p.y/WORLD.h*mh+32);
  ctx.fillStyle='#fff'; ctx.font='bold 19px Verdana';
  ctx.fillText('Golden line = route to objective · Press M to return',W/2,682);
  ctx.textAlign='left';
}
function drawShop(){
  ctx.fillStyle='rgba(5,14,28,.9)'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 38px Verdana'; ctx.textAlign='center';
  ctx.fillText('🛷 Baron\'s Sled Garage — Upgrades',W/2,86);
  ctx.fillStyle='#fff'; ctx.font='bold 22px Verdana';
  ctx.fillText('🪙 '+S.gold+' gold · click an upgrade to buy · B to close',W/2,126);
  UPGRADES.forEach((u,i)=>{ const y=170+i*72, owned=S.upgrades.has(u.id);
    ctx.fillStyle=owned?'rgba(6,214,160,.85)':'rgba(255,255,255,.94)';
    rr(440,y,400,62,16); ctx.fill();
    ctx.fillStyle='#17324f'; ctx.font='bold 23px Verdana'; ctx.textAlign='left';
    ctx.fillText(u.name,466,y+28);
    ctx.font='16px Verdana'; ctx.fillText(u.desc,466,y+50);
    ctx.textAlign='right'; ctx.font='bold 22px Verdana';
    ctx.fillText(owned?'OWNED ✓':u.cost+' 🪙',818,y+38); ctx.textAlign='left'; });
  ctx.textAlign='left';
}
function drawPause(){
  ctx.fillStyle='rgba(5,14,28,.88)'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 44px Verdana'; ctx.textAlign='center';
  ctx.fillText('⏸️ Paused — Gugu: Aurora Isles',W/2,150);
  ctx.fillStyle='#fff'; ctx.font='22px Verdana';
  const lines=['Explore 5 zones: Castle Town · Lantern Harbor · Frozen Lake',
    'Aurora Peaks · Pinewood Hollow','Complete 12 quests, collect 60 golden fish,',
    'light lanterns, rescue chicks, ring the Summit Bell!',
    'WASD move · Shift run · E interact · F sled · M map · B shop',
    'Click anywhere to set a golden route. Beware wolves, thin ice, blizzards.',
    'Quests '+S.done.size+'/12 · Zones '+S.visited.size+'/5 · Score '+S.score,
    'Press P / Esc to keep exploring'];
  lines.forEach((l,i)=>ctx.fillText(l,W/2,220+i*44));
  ctx.textAlign='left';
}
function draw(){ drawWorld(); drawHUD();
  if(S.map) drawMap(); if(S.shop) drawShop(); if(S.paused) drawPause(); }

// ---- screenshot / test hooks ----
function shot(name){
  if(name==='cover'){ S.p.x=1580;S.p.y=1300;S.cam.x=1700;S.cam.y=1220;S.day=.34;
    S.quest=QUESTS[1];S.questProg=2;S.gold=86;S.fish=14;S.crystals=3;S.score=2450;
    S.visited=new Set(['castle','harbor','pine']); say('🐣 Chick rescued! 2/5 — follow the golden route!'); }
  if(name==='map'){ S.map=true; S.quest=QUESTS[5]; S.done=new Set([1,2,3]);
    S.visited=new Set(['castle','harbor','pine','lake']); }
  if(name==='harbor'){ S.p.x=520;S.p.y=1985;S.cam.x=560;S.cam.y=1980;S.day=.78;
    S.weather='aurora'; lanterns.forEach((l,i)=>l.lit=i<4);
    S.quest=QUESTS[0];S.questProg=4;S.gold=64;S.fish=22;S.score=3180;
    say('🏮 Lantern lit! 4/6 at Lantern Harbor'); }
  if(name==='peaks'){ S.p.x=2720;S.p.y=430;S.cam.x=2680;S.cam.y=470;S.day=.82;
    S.weather='aurora'; S.quest=QUESTS[4];S.questProg=0;S.gold=142;S.fish=38;
    S.crystals=11;S.score=5860;S.done=new Set([1,2,3,4,6,7,8]);
    S.visited=new Set(['castle','harbor','pine','lake','peaks']);
    S.medals=new Set(MEDALS.slice(0,7)); say('🌌 Aurora Peaks — ring the Summit Bell!'); }
  draw();
}
window.__gugu = {
  snapshot:()=>({x:S.p.x,y:S.p.y,gold:S.gold,fish:S.fish,score:S.score,
    quest:S.quest?S.quest.title:null,prog:S.questProg,done:S.done.size,
    zones:S.visited.size,zone:zoneAt(S.p.x,S.p.y).id,map:S.map,shop:S.shop,
    paused:S.paused,sled:S.p.sled,upgrades:S.upgrades.size,medals:S.medals.size,
    lanterns:lanterns.filter(l=>l.lit).length,chicks:chicks.filter(c=>c.saved).length,
    gates:gates.filter(g=>g.done).length,items:items.length,quests:QUESTS.length}),
  teleport:(x,y)=>{S.p.x=x;S.p.y=y;S.cam.x=x;S.cam.y=y;},
  interact, toggleSled, buy:(id)=>buy(UPGRADES.find(u=>u.id===id)),
  openMap:()=>{S.map=true;}, openShop:()=>{S.shop=true;}, pause:()=>{S.paused=true;},
  give:(g)=>{S.gold+=g;}, shot, update, draw,
  data:{zones:ZONES.length,quests:QUESTS.length,landmarks:LANDMARKS.length,
    npcs:NPCS.length,upgrades:UPGRADES.length,medals:MEDALS.length},
};
const shotName=params.get('shot');
if(shotName){ shot(shotName); }
else { say('👑 Welcome to Aurora Isles! WASD move · E talk · follow the golden route'); }
let last=performance.now();
function loop(now){ const dt=Math.min(.05,(now-last)/1000); last=now;
  if(!shotName){ update(dt); draw(); } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
