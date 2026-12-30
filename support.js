import * as T from './lib/three.js';
const {cos,sin,PI,min,max,random}=Math,V=T.Vector3;
const color=(c,a=1)=>new T.MeshBasicMaterial({color:c,transparent:a<1,opacity:a,depthWrite:a===1,toneMapped:false,side:T.DoubleSide});
const steel=(c,metal=.47)=>new T.MeshStandardMaterial({color:c,roughness:.55,metalness:metal});
function put(parent,geometry,material,x=0,y=0,z=0){
 const part=new T.Mesh(geometry,material);part.position.set(x,y,z);parent.add(part);return part
}
function halo(parent,r,width,ink){
 let ring=put(parent,new T.RingGeometry(r-width,r,64),color(ink,.91));
 ring.rotation.x=-PI/2;
 return ring
}
function line(parent,ink,width){
 const g=new T.CylinderGeometry(width,width,1,6),part=put(parent,g,color(ink));
 const up=new V(0,1,0),dir=new V();
 part.join=(a,b)=>{
  part.position.lerpVectors(a,b,.5);
  dir.subVectors(b,a);part.scale.y=dir.length();
  part.quaternion.setFromUnitVectors(up,dir.normalize())
 };
 return part
}
function liftRig(parent){
 const rig=new T.Group(),body=new T.Group();rig.add(body);parent.add(rig);
 const steelGray=steel(0x354146),band=steel(0xd78d28),dark=steel(0x141e22),lamp=color(0xffcb6a);
 const rotors=[],ropes=[];
 let beam=put(body,new T.CylinderGeometry(.84,.63,2.45,8),steelGray);beam.rotation.x=PI/2;beam.scale.z=.64;
 put(body,new T.BoxGeometry(1.38,.24,1.42),band,0,.3,0);
 put(body,new T.CylinderGeometry(.36,.31,.44,12),dark,0,-.57,0);
 for(let s of [-1,1]){
  put(body,new T.BoxGeometry(3.96,.21,.29),dark,0,0,s*.85);
  put(body,new T.BoxGeometry(1,.28,.36),dark,0,0,s*1.16);
  for(let t of [-1,1]){
   const x=1.88*t,z=s*1.22;
   put(body,new T.CylinderGeometry(.82,.76,.32,20,1,true),steelGray,x,0,z);
   halo(body,.83,.09,0xc48837).position.set(x,.16,z);
   put(body,new T.CylinderGeometry(.15,.15,.25,8),band,x,.05,z);
   put(body,new T.CylinderGeometry(.72,.72,.03,20),color(0xbbc6cd,.27),x,.03,z);
   rotors.push(put(body,new T.BoxGeometry(1.46,.04,.12),dark,x,.07,z));
   put(body,new T.BoxGeometry(.15,.11,.27),lamp,x+t*.75,.14,z);
   ropes.push({top:new V(t*.69,-.34,s*.87),base:new V(t*1.43,1.08,s*1.58),cable:line(rig,0x26241d,.039),strap:line(rig,0xffb742,.061)})
  }
 }
 let light=put(rig,new T.ConeGeometry(3.4,1,24,1,true),color(0xffe7ae,.075));light.material.blending=T.AdditiveBlending;
 rig.tick=(u,time)=>{
  const rec=u.recovery,q=rec.elapsed/rec.duration;
  let height=6.35+min(1,max(0,1-q/.18,(q-.78)/.22))**2*6+.11*sin(time*6);
  rig.position.set(u.x,u.y,u.z);rig.rotation.y=-u.heading;rig.scale.setScalar(u.scale);
  body.position.y=height;body.rotation.z=sin(time*4)*.031;
  rotors.forEach((f,i)=>f.rotation.y=time*45*(i%2?-1:1));
  light.position.y=height/2;light.scale.y=height;
  for(let rope of ropes){
   const p=1.95-.585*T.MathUtils.smoothstep(Math.abs(u.roll),.7,2.65);
   let a=rope.base.clone();a.y-=p;a.applyEuler(new T.Euler(u.pitch,0,u.roll,'YXZ'));a.y+=p;
   let b=rope.top.clone().add(body.position);
   let retraction=min(1,max(0,1-q/.135,(q-.84)/.16));
   a.lerp(b,retraction);
   let join=a.clone().lerp(b,.18);
   rope.cable.join(join,b);rope.strap.join(a,join)
  }
 };
 return rig
}
function ghostPanel(scene){
 const o=new T.Group();scene.add(o);
 const body=put(o,new T.BoxGeometry(3.97,5,1.26),color(0x70ffd5,.24),0,2.5);
 const edges=new T.LineSegments(new T.EdgesGeometry(body.geometry),new T.LineBasicMaterial({color:0x8bffd2,transparent:true,opacity:.95}));
 edges.position.copy(body.position);o.add(edges);
 const stripe=put(o,new T.BoxGeometry(3.99,.21,1.29),color(0x8bffd2,.9),0,4.17);
 o.place=p=>{
  o.position.set(p.x,p.y,p.z);o.rotation.y=p.yaw;
  for(let part of [body,edges,stripe])part.material.color.setHex(p.valid?0x58f3c7:0xff5a3d)
 };
 return o
}
export class Support{
 constructor(view){
  let {scene,match}=view;this.m=match;this.view=view;
  this.panels=[0,1,2].map(()=>ghostPanel(scene));
  this.base=halo(scene,1,.021,0x6dffcb);
  this.target=halo(scene,1,.051,0xff7045);
  this.target.material.depthTest=false;this.target.renderOrder=6;
  this.plate=put(scene,new T.CircleGeometry(1,48),color(0xff6739,.13));this.plate.rotation.x=-PI/2;
  this.lanes=[0,1].map(()=>{
   let o=new T.Group();scene.add(o);
   let g=new T.Shape();
   g.moveTo(-.38,0);g.lineTo(-.38,.7);g.lineTo(-1,.7);g.lineTo(0,1);g.lineTo(1,.7);g.lineTo(.38,.7);g.lineTo(.38,0);
   let part=put(o,new T.ShapeGeometry(g),color(0x66f6d5,.83));part.rotation.x=-PI/2;part.material.depthTest=false;part.renderOrder=7;
   return o
  });
  this.rig=liftRig(scene);
 }
 update(dt){
  let v=this.view,m=this.m,u=m.active,plan=v.planning;
  let preview=plan&&m.human?m.blueprint(plan.kind,plan.angle,plan.range):null;
  this.panels.forEach((o,i)=>{
   let p=preview?.panels[i];o.visible=!!p;if(p)o.place(p)
  });
  this.base.visible=!!preview;
  if(preview){
   this.base.position.set(u.x,u.y+.37,u.z);
   this.base.scale.setScalar(plan.kind==='wall'?plan.range:plan.kind==='intercept'?7.7:10);
   this.base.material.depthTest=false
  }
  let t=m.threat;
  this.target.visible=this.plate.visible=!!t?.live;
  if(t?.live){
   let {x,z}=t.impact;
   this.target.position.set(x,max(m.props.floor(x,z),m.land.water)+.34,z);
   this.plate.position.copy(this.target.position);
   let r=t.radius||8;
   this.target.scale.setScalar(r*(.985+.02*sin(v.time*7)));this.plate.scale.setScalar(r);
   this.target.material.opacity=.74+.2*cos(v.time*9)
  }
  this.lanes.forEach((o,i)=>{
   o.visible=m.responding;
   if(!o.visible)return;
   let path=i?t.right:t.left,a=path[0],b=path.at(-1);
   let length=Math.hypot(a.x-b.x,a.z-b.z);
   o.visible=path.length>=11&&!t.v.flipped;
   o.position.set(a.x,a.y+.5,a.z);o.rotation.y=-(t.angle+(i?1:-1)*PI/2);
   o.scale.z=1;
   o.children[0].position.z=-1.55;o.children[0].scale.y=max(.3,length-1.55)
  });
  let pulled=u.recovery?u:m.units.find(q=>q.recovery);
  this.rig.visible=!!pulled;
  if(pulled){
   this.rig.tick(pulled,v.time);
   if(random()<dt*26)this.dust(pulled.x,m.props.floor(pulled.x,pulled.z),pulled.z,.35)
  }
  for(let q of m.units)if(q.evade||q.onRubble&&Math.abs(q.speed)>1){
   if(random()<dt*27)this.dust(q.x,q.y,q.z,.3)
  }
 }
 dust(x,y,z,force=1){
  const fx=this.view.fx;
  for(let j=0;j<2+force*5;j++){
   let theta=random()*2*PI,s=(2+random()*4)*force;
   fx.add(x,y+.14,z,cos(theta)*s,random()*2.6*force,sin(theta)*s,j%2?0x9e8b78:0xc6b59a,
    (1+random()*2)*force,.65+random()*.9*force,-.18,2.3*force,.01,.68)
  }
 }
}
