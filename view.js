import {Support} from './support.js';
import {Finish} from './finish.js';
import * as T from './lib/three.js';
import {makeLandscape} from './landscape.js';
import {makeProps} from './props.js';
import {makeVehicle,vehicles} from './vehicles.js';
import {Match,starts,abilities,colors,clamp,dist,bearing,angle,D,tau} from './battle.js';
const {sin,cos,min,max,hypot,abs,random,exp}=Math,V=T.Vector3,vec=(...v)=>new V(...v),$=id=>document.getElementById(id);
export const hex=n=>'#'+n.toString(16).padStart(6,'0');
export const cameras=['Chase','Tactical','Gunner','Orbit','Side','Drone'];
let renderer,softwareGL=false;
export function startRenderer(){
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,powerPreference:'high-performance',alpha:false});
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 softwareGL=!!ext&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0x95b7ca);
}
const skyColor=new T.Color();
function mesh(g,m,parent){let obj=new T.Mesh(g,m);parent.add(obj);return obj}
function basic(color,opacity=1){return new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,toneMapped:false})}
function dispose(o){o.removeFromParent();o.traverse(x=>{x.geometry?.dispose();x.material?.map?.dispose();x.material?.dispose()})}
function unitPosition(obj,p){obj.position.set(p.x,p.y,p.z)}
function circle(radius,color,parent,opacity=1,thickness=.18){
 let o=mesh(new T.RingGeometry(radius-thickness,radius,64),basic(color,opacity),parent);
 o.rotation.x=-Math.PI/2;o.material.side=T.DoubleSide;return o
}
class Particles{
 constructor(scene,q){
  this.n=420+q*340;this.cursor=0;this.pool=[];this.geo=new T.BufferGeometry();
  for(let name of ['position','tint','parameters'])this.geo.setAttribute(name,new T.BufferAttribute(new Float32Array(this.n*3),3).setUsage(T.DynamicDrawUsage));
  this.points=new T.Points(this.geo,new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
   attribute vec3 parameters,tint; varying vec3 c; varying vec2 f;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p;
     gl_PointSize=clamp(parameters.x*650./max(.01,-p.z),1.,180.);c=tint;f=parameters.yz;}`,
   fragmentShader:`
   varying vec3 c; varying vec2 f;
   void main(){vec2 uv=gl_PointCoord*2.-1.;float d=dot(uv,uv);
   if(d>1.||f.x<.001)discard;
   float a=(1.-smoothstep(f.y,1.,d))*f.x;
   gl_FragColor=vec4(c,a);
   #include <colorspace_fragment>
   }`}));
  this.points.frustumCulled=false;scene.add(this.points)
 }
 add(x,y,z,vx,vy,vz,color,size,life,gravity=0,grow=0,hard=0,opacity=1){
  let i=this.cursor++%this.n;this.pool[i]={x,y,z,vx,vy,vz,size,life,t:0,gravity,grow,hard,opacity};
  let c=skyColor.setHex(color);this.geo.attributes.tint.setXYZ(i,c.r,c.g,c.b)
 }
 update(dt){
  let a=this.geo.attributes;
  this.pool.forEach((p,i)=>{
   if(!p)return;
   p.t+=dt;
   if(p.t>=p.life){this.pool[i]=null;a.parameters.setXYZ(i,0,0,0);return}
   p.vy-=dt*p.gravity;p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz;
   a.position.setXYZ(i,p.x,p.y,p.z);a.parameters.setXYZ(i,p.size+p.grow*p.t,p.opacity*(1-p.t/p.life),p.hard)
  });
  for(let v of Object.values(a))v.needsUpdate=true
 }
}
export class View{
 constructor(c,mode,onEvent,saved){
  if(c.adaptive&&softwareGL)c.quality=0;
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(54,innerWidth/innerHeight,.15,1100);this.c=c;
  this.mode=mode;this.time=0;this.cam=0;this.yaw=0;this.pitch=.29;this.zoom=1;this.center=vec();this.pan=vec();this.snap=true;
  this.scale=[.76,.93,1,1.2][c.quality];this.resize();renderer.shadowMap.enabled=c.quality>0;this.models=new Map();this.fieldModels=new Map();
  this.projectiles=new Map();this.waves=[];this.shake=0;this.dirty=true;this.lastPreview=-1;this.demoAngle=-.135;
  if(c.quality>=2&&c.effects!==false)this.finish=new Finish($('world'));
  this.land=makeLandscape(this.scene,c);if(saved)this.land.load(saved.land);
  let spawns=starts(c,this.land);if(saved)spawns=spawns.map(s=>({...s,...saved.spawns.find(t=>t.team===s.team&&t.slot===s.slot)}));
  if(mode==='home')spawns=[{x:0,z:43,team:0,slot:0}];
  let clear=[...spawns];
  if(c.mode===3)for(let p of spawns)clear.push({x:p.x+(p.x>=0?-12:12),z:p.z});
  this.props=makeProps(this.scene,this.land,{...c,spawns:clear});if(saved)this.props.load(saved.props);
  this.fx=new Particles(this.scene,c.quality);
  this.light=new T.PointLight(0xffaa47,0,28,1.8);this.scene.add(this.light);
  if(mode==='home'){this.homePos=spawns[0];this.hero(c.vehicle);return}
  if(saved?.zone&&c.mode===2)c.customZone={...saved.zone};
  this.match=new Match(c,this.land,this.props,vehicles,spawns,(type,p)=>{this.event(type,p);onEvent(type,p)});
  let m=this.match;
  this.support=new Support(this);
  this.lastDebris=-1;
  this.props.onDebris=(x,y,z,energy)=>{
   this.support.dust(x,y,z,energy);
   this.mapDirty=true;
   if(energy>.55&&this.time-this.lastDebris>.16){
    this.lastDebris=this.time;onEvent('collapse',{x,y,z,energy})
   }
  };
  if(saved?.zone&&(c.mode===2||mode==='editor'))m.zone={...saved.zone};
  this.cam=mode==='editor'?1:0;
  this.track=new T.InstancedMesh(new T.SphereGeometry(1,6,4),basic(0xffe2a5),350);
  this.track.frustumCulled=false;this.track.count=0;this.scene.add(this.track);this.mark=circle(2.55,0xffc446,this.scene,.94,.33);
  this.mark.material.depthTest=false;this.mark.material.depthWrite=false;this.mark.renderOrder=4;
  this.zone=circle(m.zone.r,0xffc94f,this.scene,.94,.44);this.zone.material.depthTest=false;
  this.zone.visible=[2,6].includes(c.mode)||mode==='editor';
  this.beam=mesh(new T.CylinderGeometry(m.zone.r,m.zone.r,3,48,1,true),basic(0xfac645,.18),this.scene);this.beam.visible=this.zone.visible;
  this.map=document.createElement('canvas');this.map.width=this.map.height=180;
  this.buildMap();this.labels=[];this.record=[];this.replay=null;this.ghost=mesh(new T.SphereGeometry(.48,16,8),basic(0xffad47),this.scene);this.ghost.visible=false
 }
 hero(id){
  this.demo?.dispose();this.demo=makeVehicle(id,colors[0],this.c.kit.paint,this.c.kit.camo,this.land.height);this.scene.add(this.demo.root);
  let {x,z}=this.homePos;this.demo.root.position.set(x,this.land.height(x,z),z);
  this.demo.root.rotation.set(0,2.19,0,'YXZ')
 }
 resize(){
  let density=min(devicePixelRatio,1.6)*this.scale;
  if(this.c.adaptive)density=min(density,Math.sqrt((softwareGL?390000:[780000,1300000,2100000,3300000][this.c.quality])/(innerWidth*innerHeight)));
  renderer.setPixelRatio(density);renderer.setSize(innerWidth,innerHeight,false);
  this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix()
 }
 event(type,p){
  if(type==='turn'){this.planning=null;this.yaw=0;this.pan.set(0,0,0);this.impact=null;this.dirty=true;this.pitch=.29}
  if(type==='lift'||type==='incoming'){
   this.planning=null;this.snap=true;this.dirty=true;this.impact=null
  }
  if(type==='restored'){this.dirty=true;this.yaw=0}
  if(type==='build'){
   this.dirty=true;this.mapDirty=true;
   for(let panel of p.plan.panels)if(panel.valid)this.support.dust(panel.x,panel.y,panel.z,1.1)
  }
  if(type==='intercept'){
   this.record.push(vec(p.x,p.y,p.z));this.impact=vec(p.x,p.y,p.z);
   this.burst(p,3.3,0x66ecff,false,80);
   let v=p.guard;
   for(let j=0;j<28;j++){
    let t=j/28;
    this.fx.add(v.x+(p.x-v.x)*t,v.y+2+(p.y-v.y-2)*t,v.z+(p.z-v.z)*t,0,0,0,0x70edff,.38,.36,0,.1,.1)
   }
  }
  if(type==='fire'){
   this.record=[vec(p.x,p.y,p.z)];this.shake=.24;this.impact=null;
   this.burst(p,1.8,abilities[p.id].color,false,16)
  }
  if(type==='skip')this.burst(p,1.1,abilities[p.id].color,false,12);
  if(type==='impact'){
   let a=abilities[p.p.id];this.impact=vec(p.p.x,p.p.y,p.p.z);this.record.push(this.impact.clone());
   this.shake=.52;this.burst(p.p,a.radius*.65,p.wet?0x87e6ff:a.color,p.wet,84+this.c.quality*30);
   if(a.damage&&!p.wet)this.support.dust(p.p.x,p.p.y,p.p.z,1.9);
   this.dirty=true;this.mapDirty=true
  }
  if(type==='wreck')this.burst(p,5,0xff6925,false,76);
  if(type==='damage'&&this.camera){
   let v=this.project(p.unit,3);if(!v)return;
   let d=document.createElement('div');d.className='float';d.textContent=(p.n>0?'−':'+')+abs(p.n);d.style.cssText='left:'+v.x+'px;top:'+v.y+'px;color:'+(p.n>0?'#ff9e57':'#7ef5a4');
   $('labels').appendChild(d);setTimeout(()=>d.remove(),1500)
  }
 }
 burst(p,r,col,wet,n){
  let ring=circle(max(1,r),col,this.scene,.96,.24);unitPosition(ring,p);ring.position.y+=.4;this.waves.push({ring,t:0});
  this.light.position.set(p.x,p.y+2,p.z);this.light.color.setHex(col);this.light.intensity=220*r;
  for(let i=0;i<n;i++){
   let a=random()*tau,v=(.4+random())*sqrtR(r)*5,flame=i%3===0;
   this.fx.add(p.x,p.y+.4,p.z,cos(a)*v,random()*v*1.8,sin(a)*v,flame?0xfff1c3:col,random()*.34+.11,.4+random()*1.5,23,.02,.55)
   if(i%4===0)this.fx.add(p.x,p.y+.4,p.z,cos(a)*v*.28,2+random()*4,sin(a)*v*.28,wet?0xcfeeff:flame?col:i%2?0xaf9677:0x574f44,1+r*.38,1.2+random()*1.9,-.25,r*.55,.01,.76)
   if(i%3===0)this.fx.add(p.x,p.y+.6,p.z,cos(a)*v*.4,random()*6,sin(a)*v*.4,col,r*.68,.2+random()*.43,0,r*1.2,.06,.84)
  }
 }
 unit(u){
  let model=makeVehicle(u.id,colors[u.team],u.kit.paint,u.kit.camo,this.props.floor);
  model.root.scale.setScalar(u.scale);this.scene.add(model.root);
  model.shield=mesh(new T.SphereGeometry(3.5,22,12),basic(0x5af1ff,.19),model.root);model.shield.position.y=1.3;
  model.screen=circle(3.95,0x7af5ff,model.root,.7,.085);
  model.screen.position.y=.18;
  model.dome=mesh(new T.IcosahedronGeometry(3.93,1),basic(0x78dfff,.23),model.root);
  model.dome.material.wireframe=true;model.dome.position.y=.9;
  if(u.boss){
   model.armor=[];for(let i=0;i<3;i++){let a=mesh(new T.CylinderGeometry(2.48,2.58,.82,8,1,true,i*tau/3,tau/3-.09),new T.MeshStandardMaterial({color:0x36638a,metalness:.67,roughness:.26,side:T.DoubleSide}),model.root);a.position.y=1.2;model.armor.push(a)}
  }
  if(u.drone){model.halo=circle(3.2,0xff643a,model.root,.98,.38)}
  this.models.set(u,model);return model
 }
 drawUnits(dt){
  let m=this.match;
  for(let u of m.units){
   let model=this.models.get(u)||this.unit(u);unitPosition(model.root,u);
   model.root.rotation.set(u.pitch,-u.heading,u.roll,'YXZ');
   model.root.visible=!(u===m.active&&this.cam===2&&m.phase==='ready'&&!this.planning&&!u.recovery)&&(!u.drone||u.hp>0);
   model.screen.visible=model.dome.visible=!!u.intercept&&u.hp>0;
   if(u.intercept)model.dome.rotation.y=this.time*.2;
   model.shield.visible=u.shield>0||u.paint>0||u.brace===true;model.shield.material.color.setHex(u.brace?0xffbf49:u.shield?0x5af1ff:0xfaff26);
   if(u.boss)model.armor.forEach((a,i)=>{a.visible=u.armor[i]>0;a.rotation.y=-this.time*.36});
   if(u.drone)model.halo.rotation.x=-Math.PI/2+sin(this.time)*.5;
   model.update({turret:angle(u.aim-u.heading),elevation:u.el,recoil:u.recoil,travel:u.travel,speed:u.speed,health:u.hp/u.maxHp,deploy:u.deploy,repair:u.repair,parts:u.parts,lights:u.kit.lights!==false,time:this.time},dt);
   if(!u.hp&&random()<dt*9)this.fx.add(u.x,u.y+1.6,u.z,1,2,0,0x292523,1.25,3,0,1,.02,.7)
  }
 }
 drawFields(){
  let m=this.match;
  for(let [f,o] of this.fieldModels)if(!m.fields.includes(f)||f.ttl<=0){o.userData.vehicle?.dispose();dispose(o);this.fieldModels.delete(f)}
  for(let f of m.fields){
   if(f.ttl<=0||f.prop)continue;
   let o=this.fieldModels.get(f);
   if(!o){
    o=new T.Group();this.fieldModels.set(f,o);this.scene.add(o);
    let c=abilities[f.id].color;
    if(f.id===24){
     let d=makeVehicle(0,colors[f.team]);o.add(d.root);d.update({turret:0,elevation:.23});o.userData.vehicle=d
    }else{
     circle(f.r,c,o,.8,.23);
     if(f.id===11){
      for(let j=0;j<20;j++){
       let sm=mesh(new T.IcosahedronGeometry(3+random()*3,1),basic(0x7c858b,.58),o);
       sm.position.set((random()-.5)*15,2+random()*5,(random()-.5)*15)
      }
     }else{
      let ball=mesh(new T.SphereGeometry(f.r,24,14),basic(c,.19),o);
      ball.scale.y=[13,27].includes(f.id)?.8:.11
     }
    }
   }
   o.position.set(f.x,max(this.props.floor(f.x,f.z),this.land.water)+.24,f.z)
  }
  let z=m.zone;this.zone.position.set(z.x,max(this.props.floor(z.x,z.z),this.land.water)+.25,z.z);
  this.beam.position.copy(this.zone.position);this.beam.position.y+=1.3
 }
 drawShots(dt){
  let m=this.match;
  for(let [p,o] of this.projectiles)if(!m.shots.includes(p)){dispose(o);this.projectiles.delete(p)}
  for(let p of m.shots){
   let o=this.projectiles.get(p),color=abilities[p.id].color;
   if(!o){
    o=mesh(new T.IcosahedronGeometry(p.id===29?1.58:p.id===5?.7:.41,2),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.72,metalness:.38,roughness:.36}),this.scene);
    let band=mesh(new T.TorusGeometry(p.id===29?1.61:p.id===5?.72:.43,.06,5,16),basic(0xfff7ce),o);
    band.rotation.x=.5;this.projectiles.set(p,o)
   }
   unitPosition(o,p);o.rotation.x=this.time*7;o.rotation.z=this.time*3.7;
   let n=min(7,Math.ceil(hypot(p.vx,p.vy,p.vz)*dt/.4));
   for(let j=0;j<n;j++){
    let s=dt*j/n;
    this.fx.add(p.x-p.vx*s,p.y-p.vy*s,p.z-p.vz*s,0,0,0,color,.47,.55,0,.2,.05,.9)
   }
   if(p===m.shots[0]&&!this.replay)this.record.push(o.position.clone())
  }
  if(this.record.length>1800)this.record.shift()
 }
 guide(){
  const m=this.match,u=m.active;
  this.track.visible=this.mark.visible=!!(m.human&&this.c.guide&&!u.paint&&this.mode==='play'&&!this.replay&&!this.planning);
  if(!this.track.visible)return;
  let key=[u.x,u.z,u.y,u.power,u.el,u.aim,u.ability,this.c.guide,m.turn].join();
  let full=this.c.guide===2;
  if(!this.dirty&&this.previewKey===key){this.mark.visible=full&&this.prediction?.result!=='out';return}
  if(this.time-this.lastPreview<.034)return;
  this.previewKey=key;this.dirty=false;this.lastPreview=this.time;
  let pts=[],p=this.prediction=m.trace(u,u.ability,u.aim,u.el,u.power,pts);
  let n=min(pts.length,full?350:22);this.track.count=n;
  let matrix=new T.Matrix4();
  for(let i=0;i<n;i++){
   let v=pts[i],s=.115+i*.0048;matrix.makeScale(s,s,s);matrix.setPosition(v.x,v.y,v.z);this.track.setMatrixAt(i,matrix)
  }
  this.track.instanceMatrix.needsUpdate=true;this.track.material.color.setHex(abilities[u.ability].color).lerp(skyColor.setHex(0xffffff),.45);
  this.mark.visible=full&&p.result!=='out';this.mark.position.set(p.x,p.y+.3,p.z);this.mark.material.color.setHex(p.hit?.s?0x79ff9c:0xffbc4c)
 }
 startReplay(){
  if(this.record.length<3)return false;
  this.replay={t:0,pts:this.record.slice()};return true
 }
 recoveryAngle(u,r,range){
  // Choose one clear camera orbit at pickup. Holding it fixed through the
  // swing keeps the camera from switching sides as the cables rotate.
  const preferred=u.heading+1.3;
  let best=preferred,score=Infinity;
  for(let k=0;k<16;k++){
   let a=preferred+(k%2?-1:1)*Math.ceil(k/2)*tau/16,penalty=k*.04;
   for(let origin of [r.start,r.end]){
    const dx=-sin(a),dz=cos(a);
    for(let p of this.props.items){
     const x=p.x-origin.x,z=p.z-origin.z,d=x*dx+z*dz;
     if(d<1||d>range+2)continue;
     const tree=['tree','oak','fir','palm'].includes(p.type);
     const radius=tree?2.65*p.scale:hypot(p.w,p.d);
     let margin=radius+1.85*u.scale-abs(x*dz-z*dx);
     if(margin>0&&p.y+p.h>origin.y+u.scale*(.5+4*d/range))penalty+=margin
    }
    for(let d=2;d<range;d+=1.6){
     let h=this.land.height(origin.x+dx*d,origin.z+dz*d);
     if(h>origin.y+u.scale*(.4+4*d/range))penalty+=3
    }
   }
   if(penalty<score){best=a;score=penalty}
   if(score<.3)break
  }
  return best
 }
 cameraStep(dt){
  let cam=this.camera,eye=vec(),look=vec(),rate=7,fov=53,xoff=0;
  if(this.mode==='home'){
   let p=this.demo.root.position,portrait=innerWidth/innerHeight<.8;
   let r=portrait?8.6/max(.4,cam.aspect)*.78:10.3*max(1,1.69/cam.aspect);
   let a=this.demoAngle+.085*sin(this.time*.15);
   eye.set(p.x+sin(a)*r,p.y+2.91+.12*cos(this.time*.39),p.z+cos(a)*r);
   look.set(p.x,p.y+1.82,p.z);
   if(portrait)look.y-=2.4;else xoff=-.166;
   fov=portrait?49:39;
  }else{
   let m=this.match,u=m.active,s=u.scale,y=u.aim+this.yaw,p=vec(u.x,u.y+1.4*s,u.z);
   let behind=(a,r,h)=>eye.set(p.x-sin(a)*r,p.y+h,p.z+cos(a)*r);
   look.copy(p);
   if(this.cam===0||this.cam===3){
    let r=(this.cam===3?22:13.3)*this.zoom*s;
    behind(y,r*cos(this.pitch),r*sin(this.pitch)+1.7);
    let ahead=this.cam===3?0:4.1*s;
    look.add(vec(sin(y)*ahead,.73*s,-cos(y)*ahead))
   }
   if(this.cam===1){
    look.copy(this.pan);eye.copy(look).add(vec(0,this.c.size*1.07*this.zoom,.3));fov=53;
    if(this.mode==='editor')xoff=-.075
   }
   if(this.cam===2){
    eye.copy(p).add(vec(0,1.18*s,0));look.copy(eye).add(vec(sin(y)*5,Math.tan((u.el-.25)*.7)*3,-cos(y)*5));fov=62*this.zoom**.44
   }
   if(this.cam===4){
    let dir=bearing(u,m.target(u))+this.yaw;
    look.add(vec(sin(dir)*this.c.size*.26,8,-cos(dir)*this.c.size*.26));
    eye.copy(look).add(vec(cos(dir)*this.c.size*.52,14,sin(dir)*this.c.size*.52).multiplyScalar(this.zoom))
   }
   if(this.cam===5){
    look.copy(this.pan);let r=this.c.size*.56*this.zoom;
    eye.copy(look).add(vec(-sin(this.yaw)*r,r*(.54+this.pitch),cos(this.yaw)*r))
   }
   let shot=m.shots[0],impact=this.impact;
   let response=m.threat,plan=this.planning;
   if(u.recovery){
    let r=u.recovery,q=clamp(r.elapsed/r.duration,0,1);
    let h=(r.relocate?15:12.5)*u.scale;
    r.cameraAngle??=this.recoveryAngle(u,r,h);
    let a=r.cameraAngle+.16*(q-.5);
    eye.set(u.x-sin(a)*h,u.y+8.75*u.scale,u.z+cos(a)*h);
    look.set(u.x,u.y+3.35*u.scale,u.z);fov=49;rate=16
   }else if(response?.live){
    let v=response.v,a=response.angle;
    eye.set(v.x-sin(a)*14,v.y+18,v.z+cos(a)*14);
    look.set(v.x,v.y-.9,v.z);rate=11;fov=60
   }else if(plan){
    let a=plan.face+this.yaw;
    eye.set(u.x-sin(a)*13,u.y+21,u.z+cos(a)*13);
    look.set(u.x+sin(a)*1.8,u.y,u.z-cos(a)*1.8);rate=8;fov=58
   }else if(this.replay){
    let re=this.replay;re.t+=dt;let k=min(re.pts.length-1,re.t*re.pts.length/5);
    let pt=re.pts[Math.floor(k)].clone().lerp(re.pts[min(re.pts.length-1,Math.ceil(k))],k%1);
    this.ghost.visible=true;this.ghost.position.copy(pt);look.copy(pt);eye.copy(pt).add(vec(10*cos(re.t*.63),5,10*sin(re.t*.63)));rate=14;
    if(re.t>5.8){this.replay=null;this.ghost.visible=false;this.snap=true}
   }else if(this.c.cinema&&!m.rt&&shot&&shot.t>.19){
    let a=atanShot(shot);look.set(shot.x,shot.y,shot.z);
    eye.copy(look).add(vec(-sin(a)*8+cos(a)*3,4.7-clamp(shot.vy*.12,-6,5.5),cos(a)*8+sin(a)*3));
    look.add(vec(sin(a)*1.7,clamp(shot.vy*.075,-3,3),-cos(a)*1.7));rate=13
   }else if(this.c.cinema&&impact&&m.phase==='settling'){
    look.copy(impact);let a=u.aim-.66+max(0,2.25-m.settle)*.27;
    eye.copy(look).add(vec(-sin(a)*20,12,cos(a)*20));rate=6
   }
  }
  let k=this.snap?1:1-exp(-dt*rate);this.snap=false;
  cam.position.lerp(eye,k);this.center.lerp(look,k);
  if(this.mode!=='home'){
   if((this.cam===1||this.cam===5)&&this.c.theme===10&&!this.match.active.recovery&&!this.planning&&!this.match.threat?.live){
    cam.position.y=min(cam.position.y,48);
    if(this.cam===1)fov=2*Math.atan(this.c.size*.55*this.zoom/cam.position.y)/D
   }
   cam.position.y=max(cam.position.y,this.land.height(cam.position.x,cam.position.z)+1.25,this.land.water+.6)
  }
  this.shake*=exp(-dt*8);if(this.shake>.008)cam.position.y+=(random()-.5)*this.shake;
  cam.lookAt(this.center);cam.fov=fov;
  if(xoff)cam.setViewOffset(innerWidth,innerHeight,innerWidth*xoff,0,innerWidth,innerHeight);
  else {if(cam.view?.enabled)cam.clearViewOffset();cam.updateProjectionMatrix()}
  cam.updateMatrixWorld()
 }
 draw(dt){
  this.time+=dt;
  if(this.mode==='home'){
   this.demo.update({turret:-.12+.055*sin(this.time*.22),elevation:.145+.028*sin(this.time*.35),time:this.time,lights:this.c.kit.lights!==false},dt)
  }else{
   this.support.update(dt);this.drawUnits(dt);this.drawFields();this.drawShots(dt);this.guide()
  }
  this.cameraStep(dt);this.land.update(dt,this.camera,this.time);if(this.mode!=='play')this.props.update(dt);this.fx.update(dt);
  for(let i=this.waves.length-1;i>=0;i--){
   let w=this.waves[i];w.t+=dt;w.ring.scale.setScalar(.35+w.t*3.6);w.ring.material.opacity=max(0,1-w.t*1.9);
   if(w.t>.54){dispose(w.ring);this.waves.splice(i,1)}
  }
  this.light.intensity*=exp(-dt*8);
  if(this.c.quality<=1){
   renderer.shadowMap.autoUpdate=false;
   if(!this.shadowTime||this.time-this.shadowTime>.10){renderer.shadowMap.needsUpdate=true;this.shadowTime=this.time}
  }else renderer.shadowMap.autoUpdate=true;
  renderer.render(this.scene,this.camera);
  if(this.finish?.ready){
   let p=this.camera.position,wet=this.c.weather;
   let sun=vec(wet===8?1:-1,wet===8||wet===9?.42:1.22,.54).multiplyScalar(370).add(p).project(this.camera);
   let glow=[0,8,9].includes(wet)&&![7,10].includes(this.c.theme)&&sun.z>0&&sun.z<1?1:0;
   let w=this.waves.at(-1),hit=w?.ring.position.clone().project(this.camera);
   let pulse=hit&&hit.z<1?[hit.x*.5+.5,.5-hit.y*.5,w.t*.89,max(0,1-w.t*2)]:[0,0,0,0];
   let flying=!!this.match?.shots.length&&this.c.cinema;
   this.finish.draw([sun.x*.5+.5,.5-sun.y*.5,glow,0],pulse,[this.shake*.011,flying?.008:0,flying?.22:0,0])
  }
 }
 project(p,offset=0){
  let v=vec(p.x,p.y+offset,p.z).project(this.camera);
  if(v.z>1||v.z< -1||abs(v.x)>1.08||abs(v.y)>1.08)return null;
  return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2}
 }
 pick(x,y){
  let ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x*2/innerWidth-1,1-y*2/innerHeight),this.camera);
  let p=vec();
  for(let i=.5;i<550;i+=.36){
   ray.ray.at(i,p);if(max(abs(p.x),abs(p.z))>this.c.size/2)continue;
   if(p.y<=max(this.props.floor(p.x,p.z),this.land.water))return p
  }
 }
 buildMap(){
  let ctx=this.map.getContext('2d'),s=this.c.size/180;
  for(let i=0;i<180;i+=2)for(let j=0;j<180;j+=2){
   let x=(i-90)*s,z=(j-90)*s,h=this.land.height(x,z);
   let f=clamp(46+h*2+(h-this.land.height(x-2,z-1))*7,24,111);
   ctx.fillStyle=h<this.land.water?'#235671':'rgb('+f+','+(f+15)+','+(f+11)+')';ctx.fillRect(i,j,2,2)
  }
  for(let p of this.props.items){
   if(p.gone||p.hp<=0)continue;
   if(p.type==='bridge'||p.type==='span'||p.type==='wall'||p.fragment){
    ctx.save();ctx.translate(90+p.x/s,90+p.z/s);ctx.rotate(-p.yaw);
    ctx.fillStyle=p.type==='wall'?hex(colors[p.team]||0xf2b74d):p.type==='bridge'||p.type==='span'?'#caae7d':p.walk?'#ae9479':'#ec8050';
    let w=max(1,p.w/s),d=max(1,p.d/s);ctx.fillRect(-w,-d,w*2,d*2);ctx.restore()
   }else{ctx.fillStyle='#101c20a0';ctx.fillRect(p.x/s+89,p.z/s+89,2,2)}
  }
  this.mapDirty=false
 }
 radar(){
  if(this.mapDirty&&(!this.mapTime||this.time-this.mapTime>.27)){this.buildMap();this.mapTime=this.time}
  let ctx=$('radar').getContext('2d'),w=360/this.c.size,m=this.match,u=m.active;
  ctx.drawImage(this.map,0,0,360,360);ctx.save();ctx.translate(180,180);
  ctx.lineWidth=1;ctx.strokeStyle='#ffffff19';
  for(let i=-144;i<180;i+=36){ctx.beginPath();ctx.moveTo(i,-180);ctx.lineTo(i,180);ctx.moveTo(-180,i);ctx.lineTo(180,i);ctx.stroke()}
  function dot(p,r,c,stroke=false){ctx.beginPath();ctx.arc(p.x*w,p.z*w,r,0,tau);if(stroke){ctx.strokeStyle=c;ctx.lineWidth=3;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill()}}
  if(this.zone.visible)dot(m.zone,m.zone.r*w,'#ffce59',true);
  for(let f of m.forts)if(f.hp>0)dot(f,13,hex(colors[f.team]),true);
  ctx.beginPath();ctx.moveTo(u.x*w,u.z*w);ctx.lineTo(u.x*w+sin(u.aim)*430,u.z*w-cos(u.aim)*430);ctx.strokeStyle='#fff9';ctx.lineWidth=2;ctx.stroke();
  for(let v of m.live){dot(v,10,'#061217');dot(v,8,hex(colors[v.team]));if(v===u)dot(v,13,'#fff',true)}
  if(this.planning)for(let p of m.blueprint(this.planning.kind,this.planning.angle,this.planning.range).panels)dot(p,4,p.valid?'#78ffc5':'#ff6a57');
  if(m.threat?.live)dot(m.threat.impact,m.threat.radius*w,'#ff9963',true);
  for(let p of m.shots)dot(p,5,'#ffda8b');
  if(this.mark.visible&&this.prediction)dot(this.prediction,9,'#fff',true);
  ctx.restore()
 }
 save(){
  let m=this.match;return {config:this.c,land:this.land.save(),props:this.props.save(),spawns:m.units.filter(u=>!u.drone).map(({x,z,team,slot})=>({x,z,team,slot})),zone:m.zone}
 }
 dispose(){
  this.finish?.stop();this.land.dispose();this.props.dispose();this.demo?.dispose();for(let m of this.models.values())m.dispose();
  for(let o of this.fieldModels.values())o.userData.vehicle?.dispose();
  dispose(this.scene);renderer.renderLists.dispose()
 }
}
function sqrtR(r){return Math.sqrt(r)}
function atanShot(s){return Math.atan2(s.vx,-s.vz)}
