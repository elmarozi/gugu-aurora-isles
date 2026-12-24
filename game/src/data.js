// Gugu: Aurora Isles — world data: 5 zones, 12 quests, 14 landmarks, 60 fish.
'use strict';
const WORLD = { w: 3400, h: 2500 };
const ZONES = [
  { id:'castle', name:'🏰 Ice Castle Town', x:1700, y:1250, r:520, col:'#dff2ff' },
  { id:'harbor', name:'🏮 Lantern Harbor', x:520, y:1950, r:480, col:'#ffe9c4' },
  { id:'lake', name:'🧊 Frozen Lake', x:2750, y:1850, r:520, col:'#c9ecff' },
  { id:'peaks', name:'🌌 Aurora Peaks', x:2650, y:520, r:560, col:'#e6dcff' },
  { id:'pine', name:'🌲 Pinewood Hollow', x:650, y:560, r:520, col:'#d8f3dc' },
];
const LANDMARKS = [
  ['Ice Castle',1700,1080,'castle'],['Crystal Spire',1980,900,'spire'],
  ['Lantern Lighthouse',300,2150,'light'],['Harbor Market',620,1900,'market'],
  ['Frozen Falls',3050,1500,'falls'],['Aurora Observatory',2650,420,'obs'],
  ['Old Pine Elder',650,430,'elder'],['Sled Garage',1450,1450,'garage'],
  ['Fisherman Dock',430,1750,'dock'],['Skate Shrine',2750,2050,'shrine'],
  ['Moon Gate',2350,760,'gate'],['Chick Nursery',1550,900,'nursery'],
  ['Whale Bone Arch',900,1600,'arch'],['Summit Bell',2920,300,'bell'],
];
const NPCS = [
  { id:'pippa', name:'Pippa', role:'Quest Giver', x:1600, y:1180, col:'#ff8fab' },
  { id:'orca', name:'Captain Orca', role:'Harbor Master', x:560, y:1980, col:'#4cc9f0' },
  { id:'luna', name:'Luna', role:'Aurora Sage', x:2580, y:500, col:'#b388ff' },
  { id:'baron', name:'Baron Blizzard', role:'Sled Mechanic', x:1460, y:1420, col:'#ffd166' },
  { id:'ruby', name:'Ruby', role:'Crystal Trader', x:1900, y:1250, col:'#ef476f' },
  { id:'finn', name:'Finn', role:'Fisherman', x:470, y:1800, col:'#06d6a0' },
  { id:'nova', name:'Nova', role:'Chick Keeper', x:1540, y:940, col:'#f9c74f' },
  { id:'sage', name:'Elder Sage', role:'Pinewood Elder', x:700, y:520, col:'#90be6d' },
];
const QUESTS = [
  { id:1, title:'Light the Harbor Lanterns', npc:'orca', kind:'lantern', need:6, reward:40, zone:'harbor' },
  { id:2, title:'Rescue the Lost Chicks', npc:'nova', kind:'chick', need:5, reward:50, zone:'castle' },
  { id:3, title:'Golden Fish for Finn', npc:'finn', kind:'fish', need:8, reward:45, zone:'harbor' },
  { id:4, title:'Crystal Run to Ruby', npc:'ruby', kind:'crystal', need:7, reward:60, zone:'peaks' },
  { id:5, title:'Ring the Summit Bell', npc:'luna', kind:'bell', need:1, reward:80, zone:'peaks' },
  { id:6, title:'Deliver Parcel to Luna', npc:'pippa', kind:'deliver', need:1, reward:55, zone:'peaks' },
  { id:7, title:'Skate the Frozen Lake Gates', npc:'pippa', kind:'gate', need:6, reward:65, zone:'lake' },
  { id:8, title:'Pinecones for Elder Sage', npc:'sage', kind:'pinecone', need:9, reward:40, zone:'pine' },
  { id:9, title:'Repair the Sled Garage', npc:'baron', kind:'gear', need:4, reward:50, zone:'castle' },
  { id:10, title:'Moon Gate Photo Tour', npc:'luna', kind:'photo', need:4, reward:70, zone:'peaks' },
  { id:11, title:'Whale Arch Treasure', npc:'orca', kind:'treasure', need:1, reward:90, zone:'harbor' },
  { id:12, title:'Aurora Festival Finale', npc:'pippa', kind:'festival', need:1, reward:150, zone:'castle' },
];
const UPGRADES = [
  { id:'boots', name:'🧦 Grip Boots', cost:30, desc:'+25% walk speed' },
  { id:'sled', name:'🛷 Turbo Sled', cost:60, desc:'+40% sled speed' },
  { id:'scarf', name:'🧣 Aurora Scarf', cost:45, desc:'Blizzard-proof + stamina' },
  { id:'lantern', name:'🏮 Storm Lantern', cost:50, desc:'Night vision radius' },
  { id:'skates', name:'⛸️ Crystal Skates', cost:55, desc:'Fast on Frozen Lake' },
];
const MEDALS = ['First Steps','Zone Explorer','Quest Helper','Fish Friend','Crystal Collector',
  'Lantern Lighter','Chick Rescuer','Summit Ringer','Sled Master','Aurora Legend'];
