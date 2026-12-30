import {projects} from './tactics.js';

import {View,startRenderer,cameras,hex} from './view.js';
import {vehicles} from './vehicles.js';
import {weathers,themes,prepareTextures} from './landscape.js';
import {modes,teams,components,colors,abilities,bearing,angle,dist,step,clamp,D} from './battle.js';
import {$,icon,button,select,stat,pad,markup,initIcons,show,message,help,Storage,Sound} from './interface.js';
const db=new Storage(),sound=new Sound();
const difficulties=['Beginner','Easy','Normal','Hard','Expert'],guides=['Off','Short arc','Full arc + landing'];
const randomSeed=()=>1+Math.floor(Math.random()*999998);
const preferences={effects:true,quality:1,guide:2,cinema:true,sound:true,adaptive:true};
const profile={settings:preferences,vehicle:0,kit:{},wins:0,losses:0,draws:0,hits:0,kills:0,shots:0,longest:0,chain:0,terrain:0,high:0,tournaments:0,stage:0,medals:0,objectives:0,abilities:{},vehicles:{},maps:[]};
const defaults={theme:0,seed:15471,size:160,complexity:1,mode:0,count:1,vehicle:0,rival:2,weather:0,timer:0,versus:0,difficulty:2,blast:1,gravity:1,wind:1,drag:.024,grip:1};
let openSeason=false;let config={...defaults},view,m,screen='home',dialog='',loading=false,profileLoaded=false,editing=false,saveSlot=0,savedMap=null,career=false,clock=0,lastHUD=0,last=0,acc=0,keys={},mouse,frameTotal=0,frameCount=0;
const num=id=>Number($(id).value),yes=id=>$(id).checked;
const check=(id,name,v)=>`<label><input type="checkbox" id="${id}" ${v?'checked':''}>${name}</label>`;
const field=(id,name,v,min,max)=>`<label><small>${name}</small><input id="${id}" type="number" min="${min}" max="${max}" value="${v}"></label>`;
const crew=()=>profile.teamName||teams[0];
function vehicleLabel(){
 let i=profile.vehicle,v=vehicles[i];
 markup('choice',`<small>${pad(i+1)} / 20 &nbsp; · &nbsp; ${v.role}</small><b>${v.name}</b>`);
 markup('sound',icon(sound.enabled?'sound':'mute'))
}
function persist(){if(profileLoaded)return db.put('profile',profile)}
function close(){
 $('overlay').hidden=true;dialog='';keys={};mouse=null;last=performance.now();$('world').focus()
}
function modal(id,title,body,cls='',exit='close'){
 sound.motor(0,1);dialog=id;keys={};mouse=null;show(title,body,cls,exit)
}
function fail(error){
 console.error(error);$('load').hidden=false;$('loadText').textContent='Unable to load the 3D view. Check WebGL 2 and reload. '+error.message
}
function begin(screenName,c,map=null){
 loading=true;close();$('load').hidden=false;$('notice').hidden=true;
 $('loadText').textContent=screenName==='home'?'Preparing terrain':themes[c.theme].name;
 requestAnimationFrame(()=>setTimeout(()=>{
  try{
   if(view)view.dispose();
   m=null;screen=screenName;keys={};mouse=null;$('labels').replaceChildren();
   for(let name of ['home','toolbar'])$(name).hidden=screen!=='home';
   $('battle').hidden=screen!=='play';$('edit').hidden=screen!=='editor';$('labels').hidden=screen==='home';$('mini').classList.remove('large');
   view=new View(c,screen,events,map);m=view.match;
   if(screen==='home'){vehicleLabel();if(openSeason){openSeason=false;tournament()}}
   if(screen==='editor')editorUI();
   if(screen==='play'){
    $('power').value=m.active.power;
    if([1,4].includes(c.versus))message(crew()+' takes the first turn');
    if(c.mode===8)message('Wave 1  /  12 abilities available');
   }
   clock=0;acc=0;lastHUD=-100;frameCount=frameTotal=0;view.draw(.016);
   if(m)hud();last=performance.now();loading=false;
   $('load').hidden=true
  }catch(e){fail(e)}
 },15))
}
function home(){
 sound.motor(0,1);
 savedMap=null;editing=false;career=false;
 begin('home',{...defaults,...preferences,kit:profile.kit,vehicle:profile.vehicle})
}
function play(c,map=null,asCareer=false){
 career=asCareer;savedMap=map;config={...c};
 let params={...c,...preferences,kit:{...profile.kit},vehicle:profile.vehicle};
 if(c.mode===4)params.theme=5;
 if(c.mode===1||c.versus===2)params.count=Math.max(params.count,2);
 if(c.mode===10)params.versus=0;
 if(c.mode>=10)params.timer=0;
 if([5,6,8,9,11].includes(c.mode))params.versus=0;
 if(c.versus>=3&&[0,1,2,7].includes(c.mode))params.count=clamp(c.count,c.mode===1?2:1,2);
 if(asCareer&&profile.vehicle>=unlocked())params.vehicle=0;
 if(params.manualGuide)params.guide=c.guide;else params.guide=Math.min(preferences.guide,[2,2,2,1,0][params.difficulty]);
 if(c.mode===11&&!params.manualGuide)params.guide=preferences.guide;
 let w=params.weather;
 params.wind*=([1,.85,1.28,2,1.03,1.75,.64,1.8,.62,.69,.5][w]);
 params.grip=[1,.96,.73,.6,.77,.62,.89,.78,1,1,.96][w];
 params.drag=w===2||w===3?.037:c.theme===7?.008:.024;
 if(asCareer){
  let slots=Math.min(4,profile.medals+2);
  for(let [key] of modifications)if(params.kit[key]&&--slots<0)params.kit[key]=0
 }
 begin('play',params,map)
}
function events(type,p){
 sound.play(type);
 if(type==='message')message(p);
 if(type==='turn'&&m){
  $('mini').classList.remove('large');keys={};
  if(!p.recovery&&[1,4].includes(m.c.versus))message((p.team?teams[p.team]:crew())+' takes control',1800)
 }
 if(type==='incoming'||type==='lift'){
  $('mini').classList.remove('large');$('notice').hidden=true;keys={};mouse=null;lastHUD=-1
 }
 if(type==='restored'&&!p.cpu)message(p.cooldown?'Recovered · Reloading':'Recovered · Ready to fire',1200);
 if(type==='intercept')message(p.guard.name+' · Projectile intercepted',1450);
 if(type==='cover')message(p.name+' · Wall absorbed blast',1250);
 if(type==='end')finish(p);
 if(type==='impact'&&p.destroyed>1)message(p.destroyed+' objects destroyed',1250);
 if(type==='impact'&&p.p.id===12)message('Repair capsule deployed',1100)
}
// Resolve the same 90 Hz simulation without waiting for presentation frames.
// Always stop at the next decision, even when the new player is an AI.
function skipFlight(adaptive=false){
 if(!m||m.rt||view.replay||m.responding||m.threat?.v.evade||!['flying','settling'].includes(m.phase))return;
 const turn=m.turn;
 for(let i=0;i<2200&&m.turn===turn&&m.phase!=='done'&&!m.responding&&!m.threat?.v.evade;i++){
  view.props.update(step);
  m.tick(step,[0,0]);
  if(adaptive&&m.phase==='settling')break;
  let shot=m.shots[0];
  if(shot&&!(i%3))view.record.push(view.ghost.position.clone().set(shot.x,shot.y,shot.z))
 }
 if(!adaptive){
  view.fx.update(4);
  view.waves.forEach(w=>w.t=1);view.shake=0;view.light.intensity=0
 }
 view.snap=true;view.dirty=true;acc=0;lastHUD=-1;
}
function frame(now){
 let raw=Math.max(0,(now-last)/1000);
 if(screen==='home'&&raw<.032){requestAnimationFrame(frame);return}
 last=now;
 if(view&&!loading&&(!dialog||dialog==='garage')&&!document.hidden){
  try{
   let dt=Math.min(.18,raw);clock+=dt;
   if(screen==='play'&&m.c.adaptive&&raw>.45&&m.phase==='flying'&&!m.threat?.live&&m.shots[0]?.t>.65){
    skipFlight(true);dt=0
   }
   if(screen==='play'&&!view.replay&&m.phase!=='done'){
    acc+=dt*(!m.c.cinema&&!m.rt&&['flying','settling'].includes(m.phase)&&!m.threat?.live?1.65:1);
    while(acc>=step){
     input(step);
     view.props.update(step*(m.responding ? .075 : m.threat?.v.evade ? .37 : 1));
     m.tick(step,view.planning?[0,0]:[(keys.KeyW?1:0)-(keys.KeyS?1:0),(keys.KeyD?1:0)-(keys.KeyA?1:0)]);
     acc-=step
    }
   }
   view.draw(dt);
   if(m&&clock-lastHUD>.045){hud();lastHUD=clock}
   if(m&&screen==='play'&&!view.replay&&!dialog)sound.motor(m.active.speed,m.active.mass);
   if(preferences.adaptive&&screen==='play'&&clock>.38){
    frameTotal+=raw;frameCount++;
    if(frameCount>=(frameTotal/frameCount>.080?6:42)){
     let avg=frameTotal/frameCount,s=view.scale;
     if(avg>.042&&s>.54)view.scale=Math.max(.54,s-(avg>.080?.17:.09));
     if(avg<.022&&s<[.76,.93,1,1.2][view.c.quality])view.scale=Math.min(s+.05,[.76,.93,1,1.2][view.c.quality]);
     if(view.scale!==s)view.resize();
     frameCount=frameTotal=0
    }
   }
  }catch(e){loading=true;fail(e)}
 }
 requestAnimationFrame(frame)
}
async function boot(){
 initIcons();startRenderer();
 let [data]=await Promise.all([db.open(),prepareTextures()]);
 if(data){Object.assign(preferences,data.settings);Object.assign(profile,data,{settings:preferences})}
 profileLoaded=true;sound.enabled=preferences.sound;
 home();requestAnimationFrame(frame)
}
window.addEventListener('resize',()=>view?.resize());
boot().catch(fail);


