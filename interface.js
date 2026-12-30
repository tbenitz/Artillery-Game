
export const $=id=>document.getElementById(id);
export const icons={
 replay:'M3 4v6h6M3 10A9 9 0 1 1 5 18M10 8l6 4-6 4z',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',chevs:'M5 5l7 7-7 7M12 5l7 7-7 7',
 target:'M12 1v6M12 17v6M1 12h6M17 12h6 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 sliders:'M3 5h5m5 0h8M3 12h11m5 0h2M3 19h2m5 0h11M8 3h5v4H8zM14 10h5v4h-5zM5 17h5v4H5z',
 trophy:'M6 3h12v5q0 8-6 8T6 8zM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 16v5M7 21h10',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01',
 stats:'M4 21v-8h3v8zM11 21V8h3v13zM18 21V3h3v18z',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6M16 15l6-6',
 settings:'M9 4l1-2h4l1 2 2 1 2-.3 2.3 3.6L20 10v4l1.3 1.7-2.3 3.6-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2.3-3.6L4 14v-4L2.7 8.3 5 4.7 7 5zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 wrench:'M21 4l-5 5-2-2 5-5q-9-2-8 7L3 17q-3 4 2 5l10-9q8 1 6-9z',
 pause:'M7 4h3v16H7zM15 4h3v16h-3z',cam:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
 close:'M5 5l14 14M5 19L19 5',up:'M12 22V3M5 10l7-7 7 7',bolt:'M13 2L4 14h7l-1 8 10-12h-8z'
};
export const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
export const button=(a,label,primary=false,extra='')=>`<button class="flat ${primary?'primary':''}" data-do="${a}" ${extra}>${label}</button>`;
export const select=(id,title,list,value,values=null)=>`<label><small>${title}</small><select id="${id}">${list.map((s,i)=>`<option value="${values?values[i]:i}" ${value===(values?values[i]:i)?'selected':''}>${s.name||s}</option>`).join('')}</select></label>`;
export const stat=(name,value)=>`<div><small>${name}</small><b>${value}</b></div>`;
export const pad=i=>('0'+i).slice(-2);
export const markup=(id,value)=>{let obj=$(id);if(obj._html!==value){obj.innerHTML=value;obj._html=value}};
export function initIcons(){
 document.querySelectorAll('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon));
 $('touch').innerHTML=['W','A','S','D'].map((k,i)=>`<button class="sq" data-key="Key${k}">${['↑','←','↓','→'][i]}</button>`).join('')
}
export function show(title,body,cls='',close='close'){
 $('dialog').className=cls;
 $('dialog').innerHTML=`<header><h2>${title}</h2>${close?`<button class="sq" data-do="${close}" aria-label="Close">${icon('close')}</button>`:''}</header>`+body;
 $('overlay').hidden=false;$('dialog').scrollTop=0;
}
let timeout;
export function message(s,ms=2100){
 clearTimeout(timeout);$('notice').hidden=false;$('notice').textContent=s;timeout=setTimeout(()=>$('notice').hidden=true,ms)
}
export function help(){
 show('How to play',`<p>Choose your position, then take one shot. The dotted arc uses the live wind and terrain. A <em>green landing ring</em> predicts a direct hit. Adjust the power slider or elevation to bring the ring onto your target.</p>
 <div class="controlgrid">${[
 ['Drive & steer','W A S D'],['Orbit camera','Drag'],['Aim at ground','Click'],['Aim manually','Right drag'],['Aim & elevate','Arrows'],['Fine aim','Shift + arrows'],['Adjust power','+ / −'],['Fire at set power','Space'],['Choose equipment','Q / E'],['Switch before driving','Tab'],['Zoom','Wheel'],['Change view','C'],['Tactical map','M'],['Build defenses','B'],['Place wall','Click / WASD'],['Dodge incoming shot','A / D'],['Brace for impact','Space'],['Manual lift · 7 drive','F'],['Self-repair · 1 turn','R'],['Skip turn or flight','Enter'],['Pause','Esc'],['Shot replay','P']
 ].map(([cmd,k])=>`<div>${cmd}<kbd>${k}</kbd></div>`).join('')}</div>
 <p>Build once per turn using drive energy. Green panels can be placed. Red panels are blocked. Space deploys the project and leaves your shot available. Clear rubble to open a path, or fire over your wall.</p>
 <p>When an incoming shot threatens you, dodge along a clear arrow or brace to reduce damage. Recovery lifts or steadies a stranded tank before its turn starts. Use R to restore health.</p>
 <p>Click the ammunition name to see all 30 abilities. Click the tank status to inspect damaged parts. On touchscreens use the drive pad, tap the field to aim, and drag to orbit.</p>
 <div class="actions">${button('close','Got it',true)}</div>`,'wide')
}
export class Storage{
 async open(){
  try{
   this.db=await new Promise((ok,no)=>{
    let r=indexedDB.open('artillery-trajectories',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('data');
    r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)
   });
   return await this.get('profile')
  }catch(e){message('Local saves unavailable in this browser',4500)}
 }
 async get(key){
  if(!this.db)return;
  return new Promise((ok,no)=>{let r=this.db.transaction('data').objectStore('data').get(key);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
 }
 async put(key,data){
  if(!this.db){message('No local storage permission');return false}
  try{
   await new Promise((ok,no)=>{
    let tx=this.db.transaction('data','readwrite');tx.objectStore('data').put(data,key);tx.oncomplete=ok;tx.onabort=no
   });
   if(key==='profile'&&navigator.storage?.getDirectory){
    this.backup=(this.backup||Promise.resolve()).then(async()=>{
     let root=await navigator.storage.getDirectory(),file=await root.getFileHandle('artillery-profile.json',{create:true}),w=await file.createWritable();
     await w.write(JSON.stringify(data));await w.close()
    }).catch(()=>{})
   }
   return true
  }catch(e){message('Save failed. Check browser storage.');return false}
 }
}
export class Sound{
 enabled=true;
 unlock(){
  if(!this.enabled)return;
  if(!this.ctx){
   this.ctx=new AudioContext();let c=this.ctx;this.mix=c.createGain();this.mix.gain.value=.6;this.mix.connect(c.destination);
   this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate);
   let d=this.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  }
  if(this.ctx.state==='suspended')this.ctx.resume()
 }
 note(freq,end,t,vol,d=0,noise=false){
  let c=this.ctx;if(!c||!this.enabled)return;
  let o=noise?c.createBufferSource():c.createOscillator(),g=c.createGain(),time=c.currentTime+d,f;
  if(noise){let filter=c.createBiquadFilter();filter.type='lowpass';o.buffer=this.noise;o.connect(filter);filter.connect(g);f=filter.frequency}
  else{o.type='sine';o.connect(g);f=o.frequency}
  f.setValueAtTime(freq,time);f.exponentialRampToValueAtTime(end,time+t);g.gain.setValueAtTime(.001,time);
  g.gain.exponentialRampToValueAtTime(vol,time+.012);g.gain.exponentialRampToValueAtTime(.0001,time+t);
  g.connect(this.mix);o.start(time);o.stop(time+t+.05)
 }
 motor(speed,mass){
  if(!this.ctx)return;
  let c=this.ctx,v=this.enabled?Math.abs(speed):0;
  if(!this.engine){
   if(v<.15)return;
   this.engine=c.createOscillator();this.engine.type='triangle';this.gain=c.createGain();this.gain.gain.value=0;
   this.engine.connect(this.gain);this.gain.connect(this.mix);this.engine.start()
  }
  this.engine.frequency.setTargetAtTime((41+v*4.2)/Math.sqrt(mass),c.currentTime,.07);
  this.gain.gain.setTargetAtTime(Math.min(.13,v*.02),c.currentTime,.11)
 }
 play(type){
  if(type==='incoming'){this.note(580,850,.24,.18);this.note(580,850,.24,.18,.3)}
  if(type==='lift'){this.note(88,230,.79,.19);this.note(500,220,1.55,.22,.09,true)}
  if(type==='restored'){this.note(390,720,.21,.12)}
  if(type==='response'||type==='build'){this.note(135,44,.4,.33);this.note(2360,250,.52,.45,.04,true)}
  if(type==='intercept'){this.note(1260,74,.45,.26);this.note(6000,780,.4,.64,0,true)}
  if(type==='collapse'){this.note(94,31,.54,.19);this.note(1060,87,.84,.49,.04,true);this.note(1770,245,.4,.25,.26,true)}
  if(type==='click'){this.note(660,300,.095,.1);this.note(4000,900,.09,.1,0,true)}
  if(type==='turn'){this.note(390,560,.17,.085);this.note(690,670,.26,.075,.09)}
  if(type==='fire'){this.note(180,34,.55,.7);this.note(8200,100,.9,.99,0,true);this.note(1200,150,1.4,.38,.18,true)}
  if(type==='impact'||type==='wreck'){
   this.note(91,24,1.7,.9);this.note(6600,85,1.9,1,0,true);this.note(500,92,2.5,.52,.14,true);
   for(let i=0;i<8;i++)this.note(2100,390,.14,.25,.12+Math.random()*.6,true)
  }
  if(type==='skip')this.note(1100,350,.28,.15);
  if(type==='end')for(let i=0;i<4;i++)this.note([261,330,392,523][i],[261,330,392,523][i],.76,.21,i*.14)
 }
}

