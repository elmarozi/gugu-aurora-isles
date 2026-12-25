// Gugu: Aurora Isles — open-world penguin adventure.
// 5 zones, 16 quests, 14 landmarks, 8 NPCs, 3 mounts (sled / reindeer /
// aurora glider), 8 numbered aurora gates, a Frost Golem boss fight with
// snowball attacks, 60 golden fish, golden route, map + populated minimap.
'use strict';
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
let seed = +(params.get('seed') || 7);
function rnd(){ seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const dist = (a,b)=>Math.hypot(a.x-b.x, a.y-b.y);
const fmtT = s=>{ const m=Math.floor(s/60), ss=s-m*60;
  return String(m).padStart(2,'0')+':'+ss.toFixed(1).padStart(4,'0'); };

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
const skateGates=[]; for(let i=0;i<6;i++) skateGates.push({x:2450+i*115,y:1850+Math.sin(i*1.4)*190,done:false});
const auroraGates = AURORA_GATES.map(g=>({...g, done:false}));
const photoSpots = PHOTO_SPOTS.map(s=>({...s, shot:false}));

// ---- state ----
const S = {
  mode:'play', t:0, day:.32, weather:'clear', weatherT:20,
  p:{x:1700,y:1320,vx:0,vy:0,face:1,hp:100,stam:100,mount:'foot',walk:0,alt:0,atkCd:0},
  gold:25, fish:0, crystals:0, score:0, combo:1, comboT:0,
  quest:null, questProg:0, done:new Set(), upgrades:new Set(),
  visited:new Set(['castle']), medals:new Set(['First Steps']), msg:'', msgT:0,
  cam:{x:1700,y:1250}, keys:{}, paused:false, map:false, shop:false,
  route:null, shake:0, festival:false,
  boss:{x:BOSS.x,y:BOSS.y,hp:BOSS.hp,max:BOSS.hp,awake:false,defeated:false,
        phase:1,flash:0,volleyT:1.6,ringT:3.2,walk:0,face:-1},
  shots:[], shards:[], rings:[], floats:[], parts:[],
  gateIdx:0, gateTimer:0, gateRunning:false, gateBest:null,
};
function say(m){ S.msg=m; S.msgT=4; }
function zoneAt(x,y){ let best=ZONES[0],bd=1e9;
  for(const z of ZONES){ const d=Math.hypot(x-z.x,y-z.y); if(d<bd){bd=d;best=z;} } return best; }
function mountDef(id){ return MOUNTS.find(m=>m.id===id) || null; }
function mountSpeed(){
  const p=S.p;
  if(p.mount==='sled') return S.upgrades.has('sled')?435:310;
  if(p.mount==='reindeer') return p.stam>1?390:230;
  if(p.mount==='glider') return 355;
  return S.upgrades.has('boots')?238:190;
}
function nextGate(){ return auroraGates[S.gateIdx] || null; }
function objective(){
  if(!S.quest) return NPCS.find(n=>QUESTS.some(q=>q.npc===n.id&&!S.done.has(q.id))) || NPCS[0];
  const q=S.quest;
  if(q.kind==='lantern'){ const l=lanterns.find(l=>!l.lit); if(l) return l; }
  if(q.kind==='chick'){ const c=chicks.find(c=>!c.saved); if(c) return c; }
  if(q.kind==='skate'){ const g=skateGates.find(g=>!g.done); if(g) return g; }
  if(q.kind==='aurora'){ const g=nextGate(); if(g) return g; }
  if(q.kind==='boss') return S.boss;
  if(q.kind==='reindeer') return {x:560,y:1980};
  if(q.kind==='gliderphoto'){ const s=photoSpots.find(s=>!s.shot); if(s) return s; }
  if(q.kind==='bell') return {x:2920,y:300};
  if(q.kind==='deliver') return NPCS.find(n=>n.id==='luna');
  if(q.kind==='treasure') return {x:900,y:1600};
  if(q.kind==='festival') return {x:1700,y:1080};
  if(q.kind==='photo') return {x:2350,y:760};
  const it=items.find(i=>!i.taken&&i.kind===q.kind); if(it) return it;
  return NPCS.find(n=>n.id===q.npc);
}
function addScore(n,label){ S.score+=n*S.combo; S.combo=Math.min(5,S.combo+(label?0.25:0)); S.comboT=6; }
function floatText(x,y,txt,col){ S.floats.push({x,y,txt,col:col||'#fff',t:1.1}); }
function burst(x,y,col,n){ for(let i=0;i<(n||14);i++){ const a=rnd()*6.28,v=60+rnd()*190;
  S.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,t:.7+rnd()*.5,col}); } }
function completeQuest(){
  const q=S.quest; S.done.add(q.id); S.gold+=q.reward; addScore(q.reward*4,1);
  say('Quest complete: '+q.title+'  +'+q.reward+' gold!');
  if(S.done.size>=3) S.medals.add('Quest Helper');
  if(q.id===12){ S.festival=true; S.medals.add('Aurora Legend'); }
  S.quest=null; S.questProg=0; save();
}
function progress(n=1){ if(!S.quest) return; S.questProg+=n;
  if(S.questProg>=S.quest.need) completeQuest(); }
function save(){ try{ localStorage.setItem('gugu-isles', JSON.stringify(
  {gold:S.gold,score:S.score,done:[...S.done],up:[...S.upgrades],fish:S.fish,
   best:S.gateBest})); }catch(e){} }
function load(){ try{ const d=JSON.parse(localStorage.getItem('gugu-isles')||'null');
  if(d){ S.gold=d.gold; S.score=d.score; S.done=new Set(d.done);
    S.upgrades=new Set(d.up); S.fish=d.fish; S.gateBest=d.best||null; } }catch(e){} }
load();

// ---- mounts / combat / gates ----
function setMount(id){
  const p=S.p;
  p.mount = (p.mount===id) ? 'foot' : id;
  if(p.mount!=='foot') S.medals.add('Mount Master');
  const m=mountDef(p.mount);
  say(m ? m.name+'! Speed '+mountSpeed()+' — press '+m.key+' to hop off'
        : 'On foot — F sled · R reindeer · G glider');
}
function attack(){
  const p=S.p;
  if(p.atkCd>0 || S.paused || S.map || S.shop) return;
  p.atkCd=.3;
  const b=S.boss;
  let ang = p.face>0?0:Math.PI;
  if(!b.defeated && dist(p,b)<820) ang=Math.atan2((b.y-40)-(p.y-p.alt), b.x-p.x);
  S.shots.push({x:p.x+p.face*26, y:p.y-p.alt-18,
    vx:Math.cos(ang)*640, vy:Math.sin(ang)*640, t:1.4});
}
function damageBoss(n, hx, hy){
  const b=S.boss;
  if(b.defeated) return;
  b.awake=true; b.hp=Math.max(0,b.hp-n); b.flash=.18;
  floatText(hx!==undefined?hx:b.x, (hy!==undefined?hy:b.y-120), '-'+n, '#ffe08a');
  burst(b.x,b.y-70,'#bfe9ff',8);
  if(b.phase===1 && b.hp<=b.max/2 && b.hp>0){
    b.phase=2; S.shake=8; say('FROST GOLEM ENRAGED! Phase 2 — faster volleys + shockwaves!');
    burst(b.x,b.y-80,'#ff5964',30);
  }
  if(b.hp<=0){
    b.defeated=true; b.awake=false; S.gold+=200; addScore(1000,1);
    S.medals.add('Golem Slayer'); S.shake=10;
    burst(b.x,b.y-80,'#ffd60a',46); burst(b.x,b.y-40,'#80ffdb',30);
    say('FROST GOLEM DEFEATED! +200 gold · Golem Slayer medal!');
    if(S.quest && S.quest.kind==='boss') progress(1);
    save();
  }
}
function passAuroraGate(g){
  g.done=true; S.gateIdx++;
  if(g.n===1){ S.gateRunning=true; S.gateTimer=0; }
  addScore(90,1); burst(g.x,g.y-70,'#80ffdb',22);
  if(S.gateIdx>=8){
    S.gateRunning=false;
    if(!S.gateBest || S.gateTimer<S.gateBest) S.gateBest=S.gateTimer;
    S.medals.add('Aurora Gate Runner'); S.gold+=60;
    say('ALL 8 AURORA GATES! Time '+fmtT(S.gateTimer)+' · Best '+fmtT(S.gateBest)+' · +60 gold');
    save();
  } else {
    say('Aurora Gate '+g.n+'/8 cleared! Next: Gate '+(g.n+1)+' — follow the golden arrow');
  }
  if(S.quest && S.quest.kind==='aurora') progress(1);
}