function custom(edit=false){
 editing=edit;
 let c=config;
 let settings=`${select('theme','Battlefield',themes,c.theme)}${select('weather','Weather',[...weathers,'Random'],c.weather)}
 ${select('size','Map size',['Compact','Standard','Expansive'],c.size,[120,160,220])}
 ${select('complexity','Terrain',['Gentle','Rolling','Rugged'],c.complexity,[.6,1,1.5])}
 ${field('seed','Seed · 1 to 999999',c.seed,1,999999)}
 ${select('saved','Saved battlefield',['Generate new',...profile.maps.flatMap((n,i)=>n?['Slot '+(i+1)+' · '+n]:[])],0,[0,...profile.maps.flatMap((n,i)=>n?[i+1]:[])])}`;
 let matches=`${select('mode','Mode',modes.map(a=>a[0]),c.mode)}${select('versus','Players',['Versus AI','Local hot-seat','Mixed team vs AI','Free-for-all · 3 AI','Free-for-all · 4 local'],c.versus)}
 ${select('difficulty','AI difficulty',difficulties,c.difficulty)}${select('count','Vehicles per team',[1,2,3,4],c.count,[1,2,3,4])}
 ${select('vehicle','Lead vehicle',vehicles,profile.vehicle)}${select('rival','Rival vehicle',vehicles,c.rival)}
 ${select('timer','Turn limit',['Unlimited','30 seconds','60 seconds','90 seconds','120 seconds'],c.timer,[0,30,60,90,120])}
 ${select('guide','Aim assistance',guides,c.manualGuide?preferences.guide:Math.min(preferences.guide,[2,2,2,1,0][c.difficulty]))}`;
 modal('custom',edit?'Battlefield editor':'Custom match',`<div class="grid">${edit?'':matches}${settings}</div>
 <div class="detail" id="rule"></div><div class="actions">${button('roll','New seed')}${button(edit?'create':'launch',edit?'Open editor':'Start battle &nbsp; '+icon('chevs'),true)}</div>`,'wide');
 const rules=()=>{
  let saved=num('saved')>0;
  for(let id of ['theme','seed','complexity','size'])$(id).disabled=saved;
  if(edit){$('rule').textContent='Sculpt a battlefield, place cover and spawn points, then test it with your crew.';return}
  let mode=num('mode'),solo=[5,6,8,9,11].includes(mode);
  $('versus').disabled=solo||mode===10;
  $('count').disabled=mode===5||mode===6;
  $('rival').disabled=[5,6,9,11].includes(mode);
  $('timer').disabled=mode>=10;
  if(mode===4){$('theme').value=5;$('theme').disabled=true}
  if(mode===1||num('versus')===2)$('count').value=Math.max(2,num('count'));
  if(num('versus')>=3&&![0,1,2,7].includes(mode))$('versus').value=0;
  if(num('versus')>=3)$('count').value=Math.min(2,num('count'));
  $('rule').textContent=modes[mode][1]+(solo?' Single-player event.':mode===10?' Versus AI.':num('versus')===4?' Four people share the device.':num('versus')===3?' One human crew and three AI teams.':num('versus')===2?' Teammates alternate turns with you.':'')
 };
 rules();$('saved').onchange=async()=>{
   rules();let i=num('saved')-1;
   if(i<0)return;
   let data=await db.get('map'+i);
   if(data&&dialog==='custom'&&i===num('saved')-1)for(let key of ['weather','theme','seed','complexity','size'])$(key).value=data.config[key]
 };
 if(!edit){
  $('mode').onchange=rules;$('versus').onchange=rules;$('count').onchange=rules;
  $('difficulty').onchange=()=>$('guide').value=[2,2,2,1,0][num('difficulty')]
 }
}
async function launch(edit){
 let c={...config};
 for(let id of ['theme','weather','size','seed','complexity','mode','versus','count','rival','difficulty','timer'])if($(id))c[id]=num(id);
 c.seed=clamp(Math.round(c.seed)||randomSeed(),1,999999);
 if(c.weather===11)c.weather=Math.floor(Math.random()*11);
 if(!edit){profile.vehicle=num('vehicle');c.guide=num('guide');c.manualGuide=true;persist()}
 let slot=num('saved')-1,map=slot<0?null:await db.get('map'+slot);
 if(map){
  for(let id of ['theme','size','seed','complexity'])c[id]=map.config[id];
  if(c.mode===4&&c.theme!==5&&!edit){message('Select an island map or Generate new');return}
 }
 if(edit){
  saveSlot=slot<0?Math.min(7,profile.maps.length):slot;
  config={...c,mode:0,count:1,versus:0};savedMap=map;
  begin('editor',{...config,...preferences,kit:profile.kit,vehicle:profile.vehicle},map)
 }else play(c,map)
}
function settings(){
 let p=preferences;
 modal('settings','Settings',`<div class="grid">${select('quality','Graphics',['Low','Medium','High','Ultra'],p.quality)}${select('assist','Trajectory guide',guides,p.guide)}
 ${check('cinema','Shot & impact cameras',p.cinema)}${check('audio','Sound effects',sound.enabled)}
 ${check('adaptive','Adaptive resolution',p.adaptive)}${check('effects','WebGPU effects · High / Ultra',p.effects)}</div><p>Medium is tuned for an 8 GB Chromebook. Graphics changes apply on the next battlefield. Hard and Expert shorten the guide by default.</p>
 <div class="actions">${button('apply','Apply settings',true)}</div>`,'')
}
const modifications=[['armor','Armor','Reinforced · +18 HP, −2 range'],['engine','Engine','Sprint · +16% speed, −3 range'],['treads','Tracks & wheels','Grip · +14% traction, −1 range'],['spring','Suspension','Long travel · climb steeper slopes'],['launch','Launcher','Overdrive · +5% launch speed'],['cell','Energy cell','Reserve · +6 range, +0.1 mass'],['stabilizer','Stabilizers','Braced · 33% less recoil'],['defense','Defenses','Lining · +6 HP, absorbs 4.5%']];
function garage(){
 let k=profile.kit,v=vehicles[profile.vehicle];
 modal('garage',v.name,`<p>${v.role} &nbsp; · &nbsp; ${v.description}</p><div class="statgrid">${stat('Health',v.hp+18*(k.armor||0)+6*(k.defense||0))}${stat('Speed',(v.speed*(1+(k.engine||0)*.16-(k.armor||0)*.085)).toFixed(1))}${stat('Drive range',v.energy+6*(k.cell||0)-3*(k.engine||0)-2*(k.armor||0)-(k.treads||0))}</div>
 <div class="grid" style="margin-top:16px">${select('chassis','Chassis',vehicles,profile.vehicle)}
 ${select('hull','Hull paint',['Gunmetal','Desert sand','Arctic white','Forest','Obsidian','Oxide red'],k.paint||0,[0,0xbd9a68,0xe5e6df,0x486043,0x242937,0x8a3625])}
 ${modifications.map(([key,title,desc])=>select('kit'+key,title,['Standard',desc],k[key]||0)).join('')}
 ${check('lights','Running lights',k.lights!==false)}${check('camo','Camouflage',k.camo)}
 </div><p>Fit up to four upgrades. Career starts with two slots and adds one after each of your first two victories.</p>
 <div class="actions">${button('resetKit','Factory setup')}${button('install','Equip vehicle',true)}</div>`);
 $('chassis').onchange=()=>{profile.vehicle=num('chassis');view.hero(profile.vehicle);vehicleLabel()}
}
function install(){
 let kit={paint:num('hull')||undefined,camo:yes('camo'),lights:yes('lights')};
 let count=0;
 for(let [key] of modifications)count+=(kit[key]=num('kit'+key));
 if(count>4)return message('Choose up to four upgrades');
 profile.kit=kit;view.c.kit=kit;view.hero(profile.vehicle);vehicleLabel();persist();close()
}
function records(){
 const favorite=stats=>Object.keys(stats).sort((a,b)=>stats[b]-stats[a])[0]||'—',p=profile;
 const awards=[['First victory',p.wins],['Long reach',p.longest>=100],['Demolition crew',p.chain>=4],['Ace crew',p.kills>=10],['Champion',p.tournaments]];
 modal('records','Service record',`<div class="statgrid">${[
  ['Victories',p.wins],['Defeats',p.losses],['Draws',p.draws],['Accuracy',p.shots?Math.round(p.hits/p.shots*100)+'%':'—'],['Eliminations',p.kills],['Objectives',p.objectives],
  ['Longest hit',p.longest],['Most earth moved',p.terrain.toLocaleString()],['Chain reaction',p.chain],['High score',p.high],['Tournament wins',p.tournaments],['Medals',p.medals],
  ['Favorite vehicle',favorite(p.vehicles)],['Most hits',favorite(p.abilities)],['Shots',p.shots]
 ].map(x=>stat(...x)).join('')}</div><p>Achievements</p><div class="row">${awards.map(([s,a])=>`<small class="${a?'accent':''}">${a?'★':'☆'} ${s}</small>`).join('')}</div>`,'wide')
}
const stages=[[0,0,1,0],[2,2,1,8],[1,3,2,1],[3,1,2,4],[5,4,3,9],[7,9,4,0]];
function unlocked(){return Math.min(20,5+3*(profile.stage+profile.tournaments*6))}
function tournament(){
 let s=profile.stage,next=stages[s],limit=unlocked(),slots=Math.min(4,profile.medals+2);
 modal('career','Season '+(profile.tournaments+1),`<div class="statgrid">${stat('Events won',s+' / 6')}${stat('Career fleet',limit+' / 20')}${stat('Kit slots',slots+' / 4')}</div>
 <p>Win each event to advance. Unlock three vehicles per win and earn a medal. All vehicles remain available in regular matches.</p><div class="controlgrid">
 ${stages.map(([t,mode,d],i)=>`<div class="${s===i?'accent':''}">${i<s?'★':pad(i+1)} &nbsp; ${themes[t].name}<small>${modes[mode][0]}</small></div>`).join('')}</div>
 <p>Next up &nbsp; · &nbsp; ${difficulties[next[2]]} &nbsp; · &nbsp; ${modes[next[1]][1]}</p>
 <div class="grid">${select('careerVehicle','Your vehicle',vehicles.slice(0,limit),profile.vehicle<limit?profile.vehicle:0)}${select('careerName','Team call sign',['Ember','Copper','Solar','Phoenix','Meteor'],['Ember','Copper','Solar','Phoenix','Meteor'].indexOf(crew()))}</div>
 <div class="actions">${button('enter','Enter event',true)}</div>`)
}
function finish({winner,reason}){
 let data=m.data,won=winner===0;
 let pts=Math.max(0,(won?500:0)+data.kills*100+data.hits*30+m.score[0]*(m.mode===6?1:30)-data.shots*5);
 let prev=unlocked();
 profile[won?'wins':winner<0?'draws':'losses']++;
 for(let k of ['shots','hits','kills'])profile[k]+=data[k];
 for(let k of ['longest','chain','terrain'])profile[k]=Math.max(profile[k],data[k]);
 for(let k of ['abilities','vehicles'])for(let name in data[k])profile[k][name]=(profile[k][name]||0)+data[k][name];
 if(won&&m.mode>1)profile.objectives++;
 if(won&&career){profile.medals++;if(++profile.stage===6){profile.tournaments++;profile.stage=0}}
 profile.high=Math.max(profile.high,pts);persist();
 let title=winner<0?'Draw':[1,4].includes(m.c.versus)?(winner?teams[winner]:crew())+' wins':won?'Victory':'Defeat';
 modal('end',title,`<h3>${reason}</h3><p>${themes[m.c.theme].name} &nbsp; · &nbsp; Seed ${m.c.seed} &nbsp; · &nbsp; ${m.turn} turns</p><div class="statgrid">${stat('Score',pts)}${stat('Shots',data.shots)}${stat('Hits',data.hits)}${stat('Eliminations',data.kills)}${stat('Earth moved',data.terrain.toLocaleString())}${stat('Best chain',data.chain)}</div>
 ${career&&won?'<p class="accent">'+(profile.stage===0?'Season champion!':'Medal earned · '+(unlocked()-prev)+' new vehicles available')+'</p>':''}
 <div class="actions">${button('home','Main menu')}${editing?button('returnEdit','Back to editor'):''}${career&&won?button('continueCareer','Continue career',true):button('restart','Rematch',true)}</div>`,'','')
}
function pause(){
 if(m.phase==='done')return;
 let allowed=m.human,canAdd=allowed&&m.c.timer&&!m.extended&&m.c.difficulty<3;
 modal('pause','Paused',`<p>${themes[m.c.theme].name} · Seed ${m.c.seed}<br>${modes[m.mode][0]} · ${weathers[m.c.weather]}</p>
 <div class="grid">${button('close','Resume',true)}${button('settings','Settings')}${button('help','How to play')}${button('restart','Restart match')}${button('home','Main menu')}${view.record.length>2?button('replay','Shot replay'):''}${canAdd?button('extend','Add 30 seconds'):''}${editing?button('returnEdit','Back to editor'):''}</div>`,'narrow')
}
function arsenal(){
 let u=m.active;
 modal('arsenal','Equipment',`<p id="effect">${abilities[u.ability].info}</p><div class="tiles">${abilities.map(a=>`<button class="tile ${a.id===u.ability?'selected':''}" title="${a.info}" data-do="ammo${a.id}" ${m.has(u,a.id)?'':'disabled'}><i style="--c:${hex(a.color)}"></i><b>${a.name}</b><small>${m.free||!a.id?'∞':u.ammo[a.id]}</small></button>`).join('')}</div>`,'wide');
 for(let b of $('dialog').querySelectorAll('.tile'))b.onpointerenter=()=>$('effect').textContent=b.title
}
function condition(){
 let u=m.active;
 modal('condition',u.name,`<p>${u.s.description}</p><div class="controlgrid">${components.map((s,i)=>`<div>${s} <em>${Math.round(u.parts[i])}%</em></div>`).join('')}</div><p>${m.locked?'Movement has committed this vehicle.':'Select another vehicle before moving.'}</p>
 <div class="grid">${m.friends.map((v,i)=>button('unit'+i,v.name+' · '+v.hp,v===u,v.cpu||m.locked?'disabled':'')).join('')}</div>
 <div class="actions">${button('recover','Recover · 7 drive',false,u.energy<7?'disabled':'')}${button('repair','Self-repair',true,!m.has(u,12)||u.cooldown?'disabled':'')}</div>`)
}


