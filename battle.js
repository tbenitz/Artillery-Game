import {recover,recoverStep,construct,layout,intercept,screen as wallScreen,planResponse,responseStep,respond,evadeStep} from './tactics.js';
// All dimensions, energies and tuning values are fictional game units.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), D=Math.PI/180, tau=Math.PI*2;
export function random(seed){let a=seed|0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}}
const {sin,cos,hypot,abs,min,max,atan2,sqrt}=Math;
export const angle=a=>atan2(sin(a),cos(a)), dist=(a,b)=>hypot(a.x-b.x,a.z-b.z), bearing=(a,b)=>atan2(b.x-a.x,a.z-b.z);
export const teams=['Ember','Frost','Violet','Jade'], colors=[0xff772e,0x4ecaff,0xca85ff,0x51e39b];
export const modes=[
 ['Classic Artillery','Eliminate all opposing vehicles.'],
 ['Team Tank Battle','Switch units with Tab. Destroy the opposing fleet.'],
 ['King of the Hill','End turns inside the gold zone to score 3 points or eliminate your rivals.'],
 ['Fortress Siege','Destroy the enemy beacon or eliminate its defenders.'],
 ['Island Showdown','Eliminate your rivals across the channel.'],
 ['Moving Targets','Hit all three moving drones in as few shots as possible.'],
 ['Tank Golf','Land inside each gold cup. Drive from your last landing.'],
 ['Destruction Derby','Demolish the most structures in 5 rounds.'],
 ['Survival','Defend your fleet through 5 waves. Each wave unlocks equipment.'],
 ['Boss Battle','Break the three armor banks and destroy the Colossus.'],
 ['Real-Time Mayhem','All crews fire simultaneously. Weapons recharge every 5 seconds.'],
 ['Sandbox','Unlimited equipment. Open the editor to reshape terrain.']
];
export const abilities=[
 ['Standard Shell','Balanced explosive with a wide impact crater.',52,8,3.4,0xffbb47,0],
 ['Bouncer','Skips twice before bursting. Direct hits detonate early.',60,8,2,0x76dfff,4],
 ['Earth Mover','Excavates a deep bowl and buries cover.',34,13,8,0xe49350,3],
 ['Terrain Builder','Raise a protective ridge at the point of impact.',0,9,-6,0xb4ea69,3],
 ['Splitter','Splits into a fan of five charges at the apex.',20,5,2,0xff7e44,3],
 ['Roller','Rolls downhill and detonates on contact or after 3 seconds.',60,9,3,0xff9843,3],
 ['Sticky Orb','Attaches to a vehicle or surface for a delayed blast.',66,7,4,0xff576a,3],
 ['Frost Burst','Ices the surface for three rounds.',25,13,0,0x95edff,3],
 ['Gravity Pulse','Pulls units toward a deep central crater.',30,17,5,0xb89aff,2],
 ['Repulsion Orb','Blasts units away from the impact center.',32,17,1,0xff5e94,3],
 ['Paint Splash','Marks enemies and disables their aim guide.',22,15,0,0xfaff26,3],
 ['Smoke Cloud','Blocks sight and disrupts enemy predictions.',0,12,0,0xbcc2bf,3],
 ['Repair Capsule','Restores 48 health and repairs systems in range. Press R to self-repair.',0,12,0,0x45ff9a,2],
 ['Shield Generator','Project a friendly damage shield for two rounds.',0,12,0,0x59bcff,2],
 ['Foam Expansion','Grow a temporary solid barrier.',0,6,0,0xffeec7,3],
 ['Shockwave','Launches vehicles upward in a wide radius.',23,20,0,0xffca72,3],
 ['Magnet Orb','Pulls machines and metal cargo toward the orb.',24,16,0,0x7084ff,3],
 ['Rubber Bomb','Four exaggerated rebounds build a heavy blast.',74,10,3,0xff6fda,2],
 ['Seismic Pulse','Shatters infrastructure and ripples the ground.',30,16,4,0xe9b378,2],
 ['Water Capsule','Floods a patch with slick spray and clears smoke.',12,14,0,0x38bdff,3],
 ['Mud Burst','Creates boggy ground and drains drive energy.',22,14,1,0xc28b63,3],
 ['Teleport Beacon','Warp to a clear landing or the nearest open ground.',0,4,0,0xc877ff,2],
 ['Spring Trap','Plants a launch pad under the next vehicle to enter.',0,6,0,0x72f869,3],
 ['Airburst Orb','Bursts above the ground for an elevated splash.',49,13,1,0xffdf8f,3],
 ['Decoy Vehicle','Deploy a holographic distraction for AI crews.',0,5,0,0x80ffc1,2],
 ['Bridge Capsule','Deploy a temporary north–south crossing.',0,5,0,0x87ddff,3],
 ['Energy Drain','Halves enemy drive reserves for two rounds.',36,11,1,0xe8ff2e,3],
 ['Time Bubble','Slows vehicles and projectiles in a field.',0,14,0,0x8b8aff,2],
 ['Supply Capsule','Resupply all nearby friendly vehicles and boost power.',0,12,0,0x91ff6d,2],
 ['Titan Sphere','A giant rolling wrecking ball crushes cover.',70,10,5,0xff4431,2]
].map(([name,info,damage,radius,dig,color,uses],id)=>({id,name,info,damage,radius,dig,color,uses}));
export const components=['Armor','Drive','Tracks','Wheels','Loader','Cell','Turret'];
const fresh=()=>components.map(()=>100);
export function starts(c,land){
 let rnd=random(c.seed+43), list=[],solo=[5,6,8,9,11].includes(c.mode);
 let sides=c.versus>=3&&!solo&&[0,1,2,7].includes(c.mode)?4:[5,6,11].includes(c.mode)?1:2;
 let n=c.mode===1?max(2,c.count):[5,6].includes(c.mode)?1:c.count;
 let offset=(rnd()-.5)*.19;
 for(let t=0;t<sides;t++)for(let i=0,k=t&&[8,9].includes(c.mode)?1:n;i<k;i++){
   let x=(offset+(i-(k-1)/2)*.15)*c.size,z=(.296+rnd()*.045)*c.size*(t%2?-1:1);
   if(t>1){let a=x;x=z;z=(.20+a/c.size*.5)*c.size*(t===2?-1:1)}
   let best=1e6,spot;
   for(let j=0;j<64;j++){
     let px=x+(j?rnd()-.5:0)*c.size*.16,pz=z+(j?rnd()-.5:0)*c.size*.13;
     let h=land.height(px,pz), slope=0;
     for(let a=0;a<6;a++)slope+=abs(land.height(px+3*sin(a),pz+3*cos(a))-h);
     let cost=(h<land.water+.5?1000:0)+slope+.19*hypot(px-x,pz-z)+(list.some(s=>hypot(s.x-px,s.z-pz)<11)?500:0);
     if(cost<best){best=cost;spot={x:px,z:pz,team:t,slot:i}}
   }
   list.push(spot)
 }
 return list
}
export const step=1/90;
export class Match {
 constructor(c,land,props,specs,spawns,emit){
  this.c=c;this.land=land;this.props=props;this.specs=specs;this.emit=emit;this.rand=random(c.seed+91);
  this.mode=c.mode;this.limit=c.size*.485;this.rt=c.mode===10;this.round=this.turn=this.wave=1;
  this.score=[0,0,0,0];this.units=[];this.forts=[];this.fields=[];this.shots=[];this.phase='ready';this.t=0;this.cups=0;this.team=0;
  this.data={shots:0,hits:0,kills:0,longest:0,terrain:0,chain:0,abilities:{},vehicles:{}};
  this.g=(c.theme===7?9:24)*c.gravity;
  let a=this.rand()*tau,b=(.4+this.rand()*1.35)*c.wind;
  this.wind={x:cos(a)*b,z:sin(a)*b};
  this.zone={x:0,z:0,r:13};this.mapSpawns=spawns;
  spawns.forEach(s=>{
    let id=s.team?c.rival:c.vehicle;
    if(s.team&&this.mode===9)id=2;
    if(s.slot)id=(id+s.slot)%specs.length;
    this.add(s,id,!!(this.mode===9&&s.team));
  });
  this.sides=max(...this.units.map(u=>u.team))+1;
  if(this.mode===2){
   this.zone=c.customZone||{x:c.size*(this.rand()-.5)*.31,z:c.size*(this.rand()>.5?.105:-.105),r:c.size*.103};
   if(!c.customZone){const {x,z,r}=this.zone;land.deform(x,z,r+5,-3);props.snap(x,z,r+5)}
  }
  if(this.mode===7){
   // Place compact demolition yards even on otherwise empty moons and beaches.
   for(let i=-2;i<=2;i++)for(let sign of [-1,1]){
    let x=i*c.size*.143,z=sign*c.size*.166;
    for(let k=-1;k<=1;k++){
     let px=x+4*k;
     if(land.height(px,z)>land.water+.35&&!props.blocked(px,z,2))props.add('container',px,z)
    }
   }
  }
  if(this.mode===3)for(let i=0;i<2;i++){
    let p=spawns.find(s=>s.team===i);
    this.forts.push(props.add('fort',p.x+(p.x>=0?-12:12),p.z,{color:colors[i],team:i}))
  }
  if(this.mode===5)for(let i=0;i<3;i++)this.move(this.add({x:0,z:(.04-.16*i)*c.size,team:1,drone:i+1},1),0);
  if(this.mode===6)this.nextCup();
  this.begin()
 }
 add(p,id,boss=false){
  let s=this.specs[id],kit=(!p.team?this.c.kit:null)||{},m=kit.armor||0,e=kit.engine||0;
  let maxHp=boss?310:p.drone?1:Math.round(s.hp+m*18+(kit.defense||0)*6);
  let cpu=p.team?(![1,4].includes(this.c.versus)||[5,8,9,10].includes(this.mode)):!!(p.slot%2&&this.c.versus===2);
  let u={...p,id,boss,cpu,kit,s,name:boss?'Colossus':p.drone?'Drone '+p.drone:s.name,scale:boss?2.15:1,
   armor:boss?[45,45,45]:null,maxHp,hp:maxHp,parts:fresh(),mass:boss?3:s.mass+m*.13+(kit.cell||0)*.1,
   maxSpeed:s.speed*(1+e*.16-m*.085),capacity:s.energy+(kit.cell||0)*6-e*3-m*2-(kit.treads||0),ammo:abilities.map(a=>a.uses),
   heading:p.team?Math.PI:0,aim:p.team?Math.PI:0,el:40*D,power:62,ability:0,travel:0,vx:0,vz:0,vy:0,speed:0,roll:0,pitch:0,
   recoil:0,repair:0,shield:0,drain:0,paint:0,boost:0,cooldown:0,energy:0,flipped:0,deploy:0,learn:0,stall:0};
  u.y=this.floor(u,u.x,u.z);u.energy=u.capacity;this.units.push(u);return u
 }
 nextCup(){
  let s=this.c.size;this.zone={x:[.18,-.25,.23][this.cups]*s,z:[-.12,-.31,.23][this.cups]*s,r:8}
 }
 floor(u,x,z){let h=this.props.floor(x,z);return u.s.amphibious&&this.c.theme!==9?max(h,this.land.water-.37):h}
 get live(){return this.units.filter(u=>u.hp>0)}
 get friends(){return this.live.filter(u=>u.team===this.team)}
 get free(){return this.mode===11||this.mode===6}
 get human(){return !this.active.cpu&&!this.active.recovery&&this.phase==='ready'}
 get responding(){return !!(this.threat?.live&&!this.threat.choice&&this.phase==='flying')}
 respond(choice){return respond(this,choice)}
 blueprint(kind,a,r){return layout(this,this.active,kind,a,r)}
 build(kind,a,r){return construct(this,kind,a,r,colors[this.team])}
 has(u,i){
  if(this.mode===8&&!u.team&&i>=12&&i>=12+(this.wave-1)*5)return false;
  return !i||this.free||u.ammo[i]>0
 }
 target(u){
  if(this.mode===7){
   let choices=this.props.items.filter(p=>!p.gone&&p.hp>0&&!p.fragment&&dist(u,p)>16&&dist(u,p)<this.c.size*.68);
   if(choices.length){
    let cluster=choices.filter(p=>p.type==='container');
    let opts=cluster.length?cluster:choices;
    return opts[(this.round*7+u.team*3)%opts.length]
   }
  }
  if(this.mode===6||this.mode===2&&dist(u,this.zone)>this.zone.r&&u.cpu)return this.zone;
  if(this.mode===3&&this.forts[1-u.team]?.hp>0)return this.forts[1-u.team];
  let options=this.live.filter(v=>v.team!==u.team);
  if(u.cpu&&this.c.difficulty<4)options.push(...this.fields.filter(f=>f.id===24&&f.team!==u.team&&f.ttl>0));
  return options.sort((a,b)=>dist(a,u)-dist(b,u)+((a.hp||1)-(b.hp||1))*.24)[0]||{x:0,z:0}
 }
 begin(){
  let f=this.friends;
  if(!f.length)return;
  this.phase='ready';this.threat=null;this.timer=this.c.timer||0;this.extended=false;
  let u=this.active=f[this.mode===11?0:(this.round-1)%f.length];
  for(let v of f){
   v.built=0;v.spentResponse=false;v.brace=false;v.energy=v.capacity*(.66+.0034*v.parts[5])*(v.drain?.52:1);v.deploy=0;
   for(let k of ['shield','paint','boost','drain'])v[k]=max(0,v[k]-1)
  }
  this.locked=false;this.select(u);this.aiTime=0;this.plan=null;
  this.emit('turn',u)
 }
 select(u){
  if(this.locked||!u||u.team!==this.team||u.hp<=0)return;
  this.active=u;
  if(!u.aimed){
   let t=this.target(u);u.aim=bearing(u,t);u.heading=u.aim;
   u.power=clamp(Math.round((sqrt(this.g*dist(u,t)*1.04)-13)/.59)-4,18,97);
   u.aimed=true
  }
  if(!this.has(u,u.ability))u.ability=0;
  if((this.turn>1||u.flipped||u.stall>.3)&&!this.rt)recover(this,u)
 }
 cycle(){
  let f=this.friends;if(this.human&&f.length>1&&!this.locked){this.select(f[(f.indexOf(this.active)+1)%f.length]);this.emit('turn',this.active)}
 }
 pass(){
  if(this.phase!=='ready'||this.rt)return;
  this.phase='settling';this.settle=.35
 }
 finish(){
  if(this.phase==='done')return;
  if(this.mode===2&&this.friends.some(v=>dist(v,this.zone)<this.zone.r)&&!this.live.some(v=>v.team!==this.team&&dist(v,this.zone)<this.zone.r))this.score[this.team]++;
  if(this.check())return;
  this.turn++;do{this.team=(this.team+1)%this.sides;if(!this.team)this.round++}while(!this.friends.length&&this.live.length);
  for(let f of this.fields)if(--f.ttl<=0&&f.prop)this.props.remove(f.prop);
  this.fields=this.fields.filter(f=>f.ttl>0);
  if(this.mode===7&&this.round>5){
   let scores=this.score.slice(0,this.sides),h=max(...scores);
   return this.end(scores.filter(v=>v===h).length>1?-1:scores.indexOf(h),'Demolition complete')
  }
  this.begin()
 }
 end(winner,reason){this.phase='done';this.winner=winner;this.reason=reason;this.emit('end',{winner,reason});return true}
 check(){
  let live=this.live;
  if(this.mode===11){for(let u of this.units)if(u.hp<=0){u.hp=u.maxHp;u.parts=fresh();this.rescue(u,true)}return false}
  if(!live.length)return this.end(-1,'Mutual destruction');
  if(this.mode===5&&!live.some(u=>u.team===1))return this.end(0,'Range cleared');
  if(this.mode===6&&this.cups>=3)return this.end(0,'All three cups reached');
  if(this.mode===3){
   let broken=this.forts.filter(f=>f.hp<=0);
   if(broken.length)return this.end(broken.length===2?-1:1-broken[0].team,'Beacon destroyed')
  }
  if(this.mode===2&&max(...this.score)>=3)return this.end(this.score.indexOf(3),'High ground secured');
  if(this.mode===6&&live.length)return false;
  let sides=[...new Set(live.map(u=>u.team))];
  if(sides.length>1)return false;
  if(this.mode===8&&sides[0]===0&&this.wave<5){
   this.wave++;let p=this.mapSpawns.find(s=>s.team===1);
   for(let j=0;j<1+Math.floor(this.wave/3);j++){
    let u=this.add({...p,x:p.x+10*j},(this.wave*3+j)%this.specs.length);u.learn=this.wave*.32
   }
   for(let v of this.friends.filter(v=>!v.team)){v.hp=min(v.maxHp,v.hp+32);v.ammo=abilities.map(a=>a.uses)}
   this.emit('message','Wave '+this.wave+'  /  Reinforcements inbound');return false
  }
  return this.end(sides[0],this.mode===8&&!sides[0]?'Five waves defeated':'Fleet eliminated')
 }
 fieldAt(u,id){return this.fields.find(f=>f.id===id&&f.ttl>0&&dist(f,u)<f.r)}
 hurt(v,n,attacker,side=0){
  if(v.hp<=0||n<=0||this.mode===7||this.mode===6)return;
  if(v.boss&&v.armor[side]>0){let block=min(v.armor[side],n*.85);v.armor[side]-=block;n-=block}
  if(v.shield)n*=.35;
  if(v.brace)n*=.38;
  if(n>=7)v.jolted=true;
  n=max(1,Math.round(n*(1-(v.kit.defense||0)*.045)*(1+(100-v.parts[0])*.001)));
  v.hp=max(0,v.hp-n);let k=1+Math.floor(this.rand()*6);
  v.parts[0]=max(0,v.parts[0]-n*.52);v.parts[k]=max(0,v.parts[k]-n*1.4);
  this.emit('damage',{unit:v,n});
  if(!v.hp){
   if(attacker&&attacker.team===0&&v.team!==0)this.data.kills++;
   this.emit('wreck',v)
  }
 }
 repair(u){let n=min(48,u.maxHp-u.hp);u.hp+=n;u.parts=fresh();u.repair=1;u.flipped=0;this.emit('damage',{unit:u,n:-n})}
 rescue(u,free=false){return recover(this,u,!free)}
 move(u,dt,throttle=0,steer=0){
  if(u.recovery){recoverStep(this,u,dt);return}
  if(u.evade){evadeStep(this,u,dt);return}
  if(this.rt&&u.built)u.built=max(0,u.built-dt);
  if(u.drone){u.x=sin(this.t*.54+u.drone*2.1)*this.c.size*.23;u.heading=cos(this.t*.54+u.drone*2.1)>0?Math.PI/2:-Math.PI/2;u.y=this.land.height(u.x,u.z)+3.3+sin(this.t*2)*.7;return}
  u.recoil=max(0,u.recoil-dt*2.8);u.repair=max(0,u.repair-dt*.7);
  u.deploy=clamp(u.deploy+dt*((this.active===u&&this.phase==='flying'||u.recoil>0||u.brace)?4:-3),0,1);
  u.cooldown=max(0,u.cooldown-dt);
  let floor=this.floor(u,u.x,u.z),ground=u.y<floor+.15,wet=this.land.water>floor+.45;
  if(this.fieldAt(u,27))dt*=.36;
  if(!u.hp||u.flipped||!ground||u.energy<=0)throttle=steer=0;
  let mud=!!this.fieldAt(u,20),ice=this.fieldAt(u,7)||this.c.theme===3&&abs(u.z)<this.c.size*.09;
  let grip=(ice?.17:wet&&!u.s.amphibious?.28:mud?.42:this.fieldAt(u,19)?.54:this.c.grip)*(1+(u.kit.treads||0)*.14);
  let rubble=ground&&(throttle||abs(u.speed)>.05)?(this.props.rubble?.(u.x,u.z,1.55*u.scale)||0):0;
  u.onRubble=rubble;grip*=1-rubble*.39;
  let wear=.53+.0047*min(u.parts[1],u.parts[2],u.parts[3]),turn=steer*dt*1.54*wear/sqrt(u.mass)*sqrt(grip);
  u.heading+=turn;
  let dx=sin(u.heading),dz=-cos(u.heading),ax=cos(u.heading),az=sin(u.heading);
  let H=(x,z)=>this.floor(u,u.x+x,u.z+z);
  let slope=(H(dx*1.8,dz*1.8)-H(-dx*1.8,-dz*1.8))/3.6,bank=(H(ax*1.3,az*1.3)-H(-ax*1.3,-az*1.3))/2.6;
  if(ground){
   let v=u.vx*dx+u.vz*dz,l=u.vx*ax+u.vz*az;
   let goal=u.maxSpeed*throttle*wear*(1-rubble*.61)*(wet&&!u.s.amphibious?.35:1)*(mud?.56:1);
   v+=clamp((goal-v)*5,-21,21)*grip*dt/u.mass;
   v-=clamp(slope,-1,1)*dt*11*(throttle||abs(slope)>.68?1:0);
   l*=Math.exp(-dt*grip*6);
   if(abs(bank)>1.18)l-=Math.sign(bank)*dt*5;
   u.vx=dx*v+ax*l;u.vz=dz*v+az*l;
   u.speed=v;u.travel+=v*dt;
   u.energy=max(0,u.energy-(abs(v*throttle)*(1+rubble*.86)*(mud?1.55:1)+abs(steer)*1.35)*dt);
   if((throttle||steer)&&!this.rt)this.locked=true;
   if(!u.flipped&&abs(bank)>1.65&&abs(l)>3.8)u.flipped=1
  }
  let x=clamp(u.x+u.vx*dt,-this.limit,this.limit),z=clamp(u.z+u.vz*dt,-this.limit,this.limit);
  let climbing=this.floor(u,x,z)-floor;
  let hit=this.props.blocked(x,z,1.45*u.scale)||this.units.some(v=>v!==u&&!v.drone&&hypot(x-v.x,z-v.z)<1.8*(u.scale+v.scale)&&hypot(x-v.x,z-v.z)<dist(u,v));
  if(ground&&(hit||climbing>max(.35,dt*hypot(u.vx,u.vz)*(1.08+(u.kit.spring||0)*.25)))){u.vx*=-.12;u.vz*=-.12;u.stall+=dt}
  else {u.x=x;u.z=z;if(!throttle||abs(u.speed)>1)u.stall=0}
  floor=this.floor(u,u.x,u.z);u.vy-=this.g*dt;u.y+=u.vy*dt;
  if(u.y<=floor){
   if(u.vy< -17) this.hurt(u,(-u.vy-16)*1.1,null);
   u.y=floor;u.vy=0
  }
  let trap=this.fieldAt(u,22);if(trap&&ground){u.vy=23;trap.ttl=0;this.emit('message','Spring trap triggered')}
  u.pitch+=(clamp(Math.atan(slope)+sin(u.travel*3.7)*.12*rubble,-.65,.65)-u.pitch)*min(1,dt*7);
  u.roll+=((u.flipped?Math.PI:clamp(Math.atan(bank),-.76,.76))-u.roll)*min(1,dt*7);
  if(wet&&floor<this.land.water-2&&(!u.s.amphibious||this.c.theme===9)&&u.hp){
   u.flood=(u.flood||0)+dt;if(u.flood>2){this.hurt(u,this.c.theme===9?22:8,null);u.flood=0}
  }else u.flood=0
 }
 velocity(u,power){return (13+power*.59)*(1+.05*(u.kit.launch||0))*(u.boost?1.09:1)*(.92+.0008*u.parts[4])}
 projectile(u,id=u.ability,a=u.aim,e=u.el,power=u.power){
  let v=this.velocity(u,power),dx=sin(a)*cos(e),dz=-cos(a)*cos(e),dy=sin(e),s=u.scale;
  return {u,id,log:{hit:false},x:u.x+dx*3.7*s,y:u.y+(1.95+dy*3.7)*s,z:u.z+dz*3.7*s,vx:v*dx,vy:v*dy,vz:v*dz,t:0,b:0,mode:'air',start:{x:u.x,z:u.z}}
 }
 collide(p,r){
  if(p.y<=this.land.water+r&&this.land.water>this.props.floor(p.x,p.z))return 'water';
  if(p.y<=this.land.height(p.x,p.z)+r)return 'ground';
  for(let v of this.units){
   if(v===p.u&&p.t<.32||!v.hp)continue;
   let x=p.x-v.x,z=p.z-v.z,y=p.y-v.y;
   if(abs(y-1.3*v.scale)<1.42*v.scale+r&&abs(x*cos(v.heading)+z*sin(v.heading))<1.72*v.scale+r&&abs(x*sin(v.heading)-z*cos(v.heading))<2.64*v.scale+r)return v
  }
  return this.props.hit(p.x,p.y,p.z,r)||null
 }
 // The preview, computer players and live ammunition share one swept integrator.
 advance(p,dt,preview=false){
  if(this.fieldAt(p,27))dt*=.33;
  p.t+=dt;
  if(p.t>19||abs(p.x)>this.c.size*.53||abs(p.z)>this.c.size*.53||p.y< -90)return 'out';
  if(p.mode==='stuck'){
   if(p.on){p.x=p.on.x;p.z=p.on.z;p.y=p.on.y+1}
   return p.t>=p.fuse?'impact':null
  }
  if(p.mode==='roll'){
   let guard=intercept(this,p);if(guard){p.guard=guard;return 'intercept'}
   let h=(x,z)=>this.props.floor(x,z),r=p.id===29?1.6:.7;
   p.vx=(p.vx+(h(p.x-.65,p.z)-h(p.x+.65,p.z))*dt*12)*Math.exp(-.44*dt);
   p.vz=(p.vz+(h(p.x,p.z-.65)-h(p.x,p.z+.65))*dt*12)*Math.exp(-.44*dt);
   p.x+=p.vx*dt;p.z+=p.vz*dt;p.y=h(p.x,p.z)+r;
   let v=this.units.find(u=>u.hp>0&&dist(u,p)<r+2);
   if(p.id===29&&!preview&&this.props.blocked(p.x,p.z,1.7))this.props.blast(p.x,p.y,p.z,3.5,.8);
   if(v)p.hit=v;
   return v||p.t>p.fuse||p.y<this.land.water?'impact':null
  }
  let drag=this.c.drag,prev=p.vy;
  p.vx+=(this.wind.x-drag*p.vx)*dt;p.vz+=(this.wind.z-drag*p.vz)*dt;p.vy-=(this.g+drag*p.vy)*dt;
  if(p.id===4&&!p.child&&prev>=0&&p.vy<0&&!preview)return 'split';
  let n=max(1,Math.ceil(hypot(p.vx,p.vy,p.vz)*dt/.29)),s=dt/n;
  for(let i=0;i<n;i++){
   p.x+=p.vx*s;p.y+=p.vy*s;p.z+=p.vz*s;
   if(abilities[p.id].damage){
    let guard=intercept(this,p);
    if(guard){p.guard=guard;return 'intercept'}
   }
   let hit=this.collide(p,.20);
   if(p.id===23&&p.vy<0&&p.y<this.props.floor(p.x,p.z)+5.7)return 'impact';
   if(!hit)continue;
   if((p.id===1||p.id===17)&&p.b<(p.id===1?2:4)&&(hit==='ground'||hit==='water'||hit.type==='bridge'||hit.type==='span')){
    p.b++;p.vy=max(6,abs(p.vy)*(p.id===17?.78:.50));p.vx*=.72;p.vz*=.72;
    p.y=max(this.props.floor(p.x,p.z),this.land.water)+.38;
    if(!preview)this.emit('skip',p);
    return null
   }
   if((p.id===5||p.id===29)&&hit!=='water'&&!hit.s){p.mode='roll';p.fuse=p.t+3;p.vx*=.47;p.vz*=.47;return null}
   p.hit=hit;
   if(p.id===6){p.mode='stuck';p.fuse=p.t+1.15;if(hit.s)p.on=hit;return null}
   return 'impact'
  }
 }
 trace(u,id=u.ability,a=u.aim,e=u.el,power=u.power,points=null){
  let p=this.projectile(u,id,a,e,power),result;
  if(points)points.push({...p});
  for(let i=0;i<1800;i++){
   result=this.advance(p,step,true);
   if(points&&(!(i%6)||result))points.push({x:p.x,y:p.y,z:p.z});
   if(result)break
  }
  p.result=result;return p
 }
 fire(u=this.active,self=false){
  let id=self?12:u.ability;
  if(this.phase!=='ready'||u.cooldown>0||u.recovery||!u.hp||!this.has(u,id)||u.flipped)return false;
  if(!this.free&&id)u.ammo[id]--;
  if(this.rt){u.aimed=true}if(!u.team){this.data.shots++;this.data.vehicles[u.s.name]=(this.data.vehicles[u.s.name]||0)+1}
  if(!this.rt)this.phase='flying';
  else u.cooldown=5;
  let p=this.projectile(u,id);u.recoil=1;
  let push=2/(u.mass*(1+(u.kit.stabilizer||0)*.5));u.vx-=sin(u.aim)*push;u.vz+=cos(u.aim)*push;
  if(self){p.x=u.x;p.z=u.z;p.y=u.y+1;p.mode='stuck';p.fuse=.35}
  if(!self)planResponse(this,p,abilities[id]);
  this.shots.push(p);this.emit('fire',p);return true
 }
 impact(p){
  let {u,id,x,y,z}=p,a=abilities[id],r=a.radius,damage=a.damage,team=u.team;
  let wet=p.hit==='water',scale=this.c.blast;
  if(wet)damage*=.68;
  let field={x,z,y,id,r,team,ttl:3*this.sides+1};
  if([7,10,11,13,19,20,22,24,27].includes(id)){
   if(id===19)this.fields=this.fields.filter(f=>f.id!==11||dist(f,p)>r);
   this.fields.push(field)
  }
  if(id===14||id===25){
   field.prop=this.props.add(id===14?'foam':'bridge',x,z,{color:a.color,});
   this.fields.push(field)
  }
  if(id===21){
   for(let i=0;i<60;i++){
    let px=x+sin(i*2.4)*i*.19,pz=z+cos(i*2.4)*i*.19;
    if(abs(px)>this.limit||abs(pz)>this.limit||this.props.blocked(px,pz,1.8)||this.live.some(v=>v!==u&&hypot(px-v.x,pz-v.z)<4.2))continue;
    u.x=px;u.z=pz;u.y=this.floor(u,px,pz)+.6;u.vx=u.vz=u.vy=0;break
   }
  }
  if(id===16)this.props.pull(x,z,r);
  let protectedUnits=new Set();
  if(damage&&this.props.items.some(o=>o.type==='wall'&&o.hp>0)){
   for(let v of this.live)if(dist(v,p)<r*scale+v.scale*3&&wallScreen(this,p,v))protectedUnits.add(v)
  }
  let destroyed=0;
  if(damage>0&&![7,10,19,20,26].includes(id)){
   destroyed=this.props.blast(x,y,z,r*scale,(id===18?1.5:clamp(damage/51,.38,1.5)));
   if(this.mode===7)this.score[team]+=destroyed;
   if(!team)this.data.chain=max(this.data.chain,destroyed)
  }
  if(a.dig&&y-this.land.height(x,z)<r*1.4){
   let volume=this.land.deform(x,z,r*.91*scale,a.dig*scale);

   if(id===18)for(let i=0;i<7;i++)volume+=this.land.deform(x+sin(i*.9)*10,z+cos(i*.9)*10,5,i%2?3:-1.6);
   this.props.snap(x,z,r*scale+2);
   if(!team)this.data.terrain+=Math.round(volume)
  }
  let landed=(this.mode===3&&p.hit?.type==='fort'&&p.hit.team!==team)||(this.mode===7&&destroyed>0);
  for(let v of this.live){
   let d=dist(p,v),delta=p.hit===v?0:max(0,hypot(d,y-v.y-v.scale*1.2)-v.scale*1.72);
   let w=clamp(1-delta/(r*scale),0,1);
   if(w<=0)continue;
   let behind=protectedUnits.has(v);
   if(behind&&damage){this.emit('cover',v);if(id!==18&&id!==15)continue;w*=.24}
   if(v.team===team){
    if(id===12)this.repair(v);
    if(id===13)v.shield=3;
    if(id===28){v.ammo=v.ammo.map((n,i)=>min(abilities[i].uses,n+1));v.boost=3}
   }
   if(v.team!==team&&damage>0&&this.mode!==7){
    if(id===26)v.drain=3;if(id===10)v.paint=3;
    landed=true
   }
   if(damage){
    let n=damage*(.22+.78*w);
    this.hurt(v,n,u,Math.floor(((bearing(v,p)+tau)%tau)/(tau/3)));
    let pull=id===8||id===16,impulse=w*(pull?-22:id===9?29:id===15?17:damage*.165)/v.mass;
    let a=d<.2?u.aim:bearing(p,v);
    if(v.brace||behind)impulse*=.15;
    v.vx+=sin(a)*impulse;v.vz-=cos(a)*impulse;
    v.vy+=(v.brace?.15:1)*w*(id===15?18:id===9?11:pull?3:damage*.105)/sqrt(v.mass);
    if(abs(impulse)>19&&v.mass<1.1)v.flipped=1
   }
  }
  if(this.mode===6&&!p.log.golf){
   p.log.golf=true;let d=dist(p,this.zone);landed=d<this.zone.r;
   this.score[0]+=max(0,Math.round(50-d))+(p.b?20:0)+(landed?100:0);
   if(landed){this.cups++;if(this.cups<3)this.nextCup();this.emit('message','Cup '+this.cups+' complete')}
   if(abs(x)<this.limit&&abs(z)<this.limit&&!this.props.blocked(x,z,1.6)){u.x=x;u.z=z;u.y=this.floor(u,x,z);u.vx=u.vz=u.vy=0}
   u.aimed=false;u.hp=u.maxHp
  }
  if(landed&&!team&&!p.log.hit){
   p.log.hit=true;this.data.hits++;this.data.longest=max(this.data.longest,Math.round(dist(p.start,p)));
   this.data.abilities[a.name]=(this.data.abilities[a.name]||0)+1
  }
  if(u.cpu&&!p.log.ranged){
   p.log.ranged=true;
   u.learn=landed?0:min(2,u.learn+.4);
   u.streak=landed?min(3,(u.streak||0)+1):0
  }
  this.emit('impact',{p,wet,destroyed,landed})
 }
 resolve(dt){
  for(let i=this.shots.length-1;i>=0;i--){
   let p=this.shots[i],what=this.advance(p,dt);
   if(!what)continue;
   this.shots.splice(i,1);
   if(what==='intercept'){
    p.guard.intercept=0;
    this.emit('intercept',p);
   }else if(what==='split'){
    for(let k=-2;k<=2;k++)this.shots.push({...p,child:true,vx:p.vx+k*2.65*cos(p.u.aim),vz:p.vz+k*2.65*sin(p.u.aim),vy:abs(k)*.38});
    this.emit('skip',p)
   }else if(what==='impact')this.impact(p);
   else {this.emit('message','Shot outside the battlefield');if(p.u.cpu){p.u.learn=min(2,p.u.learn+.4);p.u.streak=0}}
  }
  if(!this.shots.length&&this.phase==='flying'){
   if(this.threat)this.threat.v.brace=false;
   this.threat=null;this.phase='settling';this.settle=2.25
  }
 }
 solve(u,target,level,id){
  // Search actual simulated flight paths, including obstacles and wind drift.
  let yaw=bearing(u,target),best={err:Infinity},distance=dist(u,target);
  let smoke=!!this.fieldAt(target,11)||!!this.fieldAt(u,11)||!!u.paint;
  // CPU crews range an estimated position. They cannot refine against the
  // exact target or correct the launched shot when its target moves.
  if(u.cpu&&target!==u){
   const scatter=[24,19,14.5,10.5,8.5][level]*clamp(.59+distance/224,.60,1.34);
   const spread=(scatter+(smoke?9:0))*(1+min(2,u.streak||0)*.22)/(1+.075*min(2,u.learn));
   const a=this.rand()*tau, radius=spread*(.09+Math.pow(this.rand(),.75)*1.2);
   target={x:target.x+cos(a)*radius,z:target.z+sin(a)*radius};
   yaw=bearing(u,target);distance=dist(u,target);
  }
  let sample=(a,e,power)=>{
   let p=this.trace(u,id,a,e,power),err=dist(p,target)+(p.result==='out'?45:0);
   if(p.hit===target)err=-1;
   if(err<best.err)best={a,e,power,err,p}
  };
  for(let e of [41,57,29,69,18,76]){
   let el=e*D;
   let power=clamp((sqrt(this.g*distance/max(.15,sin(2*el)))*1.034/this.velocity(u,0)*13-13)/.59,6,100);
   let a=yaw;
   for(let iter=0;iter<4;iter++){
    sample(a,el,power);
    let p=best.p;if(best.err<=0)break;
    if(iter===0&&best.e!==el){power+=4;continue}
    let off=(target.x-p.x)*cos(yaw)+(target.z-p.z)*sin(yaw);
    a=best.a+clamp(off/max(7,distance),-.25,.25);
    power=clamp(best.power+clamp((distance-dist(u,p))*.42,-10,10),6,100)
   }
   if(best.err<=0)break
  }
  let miss=u.cpu?[4,3.3,2.5,1.9,1.25][level]:([9,6,3.6,1.75,.45][level]+(smoke?7:0))/(1+.35*u.learn);
  best.a+=(this.rand()*2-1)*miss/max(25,distance);
  best.power=clamp(best.power+(this.rand()*2-1)*miss*.58,6,100);
  return best
 }
 brain(u){
  let level=this.mode===8?clamp(this.c.difficulty+this.wave-3,0,4):this.c.difficulty,target=this.target(u);
  if(this.mode===2&&target===this.zone)target=this.live.find(v=>v.team!==u.team)||target;
  let hurt=this.live.find(v=>v.team===u.team&&v.hp<v.maxHp*.36);
  if(hurt&&this.has(u,12)&&this.rand()<.26+level*.1){if(u===hurt){this.fire(u,true);return} target=hurt}
  let options=(this.mode===7?[0,2,18,0]:[0,0,0,0,0,0,4,2,9,26,23,6]).filter(i=>this.has(u,i));
  u.ability=target===hurt?12:options[Math.floor(this.rand()*options.length)];
  let b=this.solve(u,target,level,u.ability);
  u.aim=b.a;u.el=b.e;u.power=b.power
 }
 ai(dt){
  this.aiTime+=dt;let u=this.active;
  if(!this.plan){
   if((u.flipped||u.flood||u.stall>.4)&&this.rescue(u,true))return [0,0];
   let goal=this.target(u),walk=this.mode===2||this.rand()<.42;
   if(this.mode===2&&dist(u,this.zone)<this.zone.r)walk=false;
   this.plan={angle:bearing(u,goal)+(this.mode===2?0:(this.rand()-.5)*1.6),time:walk?(this.mode===2?3.4:1.23):.2}
  }
  let plan=this.plan;
  if(this.aiTime<plan.time){
   let x=u.x+sin(plan.angle)*4,z=u.z-cos(plan.angle)*4;
   if((this.floor(u,x,z)<this.land.water-.5&&!u.s.amphibious)||this.props.blocked(x,z,1.8)||this.floor(u,x,z)<u.y-3)plan.time=this.aiTime;
   else {let diff=angle(plan.angle-u.heading);return [abs(diff)<.4&&plan.time>.3?1:0,clamp(diff*3,-1,1)]}
  }
  if(!plan.aimed&&this.aiTime>plan.time+.62){plan.aimed=true;this.brain(u)}
  if(this.aiTime>plan.time+1.75&&this.phase==='ready'){if(!this.fire(u))this.pass()}
  return [0,0]
 }
 tick(dt,input){
  if(this.phase==='done')return;
  this.t+=dt;
  if(this.rt){
   for(let u of this.live){
    if(u.recovery){recoverStep(this,u,dt);continue}
    if((u.flipped||u.flood>.6||u.stall>.9)&&recover(this,u))continue;
    if(u.cpu&&u.cooldown===0&&this.t>1.7&&!u.flipped){this.brain(u);if(!u.cooldown)this.fire(u)}

    u.energy=min(u.capacity,u.energy+dt*4);
    if(u.cpu){let diff=angle(bearing(u,this.target(u))-u.heading);this.move(u,dt,sin(this.t*.77)>.26?.62:0,clamp(diff,-1,1))}
    else this.move(u,dt,...(u===this.active?input:[0,0]))
   }
   if(!this.active.hp&&this.friends.length)this.select(this.friends[0]);
   this.resolve(dt);if(!this.shots.length)this.check();
   if(this.t>=this.round*6){this.round++;this.turn++;for(let f of this.fields)if(--f.ttl<=0&&f.prop)this.props.remove(f.prop);this.fields=this.fields.filter(f=>f.ttl>0);for(let u of this.units)for(let k of ['shield','paint','boost','drain'])u[k]=max(0,u[k]-1)}
   return
  }
  if(this.phase==='recovering'){
   recoverStep(this,this.active,dt);
   return
  }
  if(this.threat)dt=responseStep(this,dt);
  let drive=[0,0];
  if(this.phase==='ready'){
   if(!this.active.hp||!this.live.some(u=>u.team!==this.team)&&![6,11].includes(this.mode))this.pass();
   else if(this.c.timer&&(this.timer-=dt)<=0)this.pass();
   else if(this.active.flipped)recover(this,this.active);
   else if(this.active.cpu)drive=this.ai(dt);else drive=input
  }
  for(let u of this.units)this.move(u,dt,...(u===this.active?drive:[0,0]));
  if(this.shots.length)this.resolve(dt);
  if(this.phase==='settling'&&(this.settle-=dt)<=0)this.finish()
 }
}