// ---- input ----
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(); S.keys[k]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  if(e.repeat) return;
  if(e.key==='Escape'||k==='p') S.paused=!S.paused;
  if(k==='m') S.map=!S.map;
  if(k==='e') interact();
  if(k==='f') setMount('sled');
  if(k==='r') setMount('reindeer');
  if(k==='g') setMount('glider');
  if(k==='b') S.shop=!S.shop;
  if(e.key===' '||k==='j') attack();
});
addEventListener('keyup',e=>S.keys[e.key.toLowerCase()]=false);
cv.addEventListener('click',e=>{ const r=cv.getBoundingClientRect();
  const mx=(e.clientX-r.left)*W/r.width, my=(e.clientY-r.top)*H/r.height;
  if(S.shop){ UPGRADES.forEach((u,i)=>{ if(mx>712&&mx<1224&&my>168+i*76&&my<232+i*76) buy(u); }); }
  else { S.route={x:S.cam.x+mx-W/2, y:S.cam.y+my-H/2}; say('Route set — follow the golden trail!'); }
});
function buy(u){ if(!u) return; if(S.upgrades.has(u.id)) return say('Already owned: '+u.name);
  if(S.gold<u.cost) return say('Need '+u.cost+' gold for '+u.name);
  S.gold-=u.cost; S.upgrades.add(u.id); say('Bought '+u.name+' — '+u.desc); save(); }
function interact(){
  const p=S.p;
  for(const n of NPCS){ if(dist(p,n)<95){
    if(S.quest && S.quest.kind==='deliver' && n.id==='luna') return progress(1);
    const q=QUESTS.find(q=>q.npc===n.id&&!S.done.has(q.id));
    if(q && !S.quest){ S.quest=q;
      S.questProg = q.kind==='aurora' ? S.gateIdx : 0;
      if(q.kind==='boss' && S.boss.defeated){ S.questProg=0; return progress(1); }
      say(n.name+': "'+q.title+'" ('+q.need+') -> '+q.reward+' gold'); return; }
    return say(n.name+' ('+n.role+'): "Safe travels, Gugu!"');
  }}
  for(const l of lanterns) if(!l.lit&&dist(p,l)<70){ l.lit=true; addScore(50,1);
    say('Lantern lit!'); if(S.quest?.kind==='lantern') progress(1); return; }
  for(const c of chicks) if(!c.saved&&dist(p,c)<70){ c.saved=true; addScore(60,1);
    say('Chick rescued!'); S.medals.add('Chick Rescuer');
    if(S.quest?.kind==='chick') progress(1); return; }
  if(Math.hypot(p.x-2920,p.y-300)<100){ say('DONG! The Summit Bell rings over the isles!');
    S.medals.add('Summit Ringer'); addScore(200,1);
    if(S.quest?.kind==='bell') progress(1); return; }
  if(Math.hypot(p.x-900,p.y-1600)<100){ say('Whale Arch Treasure found! +90 gold');
    if(S.quest?.kind==='treasure') progress(1); return; }
  if(Math.hypot(p.x-1700,p.y-1080)<130 && S.quest?.kind==='festival'){
    say('AURORA FESTIVAL! The whole kingdom celebrates!'); progress(1); return; }
  say('Nothing here — follow the golden route');
}

// ---- update ----
function updateBoss(dt){
  const b=S.boss, p=S.p;
  b.flash=Math.max(0,b.flash-dt);
  if(b.defeated) return;
  const d=dist(p,b);
  if(!b.awake && d<620){ b.awake=true;
    say('FROST GOLEM, Warden of the Aurora! Throw snowballs — SPACE / J'); S.shake=6; }
  if(!b.awake) return;
  if(d>860){ b.awake=false; return; }
  b.face = p.x>=b.x?1:-1; b.walk+=dt*(b.phase===2?7:4);
  const spd = b.phase===2?88:52;
  if(d>210){ b.x+=(p.x-b.x)/d*spd*dt; b.y+=(p.y-b.y)/d*spd*dt; }
  b.x=clamp(b.x,BOSS.x-BOSS.arena,BOSS.x+BOSS.arena);
  b.y=clamp(b.y,BOSS.y-BOSS.arena*.8,BOSS.y+BOSS.arena*.8);
  // attack 1: ice-shard volleys
  b.volleyT-=dt;
  if(b.volleyT<=0){
    b.volleyT = b.phase===2?1.35:2.2;
    const base=Math.atan2(p.y-(b.y-90), p.x-b.x), n=b.phase===2?7:5;
    for(let i=0;i<n;i++){ const a=base+(i-(n-1)/2)*.17;
      S.shards.push({x:b.x,y:b.y-90,vx:Math.cos(a)*330,vy:Math.sin(a)*330,t:2.4}); }
    say(b.phase===2?'ENRAGED ice-shard volley! Dodge!':'Ice-shard volley! Dodge!');
  }
  // attack 2: expanding shockwave rings (glider flies over them)
  b.ringT-=dt;
  if(b.ringT<=0){
    b.ringT = b.phase===2?2.7:4.1;
    S.rings.push({x:b.x,y:b.y,r:30,max:430,hit:false});
    if(b.phase===2) S.rings.push({x:b.x,y:b.y,r:-90,max:430,hit:false});
    say('Shockwave ring! Glide (G) over it or run clear!');
  }
}
function update(dt){
  if(S.paused||S.map||S.shop) return;
  S.t+=dt; S.day=(S.day+dt/240)%1; S.msgT-=dt; S.comboT-=dt;
  if(S.comboT<0) S.combo=1;
  if(S.gateRunning) S.gateTimer+=dt;
  S.weatherT-=dt;
  if(S.weatherT<0){ S.weather=['clear','snow','blizzard','aurora'][Math.floor(rnd()*4)];
    S.weatherT=18+rnd()*20; if(S.weather==='blizzard') say('Blizzard! Find shelter or wear the Aurora Scarf'); }
  const p=S.p, k=S.keys;
  p.atkCd=Math.max(0,p.atkCd-dt);
  let dx=(k['d']||k['arrowright']?1:0)-(k['a']||k['arrowleft']?1:0);
  let dy=(k['s']||k['arrowdown']?1:0)-(k['w']||k['arrowup']?1:0);
  if(S.route && !dx && !dy){ const d=Math.hypot(S.route.x-p.x,S.route.y-p.y);
    if(d<24) S.route=null; else { dx=(S.route.x-p.x)/d; dy=(S.route.y-p.y)/d; } }
  const moving = !!(dx||dy);
  const onLake = zoneAt(p.x,p.y).id==='lake';
  let speed = mountSpeed();
  if(onLake && S.upgrades.has('skates') && p.mount!=='glider') speed*=1.35;
  if(p.mount==='reindeer' && onLake) speed*=.72;      // hooves slip on ice
  if(S.weather==='blizzard' && !S.upgrades.has('scarf') && p.mount!=='glider') speed*=.55;
  const run = k['shift'] && p.stam>0 && p.mount==='foot';
  if(run) speed*=1.45;
  // stamina: sprint / reindeer / glider drain it, foot & sled refill it
  if(run) p.stam=Math.max(0,p.stam-dt*22);
  else if(p.mount==='reindeer' && moving) p.stam=Math.max(0,p.stam-dt*9);
  else if(p.mount==='glider') p.stam=Math.max(0,p.stam-dt*13);
  else p.stam=Math.min(100,p.stam+dt*(S.upgrades.has('scarf')?22:15));
  if(p.mount==='glider' && p.stam<=0){ p.mount='foot'; say('Glider stamina empty — landed!'); }
  const altT = p.mount==='glider'?52:0;
  p.alt += (altT-p.alt)*Math.min(1,dt*5);
  const m=Math.hypot(dx,dy)||1;
  p.vx += ((dx/m)*speed - p.vx)*Math.min(1,dt*6);
  p.vy += ((dy/m)*speed - p.vy)*Math.min(1,dt*6);
  if(!moving){ p.vx*=.82; p.vy*=.82; }
  p.x=clamp(p.x+p.vx*dt,40,WORLD.w-40); p.y=clamp(p.y+p.vy*dt,40,WORLD.h-40);
  if(Math.abs(p.vx)>12) p.face=p.vx>0?1:-1;
  p.walk += Math.hypot(p.vx,p.vy)*dt*.055;
  S.cam.x += (p.x-S.cam.x)*Math.min(1,dt*4);
  S.cam.y += (p.y-S.cam.y)*Math.min(1,dt*4);
  const z=zoneAt(p.x,p.y);
  if(!S.visited.has(z.id)){ S.visited.add(z.id); say('Discovered '+z.name+'  ('+S.visited.size+'/5 zones)');
    addScore(100,1); if(S.visited.size>=5) S.medals.add('Zone Explorer'); }
  for(const it of items){ if(!it.taken && dist(p,it)<46){ it.taken=true;
    if(it.kind==='fish'){ S.fish++; S.gold+=2; if(S.fish>=10)S.medals.add('Fish Friend'); }
    if(it.kind==='crystal'){ S.crystals++; S.gold+=5; if(S.crystals>=7)S.medals.add('Crystal Collector'); }
    addScore(25,1);
    let toast = ({fish:'Golden fish! +2 gold  ('+S.fish+'/60)',
      crystal:'Crystal! +5 gold  ('+S.crystals+'/28)',
      pinecone:'Pinecone!',gear:'Sled gear!'})[it.kind];
    if(it.kind==='fish' && (S.fish===30 || S.fish===60)){
      S.gold+=25; toast=S.fish+' golden fish! Milestone bonus +25 gold'; }
    if(it.kind==='crystal' && S.crystals===28){
      S.gold+=50; toast='All 28 crystals found! Bonus +50 gold'; }
    say(toast);
    if(S.quest && S.quest.kind===it.kind) progress(1);
  }}
  for(const g of skateGates) if(!g.done&&dist(p,g)<60){ g.done=true; addScore(70,1);
    say('Lake skate gate cleared!'); if(S.quest?.kind==='skate') progress(1); }
  // aurora gates: strictly in numbered order
  const ng=nextGate();
  if(ng && dist(p,ng)<82) passAuroraGate(ng);
  // reindeer delivery + glider photo safari
  if(S.quest?.kind==='reindeer' && p.mount==='reindeer' &&
     Math.hypot(p.x-560,p.y-1980)<110){ say('Reindeer delivery arrived at Lantern Harbor!'); progress(1); }
  if(S.quest?.kind==='gliderphoto' && p.mount==='glider'){
    for(const s of photoSpots) if(!s.shot && dist(p,s)<110){
      s.shot=true; addScore(80,1); burst(s.x,s.y,'#ffd60a',16);
      say('Glider photo: '+s.name+'! ('+photoSpots.filter(x=>x.shot).length+'/4)');
      progress(1); break; }
  }
  if(p.alt<20) for(const c of cracks) if(dist(p,c)<c.r && p.mount==='foot'){
    p.hp=Math.max(20,p.hp-dt*9); S.shake=3;
    if(S.msgT<0) say('Thin ice! Sled (F) or glide (G) over it!'); }
  for(const w of wolves){ w.t-=dt; if(w.t<0){ w.a=rnd()*6.28; w.t=2+rnd()*3; }
    const d=dist(p,w);
    if(d<260 && p.alt<20){ w.x+=(p.x-w.x)/d*95*dt; w.y+=(p.y-w.y)/d*95*dt;
      if(d<52){ p.hp=Math.max(20,p.hp-dt*14); S.shake=4;
        if(S.msgT<0) say('Snow wolf! Sled, reindeer or glide away!'); } }
    else { w.x+=Math.cos(w.a)*42*dt; w.y+=Math.sin(w.a)*42*dt; }
    w.x=clamp(w.x,60,WORLD.w-60); w.y=clamp(w.y,60,WORLD.h-60); }
  updateBoss(dt);
  // player snowballs
  for(const s of S.shots){ s.x+=s.vx*dt; s.y+=s.vy*dt; s.t-=dt;
    const b=S.boss;
    if(!b.defeated && s.t>0 && Math.hypot(s.x-b.x,s.y-(b.y-70))<105){
      s.t=0; damageBoss(13,s.x,s.y-16); addScore(15,1); } }
  S.shots=S.shots.filter(s=>s.t>0);
  // boss shards
  for(const s of S.shards){ s.x+=s.vx*dt; s.y+=s.vy*dt; s.t-=dt;
    if(s.t>0 && Math.hypot(s.x-p.x,s.y-(p.y-p.alt))<40){
      s.t=0; p.hp=Math.max(20,p.hp-9); S.shake=5;
      floatText(p.x,p.y-p.alt-70,'-9','#ff8fab'); } }
  S.shards=S.shards.filter(s=>s.t>0);
  // shockwave rings
  for(const r of S.rings){ r.r+=265*dt;
    if(!r.hit && r.r>0 && Math.abs(dist(p,r)-r.r)<34 && p.alt<20){
      r.hit=true; p.hp=Math.max(20,p.hp-12); S.shake=7;
      floatText(p.x,p.y-80,'SHOCKWAVE -12','#ff8fab'); } }
  S.rings=S.rings.filter(r=>r.r<r.max);
  for(const f of S.floats){ f.y-=46*dt; f.t-=dt; }
  S.floats=S.floats.filter(f=>f.t>0);
  for(const pt of S.parts){ pt.x+=pt.vx*dt; pt.y+=pt.vy*dt; pt.vy+=240*dt; pt.t-=dt; }
  S.parts=S.parts.filter(pt=>pt.t>0);
  p.hp=Math.min(100,p.hp+dt*1.6);
  S.shake=Math.max(0,S.shake-dt*14);
}