function gauge(name,pct,value,c){
 return `<div class="gauge">${name}<span class="bar"><i style="width:${clamp(pct*100,0,100)}%;background:${c}"></i></span>${value}</div>`
}
function labels(){
 let used=0,u=m.active;
 const label=(p,off,title,color,tag='')=>{
  let loc=view.project(p,off);
  if(!loc||loc.y<42||loc.y>innerHeight-74)return;
  let el=view.labels[used++];
  if(!el){el=document.createElement('div');el.className='mark';$('labels').appendChild(el);view.labels.push(el)}
  el.hidden=false;el.style.cssText='left:'+loc.x+'px;top:'+loc.y+'px;--c:'+hex(color);
  let s=title+(tag?`<b>${tag}</b>`:'');
  if(el.innerHTML!==s)el.innerHTML=s
 };
 for(let v of m.live)if(!m.threat?.live&&(screen==='editor'||v!==u||view.cam===1||view.cam===5)&&!m.fieldAt(v,11)){
  let a=v.boss?' · '+Math.ceil(v.armor.reduce((s,x)=>s+x,0))+' armor':'';
  label(v,3.4*v.scale,v.name,colors[v.team],v.hp+' HP'+a)
 }
 for(let f of m.forts)if(f.hp>0)label(f,7,'Beacon',colors[f.team],Math.ceil(f.hp));
 if(view.zone.visible)label(view.zone.position,3.9,m.mode===6?'Cup '+(m.cups+1):'Control zone',0xffbd42);
 for(let j=used;j<view.labels.length;j++)view.labels[j].hidden=true
}

