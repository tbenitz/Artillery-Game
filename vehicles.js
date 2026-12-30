import * as T from './lib/three.js';

// Combat values are abstract game units. Last four columns define drivetrain,
// turret casting, barrel furniture and track length, independent of paint.
export const vehicles = [
 ['Sentinel','Medium',115,1,11,32,'Stable all-rounder with a long tracked chassis.', 'track','falcon','vent',2.12],
 ['Scout','Light',88,.72,14,40,'Compact twin bogies trade armor for range.', 'split','dart','needle',1.73],
 ['Titan','Heavy',155,1.6,8,22,'Thick armor and a low center of mass resist blasts.', 'track','bastion','drum',2.32],
 ['Skyhammer','High arc',104,1.07,9.8,30,'An elevated cradle on twin articulated bogies.', 'split','cradle','coil',2.1],
 ['Sidewinder','Wheeled',94,.81,13.7,38,'Long-legged six-wheel interceptor.', 'six','dart','rail',2.07],
 ['Mariner','Amphibious',110,1.1,10,32,'Twin flotation sponsons let it cross channels.', 'float','pilot','vent',2],
 ['Caldera','Siege',145,1.52,8.6,24,'Slab-sided crawler with a reinforced ring mount.', 'split','bastion','coil',2.29],
 ['Circuit','Hover',85,.70,14,38,'Four lift fans skim across water. Easily displaced.', 'fan','dart','coil',1.93],
 ['Widow','Interceptor',96,.87,13,37,'Eight wheels and a low, swept turret.', 'eight','falcon','needle',2.27],
 ['Bulwark','Defense',151,1.57,8.3,23,'Heavy outriggers brace an open launcher.', 'track','cradle','drum',2.31],
 ['Kestrel','Light',92,.79,13.2,39,'Fast, narrow tracks with a shielded observation deck.', 'track','pilot','rail',1.82],
 ['Undertow','Amphibious',123,1.29,9.4,28,'A water-capable carrier with a broad armored deck.', 'float','bastion','drum',2.27],
 ['Rivet','Engineer',131,1.33,9.2,29,'Front grader and twin-track modules on a rugged frame.', 'split','grader','vent',2.05],
 ['Turbine','Hover',104,.9,12.4,34,'A hover gunship with armored fan ducts.', 'fan','falcon','rail',2.22],
 ['Sunbird','High arc',92,.85,12.6,35,'An exposed high-angle mount on six wheels.', 'six','cradle','needle',1.92],
 ['Trident','Amphibious',98,.84,12,36,'A fast hydrofoil hull for crossing open water.', 'float','dart','coil',1.83],
 ['Goliath','Heavy',139,1.41,9,25,'An eight-wheel fortress with a vented launcher.', 'eight','bastion','vent',2.32],
 ['Lancer','Support',112,1,11.3,34,'Raised cab and surveying mast over eight wheels.', 'eight','pilot','coil',2.13],
 ['Quake','Engineer',134,1.39,9.1,27,'Continuous tracks carry a heavy digging blade.', 'track','grader','drum',2.19],
 ['Aurora','Hover',116,1.13,10.8,32,'A floating observation platform with a guarded launcher.', 'fan','pilot','vent',2.03]
].map(([name,role,hp,mass,speed,energy,description,drive,deck,gun,length]) =>
  ({name,role,hp,mass,speed,energy,description,drive,deck,gun,length,amphibious:drive==='float'||drive==='fan'}));

const {PI,sin,cos,abs,min,max}=Math, TAU=2*PI, V=T.Vector3;
function unpack(s){
 const bin=atob(s), arr=new DataView(Uint8Array.from(bin,ch=>ch.charCodeAt(0)).buffer);
 const n=arr.getUint16(0,true), v=[],f=[];
 for(let i=2;i<n*6+2;i+=6) v.push([0,2,4].map(k=>arr.getInt16(i+k,true)/10000));
 for(let i=n*6+2;i<arr.byteLength;i+=2)f.push(v[arr.getUint16(i,true)]);
 return f;
}

const ink=0x1c232a, soot=0x101419, tire=0x272a2e, iron=0x485158, silver=0x939d9e,
      white=0xe3e3d3, gold=0xffad28, red=0xf0290e, glass=0x082130, amber=0xff9137, led=0x8cf5ff;
const cache=new Map();
function rgb(hex){
 if(!cache.has(hex))cache.set(hex,new T.Color(hex));
 return cache.get(hex);
}
const axisX=new V(1,0,0),axisZ=new V(0,0,1);
// A batch is one rigid assembly. Its panels, lamps and machined fittings occupy
// a single draw call with hardness, weathering and emission per face.
class Batch {
 p=[]; n=[]; c=[]; uv=[]; metal=[];
 tri(c,a,b,d){
  const A=b[0]-a[0], B=b[1]-a[1], C=b[2]-a[2], X=d[0]-a[0],Y=d[1]-a[1],Z=d[2]-a[2];
  let x=B*Z-C*Y,y=C*X-A*Z,z=A*Y-B*X, len=Math.hypot(x,y,z);
  if(len<.0000001)return;
  x/=len;y/=len;z/=len;
  const col=rgb(c), l=c===led||c===amber||c===red;
  const k=c===ink||c===iron||c===silver||c===soot||c===tire||c===white||c===glass||c===gold||l;
  const m=c===silver?.70:c===iron?.51:c===tire?.02:c===glass?.55:.25;
  const vert=abs(y)>.62, side=abs(x)>.62;
  for(const r of [a,b,d]){
   this.p.push(r[0],r[1],r[2]);this.n.push(x,y,z);
   const ao=l?1:.92+.08*y;
   this.c.push(col.r*ao,col.g*ao,col.b*ao);
   this.metal.push(m,k?0:1,l?(c===led?2:1):0);
   this.uv.push((side?r[2]:r[0])*.57,(vert?r[2]:r[1])*.57);
  }
 }
 quad(c,a,b,d,e){this.tri(c,a,b,d);this.tri(c,a,d,e)}
 // Main armor surfaces are lofts between chamfered polygon rings, each
 // section given as [height, width, length, cut, longitudinal offset].
 armor(c,x,z,...sections){
  let prev;
  sections.forEach(([y,w,h,b=0,o=0],idx)=>{
   w*=.5; h*=.5; b=min(b,w*.93,h*.93);
   const p=(b?[[-w+b,-h],[w-b,-h],[w,-h+b],[w,h-b],[w-b,h],[-w+b,h],[-w,h-b],[-w,-h+b]]:
    [[-w,-h],[w,-h],[w,h],[-w,h]]).map(([i,j])=>[x+i,y,z+j+o]);
   for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length;
    if(prev)this.quad(c,prev[i],p[i],p[j],prev[j]);
    if(i>=1&&j){
     if(!idx)this.tri(c,p[0],p[i],p[j]);
     if(idx===sections.length-1)this.tri(c,p[0],p[j],p[i]);
    }
   }
   prev=p;
  });
 }
 box(c,x,y,z,w,h,d,b=0){this.armor(c,x,z,[y-h/2,w,d,b],[y+h/2,w,d,b])}
 rod(c,a,b,r,r2=r,n=10){
  const t=new V().subVectors(new V(...b),new V(...a)).normalize();
  const u=new V().crossVectors(t,abs(t.x)>.9?axisZ:axisX).normalize(),v=new V().crossVectors(t,u);
  let p,q;
  for(let i=0;i<=n;i++){
   const e=u.clone().multiplyScalar(cos(i*TAU/n)).addScaledVector(v,sin(i*TAU/n));
   const f=[a[0]+e.x*r,a[1]+e.y*r,a[2]+e.z*r],g=[b[0]+e.x*r2,b[1]+e.y*r2,b[2]+e.z*r2];
   if(i){this.tri(c,a,f,p);this.quad(c,p,f,g,q);this.tri(c,b,q,g)}
   p=f;q=g;
  }
 }
 disk(c,x,y,z,r,h,n=12){this.rod(c,[x,y-h*.5,z],[x,y+h*.5,z],r,r,n)}
 part(c,mesh,x,y,z,k=1,axis='z'){
  const points=mesh.map(([a,b,d])=>axis==='x'?[x+d*k,y+b*k,z-a*k]:axis==='y'?[x+a*k,y+d*k,z-b*k]:[x+a*k,y+b*k,z+d*k]);
  for(let i=0;i<points.length;i+=3)this.tri(c,points[i],points[i+1],points[i+2]);
 }
 bake(parent,mat,count){
  const g=new T.BufferGeometry();
  for(const [name,data,n] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.uv,2],['finish',this.metal,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,n));
  const obj=count?new T.InstancedMesh(g,mat,count):new T.Mesh(g,mat);
  if(count){obj.instanceMatrix.setUsage(T.DynamicDrawUsage);obj.frustumCulled=false}
  parent.add(obj); obj.castShadow=obj.receiveShadow=true;
  return obj;
 }
}

let steelMap;
function finishMap(){
 if(steelMap)return steelMap;
 let seed=89;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const n=256,d=new Uint8Array(n*n*4);
 for(let i=0;i<d.length;i+=4){d[i]=180+rand()*67;d[i+1]=rand()*255;d[i+2]=rand()*255;d[i+3]=255}
 for(let i=0;i<360;i++){
  const x=rand()*n,y=rand()*n,a=rand()*PI,l=rand()*16;
  for(let j=0;j<l;j++)d[4*((Math.floor(x+cos(a)*j)&255)+(Math.floor(y+sin(a)*j)&255)*n)]=i%2?98:255;
 }
 // No external texture reads. Green carries a low-frequency paint mask.
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)
  d[(x+y*n)*4+1]=128+58*sin(TAU*(x*2+y)/n)+38*sin(TAU*(x-4*y)/n)+26*cos(TAU*6*(x+y)/n);
 steelMap=new T.DataTexture(d,n,n);
 steelMap.wrapS=steelMap.wrapT=T.RepeatWrapping;
 steelMap.magFilter=T.LinearFilter;steelMap.minFilter=T.LinearMipmapLinearFilter;
 steelMap.generateMipmaps=true;steelMap.needsUpdate=true;
 return steelMap;
}
function finish(camo){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.22});
 const controls={damage:{value:0},power:{value:1},repair:{value:0},camo:{value:camo?1:0},atlas:{value:finishMap()}};
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,controls);
  shader.vertexShader='attribute vec3 finish; varying vec3 vFinish; varying vec2 vMetalUV; varying float vWear;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vFinish=finish; vMetalUV=uv; vWear=clamp(.86-position.y*.47,0.,1.);');
  shader.fragmentShader='varying vec3 vFinish; varying vec2 vMetalUV; varying float vWear; uniform float damage, power, repair, camo; uniform sampler2D atlas;\n'+shader.fragmentShader
  .replace('#include <color_fragment>',`#include <color_fragment>
   vec3 grime = texture2D(atlas,vMetalUV).rgb;
   vec3 lamp = diffuseColor.rgb * vFinish.z;
   vec2 detailUV = vMetalUV + vec2(.23,-.04);
   vec3 broad = texture2D(atlas,detailUV*.43).rgb;
   float dirt = (.42*broad.g + .58*grime.g)*vWear;
   float stripes = mix(1., .5 + .34*step(.36,grime.g) + .3*step(.71,grime.g), camo*vFinish.y);
   diffuseColor.rgb *= (.26 + .88*grime.r) * stripes * (1. - .32*dirt*dirt) * (1. - damage*(.45 + .50*step(grime.g,.31)));
   diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.39,.40,.38),step(grime.r,.58)*(.32+damage*.63));
   diffuseColor.rgb += vec3(.053,.037,.025)*dirt*dirt*(1.-step(.5,vFinish.z));`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(.71 - vFinish.x*.64 + .12*grime.b + damage*.22,.2,.97);')
  .replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.x;')
  .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance += lamp*power + repair*vec3(.04,.52,.27)*grime.g;
   #if NUM_HEMI_LIGHTS > 0
    vec3 Vmetal = normalize(vViewPosition);
    vec3 refl = reflect(-Vmetal,normal);
    float kSky = dot(refl,hemisphereLights[0].direction);
    vec3 metallicLight = mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,smoothstep(-.43,.46,kSky));
    float sheen = 1.-abs(dot(normal,Vmetal));
    totalEmissiveRadiance += metallicLight*grime.r*(.004 + .075*vFinish.x*vFinish.x + .031*sheen*sheen*sheen)*(1.-damage*.86);
   #endif`);
 };
 return {mat,controls};
}

