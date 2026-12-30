// Turn-bound vehicle actions. All distances and timing are fictional game units.
const {sin,cos,min,max,hypot,abs,atan2,PI}=Math;
const clamp=(n,a=0,b=1)=>min(b,max(a,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n)};
const delta=(a,b)=>atan2(sin(a-b),cos(a-b));
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>atan2(b.x-a.x,a.z-b.z);
const footing=(m,u,x,z)=>m.floor(u,x,z);
const dry=(m,u,h)=>h>=m.land.water+.16||u.s.amphibious&&m.c.theme!==9;
const occupied=(m,u,x,z)=>m.units.some(v=>v!==u&&!v.drone&&hypot(v.x-x,v.z-z)<2.25*(u.scale+v.scale));
function level(m,u,x,z,h){
 let variation=0;
 for(let k=0;k<8;k++){
  let a=k*PI/4;
  variation=max(variation,abs(footing(m,u,x+sin(a)*2.25*u.scale,z+cos(a)*2.25*u.scale)-h))
 }
 return variation
}
function pit(m,u,x,z,h){
 let trapped=0;
 for(let k=0;k<8;k++){
  let a=k*PI/4;
  if(footing(m,u,x+sin(a)*6,z+cos(a)*6)>h+2.5)trapped++
 }
 return trapped>=6
}
function canLaunch(m,u,x,z,h,el){
 for(let d of [2.5,3.1,3.7]){
  let a=d*cos(el)*u.scale,px=x+sin(u.aim)*a,pz=z-cos(u.aim)*a,y=h+(1.95+d*sin(el))*u.scale;
  if(y<m.land.height(px,pz)+.28||y<m.land.water+.24||m.props.hit(px,y,pz,.2))return false
 }
 // Test the first few units with the very same substeps as a live shell.
 // A high elevation shortens barrel reach and makes a straight ray unreliable.
 let p=m.projectile(u,0,u.aim,el,u.power);
 p.x+=x-u.x;p.z+=z-u.z;p.y+=h-u.y;
 for(let i=0;i<60&&hypot(p.x-x,p.z-z)<8*u.scale&&p.y-h<9*u.scale;i++){
  let hit=m.advance(p,1/90,true);
  if(hit)return hit!=='impact'||!!p.hit?.s
 }
 return true
}
function findPad(m,u,manual){
 let best=null,cost=Infinity,backup=null,backupCost=Infinity;
 const r=1.86*u.scale;
 // Search expanding rings, retaining a less level position for severe terrain.
 for(let ring=0;ring<=22;ring++){
  let radius=ring===0?0:ring<10?2.8+ring*1.45:16+(ring-9)*m.c.size/10;
  if(radius>cost+3)break;
  let count=ring?min(72,12+ring*6):1;
  for(let k=0;k<count;k++){
   if(manual&&ring===0)continue;
   let a=u.aim+(k/count+.382*ring)*2*PI,x=u.x+sin(a)*radius,z=u.z-cos(a)*radius;
   if(max(abs(x),abs(z))>m.limit-1.2||m.props.blocked(x,z,r)||occupied(m,u,x,z))continue;
   let y=footing(m,u,x,z);
   if(!dry(m,u,y))continue;
   let rough=level(m,u,x,z,y),score=radius+rough*3+(m.props.rubble?.(x,z,r)||0)*8;
   if(score<backupCost){backup={x,y,z};backupCost=score}
   if(rough>1.28*u.scale||score>=cost||pit(m,u,x,z,y)||!canLaunch(m,u,x,z,y,max(.92,u.el)))continue;
   best={x,y,z};cost=score
  }
 }
 return best||backup
}
export function recover(m,u,manual=false){
 if(u.recovery||!u.hp||u.drone||manual&&u.energy<7)return false;
 let x=u.x,z=u.z,y=footing(m,u,x,z);
 let danger=u.flipped||u.stall>.25||!dry(m,u,y)||m.props.blocked(x,z,1.48*u.scale)
   ||level(m,u,x,z,y)>1.95*u.scale||pit(m,u,x,z,y)||abs(u.roll)>.65||abs(u.pitch)>.63;
 let blocked=!canLaunch(m,u,x,z,y,u.el);
 // A clean turn has no cutscene. An impact can require only stabilization.
 if(!manual&&!danger&&!u.jolted&&!blocked)return false;
 let end=danger||manual?findPad(m,u,manual):{x,y,z};
 if(!end&&manual){m.emit('message','No clear landing nearby');return false}
 if(!end){
  // Custom maps may be entirely submerged. Float a local rescue deck.
  m.props.clearDebris?.(x,z,4);
  if(!dry(m,u,y))m.props.add('bridge',x,z,{length:9,y:m.land.water+.5});
  end={x,y:footing(m,u,x,z),z}
 }
 let finalAngle=u.el;
 while(finalAngle<1.42&&!canLaunch(m,u,end.x,end.z,end.y,finalAngle))finalAngle+=.065;
 let relocate=distance(u,end)>.25||abs(u.y-end.y)>.65||danger;
 let rise=relocate?3.4:.17;
 if(relocate)for(let i=1;i<10;i++){
  let p=i/10,px=x+(end.x-x)*p,pz=z+(end.z-z)*p;
  let h=footing(m,u,px,pz);
  let object=m.props.hit(px,h+1,pz,1.6);
  if(object)h=max(h,object.y+object.h);
  rise=max(rise,h+1.8-max(u.y,end.y))
 }
 u.recovery={start:{x,y:u.y,z,roll:u.roll,pitch:u.pitch,el:u.el},end,rise,angle:min(1.445,finalAngle),
  elapsed:0,duration:relocate?2.3:1.05,relocate,manual,flipped:!!u.flipped};
 u.vx=u.vy=u.vz=u.speed=0;u.evade=null;u.jolted=false;
 if(manual){u.energy=max(0,u.energy-7);m.locked=true}
 if(!m.rt)m.phase='recovering';
 m.emit('lift',u);return true
}
export function recoverStep(m,u,dt){
 let r=u.recovery;
 if(!r)return;
 let q=clamp((r.elapsed+=dt)/r.duration),a=r.start,b=r.end;
 let lift=smooth((q-.09)/.27),down=smooth((q-.68)/.26),slide=smooth((q-.25)/.51);
 let top=max(a.y,b.y)+r.rise;
 u.x=a.x+(b.x-a.x)*slide;u.z=a.z+(b.z-a.z)*slide;
 u.y=a.y+(top-a.y)*lift-(top-b.y)*down;
 u.roll=a.roll*(1-smooth((q-.21)/.42));u.pitch=a.pitch*(1-smooth(q/.53));
 u.el=a.el+(r.angle-a.el)*smooth(q/.75);u.deploy=sin(PI*q);u.recoil=max(0,u.recoil-dt*3);
 if(q>=1){
  u.flipped=u.roll=u.pitch=u.stall=u.flood=u.vx=u.vz=u.vy=u.deploy=0;
  u.recovery=null;u.y=footing(m,u,u.x,u.z);
  if(!m.rt)m.phase='ready';
  m.emit('restored',u)
 }
}
export const projects={
 wall:{name:'Armored wall',cost:8,help:'Three destructible panels. Aim over them to shoot.'},
 intercept:{name:'Interceptor',cost:9,help:'Cancels one incoming projectile for this vehicle.'},
 smoke:{name:'Smoke',cost:4,help:'Conceals your position and disrupts AI aim.'},
 clear:{name:'Clear rubble',cost:5,help:'Salvage wreckage and your walls within 10 units.'}
};
export function layout(m,u,kind,angle=u.aim,range=6){
 let job=projects[kind],panels=[],reason='',x=u.x,z=u.z;
 if(kind==='wall'){
  for(let i=-1;i<=1;i++){
   let px=x+sin(angle)*range+cos(angle)*i*4,pz=z-cos(angle)*range+sin(angle)*i*4;
   let h=m.land.height(px,pz);
   let valid=max(abs(px),abs(pz))<m.limit-1&&h>=m.land.water-.1;
   for(let d of [-1.65,0,1.65]){
    let sx=px+cos(angle)*d,sz=pz+sin(angle)*d;
    if(m.props.blocked(sx,sz,.85)||m.units.some(v=>!v.drone&&hypot(v.x-sx,v.z-sz)<3.2*v.scale)
     ||abs(m.land.height(sx,sz)-h)>1.45||m.props.floor(sx,sz)>m.land.height(sx,sz)+.92)valid=false
   }
   panels.push({x:px,y:h,z:pz,yaw:-angle,valid});
  }
  if(!panels.some(p=>p.valid))reason='Aim at open, level ground'
 }
 if(kind==='intercept'&&u.intercept)reason='Interceptor already armed';
 if(kind==='clear'&&!m.props.items.some(p=>(p.fragment||p.type==='wall'&&p.team===u.team)&&distance(p,u)<=10))reason='No nearby wreckage or friendly walls';
 if(!m.free&&u.energy<job.cost)reason='Insufficient drive energy';
 if(u.built&&!m.free)reason=m.rt?'Recharging defenses':'One project per turn';
 return {kind,panels,angle,range,reason,ok:!reason}
}
export function construct(m,kind,angle,range,color){
 const u=m.active;
 if(!m.human||!projects[kind]||u.recovery||u.flipped)return false;
 const plan=layout(m,u,kind,angle,range);
 if(!plan.ok){m.emit('message',plan.reason);return false}
 let msg;
 if(kind==='wall'){
  let count=0;
  for(let p of plan.panels)if(p.valid){
   m.props.add('wall',p.x,p.z,{yaw:p.yaw,team:u.team,color});count++
  }
  msg=count+' wall panel'+(count>1?'s':'')+' deployed'
 }else if(kind==='intercept'){
  u.intercept=1;msg='Interceptor armed'
 }else if(kind==='smoke'){
  m.fields.push({x:u.x,y:u.y,z:u.z,id:11,r:10,team:u.team,ttl:2*m.sides+1});
  msg='Smoke screen deployed'
 }else{
  let cleared=m.props.clearDebris(u.x,u.z,10);
  for(let p of [...m.props.items])if(p.type==='wall'&&p.team===u.team&&distance(p,u)<=10){m.props.remove(p);cleared++}
  msg=cleared+' pieces salvaged'
 }
 if(!m.free){u.energy=max(0,u.energy-projects[kind].cost);u.built=m.rt?10:1}
 m.locked=true;m.emit('build',{u,plan});m.emit('message',msg);return true
}
export function intercept(m,p){
 for(let v of m.units){
  if(!v.intercept||v.team===p.u.team||!v.hp)continue;
  if(hypot(p.x-v.x,p.z-v.z,p.y-v.y-1.3)<7.7*v.scale)return v
 }
}
export function screen(m,p,v){
 // Cast through the cover before blast damage removes the panel.
 if(distance(p,v)<.4)return false;
 let n=Math.ceil(distance(p,v)/.6);
 for(let j=0;j<n;j++){
  let t=j/n;
  let prop=m.props.hit(p.x+(v.x-p.x)*t,p.y+(v.y+1.35*v.scale-p.y)*t,p.z+(v.z-p.z)*t,.25);
  if(prop?.type==='wall')return true
 }
 return false
}
// Reaction movement uses a swept lane, including breakable objects, other
// vehicles, water, drop-offs, and driveable debris. Nothing teleports.
function lane(m,v,a,sign){
 const dx=cos(a)*sign,dz=sin(a)*sign,range=clamp(10.6/Math.sqrt(v.mass),7,12);
 let route=[{x:v.x,y:v.y,z:v.z}],last=v.y,budget=range;
 for(let s=.36;s<=budget;s+=.36){
  let x=v.x+dx*s,z=v.z+dz*s,h=footing(m,v,x,z);
  if(max(abs(x),abs(z))>=m.limit||!dry(m,v,h)||abs(h-last)>.47||occupied(m,v,x,z)||m.props.blocked(x,z,1.7*v.scale))break;
  route.push({x,y:h,z});budget-=(m.props.rubble?.(x,z,1.5)||0)*.31;last=h
 }
 return route
}
export function planResponse(m,p,ammo){
 if(m.rt||!ammo.damage||[5,6,7,11].includes(m.mode)||m.c.reactions===false)return;
 const playable=m.live.filter(v=>!v.cpu&&!v.drone&&v.team!==p.u.team&&!v.spentResponse);
 if(!playable.length)return;
 let impact=m.trace(p.u,p.id);
 if(impact.result!=='impact')return;
 let v=playable.sort((a,b)=>distance(a,impact)-distance(b,impact))[0];
 if(distance(v,impact)>ammo.radius*m.c.blast+2.9*v.scale)return;
 m.threat={v,impact,radius:ammo.radius*m.c.blast,at:max(.01,impact.t-1.35),time:3.6,total:3.6}
}
export function responseStep(m,dt){
 let t=m.threat,p=m.shots[0];
 if(!t||!p||m.phase!=='flying'||!t.v.hp)return dt;
 if(!t.live&&p.t>=t.at){
  t.live=true;t.angle=heading(t.v,p.u);
  t.left=lane(m,t.v,t.angle,-1);t.right=lane(m,t.v,t.angle,1);
  m.emit('incoming',t)
 }
 if(!t.live)return dt;
 if(!t.choice){
  t.time-=dt;
  if(t.time<=0)t.choice='wait';
  else return dt*.075
 }
 if(t.v.evade)return dt*.37;
 return dt
}
export function respond(m,choice){
 let t=m.threat;
 if(!t?.live||t.choice||!['left','right','brace','wait'].includes(choice))return false;
 let u=t.v;
 if(choice==='brace'){u.brace=true;u.deploy=1}
 if(choice==='left'||choice==='right'){
  let path=t[choice];
  if(path.length<11||u.flipped){m.emit('message','Lane blocked. Brace or try the other side.');return false}
  let a=heading(u,path.at(-1)),turn=delta(a,u.heading);
  let reverse=abs(turn)>PI/2;
  if(reverse)turn=delta(a+PI,u.heading);
  u.evade={path,elapsed:0,heading:u.heading,turn,reverse,last:0};
  u.vx=u.vz=u.vy=0
 }
 t.choice=choice;u.spentResponse=true;m.emit('response',t);return true
}
export function evadeStep(m,u,dt){
 let e=u.evade,path=e.path;
 let q=clamp((e.elapsed+=dt)/.49),k=smooth((q-.17)/.83)*(path.length-1);
 let a=path[Math.floor(k)],b=path[min(path.length-1,Math.floor(k)+1)],r=k%1;
 let x=a.x+(b.x-a.x)*r,z=a.z+(b.z-a.z)*r;
 u.heading=e.heading+e.turn*smooth(q/.34);
 if(m.props.blocked(x,z,1.55*u.scale)||occupied(m,u,x,z))q=1;
 else{
  u.x=x;u.z=z;u.y=footing(m,u,x,z);
  u.speed=(k-e.last)*.36/dt*(e.reverse?-1:1);
  u.travel+=u.speed*dt;e.last=k;
  u.roll=sin(q*2*PI)*.09
 }
 if(q>=1){u.evade=null;u.speed=u.roll=0}
}