const jobs=Object.keys(projects);
function setPlanner(open){
 keys={};mouse=null;
 view.planning=open?{kind:'wall',face:m.active.aim,angle:m.active.aim,range:6}:null;
 view.yaw=0;view.dirty=true;$('mini').classList.remove('large');lastHUD=-1;
}
function defenses(){
 let t=m.threat,u=m.active,r=u.recovery,p=view.planning;
 if(p&&(!m.human||view.replay)){setPlanner(false);p=null}
 let el=$('tactics'),show=!!(p||r||t?.live)&&!view.replay;
 el.hidden=!show;
 for(let s of ['console','prompt','touch'])$(s).hidden=show;
 if(!show)return;
 el.className='glass '+(p?'draft':r?'rescue':'danger');
 const meter='<div class="meter"><i id="remaining"></i></div>';
 if(p){
  let spec=projects[p.kind],plan=m.blueprint(p.kind,p.angle,p.range),count=plan.panels.filter(s=>s.valid).length;
  let opts=jobs.map((k,i)=>`<button class="flat" data-do="job-${k}" aria-pressed="${p.kind===k}"><span>${projects[k].name}</span><small>${m.free?'Free':projects[k].cost+' drive'}</small></button>`).join('');
  let help=plan.reason||(p.kind==='wall'?'Click ground or use WASD to place · '+count+' / 3 panels clear':spec.help);
  markup('tactics',`<div class="projectgrid">${opts}</div><div class="projectline"><div><strong>${m.free?'Free builds':Math.floor(u.energy)+' drive left'}</strong> ${help}</div>${button('build','Cancel')}${button('deploy','Deploy · Space',true,plan.ok?'':'disabled')}</div>`);
  return
 }
 if(r){
  let q=r.elapsed/r.duration,label=!r.relocate?'Stabilizing gun':q<.23?'Attaching cables':q<.6?r.flipped?'Righting hull':'Lifting clear':q<.93?'Lowering onto terrain':'Securing tracks';
  markup('tactics',`<div class="cue">${icon('wrench')} ${r.manual?'Recovery': 'Auto recovery'} <span>${label}</span></div>${meter}`);
  $('remaining').style.width=(100*q)+'%';return
 }
 const dodge=(k,text)=>button('react-'+k,text,false,t.v.flipped||t[k].length<11?'disabled title="Lane blocked"':'');
 let name=t.v.name+' · '+t.v.hp+' HP';
 let choices=dodge('left','← Dodge · A')+button('react-brace','Brace · Space',true)+dodge('right','Dodge · D →')+button('react-wait','Hold · Enter');
 markup('tactics',`<div class="cue">${icon('target')} ${t.choice?({left:'Dodging left',right:'Dodging right',brace:'Braced · 62% less damage',wait:'Holding position'})[t.choice]:'Incoming'} <span>${name}</span><b id="seconds"></b></div>${t.choice?'':meter+'<div class="reactgrid">'+choices+'</div>'}`);
 if(!t.choice){$('remaining').style.width=100*t.time/t.total+'%';$('seconds').textContent=t.time.toFixed(1)+'s'}
}