// ---- drawing helpers ----
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function label(x,y,txt,size,fg,bg){
  ctx.font='bold '+size+'px Verdana'; ctx.textAlign='center';
  const w=ctx.measureText(txt).width+22;
  ctx.fillStyle=bg||'rgba(7,20,38,.82)'; rr(x-w/2,y-size-7,w,size+14,12); ctx.fill();
  ctx.fillStyle=fg||'#fff'; ctx.fillText(txt,x,y); ctx.textAlign='left';
}
function penguin(x,y,s,col,crown,face,walk){
  ctx.save(); ctx.translate(x,y); ctx.scale(face*s,s);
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
function drawMountAndGugu(){
  const p=S.p, x=p.x, y=p.y;
  // ground shadow (stays on the ground while gliding)
  ctx.fillStyle='rgba(10,30,60,.3)'; ctx.beginPath();
  ctx.ellipse(x,y+30,p.mount==='glider'?30:36,9,0,0,7); ctx.fill();
  if(p.mount==='sled'){
    ctx.save(); ctx.translate(x,y+16); ctx.scale(p.face,1);
    ctx.fillStyle='#c0392b'; rr(-42,4,84,13,6); ctx.fill();
    ctx.strokeStyle='#7b241c'; ctx.lineWidth=5; ctx.beginPath();
    ctx.moveTo(-46,24); ctx.lineTo(40,24); ctx.quadraticCurveTo(54,24,54,10); ctx.stroke();
    ctx.restore();
    penguin(x,y-8,1.12,'#e63946',true,p.face,p.walk);
  } else if(p.mount==='reindeer'){
    ctx.save(); ctx.translate(x,y+2); ctx.scale(p.face*1.28,1.28);
    const gallop=Math.sin(p.walk*1.6)*7;
    ctx.strokeStyle='#7c4a21'; ctx.lineWidth=8; ctx.lineCap='round';
    for(const [lx,ph] of [[-30,0],[-16,3],[24,3],[38,0]]){
      ctx.beginPath(); ctx.moveTo(lx,8); ctx.lineTo(lx+Math.sin(p.walk*1.6+ph)*10,36); ctx.stroke(); }
    ctx.fillStyle='#a9713d'; ctx.beginPath(); ctx.ellipse(0,-4+gallop*.3,48,24,0,0,7); ctx.fill();
    ctx.fillStyle='#c98d54'; ctx.beginPath(); ctx.ellipse(2,2,36,16,0,0,7); ctx.fill();
    ctx.fillStyle='#a9713d'; ctx.beginPath(); ctx.ellipse(52,-26,17,13,-.4,0,7); ctx.fill();
    ctx.fillStyle='#e63946'; ctx.beginPath(); ctx.arc(67,-22,6,0,7); ctx.fill();
    ctx.fillStyle='#10233a'; ctx.beginPath(); ctx.arc(55,-30,3.4,0,7); ctx.fill();
    ctx.strokeStyle='#6b4226'; ctx.lineWidth=5;
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(46,-36);
      ctx.lineTo(36+s*6,-62); ctx.moveTo(41,-50); ctx.lineTo(28+s*8,-58);
      ctx.moveTo(38,-58); ctx.lineTo(40+s*10,-72); ctx.stroke(); }
    ctx.fillStyle='#e63946'; rr(-20,-30,42,16,6); ctx.fill();   // saddle blanket
    ctx.fillStyle='#ffd60a'; ctx.beginPath(); ctx.arc(30,-12,6,0,7); ctx.fill();
    ctx.restore();
    penguin(x-16,y-52,1.05,'#e63946',true,p.face,p.walk);
  } else if(p.mount==='glider'){
    const gy=y-p.alt;
    ctx.save(); ctx.translate(x,gy); ctx.scale(p.face,1);
    const flap=Math.sin(S.t*6)*10;
    for(const s of [-1,1]){
      const grd=ctx.createLinearGradient(0,0,s*105,0);
      grd.addColorStop(0,'#4361ee'); grd.addColorStop(.6,'#4cc9f0'); grd.addColorStop(1,'#80ffdb');
      ctx.fillStyle=grd; ctx.beginPath();
      ctx.moveTo(0,-16); ctx.quadraticCurveTo(s*74,-50-flap,s*128,-20-flap);
      ctx.quadraticCurveTo(s*58,-2,0,4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,.75)'; ctx.lineWidth=3; ctx.stroke();
    }
    ctx.strokeStyle='#ffd60a'; ctx.lineWidth=4; ctx.beginPath();
    ctx.moveTo(-30,16); ctx.lineTo(34,16); ctx.stroke();
    ctx.restore();
    penguin(x,gy-4,1.08,'#e63946',true,p.face,p.walk);
  } else {
    penguin(x,y,1.12,'#e63946',true,p.face,p.walk);
  }
  const ly = y-p.alt-(p.mount==='reindeer'?104:88);
  label(x,ly,'GUGU',16,'#ffd60a');
}
function drawBoss(){
  const b=S.boss;
  // arena ring + ice spikes + sign
  ctx.strokeStyle='rgba(76,201,240,.8)'; ctx.lineWidth=6; ctx.setLineDash([18,14]);
  ctx.beginPath(); ctx.ellipse(BOSS.x,BOSS.y+40,BOSS.arena,BOSS.arena*.78,0,0,7); ctx.stroke();
  ctx.setLineDash([]);
  for(let i=0;i<14;i++){ const a=i/14*6.283;
    const sx=BOSS.x+Math.cos(a)*BOSS.arena, sy=BOSS.y+40+Math.sin(a)*BOSS.arena*.78;
    ctx.fillStyle='#a8e6ff'; ctx.beginPath();
    ctx.moveTo(sx-16,sy+14); ctx.lineTo(sx,sy-44-(i%3)*14); ctx.lineTo(sx+16,sy+14); ctx.fill(); }
  if(b.defeated){
    ctx.fillStyle='#9db4c6';
    for(const [dx,dy,s] of [[-70,26,46],[0,34,62],[74,24,42],[-24,8,34],[38,4,30]]){
      ctx.beginPath(); ctx.ellipse(BOSS.x+dx,BOSS.y+dy,s,s*.55,0,0,7); ctx.fill(); }
    label(BOSS.x,BOSS.y-46,'FROST GOLEM DEFEATED',18,'#80ffdb');
    return;
  }
  const x=b.x, y=b.y, enr=b.phase===2;
  ctx.save(); ctx.translate(x,y); ctx.scale(b.face,1);
  ctx.fillStyle='rgba(10,30,60,.35)'; ctx.beginPath(); ctx.ellipse(0,58,96,20,0,0,7); ctx.fill();
  if(enr){ ctx.fillStyle='rgba(255,60,80,'+(0.16+Math.sin(S.t*7)*.07)+')';
    ctx.beginPath(); ctx.arc(0,-70,138,0,7); ctx.fill(); }
  const sway=Math.sin(b.walk)*5, body=b.flash>0?'#ffffff':(enr?'#8fb8d8':'#bfe6ff');
  // legs
  ctx.fillStyle='#7fb2d9';
  rr(-62,18,44,44,10); ctx.fill(); rr(20,18,44,44,10); ctx.fill();
  // torso: stacked ice slabs
  ctx.fillStyle=body; ctx.beginPath();
  ctx.moveTo(-78,34); ctx.lineTo(-62,-78); ctx.lineTo(0,-102); ctx.lineTo(64,-78);
  ctx.lineTo(80,34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(23,50,79,.35)'; ctx.lineWidth=4; ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,.55)'; ctx.beginPath();
  ctx.moveTo(-62,-78); ctx.lineTo(0,-102); ctx.lineTo(-6,34); ctx.lineTo(-78,34); ctx.fill();
  // glowing core
  const pulse=1+Math.sin(S.t*6)*.15;
  ctx.fillStyle=enr?'#ff5964':'#4cc9f0'; ctx.beginPath();
  ctx.moveTo(0,-66*pulse); ctx.lineTo(24,-30); ctx.lineTo(0,8); ctx.lineTo(-24,-30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(0,-30,8,0,7); ctx.fill();
  // arms with fists
  for(const s of [-1,1]){
    ctx.fillStyle=body; ctx.save(); ctx.translate(s*70,-66);
    ctx.rotate(s*(.5+Math.sin(b.walk+s)*.16));
    rr(-20,0,40,104,16); ctx.fill();
    ctx.fillStyle=enr?'#ff8fab':'#dff4ff'; ctx.beginPath(); ctx.arc(0,112,30,0,7); ctx.fill();
    ctx.restore();
  }
  // head + ice crown shards
  ctx.fillStyle=body; rr(-42,-168+sway*.4,84,74,16); ctx.fill();
  ctx.strokeStyle='rgba(23,50,79,.35)'; ctx.stroke();
  for(let i=0;i<5;i++){ const dx=-40+i*20, h=34+((i*37)%30)+(enr?16:0);
    ctx.fillStyle=enr?'#ff8fab':'#a8e6ff'; ctx.beginPath();
    ctx.moveTo(dx-11,-164+sway*.4); ctx.lineTo(dx,-164-h+sway*.4);
    ctx.lineTo(dx+11,-164+sway*.4); ctx.fill(); }
  ctx.fillStyle=enr?'#ff2244':'#17324f';
  ctx.beginPath(); ctx.arc(-17,-136+sway*.4,7,0,7); ctx.arc(19,-136+sway*.4,7,0,7); ctx.fill();
  ctx.strokeStyle='#17324f'; ctx.lineWidth=6; ctx.beginPath();
  ctx.moveTo(-20,-112+sway*.4); ctx.lineTo(22,-112+sway*.4); ctx.stroke();
  ctx.fillStyle='#fff';
  for(const dx of [-14,0,14]){ ctx.beginPath();
    ctx.moveTo(dx-6,-112+sway*.4); ctx.lineTo(dx,-96+sway*.4); ctx.lineTo(dx+6,-112+sway*.4); ctx.fill(); }
  ctx.restore();
  label(x,y-226,'FROST GOLEM'+(enr?' — ENRAGED!':''),19,enr?'#ff8fab':'#a8e6ff');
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
    ctx.fillStyle='rgba(255,224,138,.45)'; ctx.beginPath(); ctx.moveTo(0,-140);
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
  ctx.restore();
  label(x,y+76,name,16,'#fff');
}
function drawAuroraGate(g){
  const isNext = nextGate()===g, done=g.done;
  const pulse = isNext?1+Math.sin(S.t*5)*.07:1;
  ctx.save(); ctx.translate(g.x,g.y-58); ctx.scale(pulse,pulse);
  ctx.strokeStyle = done?'rgba(46,196,182,.95)':isNext?'#ffb703':'rgba(139,92,246,.75)';
  ctx.lineWidth = isNext?15:11;
  ctx.beginPath(); ctx.arc(0,0,66,0,7); ctx.stroke();
  ctx.strokeStyle = done?'rgba(128,255,219,.8)':isNext?'#ffe08a':'rgba(76,201,240,.7)';
  ctx.lineWidth=5; ctx.beginPath(); ctx.arc(0,0,52,0,7); ctx.stroke();
  for(let i=0;i<8;i++){ const a=i/8*6.283+S.t*(isNext?.9:.25);
    ctx.fillStyle=['#80ffdb','#4cc9f0','#f72585','#ffd60a'][i%4];
    ctx.beginPath(); ctx.arc(Math.cos(a)*66,Math.sin(a)*66,6,0,7); ctx.fill(); }
  ctx.fillStyle = done?'#2ec4b6':isNext?'#ffb703':'#4361ee';
  ctx.beginPath(); ctx.arc(0,-84,24,0,7); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.stroke();
  ctx.fillStyle='#fff'; ctx.font='bold 27px Verdana'; ctx.textAlign='center';
  ctx.fillText(done?'✓':String(g.n),0,-75);
  ctx.restore();
  if(isNext) label(g.x,g.y+52,'AURORA GATE '+g.n+' / 8',16,'#ffe08a');
}
function drawWorld(){
  const cam=S.cam, ox=W/2-cam.x+(S.shake?(rnd()-.5)*S.shake*2:0), oy=H/2-cam.y;
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#eaf7ff'); g.addColorStop(1,'#cfeaff');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.save(); ctx.translate(ox,oy);
  ctx.fillStyle='#1d6fa5'; ctx.fillRect(-700,-700,WORLD.w+1400,WORLD.h+1400);
  ctx.fillStyle='#eef9ff'; rr(0,0,WORLD.w,WORLD.h,180); ctx.fill();
  for(const z of ZONES){ ctx.fillStyle=z.col; ctx.globalAlpha=.8;
    ctx.beginPath(); ctx.ellipse(z.x,z.y,z.r,z.r*.72,0,0,7); ctx.fill(); ctx.globalAlpha=1; }
  ctx.fillStyle='#9fdcff'; ctx.beginPath(); ctx.ellipse(2750,1850,470,330,0,0,7); ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.8)'; ctx.lineWidth=3;
  for(let i=0;i<9;i++){ ctx.beginPath(); ctx.ellipse(2750,1850,90+i*44,60+i*32,0,0,7); ctx.stroke(); }
  ctx.strokeStyle='#f7d9a0'; ctx.lineCap='round';
  const roads=[[520,1950,1700,1250],[1700,1250,2650,520],[1700,1250,2750,1850],
    [650,560,1700,1250],[650,560,2650,520],[520,1950,2750,1850]];
  for(const [a,b,c,d] of roads){ ctx.lineWidth=34; ctx.beginPath();
    ctx.moveTo(a,b); ctx.quadraticCurveTo((a+c)/2+90,(b+d)/2-70,c,d); ctx.stroke(); }
  ctx.strokeStyle='#e8bd7d'; ctx.lineWidth=3; ctx.setLineDash([16,18]);
  for(const [a,b,c,d] of roads){ ctx.beginPath(); ctx.moveTo(a,b);
    ctx.quadraticCurveTo((a+c)/2+90,(b+d)/2-70,c,d); ctx.stroke(); }
  ctx.setLineDash([]);
  // golden route to objective + direction arrow over Gugu
  const ob=objective();
  if(ob){ ctx.strokeStyle='rgba(255,183,3,.95)'; ctx.lineWidth=6; ctx.setLineDash([4,20]);
    ctx.lineDashOffset=-S.t*60; ctx.beginPath(); ctx.moveTo(S.p.x,S.p.y);
    ctx.quadraticCurveTo((S.p.x+ob.x)/2,(S.p.y+ob.y)/2-80,ob.x,ob.y); ctx.stroke();
    ctx.setLineDash([]); ctx.lineDashOffset=0;
    const pu=1+Math.sin(S.t*5)*.15;
    ctx.fillStyle='#ffb703'; ctx.beginPath(); ctx.arc(ob.x,ob.y-70*pu,16*pu,0,7); ctx.fill();
    ctx.fillStyle='#7c4a00'; ctx.font='bold 21px Verdana'; ctx.textAlign='center';
    ctx.fillText('!',ob.x,ob.y-62*pu); ctx.textAlign='left';
    const ang=Math.atan2(ob.y-S.p.y,ob.x-S.p.x);
    if(dist(S.p,ob)>130){ ctx.save();
      ctx.translate(S.p.x+Math.cos(ang)*86,S.p.y-S.p.alt-30+Math.sin(ang)*86);
      ctx.rotate(ang); ctx.fillStyle='#ffb703'; ctx.beginPath();
      ctx.moveTo(20,0); ctx.lineTo(-12,-13); ctx.lineTo(-12,13); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='#7c4a00'; ctx.lineWidth=2; ctx.stroke(); ctx.restore(); } }
  for(const c of cracks){ ctx.strokeStyle='rgba(20,80,130,.75)'; ctx.lineWidth=3;
    for(let i=0;i<6;i++){ ctx.beginPath(); ctx.moveTo(c.x,c.y);
      ctx.lineTo(c.x+Math.cos(i)*c.r,c.y+Math.sin(i*2.1)*c.r*.6); ctx.stroke(); } }
  const view=(x,y,m=200)=>x>cam.x-W/2-m&&x<cam.x+W/2+m&&y>cam.y-H/2-m&&y<cam.y+H/2+m;
  for(const h of houses) if(view(h.x,h.y)) house(h.x,h.y,h.c);
  for(const t of trees) if(view(t.x,t.y)) tree(t.x,t.y,t.s);
  for(const r of rocks) if(view(r.x,r.y)){ ctx.fillStyle='#9db4c6';
    ctx.beginPath(); ctx.ellipse(r.x,r.y,22*r.s,15*r.s,0,0,7); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.ellipse(r.x-4,r.y-8*r.s,14*r.s,7*r.s,0,0,7); ctx.fill(); }
  for(const [n,x,y,k] of LANDMARKS) if(view(x,y,340)) landmark(n,x,y,k);
  for(const l of lanterns){ ctx.fillStyle='#5b3a1e'; ctx.fillRect(l.x-4,l.y-52,8,58);
    ctx.fillStyle=l.lit?'#ffd60a':'#8d99ae'; rr(l.x-15,l.y-82,30,36,7); ctx.fill();
    if(l.lit){ ctx.fillStyle='rgba(255,214,10,.3)';
      ctx.beginPath(); ctx.arc(l.x,l.y-64,52+Math.sin(S.t*4)*6,0,7); ctx.fill(); } }
  for(const g2 of skateGates){ ctx.strokeStyle=g2.done?'#2ec4b6':'#f72585'; ctx.lineWidth=8;
    ctx.beginPath(); ctx.arc(g2.x,g2.y,42,Math.PI,0); ctx.stroke(); }
  for(const g2 of auroraGates) if(view(g2.x,g2.y,240)) drawAuroraGate(g2);
  if(S.quest?.kind==='gliderphoto') for(const s of photoSpots) if(!s.shot){
    ctx.fillStyle='#ffd60a'; rr(s.x-24,s.y-24,48,36,8); ctx.fill();
    ctx.fillStyle='#17324f'; ctx.beginPath(); ctx.arc(s.x,s.y-6,11,0,7); ctx.fill();
    label(s.x,s.y+34,'PHOTO: '+s.name,14,'#ffe08a'); }
  for(const it of items){ if(it.taken||!view(it.x,it.y)) continue;
    const bobY=Math.sin(S.t*3+it.bob)*5;
    ctx.fillStyle='rgba(255,214,10,.35)'; ctx.beginPath();
    ctx.arc(it.x,it.y+bobY,21,0,7); ctx.fill();
    ctx.font='26px Verdana'; ctx.textAlign='center';
    ctx.fillText(({fish:'🐟',crystal:'💎',pinecone:'🌰',gear:'⚙️'})[it.kind],it.x,it.y+9+bobY);
    ctx.textAlign='left'; }
  for(const c of chicks) if(!c.saved&&view(c.x,c.y))
    penguin(c.x,c.y,.48,'#f9c74f',false,1,S.t*8);
  for(const n of NPCS){ if(!view(n.x,n.y)) continue;
    penguin(n.x,n.y,.92,n.col,false,1,S.t*2);
    const hasQ=QUESTS.some(q=>q.npc===n.id&&!S.done.has(q.id));
    if(hasQ&&!S.quest){ ctx.fillStyle='#ffb703'; ctx.beginPath();
      ctx.arc(n.x,n.y-72+Math.sin(S.t*5)*4,15,0,7); ctx.fill();
      ctx.fillStyle='#7c4a00'; ctx.font='bold 20px Verdana'; ctx.textAlign='center';
      ctx.fillText('!',n.x,n.y-65+Math.sin(S.t*5)*4); ctx.textAlign='left'; }
    label(n.x,n.y+58,n.name,15,'#fff'); }
  for(const w of wolves) if(view(w.x,w.y)){ ctx.save(); ctx.translate(w.x,w.y);
    ctx.fillStyle='#5a6b7d'; ctx.beginPath(); ctx.ellipse(0,0,30,16,0,0,7); ctx.fill();
    ctx.beginPath(); ctx.arc(28,-8,13,0,7); ctx.fill();
    ctx.fillStyle='#334155'; ctx.beginPath(); ctx.moveTo(20,-18); ctx.lineTo(26,-32);
    ctx.lineTo(32,-18); ctx.fill();
    ctx.fillStyle='#ff5964'; ctx.beginPath(); ctx.arc(32,-10,3,0,7); ctx.fill();
    ctx.strokeStyle='#5a6b7d'; ctx.lineWidth=7; ctx.beginPath();
    ctx.moveTo(-28,0); ctx.lineTo(-46,-12); ctx.stroke(); ctx.restore(); }
  if(view(BOSS.x,BOSS.y,520)) drawBoss();
  // shockwave rings
  for(const r of S.rings){ if(r.r<=0) continue;
    ctx.strokeStyle='rgba(76,201,240,.9)'; ctx.lineWidth=10;
    ctx.beginPath(); ctx.ellipse(r.x,r.y,r.r,r.r*.72,0,0,7); ctx.stroke();
    if(r.r>16){ ctx.strokeStyle='rgba(255,255,255,.85)'; ctx.lineWidth=4;
      ctx.beginPath(); ctx.ellipse(r.x,r.y,r.r-12,(r.r-12)*.72,0,0,7); ctx.stroke(); } }
  drawMountAndGugu();
  // projectiles
  for(const s of S.shots){ ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(s.x,s.y,14,0,7); ctx.fill();
    ctx.strokeStyle='#4cc9f0'; ctx.lineWidth=4; ctx.stroke();
    ctx.fillStyle='rgba(76,201,240,.75)'; ctx.beginPath();
    ctx.arc(s.x-s.vx*.03,s.y-s.vy*.03,7,0,7); ctx.fill(); }
  for(const s of S.shards){ ctx.save(); ctx.translate(s.x,s.y);
    ctx.rotate(Math.atan2(s.vy,s.vx)); ctx.fillStyle='#a8e6ff';
    ctx.beginPath(); ctx.moveTo(30,0); ctx.lineTo(-18,-11); ctx.lineTo(-10,0);
    ctx.lineTo(-18,11); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#f72585'; ctx.lineWidth=3; ctx.stroke(); ctx.restore(); }
  for(const pt of S.parts){ ctx.globalAlpha=clamp(pt.t,0,1); ctx.fillStyle=pt.col;
    ctx.beginPath(); ctx.arc(pt.x,pt.y,5,0,7); ctx.fill(); ctx.globalAlpha=1; }
  for(const f of S.floats){ ctx.font='bold 27px Verdana'; ctx.textAlign='center';
    ctx.lineWidth=5; ctx.strokeStyle='rgba(7,20,38,.85)';
    ctx.strokeText(f.txt,f.x,f.y); ctx.fillStyle=f.col; ctx.fillText(f.txt,f.x,f.y);
    ctx.textAlign='left'; }
  ctx.restore();
  drawSky();
}
function drawSky(){
  const night = S.day>.72||S.day<.2, dusk = !night&&(S.day>.6||S.day<.3);
  if(night){ ctx.fillStyle=S.upgrades.has('lantern')?'rgba(8,16,54,.30)':'rgba(8,16,54,.44)';
    ctx.fillRect(0,0,W,H);
    for(let i=0;i<70;i++){ ctx.fillStyle='rgba(255,255,255,.85)';
      ctx.fillRect((i*173)%W,(i*97)%300,2.4,2.4); }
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
// ---- HUD: stats TL · boss/gates top-center · minimap TR · quest BL ----
function panel(x,y,w,h){ ctx.fillStyle='rgba(7,20,38,.86)'; rr(x,y,w,h,16); ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.22)'; ctx.lineWidth=2; ctx.stroke(); }
function bar(x,y,w,v,col,txt){ ctx.fillStyle='#28425f'; rr(x,y,w,17,8); ctx.fill();
  ctx.fillStyle=col; if(v>0){ rr(x,y,Math.max(17,w*clamp(v,0,100)/100),17,8); ctx.fill(); }
  ctx.fillStyle='#fff'; ctx.font='bold 12px Verdana'; ctx.textAlign='left';
  ctx.fillText(txt,x+8,y+13); }
function drawMinimap(mx,my,mw,mh){
  const X=x=>mx+x/WORLD.w*mw, Y=y=>my+y/WORLD.h*mh;
  ctx.fillStyle='#1d6fa5'; rr(mx,my,mw,mh,12); ctx.fill();
  ctx.fillStyle='#eef9ff'; rr(mx+7,my+7,mw-14,mh-14,30); ctx.fill();
  for(const z of ZONES){ ctx.fillStyle=z.deep; ctx.globalAlpha=.55;
    ctx.beginPath(); ctx.ellipse(X(z.x),Y(z.y),mw*.16,mh*.17,0,0,7); ctx.fill();
    ctx.globalAlpha=1; }
  // gate route polyline
  ctx.strokeStyle='rgba(255,183,3,.9)'; ctx.lineWidth=2.5; ctx.setLineDash([5,5]);
  ctx.beginPath(); auroraGates.forEach((g,i)=> i?ctx.lineTo(X(g.x),Y(g.y)):ctx.moveTo(X(g.x),Y(g.y)));
  ctx.stroke(); ctx.setLineDash([]);
  for(const [n,x,y] of LANDMARKS){ ctx.fillStyle='#4361ee';
    ctx.beginPath(); ctx.arc(X(x),Y(y),3.4,0,7); ctx.fill(); }
  for(const g of auroraGates){
    ctx.fillStyle=g.done?'#2ec4b6':(nextGate()===g?'#ffb703':'#8b5cf6');
    ctx.beginPath(); ctx.arc(X(g.x),Y(g.y),9,0,7); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=1.6; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font='bold 11px Verdana'; ctx.textAlign='center';
    ctx.fillText(g.done?'✓':String(g.n),X(g.x),Y(g.y)+4); ctx.textAlign='left'; }
  // boss skull marker
  ctx.fillStyle=S.boss.defeated?'#8d99ae':'#e63946';
  ctx.beginPath(); ctx.arc(X(BOSS.x),Y(BOSS.y),11,0,7); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
  ctx.font='13px Verdana'; ctx.textAlign='center';
  ctx.fillText('💀',X(BOSS.x),Y(BOSS.y)+5); ctx.textAlign='left';
  const ob=objective();
  if(ob){ ctx.fillStyle='#ffb703'; ctx.font='bold 17px Verdana'; ctx.textAlign='center';
    ctx.fillText('★',X(ob.x),Y(ob.y)-12); ctx.textAlign='left'; }
  // player arrow
  ctx.save(); ctx.translate(X(S.p.x),Y(S.p.y));
  ctx.rotate(Math.atan2(S.p.vy,S.p.vx)|| (S.p.face>0?0:Math.PI));
  ctx.fillStyle='#e63946'; ctx.beginPath();
  ctx.moveTo(11,0); ctx.lineTo(-8,-7); ctx.lineTo(-8,7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke(); ctx.restore();
}
function drawHUD(){
  const z=zoneAt(S.p.x,S.p.y), p=S.p;
  // top-left stats
  panel(16,14,376,124);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 24px Verdana'; ctx.textAlign='left';
  ctx.fillText('Gugu: Aurora Isles',32,44);
  ctx.fillStyle='#fff'; ctx.font='bold 16px Verdana';
  ctx.fillText(z.name,32,68);
  ctx.textAlign='right';
  ctx.fillText('Score '+S.score,376,68); ctx.textAlign='left';
  ctx.font='bold 16px Verdana';
  ctx.fillText('Gold '+S.gold+'   Fish '+S.fish+'/60   Crystals '+S.crystals+'/28',32,92);
  bar(32,102,160,p.hp,'#ef476f','HP '+Math.round(p.hp));
  bar(206,102,170,p.stam,'#06d6a0','Stamina '+Math.round(p.stam));
  // mount select panel (left, under stats)
  panel(16,148,376,118);
  ctx.fillStyle='#80ffdb'; ctx.font='bold 16px Verdana';
  ctx.fillText('MOUNTS — press F / R / G',32,172);
  MOUNTS.forEach((m,i)=>{ const y=196+i*26, active=p.mount===m.id;
    if(active){ ctx.fillStyle='rgba(255,183,3,.92)'; rr(26,y-17,356,25,9); ctx.fill(); }
    ctx.fillStyle=active?'#17324f':'#fff'; ctx.font='bold 15px Verdana';
    ctx.fillText('['+m.key+'] '+m.name,36,y);
    ctx.textAlign='right'; ctx.fillText('speed '+(m.id==='sled'&&S.upgrades.has('sled')?435:m.speed),372,y);
    ctx.textAlign='left'; });
  // boss HP bar, top-center
  const b=S.boss;
  if(b.awake && !b.defeated){
    panel(420,14,440,72);
    ctx.fillStyle=b.phase===2?'#ff8fab':'#a8e6ff'; ctx.font='bold 20px Verdana';
    ctx.textAlign='center';
    ctx.fillText('FROST GOLEM — '+(b.phase===2?'PHASE 2: ENRAGED!':'Warden of the Aurora'),640,42);
    ctx.textAlign='left';
    ctx.fillStyle='#28425f'; rr(440,52,400,20,10); ctx.fill();
    ctx.fillStyle=b.phase===2?'#ff2244':'#4cc9f0';
    rr(440,52,Math.max(20,400*b.hp/b.max),20,10); ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='bold 14px Verdana'; ctx.textAlign='center';
    ctx.fillText('BOSS HP '+b.hp+' / '+b.max,640,67); ctx.textAlign='left';
  }
  // aurora gates pill, top-center (below boss bar when both show)
  if(S.gateRunning || S.gateIdx>0 || S.quest?.kind==='aurora'){
    const y=(b.awake&&!b.defeated)?96:14;
    panel(420,y,440,46);
    ctx.fillStyle='#ffe08a'; ctx.font='bold 19px Verdana'; ctx.textAlign='center';
    ctx.fillText('Aurora Gates '+S.gateIdx+'/8   Time '+fmtT(S.gateTimer)+
      (S.gateBest?'   Best '+fmtT(S.gateBest):''),640,y+30);
    ctx.textAlign='left';
  }
  // minimap, top-right
  panel(968,14,296,238);
  ctx.fillStyle='#fff'; ctx.font='bold 16px Verdana';
  ctx.fillText('MAP — 5 zones · 8 gates · boss (M)',984,40);
  drawMinimap(984,50,264,186);
  // quest tracker, bottom-left, big text
  panel(16,588,640,116);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 23px Verdana';
  ctx.fillText(S.quest?('QUEST: '+S.quest.title):'Find a quest — follow the gold !',34,624);
  const ob=objective(), d=ob?Math.round(dist(p,ob)):0;
  ctx.fillStyle='#fff'; ctx.font='bold 18px Verdana';
  if(S.quest){
    const prog = S.quest.kind==='boss'
      ? 'Boss HP '+Math.max(0,S.boss.hp)+'/'+S.boss.max+' · throw snowballs: SPACE'
      : 'Progress '+S.questProg+' / '+S.quest.need+'   ·   reward '+S.quest.reward+' gold';
    ctx.fillText(prog,34,652);
  } else ctx.fillText('Quests done '+S.done.size+' / 16 — talk to a penguin with ! (E)',34,652);
  ctx.font='16px Verdana'; ctx.fillStyle='#bfe9ff';
  ctx.fillText('Objective '+d+'m · Quests '+S.done.size+'/16 · Zones '+S.visited.size+
    '/5 · Medals '+S.medals.size+'/13 · '+(S.day>.72||S.day<.2?'Night':'Day')+
    ' · '+S.weather+(S.combo>1?' · Combo x'+S.combo.toFixed(2):''),34,680);
  // mount status + controls, bottom-right
  panel(672,588,592,116);
  const m=mountDef(p.mount);
  ctx.fillStyle='#80ffdb'; ctx.font='bold 21px Verdana';
  ctx.fillText(m?('MOUNT: '+m.name+' · speed '+mountSpeed()+
    (p.mount==='glider'?' · ALTITUDE '+Math.round(p.alt):''))
    :'ON FOOT · speed '+mountSpeed()+' — F sled · R reindeer · G glider',690,624);
  ctx.fillStyle='#fff'; ctx.font='bold 15px Verdana';
  ctx.fillText('WASD move · SPACE/J snowball · E talk · M map · B garage',690,652);
  ctx.fillText('Shift run · Click set route · P pause · Gates in order 1-8',690,678);
  if(S.msgT>0){ ctx.font='bold 20px Verdana';
    const w=Math.min(900,ctx.measureText(S.msg).width+48);
    ctx.fillStyle='rgba(7,20,38,.92)'; rr(W/2-w/2,530,w,44,22); ctx.fill();
    ctx.fillStyle='#ffe08a'; ctx.textAlign='center';
    ctx.fillText(S.msg,W/2,558,w-36); ctx.textAlign='left'; }
}
function drawMap(){
  ctx.fillStyle='#071426'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 34px Verdana'; ctx.textAlign='center';
  ctx.fillText('Aurora Isles — 5 Zones · 16 Quests · 8 Aurora Gates · Frost Golem Boss',W/2,50);
  const mx=110,my=72,mw=1060,mh=548;
  const X=x=>mx+x/WORLD.w*mw, Y=y=>my+y/WORLD.h*mh;
  ctx.fillStyle='#1d6fa5'; rr(mx,my,mw,mh,24); ctx.fill();
  ctx.fillStyle='#eef9ff'; rr(mx+16,my+16,mw-32,mh-32,70); ctx.fill();
  for(const z of ZONES){ ctx.fillStyle=z.col;
    ctx.beginPath(); ctx.ellipse(X(z.x),Y(z.y),150,104,0,0,7); ctx.fill();
    ctx.fillStyle='#17324f'; ctx.font='bold 22px Verdana';
    ctx.fillText(z.name,X(z.x),Y(z.y)+88); }
  // numbered gate route
  ctx.strokeStyle='#ffb703'; ctx.lineWidth=5; ctx.setLineDash([14,10]);
  ctx.beginPath(); auroraGates.forEach((g,i)=> i?ctx.lineTo(X(g.x),Y(g.y)):ctx.moveTo(X(g.x),Y(g.y)));
  ctx.stroke(); ctx.setLineDash([]);
  for(const g of auroraGates){
    ctx.fillStyle=g.done?'#2ec4b6':(nextGate()===g?'#ffb703':'#8b5cf6');
    ctx.beginPath(); ctx.arc(X(g.x),Y(g.y),21,0,7); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font='bold 22px Verdana';
    ctx.fillText(g.done?'✓':String(g.n),X(g.x),Y(g.y)+8); }
  ctx.font='bold 15px Verdana';
  for(const [n,x,y] of LANDMARKS){ ctx.fillStyle='#4361ee';
    ctx.beginPath(); ctx.arc(X(x),Y(y),6,0,7); ctx.fill();
    ctx.fillStyle='#17324f';
    ctx.fillText(n,clamp(X(x),mx+86,mx+mw-86),Y(y)-13); }
  // boss + player + objective
  ctx.fillStyle='#e63946'; ctx.beginPath(); ctx.arc(X(BOSS.x),Y(BOSS.y),24,0,7); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.stroke();
  ctx.font='24px Verdana'; ctx.fillText('💀',X(BOSS.x),Y(BOSS.y)+8);
  ctx.fillStyle='#17324f'; ctx.font='bold 17px Verdana';
  ctx.fillText('FROST GOLEM BOSS',X(BOSS.x),Y(BOSS.y)+46);
  const ob=objective();
  if(ob){ ctx.fillStyle='#ffb703'; ctx.font='bold 30px Verdana';
    ctx.fillText('★',X(ob.x),Y(ob.y)-24); }
  ctx.fillStyle='#e63946'; ctx.beginPath(); ctx.arc(X(S.p.x),Y(S.p.y),12,0,7); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.stroke();
  ctx.fillStyle='#17324f'; ctx.font='bold 18px Verdana';
  ctx.fillText('YOU',X(S.p.x)+42,Y(S.p.y)+6);
  ctx.fillStyle='#fff'; ctx.font='bold 19px Verdana';
  ctx.fillText('Gold dashed line = Aurora Gates route 1-8 · skull = boss · star = objective · M to return',W/2,684);
  ctx.textAlign='left';
}
function drawShop(){
  ctx.fillStyle='#071426'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 36px Verdana'; ctx.textAlign='center';
  ctx.fillText("Baron's Garage — 3 Mounts + 5 Upgrades",W/2,64);
  ctx.fillStyle='#fff'; ctx.font='bold 21px Verdana';
  ctx.fillText('Gold '+S.gold+' · click an upgrade to buy · B to close',W/2,98);
  ctx.textAlign='left';
  // mounts column
  ctx.fillStyle='#80ffdb'; ctx.font='bold 22px Verdana';
  ctx.fillText('MOUNTS (all ready to ride)',64,140);
  MOUNTS.forEach((m,i)=>{ const y=158+i*150, active=S.p.mount===m.id;
    ctx.fillStyle=active?'rgba(255,183,3,.95)':'rgba(255,255,255,.94)';
    rr(56,y,580,134,18); ctx.fill();
    ctx.font='54px Verdana'; ctx.fillText(['🛷','🦌','🪂'][i],82,y+84);
    ctx.fillStyle='#17324f'; ctx.font='bold 27px Verdana';
    ctx.fillText('['+m.key+'] '+m.name+(active?'  — RIDING NOW':''),164,y+48);
    ctx.font='bold 19px Verdana';
    ctx.fillText('Speed '+(m.id==='sled'&&S.upgrades.has('sled')?435:m.speed),164,y+80);
    ctx.font='17px Verdana'; ctx.fillText(m.trait,164,y+108); });
  // upgrades column
  ctx.fillStyle='#80ffdb'; ctx.font='bold 22px Verdana';
  ctx.fillText('UPGRADES (5)',712,140);
  UPGRADES.forEach((u,i)=>{ const y=158+i*92, owned=S.upgrades.has(u.id);
    ctx.fillStyle=owned?'rgba(6,214,160,.9)':'rgba(255,255,255,.94)';
    rr(712,y,512,80,16); ctx.fill();
    ctx.fillStyle='#17324f'; ctx.font='bold 23px Verdana';
    ctx.fillText(u.name,738,y+34);
    ctx.font='16px Verdana'; ctx.fillText(u.desc,738,y+60);
    ctx.textAlign='right'; ctx.font='bold 22px Verdana';
    ctx.fillText(owned?'OWNED ✓':u.cost+' gold',1200,y+46); ctx.textAlign='left'; });
}
function drawPause(){
  ctx.fillStyle='#071426'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd60a'; ctx.font='bold 42px Verdana'; ctx.textAlign='center';
  ctx.fillText('Paused — Gugu: Aurora Isles',W/2,130);
  ctx.fillStyle='#fff'; ctx.font='21px Verdana';
  const lines=['5 zones · 16 quests · 14 landmarks · 8 NPCs · 60 golden fish',
    '3 mounts: F sled · R reindeer · G aurora glider',
    '8 aurora gates in order, timed — beat your best time!',
    'Frost Golem boss at Frozen Lake: SPACE/J throws snowballs.',
    'Phase 2 at half HP: enraged volleys + shockwave rings.',
    'WASD move · E talk · M map · B garage · Click set route',
    'Quests '+S.done.size+'/16 · Zones '+S.visited.size+'/5 · Gates '+S.gateIdx+
      '/8 · Score '+S.score,
    'Press P / Esc to keep exploring'];
  lines.forEach((l,i)=>ctx.fillText(l,W/2,200+i*46));
  ctx.textAlign='left';
}
function draw(){ drawWorld();
  if(S.map) drawMap(); else if(S.shop) drawShop();
  else if(S.paused) drawPause(); else drawHUD(); }

// ---- screenshot / test hooks ----
function shot(name){
  S.msgT=0;
  if(name==='cover'){
    // mid-action boss fight: reindeer mount, snowballs flying, shards incoming
    S.p.x=2430; S.p.y=1590; S.p.face=1; S.p.mount='reindeer'; S.p.stam=82;
    S.p.hp=88; S.cam.x=2620; S.cam.y=1505; S.day=.36; S.weather='snow';
    S.boss.x=2760; S.boss.y=1540; S.boss.hp=114; S.boss.phase=2;
    S.boss.awake=true; S.boss.face=-1;
    S.quest=QUESTS[12]; S.questProg=0; S.gold=236; S.fish=31; S.crystals=12;
    S.score=8420; S.done=new Set([1,2,3,4,5,6,7,8,9,10,11]);
    S.visited=new Set(['castle','harbor','pine','lake','peaks']);
    S.medals=new Set(MEDALS.slice(0,9));
    S.gateIdx=3; auroraGates.forEach((g,i)=>g.done=i<3);
    S.gateTimer=74.2; S.gateRunning=true;
    S.shots=[{x:2545,y:1522,vx:640,vy:-60,t:1},{x:2635,y:1502,vx:640,vy:-40,t:1},
             {x:2705,y:1488,vx:640,vy:-20,t:1}];
    S.shards=[{x:2660,y:1448,vx:-330,vy:90,t:2},{x:2620,y:1500,vx:-330,vy:40,t:2},
              {x:2680,y:1400,vx:-300,vy:130,t:2}];
    S.rings=[{x:S.boss.x,y:S.boss.y,r:250,max:430,hit:true}];
    S.floats=[{x:2740,y:1406,txt:'-13',col:'#ffe08a',t:1},
              {x:2820,y:1440,txt:'-13',col:'#ffe08a',t:1}];
    S.boss.flash=0;
    say('ENRAGED ice-shard volley! Dodge — SPACE throws snowballs!');
  }
  if(name==='map'){ S.map=true; S.p.x=1700; S.p.y=1250;
    S.quest=QUESTS[13]; S.questProg=3; S.done=new Set([1,2,3,4,5,6]);
    S.gateIdx=3; auroraGates.forEach((g,i)=>g.done=i<3);
    S.visited=new Set(['castle','harbor','pine','lake']); }
  if(name==='garage'){ S.shop=true; S.p.mount='reindeer'; S.gold=318;
    S.upgrades=new Set(['boots','scarf']); S.quest=QUESTS[14]; }
  if(name==='gates'){
    // aurora gates run: gliding into gate 6 at night under the aurora
    S.p.x=2860; S.p.y=1050; S.p.face=1; S.p.mount='glider'; S.p.alt=52;
    S.p.stam=68; S.p.hp=96; S.cam.x=2920; S.cam.y=1100;
    S.day=.8; S.weather='aurora';
    S.gateIdx=5; auroraGates.forEach((g,i)=>g.done=i<5);
    S.gateTimer=96.4; S.gateRunning=true; S.gateBest=121.0;
    S.quest=QUESTS[13]; S.questProg=5; S.gold=264; S.fish=44; S.crystals=19;
    S.score=10930; S.done=new Set([1,2,3,4,5,6,7,8,9,10,11,13,15]);
    S.visited=new Set(['castle','harbor','pine','lake','peaks']);
    S.medals=new Set(MEDALS.slice(0,11));
    say('Aurora Gate 5/8 cleared! Next: Gate 6 — follow the golden arrow');
  }
  draw();
}
window.__gugu = {
  snapshot:()=>({x:S.p.x,y:S.p.y,gold:S.gold,fish:S.fish,score:S.score,hp:S.p.hp,
    quest:S.quest?S.quest.title:null,prog:S.questProg,done:S.done.size,
    zones:S.visited.size,zone:zoneAt(S.p.x,S.p.y).id,map:S.map,shop:S.shop,
    paused:S.paused,sled:S.p.mount==='sled',mount:S.p.mount,
    mountSpeed:mountSpeed(),altitude:S.p.alt,stamina:S.p.stam,
    upgrades:S.upgrades.size,medals:S.medals.size,
    lanterns:lanterns.filter(l=>l.lit).length,chicks:chicks.filter(c=>c.saved).length,
    gates:skateGates.filter(g=>g.done).length,
    auroraGates:S.gateIdx,gateTimer:S.gateTimer,gateBest:S.gateBest,
    bossHp:S.boss.hp,bossMax:S.boss.max,bossPhase:S.boss.phase,
    bossAwake:S.boss.awake,bossDefeated:S.boss.defeated,
    projectiles:S.shots.length,shards:S.shards.length,rings:S.rings.length,
    items:items.length,quests:QUESTS.length,
    minimap:{zones:ZONES.length,gates:auroraGates.length,
      landmarks:LANDMARKS.length,boss:true}}),
  teleport:(x,y)=>{S.p.x=x;S.p.y=y;S.cam.x=x;S.cam.y=y;},
  interact, attack, setMount,
  toggleSled:()=>setMount('sled'),
  buy:(id)=>buy(UPGRADES.find(u=>u.id===id)),
  openMap:()=>{S.map=true;}, openShop:()=>{S.shop=true;}, pause:()=>{S.paused=true;},
  give:(g)=>{S.gold+=g;}, shot, update, draw,
  damageBoss:(n)=>damageBoss(n),
  resetBoss:()=>{ Object.assign(S.boss,{x:BOSS.x,y:BOSS.y,hp:BOSS.hp,
    awake:false,defeated:false,phase:1}); },
  setQuest:(id)=>{ S.quest=QUESTS.find(q=>q.id===id);
    S.questProg=S.quest&&S.quest.kind==='aurora'?S.gateIdx:0; },
  gatePos:(n)=>{ const g=auroraGates[n-1]; return {x:g.x,y:g.y}; },
  bossPos:()=>({x:S.boss.x,y:S.boss.y}),
  data:{zones:ZONES.length,quests:QUESTS.length,landmarks:LANDMARKS.length,
    npcs:NPCS.length,upgrades:UPGRADES.length,medals:MEDALS.length,
    mounts:MOUNTS.length,gates:AURORA_GATES.length,boss:BOSS.name},
};
const shotName=params.get('shot');
if(shotName){ shot(shotName); }
else { say('Welcome to Aurora Isles! WASD move · E talk · F/R/G mounts · SPACE snowball'); }
let last=performance.now();
function loop(now){ const dt=Math.min(.05,(now-last)/1000); last=now;
  if(!shotName){ update(dt); draw(); } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