const sides=[-1,1];
function runningGear(root,hull,mat,spec,paint,team){
 const {drive,length:L}=spec, fan=drive==='fan',float=drive==='float',split=drive==='split',wheeled=drive==='six'||drive==='eight';
 const animations=[], o=new T.Object3D();
 function mount(obj,i,x,y,z,pitch,yaw=0){
  o.position.set(x,y,z);o.rotation.set(pitch,yaw,0,'YXZ');o.updateMatrix();obj.setMatrixAt(i,o.matrix);
 }
 const x=fan?1.32:1.35;
 if(fan){
  const impeller=new Batch();
  impeller.disk(iron,0,0,0,.66,.05,20);
  impeller.disk(ink,0,.035,0,.58,.04,20);
  for(let i=0;i<8;i++){
   let a=i*PI/4;
   impeller.rod(silver,[.2*cos(a),.09,.2*sin(a)],[.52*cos(a+.3),.09,.52*sin(a+.3)],.084,.03,5);
  }
  impeller.disk(team,0,.12,0,.21,.15);impeller.disk(led,0,.2,0,.12,.02);
  const mesh=impeller.bake(root,mat,4);
  for(const s of sides)for(const t of sides){
   const z=t*(L-.48);
   hull.disk(ink,s*x,.66,z,.77,.46,18);
   hull.disk(led,s*x,.47,z,.79,.087,18);
   hull.disk(paint,s*x,.78,z,.82,.25,18);
   hull.disk(team,s*x,.86,z,.84,.05,18);
   hull.disk(soot,s*x,.91,z,.72,.06,18);
  }
  return (d,spd,time)=>{let i=0;for(const s of sides)for(const t of sides)mount(mesh,i++,s*x,.91,t*(L-.48),0,s*(time*12+d));mesh.instanceMatrix.needsUpdate=true};
 }
 const count=drive==='six'?3:drive==='eight'?4:split?6:7;
 const r=wheeled?.625:split?min(.351,(L-.5)/4):min(.383,L/6), y=wheeled?r:r+.111;
 const wheel=new Batch(), at=(c,a,b,start,end=start,n=16)=>wheel.rod(c,[a,0,0],[b,0,0],start,end,n);
 at(soot,-.29,.255,r);
 at(tire,.25,.33,r,r*.88);
 at(iron,.33,.352,.82*r);
 at(soot,.352,.36,.71*r);
 at(paint,.36,.39,.61*r);
 at(ink,.39,.425,.39*r);
 at(team,.425,.46,.265*r);
 at(silver,.46,.472,.15*r,.15*r,6);
 if(wheeled){
  wheel.part(silver,rotor,.416,0,0,1.36,'x');
  for(let j=0;j<8;j++){
   const a=j*PI/4;
   wheel.rod(iron,[.461,.25*cos(a),.25*sin(a)],[.49,.25*cos(a),.25*sin(a)],.026,.024,6);
  }
  for(let i=0;i<22;i++){
   const a=i*TAU/22,b=a+.146;
   wheel.rod(tire,[-.23,r*cos(a),r*sin(a)],[.23,r*cos(b),r*sin(b)],.065,.065,4);
  }
 }else for(let i=0;i<5;i++){
  const a=i*TAU/5;wheel.box(silver,.40,r*cos(a)*.5,r*sin(a)*.5,.03,.05,.05);
 }
 const wheelMesh=wheel.bake(root,mat,count*2);
 const positions=[];
 for(const s of sides)for(let j=0;j<count;j++){
  const t=j/(count-1)*2-1, end=abs(t)>.98;
  const z=split?(j%3/2*(L-.48)+.43)*(j<3?-1:1):t*(wheeled?L-.12:L);
  const y0=y+(wheeled?0:end||split&&j%3===0?.016:0);
  positions.push([x*s,y0,z,s]);
  hull.rod(iron,[.72*s,.83,z+.22],[1.24*s,y0,z],.102,.091,6);
  if(wheeled){
   hull.box(ink,x*s,1.29,z,.79,.095,1.19,.12);
   hull.armor(j===0?team:paint,x*s,z,[1.32,.83,1.28,.17],[1.49,.81,1.04,.11]);
  }
 }
 animations.push((d,spd,time,turn,steer)=>{
  for(let i=0;i<positions.length;i++){
   const [X,Y,Z,s]=positions[i];
   const spin=d+turn*X,steering=wheeled?steer*(Z<-.66*L?1:Z>.66*L?-.27:0):0;
   mount(wheelMesh,i,X,Y+.026*min(1,abs(spd)*.3)*sin(spin*3+Z),Z,-spin/r*s,steering+(s===1?0:PI));
  }
  wheelMesh.instanceMatrix.needsUpdate=true;
 });
 if(!wheeled){
  const sections=split?[[-L,-.45],[.45,L]]:[[-L,L]];
  const radius=y-.067,bits=[];
  for(const s of sides)for(const [a,b] of sections){
   const line=b-a,curve=PI*radius,circ=2*(line+curve),n=Math.round(circ/.225);
   bits.push({a,b,line,curve,circ,n,s});
   hull.box(soot,x*s,y+.25,(a+b)/2,.58,.62,line+.27,.12);
   hull.box(ink,x*s,y+radius+.094,(a+b)/2,.85,.116,line+.76,.19);
   const panels=split?2:5, span=(line+.68)/panels;
   for(let j=0;j<panels;j++){
    const z=a-.34+span*(j+.5), color=j===0||j===panels-2?team:paint;
    hull.armor(color,x*s,z,[.782,.702,span*.83,.09],[.865,.89,span*.97,.09],[1.24,.89,span*.97,.09],[1.36,.73,span*.85,.12]);
    hull.box(ink,s*1.797,1.145,z,.025,.075,span*.47);
    hull.box(j===0?gold:silver,s*1.813,1.145,z,.012,.029,span*.39);
    for(const t of sides)hull.box(silver,s*1.799,.936,z+t*span*.25,.026,.046,.046);
   }
  }
  const link=new Batch();
  link.box(iron,0,0,0,.66,.084,.211);
  link.box(tire,0,-.046,0,.54,.066,.174);
  link.box(ink,0,-.069,0,.58,.027,.054);
  for(const s of sides)link.box(silver,.322*s,.005,0,.052,.061,.072);
  const track=link.bake(root,mat,bits.reduce((n,b)=>n+b.n,0));
  animations.push((d,spd,time,turn)=>{
   let i=0;
   for(const {a,b,line,curve,circ,n,s} of bits)for(let j=0;j<n;j++){
    const u=((j/n*circ+d+turn*s*x)%circ+circ)%circ;
    let Y,Z,A;
    if(u<line){A=0;Y=-radius;Z=a+u}
    else if(u<line+curve){A=(u-line)/radius;Y=-radius*cos(A);Z=b+radius*sin(A)}
    else if(u<2*line+curve){A=PI;Y=radius;Z=b-(u-line-curve)}
    else{A=PI+(u-2*line-curve)/radius;Y=-radius*cos(A);Z=a+radius*sin(A)}
    mount(track,i++,x*s,y+Y,Z,-A);
   }
   track.instanceMatrix.needsUpdate=true;
  });
 }
 return (d,s,t,turn,steer)=>{for(const f of animations)f(d,s,t,turn,steer)};
}