function hud(){
 labels();if(screen!=='play')return;
 let point=view.mark.visible&&view.prediction?view.project(view.prediction):null;
 $('landing').hidden=!point;
 if(point){
  $('landing').style.left=point.x+'px';$('landing').style.top=point.y+'px';
  $('landing').style.color=view.prediction.hit?.s?'#81ff9a':'#ffca63'
 }
 defenses();
 $('scope').hidden=!!view.planning||!!m.active.recovery||view.cam!==2||m.phase!=='ready'||!!view.replay;
 let u=m.active,c=m.c,a=abilities[u.ability],col=hex(colors[u.team]),turn=u.team?teams[u.team]:crew();
 if(m.threat?.live){
  let team=m.threat.v.team;turn=team?teams[team]:crew();col=hex(colors[team]);
 }
 $('battle').style.setProperty('--c',col);
 let extra=m.mode===8?'Wave '+m.wave+' / 5':m.mode===6?'Cup '+(m.cups+1)+' / 3  ·  '+m.data.shots+' shots':[2,7].includes(m.mode)?m.score.slice(0,m.sides).map((s,i)=>teams[i]+' '+s).join('  /  '):'';
 markup('objective',`<b>${modes[m.mode][0]}</b>${modes[m.mode][1]}${extra?'<br><span class="accent">'+extra+'</span>':''}`);
 let phase=view.replay?'Replay':u.recovery?'Recovering':view.planning?'Build':m.threat?.live?'Defending':m.rt?'Live':m.phase==='flying'?'In flight':m.phase==='settling'?'Impact':m.phase==='done'?'Complete':u.cpu?'AI turn':[1,4].includes(m.c.versus)?'Local turn':'Your turn';
 markup('round',`<b>${turn} &nbsp; / &nbsp; ${phase}</b><small>${m.rt?'Real-time':'Turn '+pad(m.turn)} &nbsp; · &nbsp; ${c.timer?Math.ceil(m.timer)+'s':cameras[view.cam]}</small>`);
 let rel=Math.atan2(m.wind.x,-m.wind.z)-(view.cam===1?0:u.aim+view.yaw);
 markup('wind',`<span style="transform:rotate(${rel}rad)">${icon('up')}</span><b>Wind ${Math.hypot(m.wind.x,m.wind.z).toFixed(1)}</b>`);
 markup('condition',`<b style="color:${col}">${u.name}</b>${gauge('HP',u.hp/u.maxHp,u.hp+' / '+u.maxHp,'#8ae397')}${gauge('Drive',u.energy/u.capacity,Math.floor(u.energy)+' / '+u.capacity,'#ffad54')}`);
 markup('ammo',`<b>${a.name}</b><small><i class="pip" style="--c:${hex(a.color)}"></i> &nbsp;${m.free||!a.id?'Unlimited':u.ammo[a.id]+' left'} &nbsp; ▾</small>`);
 $('ammo').title=a.info;
 markup('az',((u.aim/D%360+360)%360).toFixed(1)+'°');markup('el',(u.el/D).toFixed(1)+'°');
 markup('powerValue',Math.round(u.power)+'%');$('power').value=u.power;
 let ready=m.human&&!view.replay;
 $('power').disabled=!ready;$('fire').disabled=!ready||u.cooldown>0||u.flipped;
 markup('fire',u.cooldown>0?u.cooldown.toFixed(1)+'s':ready?'Fire<small>Space</small>':'Wait');
 let tools=m.mode===11?button('physics','Sandbox'):'';
 if(ready){
  tools+=button('build',u.built&&m.rt?'Build · '+Math.ceil(u.built)+'s':u.built?'Built':'Build · B',false,u.built?'disabled':'');
  if(!m.rt&&m.mode!==11)tools+=button('pass','End turn')
 }else if(!m.rt&&!view.replay&&['settling','flying'].includes(m.phase))tools=button('pass','Skip flight');
 markup('extras',tools);
 $('replayBtn').hidden=!(view.replay||view.record.length>2&&ready&&!view.planning);
 let blockedByWall=view.track.visible&&view.prediction?.hit?.type==='wall'&&view.prediction.hit.team===u.team;
 let alert=blockedByWall?'Wall in the way · Raise elevation or move to the side':u.onRubble?'Rubble · reduced traction · B to clear':u.intercept?'Interceptor armed':u.flipped?'Rolled over · F to recover':u.flood?'Deep water · F to recover':u.stall>.3?'Blocked · F to recover':u.paint?'Painted · aim guide disabled':u.shield?'Shield active':u.drain?'Energy drained':'';
 let hint=`<kbd>WASD</kbd> Drive &nbsp; <kbd>↑ ↓</kbd> Elevate &nbsp; <kbd>← →</kbd> Aim &nbsp; <kbd>Q E</kbd> Equipment &nbsp; <kbd>C</kbd> View`;
 markup('prompt',view.replay?'Slow motion &nbsp; · &nbsp; P to exit':m.phase==='flying'?a.name+' &nbsp; / &nbsp; In flight':m.phase==='settling'?'Resolving impact':u.cpu?'Opponent calculating…':alert||hint);
 view.radar()
}
function input(dt){
 if(!m.human)return;
 if(view.planning){
  let p=view.planning;
  if(p.kind==='wall'){
   p.angle+=dt*1.85*((keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0));
   p.range=clamp(p.range+dt*8*((keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)),5,16)
  }
  return
 }
 let u=m.active,fine=keys.ShiftLeft||keys.ShiftRight,rate=(fine?3:26)*D*(.56+.0044*u.parts[6])*dt;
 u.aim+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*rate;
 u.el=clamp(u.el+((keys.ArrowUp?1:0)-(keys.ArrowDown?1:0))*rate,2*D,83*D);
 u.power=clamp(u.power+((keys.Equal?1:0)-(keys.Minus?1:0))*dt*(fine?3:23),6,100)
}
const tools=['Raise terrain','Lower terrain','Crater','Water level','Trees','Boulders','Building','Bridge','Barrier','Container','Watchtower','Ember spawn','Frost spawn','Scoring zone','Erase object'];
function editorUI(){
 $('edit').innerHTML=`<h3>Field editor</h3><p>Click the ground to edit. Drag to pan, scroll to zoom.</p>
 ${select('tool','Brush',tools,0)}
 <label><small>Radius</small><input id="brush" type="range" min="3" max="23" value="10"></label>
 ${select('editWeather','Weather',weathers,view.c.weather)}
 ${select('slot','Save location',Array.from({length:8},(_,i)=>'Slot '+(i+1)+(profile.maps[i]?' · '+profile.maps[i]:'')),saveSlot)}
 ${button('save','Save map')}${button('playtest','Playtest',true)}${button('home','Main menu')}`;
 $('editWeather').onchange=()=>{
  let data=view.save();config.weather=num('editWeather');saveSlot=num('slot');begin('editor',{...view.c,weather:config.weather},data)
 }
}
function editAt({x,z}){
 let i=num('tool'),r=num('brush');
 if(i<3){view.land.deform(x,z,r,[-2.7,2.7,r*.52][i]);view.props.snap(x,z,r+2)}
 else if(i===3){view.land.setWater(view.land.height(x,z)+.24);message('Water set to clicked elevation')}
 else if(i<=10)view.props.add(['tree','rock','house','bridge','barrier','container','tower'][i-4],x,z);
 else if(i<=12){let u=m.units[i-11];if(!u)return;u.x=x;u.z=z}
 else if(i===13){m.zone.x=x;m.zone.z=z}
 else {
  let p=view.props.items.filter(p=>p.hp>0&&dist(p,{x,z})<r).sort((a,b)=>dist(a,{x,z})-dist(b,{x,z}))[0];if(p)view.props.remove(p)
 }
 for(let u of m.units)u.y=m.floor(u,u.x,u.z);
 view.mapDirty=true
}
async function saveMap(){
 let i=num('slot');saveSlot=i;
 if(await db.put('map'+i,view.save())){
  profile.maps[i]=themes[view.c.theme].name;await persist();message('Battlefield saved in slot '+(i+1));editorUI()
 }
}
function physics(){
 modal('physics','Sandbox',`<div class="grid">${select('gravity','Gravity',['Quarter','Half','Normal','Double'],m.c.gravity,[.25,.5,1,2])}
 ${select('blast','Blast size',['Half','Normal','Double','Triple'],m.c.blast,[.5,1,2,3])}
 ${select('spawn','Additional machine',vehicles,profile.vehicle)}${select('team','Control',['Friendly','Target dummy'],1)}
 </div><p>Spawns appear in front of your turret. Ammunition and respawns are unlimited. Use the editor for permanent map changes.</p>
 <div class="actions">${button('spawnUnit','Add vehicle')}${button('sculpt','Edit terrain')}${button('applyPhysics','Apply',true)}</div>`)
}
function reloadEditor(){
 begin('editor',{...config,...preferences,mode:0,versus:0,count:1,kit:profile.kit,vehicle:profile.vehicle},savedMap)
}
function cycleAbility(n){
 let u=m.active;if(!m.human)return;
 do{u.ability=(u.ability+n+abilities.length)%abilities.length}while(!m.has(u,u.ability))
}
function replay(){
 sound.motor(0,1);
 if(view.replay){view.replay=null;view.ghost.visible=false;view.snap=true;return}
 if(m.phase!=='ready'||m.shots.length||!view.startReplay()){message('Finish a shot first');return}
 close()
}
function action(a){
 if(loading)return;
 if(a==='close'){close();return}
 if(a==='home'){home();return}
 if(a==='full'){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>message('Fullscreen unavailable'));return}
 if(a==='help'){sound.motor(0,1);dialog='help';keys={};help();return}
 if(a==='settings'){settings();return}
 if(a==='sound'){sound.enabled=preferences.sound=!sound.enabled;vehicleLabel();persist();return}
 if(a==='apply'){
  Object.assign(preferences,{quality:num('quality'),guide:num('assist'),cinema:yes('cinema'),sound:yes('audio'),adaptive:yes('adaptive'),effects:yes('effects')});
  sound.enabled=preferences.sound;sound.motor(0,1);view.c.guide=preferences.guide;view.c.cinema=preferences.cinema;persist();close();vehicleLabel();return
 }
 if(a==='quick'){editing=false;play({...defaults,seed:randomSeed(),rival:0});return}
 if(a==='custom'||a==='editor'){config.seed=randomSeed();custom(a==='editor');return}
 if(a==='roll'){$('saved').value=0;$('saved').onchange();$('seed').value=randomSeed();return}
 if(a==='launch'||a==='create'){launch(a==='create').catch(()=>message('Could not load this map'));return}
 if(a==='career'){tournament();return}
 if(a==='continueCareer'){openSeason=true;home();return}
 if(a==='enter'){
  let [theme,mode,difficulty,weather]=stages[profile.stage];
  profile.vehicle=num('careerVehicle');profile.teamName=$('careerName').selectedOptions[0].textContent;persist();
  play({...defaults,mode,theme,difficulty,weather,seed:randomSeed(),rival:(profile.stage*3+1)%20},null,true);return
 }
 if(a==='records'){records();return}
 if(a==='prev'||a==='next'){
  profile.vehicle=(profile.vehicle+(a==='next'?1:-1)+vehicles.length)%vehicles.length;view.hero(profile.vehicle);vehicleLabel();persist();return
 }
 if(a==='garage'){garage();return}
 if(a==='install'){install();return}
 if(a==='resetKit'){profile.kit={};view.c.kit={};view.hero(profile.vehicle);persist();garage();return}
 if(!m)return;
 if(a==='save'){saveMap();return}
 if(a==='playtest'){saveSlot=num('slot');savedMap=view.save();editing=true;play({...config,mode:0,versus:0,count:1},savedMap);return}
 if(a==='returnEdit'){reloadEditor();return}
 if(a==='pause'){pause();return}
 if(a==='restart'){play(config,savedMap,career);return}
 if(a==='extend'){m.timer+=30;m.extended=true;close();return}
 if(a==='cam'){view.cam=(view.cam+1)%cameras.length;view.zoom=1;view.yaw=0;view.pan.set(0,0,0);view.pitch=.29;message(cameras[view.cam]+' camera',1100);return}
 if(a==='map'){$('mini').classList.toggle('large');return}
 if(a.startsWith('react-')){if(m.responding)m.respond(a.slice(6));keys={};lastHUD=-1;return}
 if(a==='build'&&m.human&&!view.replay){
  if(!view.planning&&m.active.built){message(m.rt?'Defenses recharging':'One build per turn');return}
  setPlanner(!view.planning);return
 }
 if(view.planning){
  let p=view.planning;
  if(a.startsWith('job-')&&projects[a.slice(4)])p.kind=a.slice(4);
  if(a==='deploy'&&m.build(p.kind,p.angle,p.range))setPlanner(false);
  lastHUD=-1;return
 }
 if(a==='replay'){replay();return}
 if(a==='pass'&&m.phase!=='ready'){skipFlight();return}
 if(!m.human||view.replay)return;
 let u=m.active;
 if(a==='pass')m.pass();
 if(a==='fire'){
  if(!m.fire())message(u.flipped?'Press F to recover':'Equipment unavailable')
 }
 if(a==='repair'){close();if(!m.fire(u,true))message('Repair unavailable')}
 if(a==='recover'){close();if(u.energy>=7)m.rescue(u);else message('Recovery needs 7 drive energy')}
 if(a==='backammo'||a==='nextammo')cycleAbility(a==='nextammo'?1:-1);
 if(a==='arsenal')arsenal();
 if(a==='condition')condition();
 if(a.startsWith('ammo')){u.ability=Number(a.slice(4));close()}
 if(a.startsWith('unit')){m.select(m.friends[Number(a.slice(4))]);close();view.yaw=0}
 if(a==='cycle')m.cycle();
 if(a==='physics')physics();
 if(a==='applyPhysics'){
  m.c.blast=num('blast');m.c.gravity=num('gravity');m.g=(m.c.theme===7?9:24)*m.c.gravity;view.dirty=true;close()
 }
 if(a==='spawnUnit'){
  let x=u.x+Math.sin(u.aim)*12,z=u.z-Math.cos(u.aim)*12;
  if(Math.max(Math.abs(x),Math.abs(z))>m.limit||m.props.blocked(x,z,2)||m.live.some(v=>dist(v,{x,z})<5))return message('Aim at a clear space first');
  m.add({x,z,team:num('team'),slot:m.units.length},num('spawn'));close();view.dirty=true
 }
 if(a==='sculpt'){savedMap=view.save();editing=true;reloadEditor()}
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button[data-do]');if(!b)return;
 sound.unlock();sound.play('click');action(b.dataset.do);b.blur()
});
$('power').oninput=()=>{if(m?.human)m.active.power=num('power')};
$('power').onchange=()=>$('power').blur();
const shortcuts={KeyB:'build',Space:'fire',KeyQ:'backammo',KeyE:'nextammo',Tab:'cycle',KeyC:'cam',KeyM:'map',Enter:'pass',KeyF:'recover',KeyR:'repair',KeyP:'replay',KeyG:'arsenal'};
window.addEventListener('keydown',e=>{
 if(loading)return;
 if(e.code==='Escape'){
  if(dialog==='end')return;
  if(dialog)close();else if(view.planning)setPlanner(false);else if(view.replay)replay();else if(screen==='play')pause();else if(screen==='editor')home();
  return
 }
 if(dialog||screen!=='play')return;
 if(shortcuts[e.code]||e.code.startsWith('Arrow'))e.preventDefault();
 if(e.repeat)return;
 sound.unlock();keys[e.code]=true;
 if(m.responding){
  let choice=({KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'brace',Enter:'wait'})[e.code];
  if(choice)action('react-'+choice);
  return
 }
 if(view.planning){
  if(['Enter','Space'].includes(e.code))action('deploy');
  else if(e.code==='KeyB')setPlanner(false);
  else if(/^Digit[1-4]$/.test(e.code))action('job-'+jobs[+e.code[5]-1]);
  return
 }
 if(shortcuts[e.code])action(shortcuts[e.code])
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('blur',()=>{keys={};mouse=null});
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden&&screen==='play'&&!dialog)pause()});
document.querySelectorAll('[data-key]').forEach(b=>{
 b.onpointerdown=e=>{
  e.preventDefault();let code=b.dataset.key;keys[code]=true;b.setPointerCapture(e.pointerId);
  if(code.startsWith('Arrow')&&m.human)input(.025)
 };
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>keys[b.dataset.key]=false
});
const canvas=$('world');
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
 if(dialog||loading)return;
 sound.unlock();canvas.setPointerCapture(e.pointerId);
 mouse={x:e.clientX,y:e.clientY,drag:0,aim:e.button===2||e.shiftKey}
};
canvas.onpointermove=e=>{
 if(!mouse||dialog||loading)return;
 let dx=e.clientX-mouse.x,dy=e.clientY-mouse.y;mouse.drag+=Math.abs(dx)+Math.abs(dy);mouse.x=e.clientX;mouse.y=e.clientY;
 if(screen==='home'){view.demoAngle-=dx*.007;return}
 if(view.planning){view.yaw-=dx*.006;return}
 if(mouse.aim&&m.human){
  m.active.aim+=dx*.0026;m.active.el=clamp(m.active.el-dy*.0026,2*D,83*D);return
 }
 if(view.cam===1||view.cam===5&&e.buttons===4){
  let f=view.c.size*view.zoom/innerHeight;view.pan.x=clamp(view.pan.x-dx*f,-m.limit,m.limit);view.pan.z=clamp(view.pan.z-dy*f,-m.limit,m.limit)
 }else{
  view.yaw-=dx*.006;view.pitch=clamp(view.pitch+dy*.005,-.1,1.42)
 }
};
canvas.onpointerup=e=>{
 if(!mouse)return;
 let tap=mouse.drag<6&&!mouse.aim;mouse=null;
 if(!tap||screen==='home'||dialog)return;
 let p=view.pick(e.clientX,e.clientY);
 if(screen==='editor'){if(p)editAt(p);return}
 if(!m.human||view.replay)return;
 if(view.planning){
  if(p){
   view.planning.angle=bearing(m.active,p);
   view.planning.range=clamp(dist(m.active,p),5,16)
  }
  return
 }
 let nearest=m.live.find(v=>{
  let loc=view.project(v,2.7);return loc&&Math.hypot(e.clientX-loc.x,e.clientY-loc.y)<33&&v!==m.active
 });
 if(nearest)p=nearest;
 if(!p)return;
 m.active.aim=bearing(m.active,p);view.yaw=0
};
canvas.onpointercancel=()=>mouse=null;
canvas.onwheel=e=>{
 e.preventDefault();if(screen==='home'||dialog)return;
 view.zoom=clamp(view.zoom*Math.exp(e.deltaY*.001),view.cam===1?.18:.49,view.cam===1?1.45:2.9)
};


// Cache failure never blocks loading, local multiplayer or IndexedDB saves.
if('serviceWorker' in navigator&&isSecureContext){
 window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}))
}
