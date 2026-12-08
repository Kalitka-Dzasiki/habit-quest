/* Habit Quest – gamified habit tracker.
 * Plain JavaScript, no dependencies. State is stored in localStorage. */
(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const pad=n=>String(n).padStart(2,"0");
const dayKey=(d=new Date())=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const LS="habit-quest-v1";

/* ---------- game config ---------- */
const DIFF={1:{n:"Easy",m:1},2:{n:"Medium",m:1.5},3:{n:"Hard",m:2}};
const BASE={habits:{xp:8,gold:3,dmg:8},dailies:{xp:10,gold:4,dmg:12},todos:{xp:15,gold:6,dmg:18}};
const BOSSES=[
 {n:"Slime of Laziness",hp:100,atk:2,c:"#7bd389",d:"#3f8f55"},
 {n:"Goblin of Excuses",hp:160,atk:3,c:"#b5c94a",d:"#6b7a1f",horns:1},
 {n:"Couch Troll",hp:240,atk:4,c:"#9c8ade",d:"#5b4a9e"},
 {n:"Ghost of Procrastination",hp:320,atk:5,c:"#cfd8ff",d:"#7d88c2"},
 {n:"Social Media Harpy",hp:420,atk:6,c:"#ff8fb1",d:"#b84a6e",horns:1},
 {n:"Golem of Chaos",hp:540,atk:7,c:"#c79a6b",d:"#7a5634"},
 {n:"Keeper of Doubt",hp:680,atk:8,c:"#6fd3d6",d:"#2e8a8d",horns:1},
 {n:"Time Vampire",hp:840,atk:9,c:"#e05a5a",d:"#8a2626",horns:1},
 {n:"Burnout Lich",hp:1000,atk:10,c:"#a8e063",d:"#4c7a1e"},
 {n:"Dragon of Chaos",hp:1300,atk:12,c:"#ff9f43",d:"#b85c10",horns:1}
];
const GEAR={sword:{n:"Sword",eff:"+15% boss damage per level",cost:[40,120,300]},shield:{n:"Shield",eff:"−15% incoming damage per level",cost:[40,120,300]}};
const POTION={cost:25,hp:15};
const MAXHP=50;
const xpNext=L=>Math.round((0.25*L*L+10*L+139.75)/10)*10;

/* Bosses repeat in cycles; each cycle is 1.5x stronger. */
function boss(idx){
  const cyc=Math.floor(idx/BOSSES.length), b=BOSSES[idx%BOSSES.length];
  return {...b,n:cyc?b.n+" ★"+cyc:b.n,hp:Math.round(b.hp*Math.pow(1.5,cyc)),atk:Math.round(b.atk*(1+0.5*cyc))};
}
function fresh(){
  return {v:1,updatedAt:Date.now(),lastDay:dayKey(),
    hero:{name:"Hero",lvl:1,xp:0,hp:MAXHP,gold:0,deaths:0,kills:0},
    gear:{sword:0,shield:0},
    quest:{idx:0,hp:BOSSES[0].hp},
    habits:[
      {id:uid(),title:"Drink a glass of water",diff:1,up:true,down:false,cu:0,cd:0},
      {id:uid(),title:"30 minutes of study",diff:2,up:true,down:false,cu:0,cd:0},
      {id:uid(),title:"Scrolled social media for 20+ minutes",diff:2,up:false,down:true,cu:0,cd:0}
    ],
    dailies:[
      {id:uid(),title:"10 minutes of exercise",diff:1,done:false,streak:0,best:0},
      {id:uid(),title:"Read 10 pages",diff:2,done:false,streak:0,best:0},
      {id:uid(),title:"Plan tomorrow",diff:1,done:false,streak:0,best:0}
    ],
    todos:[
      {id:uid(),title:"Replace the starter tasks with your own",diff:1,done:false},
      {id:uid(),title:"Clean up your desk",diff:2,done:false}
    ],
    rewards:[
      {id:uid(),title:"One episode of a favourite show",cost:20},
      {id:uid(),title:"Coffee at a café",cost:35}
    ],
    hist:{},log:[{t:Date.now(),m:"The quest begins. First enemy: Slime of Laziness."}]};
}

let S=null;
try{const raw=localStorage.getItem(LS); if(raw) S=JSON.parse(raw);}catch(e){}
if(!S||S.v!==1) S=fresh();
let tab="habits"; try{tab=localStorage.getItem(LS+"-tab")||"habits";}catch(e){}

/* ---------- persistence ---------- */
function save(){
  S.updatedAt=Date.now();
  try{localStorage.setItem(LS,JSON.stringify(S));}catch(e){}
}

/* ---------- game logic ---------- */
const m=it=>DIFF[it.diff||1].m;
const today=()=>dayKey();
function addLog(msg){S.log.unshift({t:Date.now(),m:msg});S.log=S.log.slice(0,60);}
function bump(n){const k=today();S.hist[k]=Math.max(0,(S.hist[k]||0)+n);}
function gainFor(kind,it){
  const b=BASE[kind],mm=m(it);
  return {xp:Math.round(b.xp*mm),gold:Math.round(b.gold*mm),
    dmg:Math.round(b.dmg*mm*(1+0.15*S.gear.sword)*(1+0.02*(S.hero.lvl-1)))};
}
const queue=[];
function levelUps(){
  const h=S.hero;
  while(h.xp>=xpNext(h.lvl)){h.xp-=xpNext(h.lvl);h.lvl++;h.hp=MAXHP;addLog("New level: "+h.lvl+". Health restored.");queue.push({type:"lvl",lvl:h.lvl});}
}
function apply(g,sign,ev){
  const h=S.hero;
  h.xp=Math.max(0,h.xp+sign*g.xp);
  h.gold=Math.max(0,h.gold+sign*g.gold);
  const B=boss(S.quest.idx);
  S.quest.hp=Math.min(B.hp,S.quest.hp-sign*g.dmg);
  if(sign>0){
    fx(ev,"+"+g.xp+" XP","var(--xp)",0);
    fx(ev,"+"+g.gold+" gold","var(--gold)",20);
    fx(ev,"−"+g.dmg+" to boss","var(--torch)",40);
    hitBoss();
  }
  levelUps();
  if(S.quest.hp<=0) defeatBoss();
}
function defeatBoss(){
  const B=boss(S.quest.idx);
  const rg=Math.round(B.hp*0.3), rx=Math.round(B.hp*0.25);
  S.hero.gold+=rg; S.hero.kills++;
  addLog("Boss defeated: "+B.n+". Reward: "+rg+" gold, "+rx+" XP.");
  queue.push({type:"boss",name:B.n,gold:rg,xp:rx,next:boss(S.quest.idx+1).n});
  S.quest.idx++; S.quest.hp=boss(S.quest.idx).hp;
  S.hero.xp+=rx;
  levelUps();
}
function hurt(n){
  S.hero.hp-=n;
  if(S.hero.hp<=0){
    const h=S.hero, lostGold=Math.floor(h.gold/2);
    h.deaths++; h.lvl=Math.max(1,h.lvl-1); h.xp=0; h.gold-=lostGold; h.hp=MAXHP;
    addLog("The hero has fallen. Lost one level and "+lostGold+" gold.");
    queue.push({type:"death",gold:lostGold,lvl:h.lvl});
  }
}
const shieldK=()=>1-0.15*S.gear.shield;

/* Daily reset: missed dailies hurt the hero, the boss attacks. */
function cron(){
  const t=today(); if(S.lastDay===t) return;
  const missed=S.dailies.filter(d=>!d.done);
  let dmg=0; missed.forEach(d=>{dmg+=Math.round(5*m(d)*shieldK());d.streak=0;});
  const B=boss(S.quest.idx);
  const bossHit=missed.length?Math.round(B.atk*missed.length*shieldK()):0;
  const doneCount=S.dailies.length-missed.length;
  S.dailies.forEach(d=>{d.done=false;d.g=null;});
  S.lastDay=t;
  if(S.dailies.length){
    addLog(missed.length?"New day. Missed dailies: "+missed.length+", damage "+(dmg+bossHit)+" HP.":"New day. All dailies done, no damage.");
    queue.unshift({type:"cron",missed:missed.map(d=>d.title),dmg,bossHit,boss:B.n,done:doneCount});
  }
  if(dmg+bossHit>0) hurt(dmg+bossHit);
  save();
}

/* ---------- actions ---------- */
const find=(kind,id)=>S[kind].find(x=>x.id===id);
const act={
  habitUp(id,ev){const it=find("habits",id);it.cu++;bump(1);apply(gainFor("habits",it),1,ev);addLog("+ "+it.title);},
  habitDown(id,ev){const it=find("habits",id);it.cd++;const n=Math.round(6*m(it)*shieldK());hurt(n);fx(ev,"−"+n+" HP","var(--hp)",0);addLog("− "+it.title+": −"+n+" HP");},
  toggle(kind,id,ev){
    const it=find(kind,id);
    if(!it.done){it.done=true;it.g=gainFor(kind,it);if(kind==="todos")it.doneAt=Date.now();
      if(kind==="dailies"){it.streak++;it.best=Math.max(it.best||0,it.streak);}
      bump(1);apply(it.g,1,ev);addLog("Done: "+it.title);}
    else{it.done=false;if(it.g)apply(it.g,-1,ev);it.g=null;if(kind==="dailies")it.streak=Math.max(0,it.streak-1);bump(-1);}
  },
  buy(id,ev){const r=find("rewards",id);if(S.hero.gold<r.cost)return;S.hero.gold-=r.cost;fx(ev,"−"+r.cost+" gold","var(--gold)",0);addLog("Reward claimed: "+r.title);},
  gear(k,ev){const lv=S.gear[k],c=GEAR[k].cost[lv];if(c==null||S.hero.gold<c)return;S.hero.gold-=c;S.gear[k]++;fx(ev,GEAR[k].n+" lvl "+S.gear[k],"var(--torch)",0);addLog("Bought: "+GEAR[k].n+" lvl "+S.gear[k]);},
  potion(ev){if(S.hero.gold<POTION.cost||S.hero.hp>=MAXHP)return;S.hero.gold-=POTION.cost;S.hero.hp=Math.min(MAXHP,S.hero.hp+POTION.hp);fx(ev,"+"+POTION.hp+" HP","var(--ok)",0);addLog("Drank a health potion.");}
};
function run(fn){fn();save();render();flush();}

/* ---------- effects ---------- */
function fx(ev,text,color,dy){
  if(!ev||!ev.getBoundingClientRect)return; const r=ev.getBoundingClientRect();
  const el=document.createElement("div");el.className="pop";el.textContent=text;el.style.color=color;
  el.style.left=(r.left+r.width/2)+"px";el.style.top=(r.top-6-dy)+"px";
  $("#fx").appendChild(el);setTimeout(()=>el.remove(),1200);
}
function hitBoss(){requestAnimationFrame(()=>{const b=$("#bossCv");if(!b)return;b.classList.remove("hit");void b.offsetWidth;b.classList.add("hit");});}

/* ---------- pixel sprites (12x12 grids) ---------- */
const HERO=["....HHHH....","...HHHHHH...","...SSSSSS...","...SESSES...","...SSSSSS...","....SSSS....","..TTTTTTTT..",".STTTBBTTTS.",".S.TTTTTT.S.","...PP..PP...","...PP..PP...","..KKK..KKK.."];
const MON=["............","....MMMM....","..MMMMMMMM..",".MMMMMMMMMM.",".MWWMMMMWWM.",".MWKMMMMWKM.","MMMMMMMMMMMM","MMMDMMMMDMMM","MMMMDDDDMMMM","MMMMMMMMMMMM",".MMMMMMMMMM.","..DD.DD.DD.."];
function draw(cv,grid,pal,extra){
  const ctx=cv.getContext("2d"),n=12,s=cv.width/n;ctx.clearRect(0,0,cv.width,cv.height);
  grid.forEach((row,y)=>[...row].forEach((ch,x)=>{if(pal[ch]){ctx.fillStyle=pal[ch];ctx.fillRect(x*s,y*s,s,s);}}));
  if(extra)extra(ctx,s);
}
function drawHero(){
  const cv=$("#heroCv");if(!cv)return;
  draw(cv,HERO,{H:"#6b3f1f",S:"#f2c49b",E:"#1b1630",T:S.hero.lvl>=10?"#c9a227":S.hero.lvl>=5?"#4f7be0":"#5aa469",B:"#3a2414",P:"#3b3560",K:"#2a1d10"},(c,s)=>{
    if(S.gear.sword){c.fillStyle=["","#b8bcc8","#e8eaf2","#ffd76a"][S.gear.sword];for(let y=2;y<8;y++)c.fillRect(11*s,y*s,s,s);c.fillStyle="#7a5634";c.fillRect(11*s,8*s,s,s);}
    if(S.gear.shield){c.fillStyle=["","#8a6a44","#9aa3b5","#e0b84a"][S.gear.shield];c.fillRect(0,6*s,2*s,3*s);c.fillStyle="#1b1630";c.fillRect(0.5*s,7*s,s,s);}
  });
}
function drawBoss(){
  const cv=$("#bossCv");if(!cv)return;const B=boss(S.quest.idx);
  draw(cv,MON,{M:B.c,D:B.d,W:"#ffffff",K:"#1b1630"},(c,s)=>{if(B.horns){c.fillStyle="#f1ecff";c.fillRect(3*s,0,s,2*s);c.fillRect(8*s,0,s,2*s);}});
}

/* ---------- render ---------- */
function bar(k,v,max,color){
  const p=Math.max(0,Math.min(100,v/max*100));
  return `<div class="bar"><span class="k" style="color:${color}">${k}</span><div class="track" role="progressbar" aria-label="${k}" aria-valuenow="${Math.round(v)}" aria-valuemax="${max}"><div class="fill" style="width:${p}%;background:${color}"></div></div><span class="v">${Math.max(0,Math.round(v))} / ${max}</span></div>`;
}
function heat(){
  let cells="",tot=0;const d=new Date();
  for(let i=34;i>=0;i--){const x=new Date(d);x.setDate(d.getDate()-i);const n=S.hist[dayKey(x)]||0;tot+=n;
    const a=n===0?0:n<3?.35:n<6?.65:1;
    cells+=`<i title="${dayKey(x)}: ${n}" style="${a?`background:color-mix(in srgb, var(--ok) ${a*100}%, var(--panel-2))`:""}"></i>`;}
  return `<div class="heat" aria-label="Activity over 5 weeks">${cells}</div><div class="heat-cap">Activity over 5 weeks: ${tot} completions</div>`;
}
function renderHero(){
  const h=S.hero;
  $("#heroPanel").innerHTML=`<div class="hero">
    <canvas class="avatar" id="heroCv" width="108" height="108" aria-label="Hero avatar"></canvas>
    <div style="min-width:0">
      <div class="hero-head"><button class="hero-name px" id="nameBtn" type="button" title="Rename">${esc(h.name)}</button><span class="lvl">Lvl ${h.lvl}</span><span class="sync">Saved in this browser</span></div>
      <div class="bars">${bar("HP",h.hp,MAXHP,"var(--hp)")}${bar("XP",h.xp,xpNext(h.lvl),"var(--xp)")}</div>
      <div class="stats"><span>Gold <b class="gold">${h.gold}</b></span><span>Bosses defeated <b>${h.kills}</b></span><span>Sword <b>${S.gear.sword}</b> · Shield <b>${S.gear.shield}</b></span>${h.deaths?`<span>Defeats <b>${h.deaths}</b></span>`:""}</div>
      ${heat()}
    </div></div>`;
  drawHero();
  $("#nameBtn").onclick=renameHero;
}
function renderQuest(){
  const idx=S.quest.idx,B=boss(idx),ch=Math.floor(idx/10),base=ch*10;
  let map="";
  for(let i=0;i<10;i++){const n=base+i,cls=n<idx?"done":n===idx?"cur":"";
    if(i)map+=`<span class="link ${n<=idx?"done":""}"></span>`;
    map+=`<span class="node ${cls}" title="${esc(boss(n).n)}">${i===9?"D":i+1}</span>`;}
  $("#questPanel").innerHTML=`<div class="quest-top">
    <canvas class="boss" id="bossCv" width="108" height="108" aria-label="Boss"></canvas>
    <div style="min-width:0"><p class="eyebrow">Chapter ${ch+1} · stage ${idx%10+1} of 10</p>
      <h2 class="boss-name">${esc(B.n)}</h2>
      ${bar("Boss",S.quest.hp,B.hp,"var(--torch)")}
      <div class="boss-meta">Attack ${B.atk} for every missed daily</div></div></div>
    <div class="map" aria-label="Chapter map">${map}</div>`;
  drawBoss();
}
const pips=d=>`<span class="pips" title="${DIFF[d].n}">${"■".repeat(d)}${"□".repeat(3-d)}</span>`;
function colHead(kind,title,count,hint){
  return `<div class="col-head"><h2>${title}</h2><span>${count}</span></div><p class="hint">${hint}</p>
  <form class="add" data-add="${kind}"><input type="text" id="add-${kind}" placeholder="Add…" aria-label="New entry: ${title}" maxlength="120"><button type="submit">+</button></form>`;
}
function renderCols(){
  const H=S.habits.map(h=>`<div class="item">
    <button type="button" class="sq plus ${h.up?"":"off"}" data-a="up" data-id="${h.id}" aria-label="Plus: ${esc(h.title)}">+</button>
    <div style="min-width:0"><button type="button" class="t" data-edit="habits" data-id="${h.id}">${esc(h.title)}</button>
      <div class="sub">${pips(h.diff)}${h.up?`<span>+${h.cu}</span>`:""}${h.down?`<span>−${h.cd}</span>`:""}</div></div>
    <button type="button" class="sq minus ${h.down?"":"off"}" data-a="down" data-id="${h.id}" aria-label="Minus: ${esc(h.title)}">−</button></div>`).join("")||`<div class="empty">Add a habit you want to build or break.</div>`;
  const D=S.dailies.map(d=>`<div class="item ${d.done?"done":""}">
    <button type="button" class="sq check ${d.done?"on":""}" data-a="tg" data-k="dailies" data-id="${d.id}" aria-pressed="${d.done}" aria-label="Check: ${esc(d.title)}">${d.done?"✓":""}</button>
    <div style="min-width:0"><button type="button" class="t" data-edit="dailies" data-id="${d.id}">${esc(d.title)}</button>
      <div class="sub">${pips(d.diff)}<span class="streak">streak ${d.streak}</span>${d.best?`<span>best ${d.best}</span>`:""}</div></div><span></span></div>`).join("")||`<div class="empty">No dailies yet. They hit the boss harder but punish you for skipping.</div>`;
  const open=S.todos.filter(t=>!t.done),done=S.todos.filter(t=>t.done);
  const todoItem=t=>`<div class="item ${t.done?"done":""}">
    <button type="button" class="sq check ${t.done?"on":""}" data-a="tg" data-k="todos" data-id="${t.id}" aria-pressed="${t.done}" aria-label="Check: ${esc(t.title)}">${t.done?"✓":""}</button>
    <div style="min-width:0"><button type="button" class="t" data-edit="todos" data-id="${t.id}">${esc(t.title)}</button><div class="sub">${pips(t.diff)}</div></div><span></span></div>`;
  const T=(open.map(todoItem).join("")||`<div class="empty">The list is empty. One-off tasks deal the biggest hit.</div>`)+
    (done.length?`<div class="sect"><span>Completed (${done.length})</span><button type="button" class="ghost" data-a="clear">Clear</button></div>${done.slice(-5).reverse().map(todoItem).join("")}`:"");
  const g=S.hero.gold;
  const R=S.rewards.map(r=>`<div class="item">
    <span class="sq" aria-hidden="true">★</span>
    <div style="min-width:0"><button type="button" class="t" data-edit="rewards" data-id="${r.id}">${esc(r.title)}</button><div class="sub">custom reward</div></div>
    <button type="button" class="buy" data-a="buy" data-id="${r.id}" ${g<r.cost?"disabled":""}>${r.cost}</button></div>`).join("")+
    `<div class="sect"><span>Gear shop</span></div>`+
    Object.keys(GEAR).map(k=>{const lv=S.gear[k],c=GEAR[k].cost[lv];return `<div class="item">
      <span class="sq" aria-hidden="true">${k==="sword"?"⚔":"⛨"}</span>
      <div style="min-width:0"><div>${GEAR[k].n} · lvl ${lv}/3</div><div class="sub">${GEAR[k].eff}</div></div>
      ${c==null?`<span class="sub">max</span>`:`<button type="button" class="buy" data-a="gear" data-id="${k}" ${g<c?"disabled":""}>${c}</button>`}</div>`;}).join("")+
    `<div class="item"><span class="sq" aria-hidden="true">♥</span><div style="min-width:0"><div>Health potion</div><div class="sub">+${POTION.hp} HP</div></div>
      <button type="button" class="buy" data-a="potion" ${g<POTION.cost||S.hero.hp>=MAXHP?"disabled":""}>${POTION.cost}</button></div>`;
  const cols=[
    ["habits","Habits",S.habits.length,"+ for good, − for bad. Minus hurts your health.",H],
    ["dailies","Dailies",S.dailies.filter(d=>d.done).length+" / "+S.dailies.length,"Reset at midnight. Skipping = damage.",D],
    ["todos","To-dos",open.length+" open","One-off tasks. Biggest damage to the boss.",T],
    ["rewards","Rewards",g+" gold","Spend gold on things that make you happy.",R]
  ];
  const el=$("#cols");el.dataset.tab=tab;
  el.innerHTML=cols.map(c=>`<div class="col panel" data-kind="${c[0]}">${colHead(c[0],c[1],c[2],c[3])}<div class="list">${c[4]}</div></div>`).join("");
  $("#tabs").innerHTML=cols.map(c=>`<button type="button" class="tab" role="tab" data-tab="${c[0]}" aria-selected="${tab===c[0]}">${c[1]}</button>`).join("");
}
function renderLog(){
  $("#log").innerHTML=S.log.slice(0,30).map(l=>{const d=new Date(l.t);return `<div><time>${pad(d.getHours())}:${pad(d.getMinutes())}</time><span>${esc(l.m)}</span></div>`;}).join("");
}
function render(){renderHero();renderQuest();renderCols();renderLog();}

/* ---------- events ---------- */
$("#cols").addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  const a=b.dataset.a,id=b.dataset.id;
  if(b.dataset.edit){openEditor(b.dataset.edit,id);return;}
  if(a==="up")run(()=>act.habitUp(id,b));
  else if(a==="down")run(()=>act.habitDown(id,b));
  else if(a==="tg")run(()=>act.toggle(b.dataset.k,id,b));
  else if(a==="buy")run(()=>act.buy(id,b));
  else if(a==="gear")run(()=>act.gear(id,b));
  else if(a==="potion")run(()=>act.potion(b));
  else if(a==="clear")run(()=>{S.todos=S.todos.filter(t=>!t.done);});
});
$("#cols").addEventListener("submit",e=>{
  e.preventDefault();const f=e.target.closest("form[data-add]");if(!f)return;
  const kind=f.dataset.add,inp=f.querySelector("input"),title=inp.value.trim();if(!title)return;
  run(()=>{S[kind].push(newItem(kind,title));});
  const again=$("#add-"+kind);if(again)again.focus();
});
$("#tabs").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(!b)return;tab=b.dataset.tab;try{localStorage.setItem(LS+"-tab",tab);}catch(x){}renderCols();});
function newItem(kind,title,diff=2){
  const base={id:uid(),title,diff};
  if(kind==="habits")return {...base,up:true,down:false,cu:0,cd:0};
  if(kind==="dailies")return {...base,done:false,streak:0,best:0};
  if(kind==="todos")return {...base,done:false};
  return {id:uid(),title,cost:20};
}