function buildHull(h,team,paint,spec){
 const {length:L,drive,deck}=spec;
 const floating=drive==='float',wing=drive==='fan',wheels=drive==='six'||drive==='eight',D=L+.55;
 const w=deck==='dart'?2.05:deck==='bastion'?2.71:2.37;
 h.armor(ink,0,0,[.35,1.73,2*D-.96,.23],[.74,2.19,2*D-.44,.31],[1.21,2.27,D*2-.11,.32]);
 h.armor(paint,0,0,[.78,w-.2,2*D-.32,.22],[1.12,w+.16,2*D,.31],[1.52,w,2*D-.75,.37,.12]);
 h.armor(iron,0,0,[1.52,w-.06,2*D-.8,.33,.14],[1.56,w-.17,2*D-.89,.32,.15]);
 h.disk(ink,0,1.575,0,1.035,.082,24);
 h.disk(silver,0,1.64,0,.958,.065,24);
 h.disk(soot,0,1.69,0,.92,.06,24);
 if(wing)for(const s of sides){
  h.box(iron,s*1.39,.997,.035,.531,.265,1.489,.101);
  for(const k of sides){
   h.rod(ink,[s*1.058,.81,k*.724],[s*1.423,.63,k*(L-.517)],.113,.093,8);
  }
 }
 for(const s of sides){
  if(floating){
   h.armor(paint,s*1.53,.11,[.73,.54,D*2-.14,.21],[1.11,.97,D*2,.25],[1.45,.89,D*2-.41,.28]);
   h.box(team,s*1.53,1.46,.11,.68,.08,D*2-.59,.28);
   for(const t of [-1.3,0,1.3])h.box(ink,s*1.55,1.503,t,.7,.035,.155);
   h.rod(ink,[s*1.42,.97,D-.16],[s*1.42,.97,D+.15],.246,.22,12);
   h.rod(silver,[s*1.42,.97,D+.15],[s*1.42,.97,D+.2],.16,.195,12);
  }
  // Guarded headlights, stepped prow plates and racing stripes.
  const x=s*(wing?.76:1.15);
  h.armor(team,x,-D+.37,[1.15,.74,.74,.15],[1.37,.66,.64,.126,.04],[1.51,.55,.46,.09,.12]);
  h.box(ink,x,1.235,-D+.013,.51,.185,.135,.052);
  h.box(led,x,1.246,-D-.064,.33,.081,.025);
  h.box(amber,x+s*.236,1.246,-D-.063,.058,.086,.039);
  h.rod(ink,[s*.57,.72,-D+.099],[s*.57,.89,-D-.08],.074,.072,6);
  h.box(gold,s*.57,.812,-D-.087,.135,.158,.062);
  h.armor(team,s*.382,0,[1.12,.273,D*2+.017,0],[1.539,.26,D*2-.74,0,.12]);
  h.box(team,s*.86,1.568,-D+1.019,.193,.036,1.04,.035);
  h.box(white,s*.86,1.588,-D+.7,.18,.012,.087);
  const rx=s*(wheels?1.07:1.268);
  h.armor(iron,rx,D-.63,[1.11,.75,1.08,.13],[1.449,.76,1.14,.154],[1.568,.6,.85,.077]);
  h.box(ink,rx,1.575,D-.63,.41,.028,.79,.045);
  for(let j=0;j<6;j++)h.box(silver,rx,1.605,D-.928+j*.116,.348,.035,.048);
  h.box(ink,rx,1.184,D-.055,.548,.268,.156,.041);
  h.box(red,rx,1.217,D+.026,.43,.071,.026);
  h.box(amber,rx,1.122,D+.026,.22,.047,.026);
  // Canted exhaust stacks with colored retaining rings.
  for(let j=0;j<2;j++){
   const X=s*(.62+j*.255);
   h.rod(ink,[X,.82,D-.282],[X,1.02,D+.181],.149,.132);
   h.rod(silver,[X,.964,D+.051],[X,1.026,D+.193],.144,.147);
   h.rod(soot,[X,1.026,D+.193],[X,1.031,D+.204],.114,.116);
  }
  const X=s*.428;
  h.box(soot,X,1.56,D-.662,.755,.062,.412,.057);
  h.part(iron,vent,X,1.6,D-.662,1,'y');
  h.rod(iron,[X,1.35,D-.196],[X,1.35,D+.035],.093,.086);
 }
 // Winch, tow rail, center optic and engine access hatch.
 h.box(ink,0,.734,D-.114,1.066,.26,.272,.077);
 h.box(iron,0,.757,D+.043,.867,.122,.072);
 h.box(ink,0,1.191,D-.023,.962,.26,.147,.046);
 h.part(iron,vent,0,1.22,D+.068,.67);
 h.box(ink,0,1.57,-D+.944,.878,.122,.51,.085);
 h.box(paint,0,1.646,-D+.938,.8,.082,.403,.074);
 h.box(glass,0,1.611,-D+ .695,.491,.096,.056);
 h.box(led,0,1.627,-D+.662,.365,.027,.017);
 if(deck==='grader'){
  for(const s of sides)h.rod(iron,[s*.74,.55,-D+.6],[s*1.35,.585,-D-.187],.137);
  h.armor(iron,0,-D-.28,[.117,3.89,.264,.097],[.695,3.73,.335,.131,.149],[1.002,3.66,.284,.119,.051]);
  h.box(gold,0,.154,-D-.324,3.86,.149,.259,.067);
  for(let j=-4;j<=4;j++)h.rod(silver,[j*.398,.224,-D-.346],[j*.398,.951,-D-.359],.043,.043,4);
 }
}

function serial(t,x,y,z,num,k=1){
 // Raised stencils on the aft armor, visible from the driving camera.
 const segments=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg'];
 for(const d of String(num).padStart(2,'0')){
  for(const b of segments[+d]){
   const p={a:[0,1],b:[1,.5],c:[1,-.5],d:[0,-1],e:[-1,-.5],f:[-1,.5],g:[0,0]}[b];
   t.box(white,x+p[0]*k*.054,y+p[1]*k*.096,z,(p[0]?.024:.103)*k,(p[0]?.086:.024)*k,.012);
  }
  x+=.186*k;
 }
}

function buildTurret(t,team,paint,spec,index){
 const {deck}=spec;
 const bastion=deck==='bastion',dart=deck==='dart',pilot=deck==='pilot',cradle=deck==='cradle',grader=deck==='grader';
 const width=bastion?2.78:dart?1.86:cradle?2.18:2.37;
 const roof=bastion?.785:dart?.391:pilot?.661:cradle?.36:.551;
 const rear=bastion?1.575:dart?.983:cradle?1.149:1.33;
 t.disk(iron,0,-.235,0,.9,.103,24);
 t.disk(ink,0,-.182,0,.85,.081,24);
 t.armor(ink,0,rear/2-.051,[-.21,width*.78,rear+.19,.271],[.15,width*.862,rear+.24,.236]);
 t.armor(paint,0,rear/2,[.068,width*.884,rear+.18,.163],[roof-.139,width*.869,rear+.15,.177],[roof,width*.689,rear-.142,.12]);
 t.rod(iron,[-width*.421,.057,0],[width*.421,.057,0],.313,.313,14);
 // Team identification plate with welded ends, rear cooling, and cable guards.
 const bz=rear+.13;
 t.box(team,0,.094,bz,width*.656,.442,.183,.081);
 t.box(ink,0,.099,bz+.097,width*.515,.315,.035,.011);
 serial(t,-.091,.102,bz+.122,index+1);
 for(const s of sides){
  for(let j=0;j<3;j++)t.box(s===1?gold:silver,s*(.293+j*.081),.098,bz+.119,.042,.175,.022);
  const X=s*width*.377,H=roof;
  if(cradle){
   t.armor(team,X,0,[-.22,.684,1.706,.128],[.219,.593,1.464,.153],[.82,.35,.827,.113,.116]);
   t.rod(iron,[s*.83,.55,.314],[s*.83,.116,-1.112],.113,.087,10);
   t.rod(silver,[s*.83,.289,-.556],[s*.83,.113,-1.149],.076,.075,8);
   t.box(gold,X,.834,.114,.296,.051,.412,.071);
  }else if(dart){
   t.armor(team,X,-.242,[-.158,.606,2.2,.168],[.093,.573,2.452,.209],[H,.446,1.266,.148,.42]);
   t.rod(silver,[X,H+.027,.399],[X,.146,-1.296],.036,.028,6);
  }else{
   const l=bastion?2.57:pilot?1.836:2.248;
   t.armor(team,X,-.086,[-.192,.754,l-.319,.22],[.031,.827,l,.267],[H*.665,.739,l-.291,.175,.101],[H,.533,l-.836,.155,.258]);
   t.armor(paint,X,.213,[H*.71,.668,l-.862,.135],[H+.026,.506,l-1.184,.107,.114]);
   t.box(ink,X,H+.05,.39,.323,.061,.414,.053);
   t.box(silver,X,H+.081,.4,.274,.021,.271,.033);
   t.box(white,X,H+.039,-.148,.411,.026,.111);
   if(bastion){
    for(let j=0;j<3;j++)
     t.armor(paint,s*1.439,-.746+j*.752,[-.138,.31,.64,.088],[.118,.424,.722,.112],[.583,.284,.595,.082,.046]);
   }
   if(grader){
    for(let j=0;j<3;j++){
     const x=s*(.721+.224*j);
     t.rod(ink,[x,.552,.877],[x,.882,.784],.097,.094);
     t.rod(gold,[x,.771,.816],[x,.856,.789],.11,.11);
    }
   }
  }
  // Sensor pips and rotary bearing.
  const by=cradle?.078:dart?.044:.079;
  const bx=abs(X)+(cradle?.333:dart?.273:bastion?.637:.387);
  t.rod(ink,[s*(bx-.074),by,-.178],[s*(bx+.049),by,-.178],.251,.251);
  t.rod(silver,[s*(bx+.049),by,-.178],[s*(bx+.068),by,-.178],.185,.185);
  t.rod(iron,[s*(bx+.068),by,-.178],[s*(bx+.097),by,-.178],.147,.143,6);
  t.rod(team,[s*(bx+.097),by,-.178],[s*(bx+.111),by,-.178],.086,.086,6);
  // Rear rack with a tubular handrail.
  const X2=s*(width*.434);
  t.box(ink,X2,.039,rear-.221,.363,.42,.691,.072);
  t.box(paint,X2,.243,rear-.218,.394,.075,.712,.069);
  for(const j of [-1,1])t.rod(silver,[X2,.264,rear-.213+j*.211],[X2,.401,rear-.213+j*.167],.028,.028,5);
  t.rod(silver,[X2,.402,rear-.38],[X2,.402,rear-.046],.028,.028,5);
 }
 // Offset commander's hatch and armored periscope.
 const hx=pilot?0:-.226, hz=rear*.513;
 t.disk(ink,hx,roof+.024,hz,.402,.064,16);
 t.disk(iron,hx,roof+.069,hz,.366,.067,16);
 t.disk(team,hx,roof+.116,hz,.29,.045,16);
 t.rod(ink,[hx-.141,roof+.183,hz],[hx+.141,roof+.183,hz],.038,.038,6);
 t.box(ink,hx,roof+.139,hz-.299,.416,.184,.141,.038);
 t.box(glass,hx,roof+.14,hz-.373,.372,.112,.042);
 t.box(led,hx,roof+.168,hz-.397,.269,.033,.011);
 if(pilot){
  t.armor(team,0,hz,[roof+.127,1.072,.91,.241],[roof+.286,.872,.768,.139],[roof+.554,.731,.584,.108]);
  t.box(glass,0,roof+.384,hz-.359,.631,.177,.119,.048);
  t.box(led,0,roof+.424,hz-.421,.482,.039,.024);
  t.box(iron,0,roof+.59,hz,.827,.088,.686,.141);
 }else if(!cradle){
  t.box(ink,.46,roof+.116,hz,.361,.253,.619,.044);
  t.box(team,.46,roof+.276,hz,.372,.091,.664,.084);
  t.box(led,.46,roof+.154,hz-.315,.244,.076,.022);
 }
 const ax=-width*.356;
 t.disk(ink,ax,roof+.078,rear-.291,.086,.315);
 t.rod(iron,[ax,roof+.093,rear-.289],[ax-.064,roof+1.017,rear-.096],.025,.013,5);
 t.rod(amber,[ax-.064,roof+1.017,rear-.096],[ax-.07,roof+1.09,rear-.08],.021,.021,5);
 if(bastion||grader){
  t.disk(iron,-ax,roof+.04,rear-.3,.089,.321);
  t.rod(ink,[-ax,roof+.06,rear-.3],[-ax+.071,roof+.85,rear-.077],.024,.015,6);
 }
}