/* ---------- modal ---------- */
let modalClose=null;
function openModal(html,onMount,onClose){
  $("#dialog").innerHTML=html;$("#modal").hidden=false;modalClose=onClose||null;
  if(onMount)onMount($("#dialog"));
  const f=$("#dialog").querySelector("input,button");if(f)f.focus();
}
function closeModal(){$("#modal").hidden=true;$("#dialog").innerHTML="";const c=modalClose;modalClose=null;if(c)c();}
$("#modal").addEventListener("click",e=>{if(e.target.id==="modal")closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#modal").hidden)closeModal();});

const KIND_N={habits:"habit",dailies:"daily",todos:"to-do",rewards:"reward"};
function openEditor(kind,id){
  const it=find(kind,id);if(!it)return;
  let diff=it.diff||2,armed=false;
  const isR=kind==="rewards",isH=kind==="habits";
  openModal(`<h3>Edit ${KIND_N[kind]}</h3>
    <label>Title<input type="text" id="ed-title" maxlength="120" value="${esc(it.title)}"></label>
    ${isR?`<label>Price in gold<input type="number" id="ed-cost" min="1" max="9999" value="${it.cost}"></label>`:
    `<label>Difficulty<div class="seg" id="ed-diff">${[1,2,3].map(d=>`<button type="button" data-d="${d}" aria-pressed="${d===diff}">${DIFF[d].n}</button>`).join("")}</div></label>`}
    ${isH?`<label class="chk"><input type="checkbox" id="ed-up" ${it.up?"checked":""}> "+" button (good habit)</label>
    <label class="chk"><input type="checkbox" id="ed-down" ${it.down?"checked":""}> "−" button (bad habit)</label>`:""}
    <div class="row"><button type="button" class="btn danger" id="ed-del">Delete</button><span style="flex:1"></span>
    <button type="button" class="btn sec" id="ed-cancel">Cancel</button><button type="button" class="btn" id="ed-save">Save</button></div>`,
  dlg=>{
    const seg=dlg.querySelector("#ed-diff");
    if(seg)seg.onclick=e=>{const b=e.target.closest("[data-d]");if(!b)return;diff=+b.dataset.d;seg.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",+x.dataset.d===diff));};
    dlg.querySelector("#ed-cancel").onclick=closeModal;
    dlg.querySelector("#ed-del").onclick=e=>{
      if(!armed){armed=true;e.target.textContent="Really delete?";return;}
      run(()=>{S[kind]=S[kind].filter(x=>x.id!==id);});closeModal();
    };
    const doSave=()=>{
      const t=dlg.querySelector("#ed-title").value.trim();if(!t)return;
      run(()=>{it.title=t;
        if(isR){it.cost=Math.max(1,Math.min(9999,parseInt(dlg.querySelector("#ed-cost").value,10)||it.cost));}
        else it.diff=diff;
        if(isH){it.up=dlg.querySelector("#ed-up").checked;it.down=dlg.querySelector("#ed-down").checked;if(!it.up&&!it.down)it.up=true;}
      });closeModal();
    };
    dlg.querySelector("#ed-save").onclick=doSave;
    dlg.querySelector("#ed-title").addEventListener("keydown",e=>{if(e.key==="Enter")doSave();});
  });
}
function renameHero(){
  openModal(`<h3>Hero name</h3><label>What is your hero called?<input type="text" id="nm" maxlength="30" value="${esc(S.hero.name)}"></label>
    <div class="row"><button type="button" class="btn sec" id="nm-c">Cancel</button><button type="button" class="btn" id="nm-s">Save</button></div>`,dlg=>{
    const ok=()=>{const v=dlg.querySelector("#nm").value.trim();if(v)run(()=>{S.hero.name=v;});closeModal();};
    dlg.querySelector("#nm-s").onclick=ok;dlg.querySelector("#nm-c").onclick=closeModal;
    dlg.querySelector("#nm").addEventListener("keydown",e=>{if(e.key==="Enter")ok();});
  });
}
$("#resetBtn").onclick=()=>{
  openModal(`<h3>Start over?</h3><p>Level, gold, gear, quest progress and all tasks will be deleted permanently.</p>
    <div class="row"><button type="button" class="btn sec" id="rs-c">Keep my progress</button><button type="button" class="btn danger" id="rs-y">Delete progress</button></div>`,dlg=>{
    dlg.querySelector("#rs-c").onclick=closeModal;
    dlg.querySelector("#rs-y").onclick=()=>{S=fresh();save();render();closeModal();};
  });
};
function flush(){
  if(!$("#modal").hidden||!queue.length)return;
  const q=queue.shift(),ok=`<div class="row"><button type="button" class="btn" id="q-ok">Continue</button></div>`;
  let html="";
  if(q.type==="lvl")html=`<p class="eyebrow">Level up</p><div class="big">Level ${q.lvl}</div><p>Health fully restored. Boss damage increased by 2%.</p>${ok}`;
  else if(q.type==="boss")html=`<p class="eyebrow">Victory</p><h3>${esc(q.name)} defeated</h3><p>Reward: <b class="gold">${q.gold} gold</b> and <b style="color:var(--xp)">${q.xp} XP</b>.</p><p>Next enemy: ${esc(q.next)}.</p>${ok}`;
  else if(q.type==="death")html=`<p class="eyebrow">Defeat</p><h3>The hero has fallen</h3><p>You lost a level (now ${q.lvl}) and ${q.gold} gold. Health restored, the quest goes on.</p><p>Tip: buy a shield and skip fewer dailies.</p>${ok}`;
  else if(q.type==="cron"){
    html=`<p class="eyebrow">New day</p><h3>${q.missed.length?"Night attack":"Clean day"}</h3>`+
      (q.missed.length?`<p>Missed: ${q.missed.map(esc).join(", ")}.</p><p>Damage from missed dailies: <b style="color:var(--hp)">${q.dmg} HP</b>. ${esc(q.boss)} attacks: <b style="color:var(--hp)">${q.bossHit} HP</b>.</p>`:`<p>All ${q.done} dailies were done yesterday. No damage, streaks continue.</p>`)+ok;
  }
  openModal(html,dlg=>{dlg.querySelector("#q-ok").onclick=closeModal;},()=>setTimeout(flush,50));
}

/* ---------- boot ---------- */
cron();render();flush();
setInterval(()=>{if(S.lastDay!==today()){cron();render();flush();}},60000);
})();