function buildLauncher(g,team,paint,spec){
 const {gun}=spec;
 const tube=(c,a,b,r,r2=r,n=14)=>g.rod(c,[0,0,-a],[0,0,-b],r,r2,n);
 const big=gun==='drum', slim=gun==='needle';
 const scale=big?1.27:slim?.76:1;
 tube(ink,-.114,.806,.336,.305);
 tube(paint,.36,1.011,.331,.27,10);
 tube(team,.848,1.042,.309,.301,10);
 tube(iron,1.04,3.183,.218*scale,.141*scale);
 tube(silver,1.127,1.628,.201*scale,.191*scale);
 for(const s of sides){
  g.rod(ink,[s*.227,.056,-.052],[s*.227,.056,-1.462],.117,.081,8);
  g.rod(silver,[s*.227,.056,-1.462],[s*.172,.032,-1.81],.069,.061,8);
 }
 if(gun==='rail'){
  for(const s of sides){
   g.box(team,s*.206,.01,-2.415,.156,.271,2.125,.063);
   g.box(led,s*.288,.041,-2.383,.016,.046,1.75);
  }
 }else if(gun==='coil'){
  for(let j=0;j<7;j++){
   const start=1.54+j*.2;
   tube(j%2?iron:team,start,start+.152,.321,.311);
   tube(led,start+.156,start+.198,.241,.238);
  }
 }else if(big){
  tube(paint,1.524,2.786,.33,.307);
  for(let j=0;j<4;j++)tube(j===3?gold:ink,1.576+j*.354,1.654+j*.354,.347,.347);
 }else{
  tube(ink,1.652,1.874,.223*scale,.236*scale);
  tube(team,1.797,2.511,.221*scale,.197*scale);
  tube(white,2.27,2.354,.214*scale,.209*scale);
  tube(gold,2.824,2.927,.182*scale,.178*scale);
 }
 const k=scale,d=3.7-.355*k;
 tube(ink,2.984-.06*k,3.67,.161*k,.145*k);
 tube(team,d-.392*k,d-.199*k,.208*k,.216*k,12);
 g.part(silver,cage,0,0,-d,k);
 tube(soot,3.655,3.701,.149*k,.151*k,12);
}

function outriggers(root,mat,team,spec){
 const b=new Batch();
 const X=spec.drive==='fan'?1.82:1.58,Z=spec.length*.66;
 for(const s of sides)for(const dir of sides){
  const x=s*X,z=dir*Z;
  b.rod(iron,[x,1.022,z],[x+s*.342,.318,z],.094,.112,8);
  b.rod(silver,[x+s*.157,.706,z],[x+s*.333,.334,z],.122,.122,8);
  b.box(ink,x+s*.333,.24,z,.411,.239,.47,.1);
  b.box(team,x+s*.333,.336,z,.412,.105,.46,.1);
  b.box(iron,x+s*.333,.08,z,.511,.125,.552,.109);
 }
 const obj=b.bake(root,mat);
 return deploy=>{
  obj.visible=deploy>.02;
  obj.scale.x=.71+.29*deploy;
  obj.scale.y=.45+.55*deploy;
  obj.position.y=.852*(1-deploy);
 };
}

function exhaust(root,spec){
 const n=20, p=new T.BufferAttribute(new Float32Array(n*3),3), alpha=new T.BufferAttribute(new Float32Array(n),1);
 const g=new T.BufferGeometry().setAttribute('position',p).setAttribute('opacity',alpha);
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
  attribute float opacity;
  varying float a;
  void main(){a=opacity;vec4 v=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*v;gl_PointSize=clamp((15.+a*58.)/-v.z*6.,2.,82.);}`,
  fragmentShader:`varying float a;
  void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.092,.104,.127),a*(1.-smoothstep(.08,.50,d)));}`});
 const obj=new T.Points(g,m);
 obj.frustumCulled=false;root.add(obj);
 return (speed,health,time)=>{
  const damage=max(0,.68-health);
  obj.visible=damage>0||abs(speed)>1;
  if(!obj.visible)return;
  for(let i=0;i<n;i++){
   const t=(time*(damage?.54:.98)+i*.431)%1;
   const damaged=damage>0&&i<12;
   p.setXYZ(i,(i%2?-.74:.74)+sin(i+time*2)*t*.34,(damaged?1.853:1.047)+t*(damaged?2.64:.782),
    spec.length+(damaged?-.366:.764)+t*(.51+speed*.116));
   alpha.setX(i,(1-t)*(damaged?damage*.83:.117*min(1,abs(speed)*.3)));
  }
  p.needsUpdate=alpha.needsUpdate=true;
 };
}

// Distant units keep their rotating and elevating silhouette, but drop
// rivets, individual links and the other small parts that become subpixel.
function distant(spec,team,paint,mat){
 const root=new T.Group(),h=new Batch(),g=new Batch();
 const L=spec.length,wheeled=spec.drive==='six'||spec.drive==='eight';
 h.armor(paint,0,0,[.31,2.24,2*L+.32,.31],[1.09,2.72,2*L+1,.41],[1.56,2.4,2*L+.28,.38]);
 for(const s of sides){
  if(wheeled)for(let i=-1;i<=1;i++)h.rod(ink,[s,.635,L*i],[s*1.68,.635,L*i],.583,.583,7);
  else h.armor(ink,1.32*s,0,[.05,.629,2*L,.18],[.47,.818,2*L+.81,.214],[1.15,.838,2*L+.76,.21]);
  h.box(team,1.32*s,1.218,0,.83,.274,L*2+.532,.181);
  h.box(silver,s*.817,1.346,L+.398,.52,.297,.341);
 }
 h.disk(ink,0,1.586,0,1.009,.33,12);
 h.bake(root,mat);
 const turret=new Batch();
 turret.armor(team,0,.117,[-.232,2.226,2.184,.31],[.007,2.633,2.521,.451],[.56,1.816,1.755,.398,.203]);
 turret.disk(paint,0,.678,.362,.527,.27,10);
 turret.box(ink,0,.156,1.319,1.024,.316,.278);
 const top=turret.bake(root,mat);
 top.position.y=1.95;
 g.rod(iron,[0,0,0],[0,0,-3.7],.295,.175,7);
 g.rod(team,[0,0,-3.11],[0,0,-3.7],.25,.244,7);
 return {root,top,barrel:g.bake(top,mat)};
}

export function makeVehicle(index=0,color=0xff772e,paint=0x748081,camo=false,heightAt){
 const spec=vehicles[index]||vehicles[0],team=color;
 paint=paint??0x748081;
 const {mat,controls}=finish(camo);
 const root=new T.Group(),lod=new T.LOD(),near=new T.Group(),chassis=new T.Group();
 root.name=spec.name;root.rotation.order='YXZ';root.add(lod);near.add(chassis);
 const hull=new Batch(),turret=new Batch(),gun=new Batch();
 const occlusion=underbody(root,spec,heightAt);
 const drive=runningGear(near,hull,mat,spec,paint,team);
 buildHull(hull,team,paint,spec);
 buildTurret(turret,team,paint,spec,index);
 buildLauncher(gun,team,paint,spec);
 fittings(turret,hull,team,paint,spec);
 const pads=outriggers(chassis,mat,team,spec);
 const smoke=exhaust(chassis,spec);
 const top=new T.Group();chassis.add(top);
 const scan=equipment(hull,turret,mat,top,index,team,paint,spec);
 hull.bake(chassis,mat);turret.bake(top,mat);
 const slide=new T.Group();top.add(slide);
 const barrel=gun.bake(slide,mat);
 const panel=new Batch();
 const cover=spec.length-.431;
 panel.box(paint,0,0,-.279,1.586,.086,.532,.077);
 panel.box(team,0,.042,-.279,.283,.056,.528,.019);
 for(const s of sides)panel.box(silver,s*.499,.07,-.221,.202,.034,.047);
 const door=panel.bake(chassis,mat);
 door.position.set(0,1.61,cover);
 const sideskirts=[];
 for(const s of sides){
  const fairing=new Batch(), x=spec.drive==='float'?1.969:spec.drive==='fan'?1.586:1.766;
  fairing.armor(team,0,0,[-.178,.133,1.322,.057],[.084,.156,1.572,.067],[.152,.111,1.384,.048]);
  fairing.box(ink,s*.077,-.047,0,.023,.14,.829);
  for(let i=-2;i<=2;i++)fairing.box(silver,s*.094,-.047,.154*i,.021,.078,.041);
  const skirt=fairing.bake(chassis,mat);skirt.position.set(s*x,1.104,.069);
  if(spec.drive==='six'||spec.drive==='eight'){
   skirt.scale.set(.92,.68,.54);
   skirt.position.set(s*1.748,1.39,spec.drive==='six'?0:(spec.length-.12)/3);
  }
  sideskirts.push(skirt);
 }
 const far=distant(spec,team,paint,mat);
 lod.addLevel(near,0);lod.addLevel(far.root,52,.12);far.root.visible=false;
 const aim=new V(),euler=new T.Euler(0,0,0,'ZXY');
 let prev=Infinity,lean=0,deployAmount=0,lastYaw=0,turn=0,steer=0;
 function update(state={},dt=.016){
  const {turret=0,elevation=.28,speed=0,travel=0,health=1,parts=[],lights=true,time=0}=state;
  const repair=min(1,max(0,state.repair||0)),recoil=min(1,max(0,state.recoil||0)),deploy=min(1,max(0,state.deploy||0));
  const pitch=state.pitch??root.rotation.x,roll=state.roll??root.rotation.z;
  const healthK=max(0,min(1,health));
  const damaged=1-healthK;
  controls.damage.value=damaged;
  controls.repair.value=repair*(.72+.28*sin(time*15));
  controls.power.value=healthK<=0?0:lights?1:.08;
  // Stabilized turret. Inverse bank and grade convert the world-level aim
  // into the local mount frame, so elevation stays true on a hillside.
  euler.set(-pitch,0,-roll,'ZXY');
  aim.set(sin(turret)*cos(elevation),sin(elevation),-cos(turret)*cos(elevation)).applyEuler(euler);
  far.top.rotation.y=top.rotation.y=Math.atan2(-aim.x,-aim.z);
  far.barrel.rotation.x=slide.rotation.x=Math.asin(T.MathUtils.clamp(aim.y,-1,1));
  top.position.y=far.top.position.y=1.95;
  barrel.position.z=.428*recoil;
  // Pitch the chassis around its upper bearing, keeping the pivot over
  // the simulated center. Keep the road wheels close to the ground.
  lod.position.set(0,1.95,0).applyEuler(euler);
  lod.position.y=abs(roll)>1.6?-2.73:lod.position.y-1.95;
  deployAmount+=(deploy-deployAmount)*min(1,dt*8);
  occlusion(near.visible,time,pitch,roll);
  if(!near.visible){prev=Infinity;return}
  const bounce=spec.drive==='fan'?.068*sin(time*2.64):.026*min(1,abs(speed)*.28)*sin(travel*3);
  chassis.position.y=bounce-.042*recoil;
  lean+=(speed-lean)*min(1,dt*4);
  chassis.rotation.x=.004*(speed-lean)+.021*recoil;
  door.rotation.x=repair*1.2+deployAmount*.17+((parts[4]??100)<45?.31:0);
  sideskirts.forEach((o,i)=>{
   const wear=1-min(healthK,(parts[i+2]??100)/100);
   o.visible=wear<.81;
   o.rotation.x=wear>.25?(wear-.25)*.48:0;
   o.rotation.z=wear>.49?(i?1:-1)*(wear-.49)*1.28:0;
  });
  if(scan)scan(time,healthK);
  pads(deployAmount);
  smoke(speed,healthK,time);
  // Counter-rotate the two track loops on a pivot, and steer the outer
  // axles of wheeled chassis. Ignore discontinuities when spawning a new unit.
  const yaw=root.rotation.y,delta=yaw-lastYaw;
  const change=abs(delta)<.32?delta:0;
  lastYaw=yaw;turn+=change;
  const prior=steer;
  steer+=(T.MathUtils.clamp(change/max(.004,dt)*.18,-.31,.31)-steer)*min(1,dt*13);
  if(spec.drive==='fan'||abs(prev-travel)>.0003||abs(change)>.0001||abs(steer-prior)>.0001){
   drive(travel,speed,time,turn,steer);prev=travel;
  }
 }
 update();
 return {root,update,dispose(){
  root.removeFromParent();
  root.traverse(o=>{
   o.geometry?.dispose();
   if(o.isInstancedMesh)o.dispose();
   if(o.material&&o.material!==mat)o.material.dispose();
  });
  mat.dispose();
 }};
}

// Raised unit mark, matched to the title emblem. Face axes can be tilted
// independently to follow the sloping castings.
function crest(b,c,origin,right,up){
 const point=(x,y)=>origin.map((v,i)=>v+right[i]*(x-32)/64+up[i]*(32-y)/64);
 const p=[[32,2],[1,56],[14,56],[32,24],[42,42],[26,42],[19,56],[63,56]].map(([x,y])=>point(x,y));
 for(const [a,d,e] of [[0,1,2],[0,2,3],[0,3,4],[4,5,6],[4,6,7],[0,4,7]])b.tri(c,p[a],p[d],p[e]);
}

function fittings(t,h,team,paint,spec){
 const {deck,length:L}=spec, D=L+.55;
 const bastion=deck==='bastion',dart=deck==='dart',pilot=deck==='pilot',cradle=deck==='cradle';
 const W=bastion?2.78:dart?1.86:cradle?2.18:2.37;
 const H=bastion?.785:dart?.391:pilot?.661:cradle?.36:.551;
 const rear=bastion?1.575:dart?.983:cradle?1.149:1.33;
 for(const s of sides){
  // Flexible run to the servo housing.
  const X=s*W*.377;
  const far=cradle?.334:dart?.284:bastion?.642:.407;
  const x1=X+s*far;
  t.rod(iron,[x1,.118,.102],[x1+s*.016,.137,.389],.044,.044,6);
  t.rod(ink,[x1,.119,.381],[x1-s*.075,.151,.627],.042,.048,6);
  t.rod(silver,[x1,.123,.232],[x1,.131,.295],.051,.051,6);
  t.box(iron,x1-s*.034,.178,.678,.16,.313,.508,.045);
  t.box(ink,x1+s*.052,.185,.678,.02,.252,.362);
  crest(t,white,[x1+s*.065,.197,.679],[0,0,-s*.265],[0,.239,0]);
  // Chamfered sensor cheeks, seam, and rim fasteners.
  const nose=dart?-1.427:cradle?-.795:bastion?-1.314:pilot?-.967:-1.185;
  const eye=dart?.108:cradle?.144:.165;
  t.armor(iron,X,nose,[eye-.151,.336,.287,.037],[eye,.464,.217,.068],[eye+.11,.422,.227,.062,.066]);
  t.box(ink,X,eye,nose-.109,.365,.144,.08,.036);
  t.box(glass,X,eye,nose-.151,.208,.11,.037);
  t.box(s===1?led:amber,X,eye+.011,nose-.171,.183,.044,.012);
  for(const j of sides)t.box(silver,X+j*.147,eye,nose-.155,.026,.04,.018);
  const tip=pilot?-.318:dart?-.316:cradle?.05:-.394;
  if(!cradle){
   t.box(ink,X,H+.039,tip,.46,.04,.152,.026);
   for(let j=-2;j<=2;j++)t.box(silver,X+j*.079,H+.064,tip,.046,.024,.111);
  }
  // Turret rack webbing and heat sink.
  const bx=s*W*.433;
  t.box(iron,bx,.016,rear+.128,.309,.235,.042,.016);
  for(let j=-1;j<=1;j++)t.box(ink,bx,.018+j*.058,rear+.153,.253,.024,.018);
  for(const j of sides)t.box(silver,bx+j*.121,.121,rear+.154,.031,.024,.018);
  // Hood seam, outer fasteners, and guarded headlight hoops.
  const x=s*(spec.drive==='fan'?.76:1.15);
  h.rod(iron,[x-.191,1.326,-D-.054],[x+.196,1.326,-D-.054],.024,.024,6);
  for(const j of sides)h.rod(silver,[x+j*.186,1.319,-D-.052],[x+j*.186,1.36,-D+.161],.018,.018,5);
  h.box(ink,x,1.519,-D+.468,.39,.029,.244,.043);
  h.box(paint,x,1.535,-D+.469,.316,.02,.199,.036);
  h.box(iron,x,1.558,-D+.476,.085,.038,.173,.022);
  for(let j=0;j<4;j++){
   const z=-D+.652+j*.093;
   h.box(silver,s*.691,1.57,z,.041,.019,.047);
  }
  // Exhaust retaining clamps.
  const cb=s*.743;
  h.box(iron,cb,1.172,D+.075,.526,.035,.053);
  for(const j of sides)h.rod(iron,[cb+j*.244,1.173,D+.074],[cb+j*.244,.896,D+.164],.024,.024,5);
 }
 h.box(ink,0,1.118,-D-.027,.424,.229,.052,.025);
 crest(h,white,[0,1.125,-D-.056],[-.217,0,0],[0,.199,0]);
 // Tie-down rails on the back deck.
 h.rod(iron,[-.422,.669,D+.097],[.422,.669,D+.097],.05,.05,8);
 for(const s of sides){
  h.box(ink,s*.352,.675,D+.03,.119,.214,.176,.038);
  h.box(silver,s*.352,.729,D+.119,.083,.038,.022);
 }
}

// Variant-specific external equipment. The lift craft, engineering rigs and
// amphibious carriers each keep different silhouettes in the overhead camera.
function equipment(h,t,mat,top,index,team,paint,spec){
 const {length:L,drive,deck}=spec,D=L+.55;
 if(drive==='float'){
  h.armor(iron,0,-D+.113,[.547,1.626,.256,.123],[.961,2.85,.656,.312,-.097],[1.067,3.021,.682,.316,-.097]);
  h.armor(team,0,-D+.113,[1.068,3.078,.715,.318,-.097],[1.125,2.938,.655,.312,-.086]);
  for(const s of sides){
   const x=s*1.849;
   h.rod(ink,[x,1.152,-1.846],[x,1.152,1.728],.093);
   for(let j=-2;j<3;j++){
    const z=j*.81;
    h.box(iron,x,1.207,z,.138,.388,.091);
    h.box(white,x+s*.072,1.217,z,.016,.238,.072);
   }
   h.rod(silver,[x,1.483,-1.65],[x,1.683,-1.586],.035,.042,6);
   h.rod(silver,[x,1.483,.124],[x,1.683,.047],.035,.042,6);
   h.rod(silver,[x,1.683,-1.586],[x,1.683,.047],.027,.027,6);
   if(index===11){
    h.rod(ink,[s*1.44,1.512,1.36],[s*1.44,2.342,1.66],.158,.149);
    h.rod(team,[s*1.44,2.291,1.641],[s*1.44,2.392,1.674],.183,.183);
   }
  }
 }
 if(index===19||index===7||index===13||index===4||index===1){
  const wing=drive==='fan';
  for(const s of sides){
   const x=s*(wing?1.488:1.071);
   const h1=wing?1.782:1.668,h2=wing?2.18:1.944;
   h.armor(ink,x,D-.576,[1.246,.271,1.218,.094],[h1,.183,.979,.076,.117],[h2,.11,.284,.036,.467]);
   h.armor(team,x,D-.576,[h1,.201,.984,.066,.121],[h2+.085,.13,.284,.035,.467]);
   h.box(white,x,h2+.085,D-.101,.131,.026,.185,.041);
  }
 }
 if(index===6||index===16){
  for(const s of sides){
   const x=s*1.536;
   t.box(ink,x,.044,.117,.349,.412,1.658,.162);
   t.armor(team,x,.189,[.128,.584,1.796,.16],[.608,.613,1.631,.193],[.883,.472,1.542,.139,.126]);
   for(const j of [-1,1]){
    t.rod(iron,[x+j*.124,.493,-.469],[x+j*.124,.493,-.739],.135,.122);
    t.rod(soot,[x+j*.124,.493,-.739],[x+j*.124,.493,-.757],.099,.098);
   }
   t.box(ink,x,.888,.386,.359,.041,.694,.041);
   for(let j=0;j<5;j++)t.box(silver,x,.916,.171+.112*j,.269,.033,.039);
  }
 }
 if(index===2||index===9||index===6){
  for(const s of sides){
   const x=s*1.569;
   for(let j=-2;j<=2;j++){
    const z=j*.886;
    h.armor(iron,x,z,[.427,.557,.752,.133],[.856,.667,.85,.196],[1.262,.471,.847,.129,.019]);
    h.box(j%2?paint:team,x+s*.286,.737,z,.083,.277,.548,.036);
    h.box(ink,x+s*.336,.737,z,.019,.081,.306);
   }
  }
 }
 if(index===18){
  for(const s of sides){
   h.rod(iron,[s*1.437,1.053,-1.071],[s*1.726,.938,-D-.111],.112,.119);
   h.rod(silver,[s*1.58,.998,-2.069],[s*1.73,.938,-D-.112],.101,.095);
   h.box(team,s*1.678,1.076,-D-.175,.296,.382,.298,.081);
  }
  for(let i=-3;i<=3;i++)h.box(ink,.493*i,.218,-D-.479,.196,.324,.166,.067);
 }
 if(index===12||index===3){
  for(const s of sides){
   h.box(iron,s*1.58,1.416,1.511,.483,.476,1.038,.107);
   h.box(team,s*1.58,1.678,1.511,.506,.117,1.076,.118);
   for(const j of [-1,1]) h.box(ink,s*1.58,1.693,1.511+j*.237,.526,.148,.087,.019);
  }
 }
 if([9,17,19].includes(index)){
  const dish=new Batch();
  const height=deck==='pilot'?1.593:1.127;
  t.rod(iron,[-.584,.28,.694],[-.584,height,.694],.078,.051);
  t.disk(ink,-.584,height,.694,.152,.157);
  dish.box(iron,0,0,0,1.026,.332,.197,.067);
  dish.box(team,0,.146,0,1.103,.081,.224,.042);
  dish.box(ink,0,-.017,-.105,.892,.21,.062);
  for(let i=-3;i<=3;i++)dish.box(led,i*.113,-.021,-.14,.064,.14,.015);
  const obj=dish.bake(top,mat);
  obj.position.set(-.584,height+.137,.694);
  return (time,health)=>{if(health>.3)obj.rotation.y=.854*time;obj.rotation.z=health<.43?.31:0};
 }
 return null;
}

// Small, heightfield-conforming occlusion patch. Its soft outer edge and
// darker wheel paths stay legible when full scene shadows are turned off.
function underbody(root,spec,heightAt){
 const depth=spec.length+1.42;
 const geom=new T.PlaneGeometry(5.26,depth*2,10,12).rotateX(-PI*.5);
 const p=geom.attributes.position,fade=new Float32Array(p.count),c=new T.BufferAttribute(new Float32Array(p.count*4),4);
 for(let i=0;i<p.count;i++){
  const x=abs(p.getX(i)),z=abs(p.getZ(i));
  const d=Math.pow((x/2.61)**4+(z/depth)**4,.25);
  const a=1-T.MathUtils.smoothstep(d,.40,1);
  const track=1-T.MathUtils.smoothstep(abs(x-1.31),.25,.65);
  fade[i]=a*(spec.drive==='fan'?.46:.62+.24*track);
  c.setXYZW(i,.008,.009,.015,fade[i]);
  p.setY(i,.033);
 }
 geom.setAttribute('color',c);
 const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 const o=new T.Mesh(geom,m);root.add(o);
 o.name='Contact shadow';o.frustumCulled=false;
 let ox=Infinity,oz=0,oy=0,angle=0,last=-1;
 return (active,t,pitch,roll)=>{
  o.visible=active;
  if(!heightAt||!active)return;
  const {x,y,z}=root.position,r=root.rotation.y,k=root.scale.x;
  if(abs(x-ox)+abs(y-oy)+abs(z-oz)+abs(r-angle)<.019&&t-last<.28)return;
  ox=x;oy=y;oz=z;angle=r;last=t;
  const s=sin(r),q=cos(r);
  o.rotation.set(-pitch,0,-roll,'ZXY');
  const gap=max(0,(y-heightAt(x,z))/k);
  o.visible=gap<2;
  if(!o.visible){m.opacity=0;return}
  m.opacity=1-T.MathUtils.smoothstep(gap,.03,2);
  for(let i=0;i<p.count;i++){
   const X=p.getX(i),Z=p.getZ(i);
   const dy=(heightAt(x+k*(q*X+s*Z),z+k*(q*Z-s*X))-y)/k;
   p.setY(i,T.MathUtils.clamp(dy,-3,3)+.067);
   c.setW(i,fade[i]*(1-T.MathUtils.smoothstep(abs(dy),1,2.55)));
  }
  c.needsUpdate=p.needsUpdate=true;
 };
}
// Machined components from BOB 1.4. Each mesh stores quantized XYZ positions in 0.1 mm units, followed by triangle indices.
// rotor = revolve([(.12,-.04),(.12,.032),(.21,.032),(.235,.015),(.26,.015),(.26,.035),(.304,.035),(.32,.02),(.32,-.04),(.12,-.04)],segs=20) | cut(cyl(.03,.17,segs=5), at=[(.18*cos(2*pi*i/10), .18*sin(2*pi*i/10), 0) for i in range(10)]) | mat("brushed_steel")
const rotor=unpack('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2P8F+AAA2P8U+2382P+J/Wn42P/hATf62P91Bk/72P8AAAEAAgAAAAIAAwABAAQABQABAAUAAgAEAAYABwAEAAcABQAGAAgACQAGAAkABwAIAAoACwAIAAsACQAKAAwADQAKAA0ACwAMAA4ADwAMAA8ADQAOABAAEQAOABEADwAQABIAEwAQABMAEQASABQAFQASABUAEwAUABYAFwAUABcAFQAWABgAGQAWABkAFwAYABoAGwAYABsAGQAaABwAHQAaAB0AGwAcAB4AHwAcAB8AHQAeACAAIQAeACEAHwAgACIAIwAgACMAIQAiACQAJQAiACUAIwAkACYAJwAkACcAJQAmAAAAAwAmAAMAJwAoACkAKgArACgAKgArACoAAQArAAEAAAArAAAALAAtAC4ALwAwADEABAAwAAQAAQAwAAEAKgAvADAAKgAvACoALQAyAC4ALQAyAC0AMwA0ADIAMwA0ADMABgA0AAYABAAEADEANAAzADUANgAzADYANwA3ADgACAAzADcACAAzAAgABgA5ADUAOgA7ADkAOgA7ADoACgA7AAoACAA7AAgAOAA8AD0ADAA8AAwACgA8AAoAOgA+ADwAOgA+ADoAPwA+AD8AQABBAEAAPwBBAD8AQgBDAEEAQgBDAEIADgBDAA4ADAAMAD0AQwBEAEUAEABEABAADgBGAEQADgBGAA4AQgBGAEIARwBIAEcASQBKAEgASQBKAEkAEgBKABIAEABKABAARQBLAEwAFABLABQAEgBLABIASQBNAEsASQBNAEkATgBOAE8ATQBQAE8ATgBQAE4AUQBSAFAAUQBSAFEAFgBSABYAFAAUAEwAUgBTAFQAGABTABgAFgBVAFMAFgBVABYAUQBRAFYAVQAYAFQAVwBYAFYAWQBXAFgAWQAYAFcAWQAYAFkAGgBaAFsAHABaABwAGgBaABoAWQBcAFoAWQBcAFkAXQBdAF4AXAAcAFsAXwBgAF4AXQBgAF0AYQBfAGAAYQAcAF8AYQAcAGEAHgBiAGMAIABiACAAHgBkAGIAHgBkAB4AYQBhAGUAZABmAGUAZwBoAGYAZwBoAGcAIgBjAGgAIgBjACIAIABpAGoAJABpACQAIgBpACIAZwBrAGkAZwBrAGcAbABsAG0AawBuAG0AbABuAGwAbwBwAG4AbwBwAG8AJgBqAHAAJgBqACYAJABxACwAAABxAAAAJgByAHEAJgByACYAbwBvACkAcgBzAHQAKgBzACoAKQB0AHUALQB0AC0AKgB1AHYAMwB1ADMALQB2AHcANQB2ADUAMwB3AHgAOgB3ADoANQB4AHkAPwB4AD8AOgB5AHoAQgB5AEIAPwB6AHsARwB6AEcAQgB7AHwASQB7AEkARwB8AH0ATgB8AE4ASQB9AH4AUQB9AFEATgB+AH8AVgB+AFYAUQB/AIAAWQB/AFkAVgCAAIEAXQCAAF0AWQCBAIIAYQCBAGEAXQCCAIMAZQCCAGUAYQCDAIQAZwCDAGcAZQCEAIUAbACEAGwAZwCFAIYAbwCFAG8AbACGAHMAKQCGACkAbwCHAIgAdACHAHQAcwCIAIkAdQCIAHUAdACJAIoAdgCJAHYAdQCKAIsAdwCKAHcAdgCLAIwAeACLAHgAdwCMAI0AeQCMAHkAeACNAI4AegCNAHoAeQCOAI8AewCOAHsAegCPAJAAfACPAHwAewCQAJEAfQCQAH0AfACRAJIAfgCRAH4AfQCSAJMAfwCSAH8AfgCTAJQAgACTAIAAfwCUAJUAgQCUAIEAgACVAJYAggCVAIIAgQCWAJcAgwCWAIMAggCXAJgAhACXAIQAgwCYAJkAhQCYAIUAhACZAJoAhgCZAIYAhQCaAIcAcwCaAHMAhgCbAJwAiACbAIgAhwCcAJ0AiQCcAIkAiACdAJ4AigCdAIoAiQCeAJ8AiwCeAIsAigCfAKAAjACfAIwAiwCgAKEAjQCgAI0AjAChAKIAjgChAI4AjQCiAKMAjwCiAI8AjgCjAKQAkACjAJAAjwCkAKUAkQCkAJEAkAClAKYAkgClAJIAkQCmAKcAkwCmAJMAkgCnAKgAlACnAJQAkwCoAKkAlQCoAJUAlACpAKoAlgCpAJYAlQCqAKsAlwCqAJcAlgCrAKwAmACrAJgAlwCsAK0AmQCsAJkAmACtAK4AmgCtAJoAmQCuAJsAhwCuAIcAmgCvALAAnACvAJwAmwCwALEAnQCwAJ0AnACxALIAngCxAJ4AnQCyALMAnwCyAJ8AngCzALQAoACzAKAAnwC0ALUAoQC0AKEAoAC1ALYAogC1AKIAoQC2ALcAowC2AKMAogC3ALgApAC3AKQAowC4ALkApQC4AKUApAC5ALoApgC5AKYApQC6ALsApwC6AKcApgC7ALwAqAC7AKgApwC8AL0AqQC8AKkAqAC9AL4AqgC9AKoAqQC+AL8AqwC+AKsAqgC/AMAArAC/AKwAqwDAAMEArQDAAK0ArADBAMIArgDBAK4ArQDCAK8AmwDCAJsArgDDAMQAsADDALAArwDEAMUAsQDEALEAsADFAMYAsgDFALIAsQDGAMcAswDGALMAsgDHAMgAtADHALQAswDIAMkAtQDIALUAtADJAMoAtgDJALYAtQDKAMsAtwDKALcAtgDLAMwAuADLALgAtwDMAM0AuQDMALkAuADNAM4AugDNALoAuQDOAM8AuwDOALsAugDPANAAvADPALwAuwDQANEAvQDQAL0AvADRANIAvgDRAL4AvQDSANMAvwDSAL8AvgDTANQAwADTAMAAvwDUANUAwQDUAMEAwADVANYAwgDVAMIAwQDWAMMArwDWAK8AwgDXANgAxADXAMQAwwDYANkAxQDYAMUAxADZANoAxgDZAMYAxQDaANsAxwDaAMcAxgDbANwAyADbAMgAxwDcAN0AyQDcAMkAyADdAN4AygDdAMoAyQDeAN8AywDeAMsAygDfAOAAzADfAMwAywDgAOEAzQDgAM0AzADhAOIAzgDhAM4AzQDiAOMAzwDiAM8AzgDjAOQA0ADjANAAzwDkAOUA0QDkANEA0ADlAOYA0gDlANIA0QDmAOcA0wDmANMA0gDnAOgA1ADnANQA0wDoAOkA1QDoANUA1ADpAOoA1gDpANYA1QDqANcAwwDqAMMA1gDXAOsA7ADXAOwA2ADtAO4AAwDtAAMAAgDsAO0AAgDsAAIA2ADvAPAA2QDxAO8A2QDxANkA2ADxANgAAgDxAAIABQDxAAUA8gDZAPAA8wDZAPMA9ADZAPQA2gD0APIABQD0AAUABwD0AAcA2gD1APYA2wD1ANsA2gD3APUA2gD3ANoABwD3AAcACQD3AAkA+ADbAPYA+QDbAPkA3AD6APgACQD6AAkACwD5APoACwD5AAsA3AD7APwA3QD9APsA3QD9AN0A3AD9ANwACwD+AP0ACwD+AAsADQDdAPwA/wDdAP8AAAHdAAAB3gAAAf4ADQAAAQ0ADwAAAQ8A3gABAQIB3wABAd8A3gADAQEB3gADAd4ADwAEAQMBDwAEAQ8AEQDfAAIBBQHfAAUB4AAGAQQBEQAGAREAEwAFAQYBEwAFARMA4AAVAAcBCAEVAAgBEwAJAQoB4QAIAQkB4QAIAeEA4AAIAeAAEwDhAAoBCwHhAAsBDAHhAAwB4gAMAQcBFQAMARUAFwAMARcA4gAZAA0BDgEPARAB4wAPAeMA4gAOAQ8B4gAZAA4B4gAZAOIAFwARAQ0BGQARARkAGwASAREBGwASARsA5AASAeQA4wASAeMAEAEdABMBFAEdABQBGwAVARYB5QAUARUB5QAUAeUA5AAUAeQAGwAXARMBHQAXAR0AHwAXAR8A5gAYARcB5gAYAeYA5QDlABYBGAEhABkBGgEbARwB5wAbAecA5gAaARsB5gAhABoB5gAhAOYAHwAdARkBIQAdASEAIwAeAR0BIwAeASMA6AAcAR4B6AAcAegA5wAlAB8BIAElACABIwAhASIB6QAgASEB6QAgAekA6AAgAegAIwAjAR8BJQAjASUAJwAjAScA6gAkASMB6gAiASQB6gAiAeoA6QADAO4AJQEmAesA1wAmAdcA6gAlASYB6gADACUB6gADAOoAJwDsAOsAKQDsACkAKADtAOwAKADtACgAKwAnAXEAJQEnASUB7gAnAe4A7QAnAe0AKwAnASsALAAnASwAcQAmASUBcQAmAXEAcgDrACYBcgDrAHIAKQAoATIA8wAoAfMA8AAoAfAA7wAoAe8ALwAoAS8ALgAoAS4AMgD0APMAMgD0ADIANADyAPQANADyADQAMQDxAPIAMQDxADEAMADvAPEAMADvADAALwD2APUANgD2ADYANQD5APYANQD5ADUAOQD6APkAOQD6ADkAOwApAfcA+AApAfgA+gApAfoAOwApATsAOAApATgANwApATcA9wD1APcANwD1ADcANgD7AP0APAD7ADwAPgAqAUEA/wAqAf8A/AAqAfwA+wAqAfsAPgAqAT4AQAAqAUAAQQAAAf8AQQAAAUEAQwD+AAABQwD+AEMAPQD9AP4APQD9AD0APAABAQMBRAABAUQARgACAQEBRgACAUYARwAFAQIBRwAFAUcASAAGAQUBSAAGAUgASgArAQMBBAErAQQBBgErAQYBSgArAUoARQArAUUARAArAUQAAwEIAQcBTAAIAUwASwAJAQgBSwAJAUsATQAsAVAACwEsAQsBCgEsAQoBCQEsAQkBTQAsAU0ATwAsAU8AUAAMAQsBUAAMAVAAUgAHAQwBUgAHAVIATAAtAQ4BDQEtAQ0BEQEtAREBVwAtAVcAVAAtAVQAUwAtAVMADgEPAQ4BUwAPAVMAVQAQAQ8BVQAQAVUAVgASARABVgASAVYAWAARARIBWAARAVgAVwATARcBXwATAV8AWwAUARMBWwAUAVsAWgAVARQBWgAVAVoAXAAuAWAAGAEuARgBFgEuARYBFQEuARUBXAAuAVwAXgAuAV4AYAAXARgBYAAXAWAAXwAdAR4BZgAdAWYAaAAvARoBGQEvARkBHQEvAR0BaAAvAWgAYwAvAWMAYgAvAWIAGgEbARoBYgAbAWIAZAAcARsBZAAcAWQAZQAeARwBZQAeAWUAZgAjASQBbgAjAW4AcAAfASMBcAAfAXAAagAgAR8BagAgAWoAaQAhASABaQAhAWkAawAwAW4AJAEwASQBIgEwASIBIQEwASEBawAwAWsAbQAwAW0AbgA=');
// cage = revolve([(.155,-.355),(.155,.355),(.209,.355),(.235,.318),(.235,-.24),(.19,-.355),(.155,-.355)],segs=12) | cut(box(.68,.25,.11,rot=(0,30,0)),at=[(0,0,i*.18) for i in (-1,0,1)]) | mat("brushed_steel")
const cage=unpack('ygAOBgAA/vI+BQcDdvM+BQcDIvIOBgAAIvI+BQcDbPgOBgAA9PcOBgAABvo+BQcDfvo+BQcDdP8OBgAA/P4OBgAADgE+BQcDhgE+BQcDfAYOBgAABAYOBgAA3g0+BQcD3g1jA+IEiPQHAz4FIvJjA+IEfvljA+IEkPtjA+IEhgBjA+IEmAJMA/kEiP5jA+IEjgcHAz4F3g0AAA4G3g0AAA4GIvL5/D4F3g35/D4FIvKd/OIEcvjC+gcDhPnC+gcDIvK0/PkEeAGd/OIEaP2d/OIEeAud/OIEggad/OIEcASd/OIEev/C+gcD3g3C+gcDigzC+gcDlAfC+gcDggXC+gcDjADC+gcDev7y+QAA/Pny+QAAIvLy+QAA8v7y+QAABAHy+QAA+gXy+QAADAjy+QAAAg3y+QAA3g3C+vn8hPnC+vn8IvLC+vn8ev7C+vn8jADC+vn8ggXC+vn8lAfC+vn8igzC+vn83g2d/B77cvj5/ML6IvKd/B77aP2d/B77ev+d/B77cASd/B77ggad/B77eAv5/ML63g20/Af7eAEAAPL53g0AAPL5IvIHA8L63g0HA8L6IvJjAx77iPQ+Bfn8dvM+Bfn8IvJMAwf7iP5jAx77fvljAx77jgdjAx77mAJjAx77hgBjAx77kPs+Bfn83g0+Bfn8fAY+Bfn8hgE+Bfn8dP8+Bfn8fvo+Bfn8bPgqCAAA3g0SBxUE3g0VBBIH3g0AACoI3g3r+xIH3g3u+BUE3g11+FEC3g11+AAA3g11+K/93g3u+Ov73g3r++743g0AANb33g0VBO743g0SB+v73g0uCQAAbAzzB5cEbAyXBPMHbAwAAC4JbAxp+/MHbAxH+eIEZQ3P+CcEqg1Y+OIEbAzP+Nn7qg1H+R77ZQ1p+w34bAxY+B77bAwAANL2bAyXBA34bAzzB2n7bAxbCBMDoPbzB5cE3PbzB5cE7vguCQAAOPguCQAAoPYuCQAALv3zB5cE5P3zB5cE9v8uCQAAQP8uCQAANgTzB5cE7ASoB+IEB/eoB+IEoPaXBPMHoPaoB+IEGfmoB+IEFwWoB+IEIQCoB+IED/4AAC4JoPZp+/MHoPYN+JcEoPYN+JcEFPtY+OIE6fpY+OIE3/8N+JcECgAN+JcEHAJY+OIE8QFY+OIE5wYN+JcEEgcN+JcEJAlY+OIE+QjI+FIFWQXS9gAAyvvS9gAAoPbS9gAAwADS9gAA0gLS9gAAyAfS9gAA2gkN+Gn7FPsN+Gn7oPYN+Gn7CgAN+Gn7HAIN+Gn7EgcN+Gn7JAlY+B776fpp+w34oPZe+Rj6HAFY+B773/9Y+B775wZY+B778QFY+B77+QgAANL2oPaXBA34oPaoBx77B/fzB2n73PbzB2n77vioBx77GfmoBx77D/7zB2n75P3zB2n79v+oBx77IQDkBlr6o/2oBx77oPaoBx77FwXzB2n77ARbCO38oPacBtEDrPJyBwAAMfJsBwAAIvJtBrYDIvIHCQAAPfbMBeIEJPO2A20GIvIAAGwHIvJK/G0GIvKT+bYDIvKU+AAAIvKT+Ur8IvJK/JP5IvIAAJT4IvK2A5P5IvJtBkr8IvKcBi/8rPLMBR77JPMf+f0AfA0AAAEAAgAAAAIAAwAEAAUABgAEAAYABwAIAAkACgAIAAoACwAMAA0ADgAMAA4ADwACAAEAEAACABAAEQASAAQABwASAAcAEwAUAAgACwAUAAsAFQAWABQAFQAWABUAFwAWABcAGAAWABgAEQAWABEAEAAWABAAEgAWABIAEwAWABMAFAAXAAwADwAXAA8AGAAYABkAGgAYABoAEQAZABsAHAAZABwAGgAdAB4AHwAdAB8AHAAgACEAHQAgAB0AHAAgABwAGwAgABsAIgAgACIAIwAgACMAJAAgACQAJQAgACUAIQAbACYAJwAbACcAIgAjACgAKQAjACkAJAAhACUAKgAhACoAKwAeACwALQAeAC0AHwAuACsAKgAuACoALwAwACkAKAAwACgAMQAyACcAJgAyACYAMwAsADQANQAsADUALQA2AC4ALwA2AC8ANwA4ADAAMQA4ADEAOQA6ADIAMwA6ADMAOwA1ADQAPAA1ADwAPQA+ADYANwA+ADcAPwBAADgAOQBAADkAQQBCADoAOwBCADsAQwBEAEEAQgBEAEIAQwBEAEMAPQBEAD0APABEADwAPgBEAD4APwBEAD8AQABEAEAAQQBDAEUARgBDAEYAPQBFAEcASABFAEgARgBJAEoASwBJAEsASABMAE0ASQBMAEkASABMAEgARwBMAEcATgBMAE4ATwBMAE8AUABMAFAAUQBMAFEATQBHAFIAUwBHAFMATgBPAFQAVQBPAFUAUABNAFEAVgBNAFYAVwBKAAAAAwBKAAMASwAFAFcAVgAFAFYABgAJAFUAVAAJAFQACgANAFMAUgANAFIADgBYAFkADwBYAA8ADgBZAFoAGABZABgADwBaAFsAGQBaABkAGABbAFwAGwBbABsAGQBcAF0AJgBcACYAGwBeAF8AMwBeADMAJgBeACYAXQBfAGAAYQBfAGEAOwBfADsAMwBhAGIAQwBhAEMAOwBiAGMARQBiAEUAQwBjAGQARwBjAEcARQBkAGUAUgBkAFIARwBlAFgADgBlAA4AUgBmAGcAWQBmAFkAWABnAGgAWgBnAFoAWQBoAGkAWwBoAFsAWgBpAGoAXABpAFwAWwBrAGwAXQBrAF0AXABtAGsAXABtAFwAagBsAF4AXQBgAG4AYQBhAG4AbwBhAG8AcABhAHAAYgBvAHEAcABwAHIAYwBwAGMAYgByAHMAZAByAGQAYwBzAHQAZQBzAGUAZAB0AGYAWAB0AFgAZQB1AHYAdwB1AHcAeAB1AHgAeQB6AHsAfAB6AHwAfQB+AH8AZwB+AGcAZgB3AHYAgACAAIEAggB3AIAAggB3AIIAgwCCAGgAZwCCAGcAhABnAH8AhACCAIQAhQCCAIUAfACCAHwAhgB8AHsAhgCCAIYAgwCCAIcAaQCCAGkAaACHAIgAagCHAGoAaQCJAIoAiwCMAI0AjgCMAI4AjwCQAJEAkgCQAJIAkwCUAJMAbQCUAG0AagCUAGoAiwCUAIsAjACUAIwAjwCUAI8AkACUAJAAkwCJAIsAagCJAGoAiACVAIoAiQCVAIkAlgCNAJcAmACNAJgAjgCRAJkAmgCRAJoAkgCbAJUAlgCbAJYAnACXAJ0AngCXAJ4AmACZAJ8AoACZAKAAmgChAJsAnAChAJwAogCjAKQAoQCjAKEAogCjAKIAcACjAHAApQCjAKUApgCjAKYApABwAHEApwCnAKAAnwBwAKcAnwBwAJ8ApQCkAKYAngCkAJ4AnQCiAKgAcgCiAHIAcACoAKkAcwCoAHMAcgCqAKsArACqAKwArQCuAK8AsACuALAAsQCyALMAqgCyAKoArQCyAK0ArgCyAK4AsQCyALEAtACyALQAcwCyAHMAqQCyAKkAswC0ALUAdAC0AHQAcwCrALYAeQCrAHkAeACrAHgArACvAHoAfQCvAH0AsAC1AH4AZgC1AGYAdAC3ALgAuQC3ALkAugC7AHUAeQC8ALcAugC8ALoAvQCBALwAvQCBAL0AggC9AL4AhwC9AIcAggC+AL8AiAC+AIgAhwC/AMAAiQC/AIkAiADAAMEAlgDAAJYAiQDBAMIAnADBAJwAlgDCAMMAogDCAKIAnADDAMQAqADDAKgAogDEAMUAqQDEAKkAqADGAMcAyADGAMgAxQDIALMAqQDIAKkAxQC4AMcAxgC4AMYAuQC2ALsAeQADAAIAugADALoAuQACABEAvQACAL0AugARABoAvgARAL4AvQAaABwAvwAaAL8AvgAcAB8AwAAcAMAAvwAfAC0AwQAfAMEAwAAtADUAwgAtAMIAwQA1AD0AwwA1AMMAwgA9AEYAxAA9AMQAwwBGAEgAxQBGAMUAxABIAEsAxgBIAMYAxQBLAAMAuQBLALkAxgC8ABAAAQC4ALcAvAC4ALwAAQC4AAEAAADIAMcAuADIALgAAADIAAAASgBKAEkAyAAeAB0AiwAsAB4AiwCKAJUAmwCKAJsAoQCKAKEANACKADQALACKACwAiwChADwANACqAE0AVwCqAFcABQC7ALYAqwC7AKsAqgC7AKoABQC7AAUABACAAHYAdQCAAHUAuwCAALsABACAAAQAEgCMACEAKwCkAJ0AlwCkAJcAjQCkAI0AjACkAIwAKwCkACsALgA2AD4ApAAuADYApAChAKQAPgChAD4APACqALMAyACqAMgASQCqAEkATQC8AIEAgAC8AIAAEgC8ABIAEACMAIsAHQCMAB0AIQCDABMABwCDAAcABgCtAKwAeACtAHgAdwCtAHcAgwCtAIMABgCtAAYAVgBWAFEArQAqACUAjwAvACoAjwCOAJgAngCOAJ4ApgCOAKYANwCOADcALwCOAC8AjwCmAD8ANwCuAFAAVQCuAFUACQB6AK8ArgB6AK4ACQB6AAkACACGAHsAegCGAHoACACGAAgAFACQACQAKQClAJ8AmQClAJkAkQClAJEAkAClAJAAKQClACkAMAA4AEAApQAwADgApQCmAKUAQACmAEAAPwCuAK0AUQCuAFEAUACDAIYAFACDABQAEwCQAI8AJQCQACUAJACFABUACwCFAAsACgCxALAAfQCxAH0AfACxAHwAhQCxAIUACgCxAAoAVABUAE8AsQAoACMAkwAxACgAkwCSAJoAoACSAKAApwCSAKcAOQCSADkAMQCSADEAkwCnAEEAOQC0AE4AUwC0AFMADQB+ALUAtAB+ALQADQB+AA0ADACEAH8AfgCEAH4ADACEAAwAFwBrACIAJwDJAG4AYADJAGAAXwDJAF8AXgDJAF4AbADJAGwAawDJAGsAJwDJACcAMgDJADIAbgA6AG8AbgA6AG4AMgA6AEIAbwCnAHEAbwCnAG8AQgCnAEIAQQC0ALEATwC0AE8ATgCFAIQAFwCFABcAFQBrAG0AkwBrAJMAIwBrACMAIgA=');
// vent = box(.78,.45,.085) | bevel(vertical,.08) | bevel(top_rim,.018) | cut(box(.054,.32,.3),at=[(.086*i,0,0) for i in range(-3,4)]) | mat("brushed_steel")
const vent=unpack('WQDk8zb3V/7E8Fb6V/7E8KoFV/7k88oIV/7e9EAGV/7e9MD5V/769kAGV/4AAG/5V/769sD5V/46+MD5V/5W+sD5V/6W+8D5V/6y/cD5V/7y/sD5V/4OAcD5V/5OAsD5V/5qBMD5V/6qBcD5V/7GB8D5V/4GCcD5V/4iC8D5V/4cDDb3V/5c9+IGV/5W+kAGV/46+EAGV/7h+eIGV/6y/UAGV/6W+0AGV/6K/0QHV/4cDMoIV/4OAUAGV/7y/kAGV/75BOIGV/5qBEAGV/5OAkAGV/5+B+IGV/7GB0AGV/6qBUAGV/4CCuIGV/4iC0AGV/4GCUAGV/48D6oFV/48D1b6V/548V8FqQF48aH6qQEv9Or3qQHe9MD5qQHe9EAGqQEv9BYIqQEAAIX5qQHRC+r3qQEiC8D5qQEGCcD5qQHGB8D5qQGqBcD5qQFqBMD5qQFOAsD5qQEOAcD5qQHy/sD5qQGy/cD5qQGW+8D5qQFW+sD5qQE6+MD5qQH69sD5qQH69kAGqQE6+EAGqQFW+kAGqQGW+0AGqQGy/UAGqQHy/kAGqQEOAUAGqQFOAkAGqQFqBEAGqQGqBUAGqQHGB0AGqQEGCUAGqQEiC0AGqQGIDqH6qQGIDl8FqQHRCxYIqQEAAHsGqQEcDDb39QDk8zb39QAcDMoI9QDk88oI9QDE8KoF9QDE8Fb69QA8D6oF9QA8D1b69QAAAAEAAgAAAAIAAwAAAAMABAAAAAQABQADAAYABAAHAAAABQAHAAUACAAHAAgACQAHAAkACgAHAAoACwAHAAsADAAHAAwADQAHAA0ADgAHAA4ADwAHAA8AEAAHABAAEQAHABEAEgAHABIAEwAHABMAFAAHABQAFQAHABUAAAAWAAMAFwAWABcAGAAWABgABgAWAAYAAwAIAAYAGAAIABgACQAZAAMAGgAZABoAGwAZABsAFwAZABcAAwAKABcAGwAKABsACwAcAB0AHgAcAB4AHwAcAB8AGgAcABoAAwAcAAMAHQAMABoAHwAMAB8ADQAgAB0AIQAgACEAIgAgACIAHgAgAB4AHQAOAB4AIgAOACIADwAjAB0AJAAjACQAJQAjACUAIQAjACEAHQAQACEAJQAQACUAEQAmAB0AJwAmACcAKAAmACgAJAAmACQAHQASACQAKAASACgAEwAUACcAHQAUAB0AKQAUACkAKgAUACoAFQArACwALQArAC0ALgArAC4ALwArAC8AMAAxAC0AMgAxADIAMwAxADMANAAxADQANQAxADUANgAxADYANwAxADcAOAAxADgAOQAxADkAOgAxADoAOwAxADsAPAAxADwAPQAxAD0APgAxAD4APwAxAD8ALgAxAC4ALQBAAD8APgBAAD4AQQBCAD0APABCADwAQwBEADsAOgBEADoARQBGADkAOABGADgARwBIADcANgBIADYASQBKADUANABKADQASwBMADMAMgBMADIATQBMAE0ATgBMAE4ATwBQAEsATABQAEwATwBQAE8AMABQADAALwBQAC8AQABQAEAAQQBQAEEAQgBQAEIAQwBQAEMARABQAEQARQBQAEUARgBQAEYARwBQAEcASABQAEgASQBQAEkASgBQAEoASwAAABUAUQAAAFEAUgBTAB0AAwBTAAMAVABVAAIAAQBVAAEAVgAqACkAVwAqAFcAWAAAAFIAVgAAAFYAAQAqAFgAUQAqAFEAFQBUAAMAAgBUAAIAVQBXACkAHQBXAB0AUwBRADIALQBRAC0AUgBSAC0ALABSACwAVgBYAE0AMgBYADIAUQBYAFcATgBYAE4ATQBOAFcAUwBOAFMATwBPAFMAVABPAFQAMAAwAFQAVQAwAFUAKwAsACsAVQAsAFUAVgAuAD8ACAAuAAgABQBAAC8ABABAAAQABgAvAC4ABQAvAAUABAA/AEAABgA/AAYACAA+AD0ACgA+AAoACQBCAEEAGABCABgAFwBBAD4ACQBBAAkAGAA9AEIAFwA9ABcACgA8ADsADAA8AAwACwBEAEMAGwBEABsAGgBDADwACwBDAAsAGwA7AEQAGgA7ABoADAA6ADkADgA6AA4ADQBGAEUAHwBGAB8AHgBFADoADQBFAA0AHwA5AEYAHgA5AB4ADgA4ADcAEAA4ABAADwBIAEcAIgBIACIAIQBHADgADwBHAA8AIgA3AEgAIQA3ACEAEAA2ADUAEgA2ABIAEQBKAEkAJQBKACUAJABJADYAEQBJABEAJQA1AEoAJAA1ACQAEgA0ADMAFAA0ABQAEwBMAEsAKABMACgAJwBLADQAEwBLABMAKAAzAEwAJwAzACcAFAA=');
