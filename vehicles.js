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

const ink=0x1c232a, soot=0x101419, tire=0x272a2e, iron=0x485158, silver=0x9a9e98,
      white=0xdad7c1, gold=0xc7964e, red=0xe11f0a, glass=0x0a2631, amber=0xff8820, led=0xffedc8;
const cache=new Map();
function rgb(hex){
 if(!cache.has(hex))cache.set(hex,new T.Color(hex));
 return cache.get(hex);
}
const axisX=new V(1,0,0),axisZ=new V(0,0,1);
// A batch is one rigid assembly. Its panels, lamps and machined fittings occupy
// a single draw call with hardness, weathering and emission per face.
class Batch {
 p=[]; n=[]; c=[]; uv=[]; metal=[]; edges=[];
 indices=[];
 // Mud height is relative to the assembly on the clean vehicle. It stays
 // on the tracks and fenders when the vehicle goes over a bank or rolls.
 constructor(height=0){this.height=height}
 tri(c,a,b,d,e,edges){
  const A=b[0]-a[0], B=b[1]-a[1], C=b[2]-a[2], X=d[0]-a[0],Y=d[1]-a[1],Z=d[2]-a[2];
  let x=B*Z-C*Y,y=C*X-A*Z,z=A*Y-B*X, len=Math.hypot(x,y,z);
  if(len<.0000001)return;
  x/=len;y/=len;z/=len;
  const col=rgb(c), l=c===led||c===amber||c===red;
  const k=c===ink||c===iron||c===silver||c===soot||c===tire||c===white||c===glass||c===gold||l;
  const m=c===silver?.73:c===iron?.54:c===tire?.02:c===glass?.68:l?.07:k?.27:.19;
  const vert=abs(y)>=max(abs(x),abs(z)),side=!vert&&abs(x)>abs(z);
  const i=this.p.length/3;
  this.indices.push(i,i+1,i+2);
  if(e)this.indices.push(i,i+2,i+3);
  if(edges)this.edges.push(...edges);
  else for(let i=0;i<(e?16:12);i++)this.edges.push(1024);
  for(const r of e?[a,b,d,e]:[a,b,d]){
   this.p.push(r[0],r[1],r[2]);this.n.push(x*32767,y*32767,z*32767);
   const ao=65535*(l?1:.86+.14*y);
   this.c.push(col.r*ao,col.g*ao,col.b*ao);
   this.metal.push(m*8192,k?0:8192,l?(c===led?15155:8192):0,(this.height+r[1])*8192);
   this.uv.push((side?r[2]:r[0])*.49,(vert?r[2]:r[1])*.49);
  }
 }
 quad(c,a,b,d,e,edge=true){
  // Distances to the four exposed edges in millimeters, ignoring the
  // internal triangulation. No outlines or separate wireframe pass.
  if(edge){
   const u=Math.round(1000*Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]));
   const v=Math.round(1000*Math.hypot(e[0]-a[0],e[1]-a[1],e[2]-a[2]));
   this.tri(c,a,b,d,e,[0,0,u,v,u,0,0,v,u,v,0,0,0,v,u,0]);
  }else this.tri(c,a,b,d,e);
 }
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
   if(i){this.tri(c,a,f,p);this.quad(c,p,f,g,q,false);this.tri(c,b,q,g)}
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
  // Reuse vertices within each panel. Packed components keep the larger
  // models near the same GPU footprint as the original hulls.
  g.setIndex(this.indices);
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  g.setAttribute('normal',new T.Int16BufferAttribute(this.n,3,true));
  g.setAttribute('color',new T.Uint16BufferAttribute(this.c,3,true));
  g.setAttribute('finish',new T.Int16BufferAttribute(this.metal,4));
  g.setAttribute('edgeMM',new T.Uint16BufferAttribute(this.edges,4));
  const obj=count?new T.InstancedMesh(g,mat,count):new T.Mesh(g,mat);
  if(count){obj.instanceMatrix.setUsage(T.DynamicDrawUsage);obj.frustumCulled=false}
  parent.add(obj); obj.castShadow=obj.receiveShadow=true;
  return obj;
 }
}

// Tileable cast metal, faded paint, scratches and caked earth. All vehicles
// share a single packed texture. A second sample at a larger scale breaks
// up repeating wear and supplies the field camouflage mask.
let steelMap;
function finishMap(){
 if(steelMap)return steelMap;
 let seed=89;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const n=512,d=new Uint8Array(n*n*4),noise=new Float32Array(n*n);
 const byte=x=>max(0,min(255,x));
 const lerp=(a,b,k)=>a+(b-a)*k, smooth=t=>t*t*(3-2*t);
 for(let i=0;i<noise.length;i++)noise[i]=rand()-.5;
 function f(x,y,r){
  const a=Math.floor(x/r),b=Math.floor(y/r),u=smooth(x/r-a),v=smooth(y/r-b);
  const ax=(a*r)&511,bx=((a+1)*r)&511,ay=((b*r)&511)*n,by=(((b+1)*r)&511)*n;
  return lerp(lerp(noise[ax+ay],noise[bx+ay],u),lerp(noise[ax+by],noise[bx+by],u),v);
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=x+n*y,k=i*4;
  const p=noise[i],fine=f(x,y,4),mid=f(x,y,16),large=f(x,y,64);
  d[k]=byte(129+p*107+fine*99+mid*58+large*50);
  d[k+1]=byte(128+large*141+mid*76+fine*42+f(x,y,128)*104);
  d[k+2]=byte(128+f(x+71,y+73,32)*92+fine*116+p*101);
  d[k+3]=byte(128+f(x+173,y+111,8)*153+p*93+mid*87+large*51);
 }
 // Scrapes with broken, burnished rims. Short groups run in parallel.
 for(let i=0;i<246;i++){
  const x=rand()*n,y=rand()*n,a=rand()*PI,l=6+rand()**3*75;
  for(let j=0;j<3;j++){
   const ox=rand()*9,oy=rand()*9;
   for(let t=0;t<l/(j+1);t+=.84){
    if(rand()<.16)continue;
    const q=(x+ox+t*cos(a))&511,p=(y+oy+t*sin(a))&511,k=(q+p*n)*4;
    d[k+2]=rand()<.81?18:48;
    d[k]=62;d[4*(q+n*((p+1)&511))]=210;
   }
  }
 }
 steelMap=new T.DataTexture(d,n,n);
 steelMap.wrapS=steelMap.wrapT=T.RepeatWrapping;
 steelMap.magFilter=T.LinearFilter;steelMap.minFilter=T.LinearMipmapLinearFilter;
 steelMap.generateMipmaps=true;steelMap.needsUpdate=true;
 return steelMap;
}
function finish(camo){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.22});
 const controls={damage:{value:0},power:{value:1},repair:{value:0},scanY:{value:0},camo:{value:camo?1:0},atlas:{value:finishMap()}};
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,controls);
  const shared='varying vec4 vFinish, vEdges; varying vec2 vMetalUV;\n';
  shader.vertexShader=shared+'attribute vec4 finish, edgeMM;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vFinish=finish/8192.; vMetalUV=uv; vEdges=edgeMM;\n #ifdef USE_INSTANCING\n vMetalUV+=fract(float(gl_InstanceID)*vec2(.7131,.3819));\n #endif\n');
  shader.fragmentShader=shared+'uniform float damage, power, repair, camo, scanY; uniform sampler2D atlas;\n'+shader.fragmentShader
  .replace('#include <color_fragment>',`#include <color_fragment>
   vec4 grain=texture2D(atlas,vMetalUV);
   vec4 broad=texture2D(atlas,vMetalUV*.43+vec2(.25,.67));
   vec3 lamp=diffuseColor.rgb*vFinish.z;
   float solid=1.-step(.1,vFinish.z);
   float looseDust=grain.a*.54+broad.a*.46;
   float edge=min(min(vEdges.r,vEdges.g),min(vEdges.b,vEdges.a));
   float polish=1.-smoothstep(0.,1.+18.*grain.a,edge);
   float scratch=1.-smoothstep(.09,.27+.15*damage,grain.b);
   float steel=clamp(polish*(1.42-grain.b)+scratch*.68,0.,1.)*solid;
   float mud=smoothstep(.43,.70,looseDust+.151-.265*vFinish.w)*solid;
   float dust=clamp(1.02-vFinish.w*.49,0.,1.)*solid;
   float camoMask=.42*grain.g+.58*broad.g;
   float soot=smoothstep(.37,.69,camoMask)*damage;
   vec3 coat=mix(vec3(.39,.43,.44),vec3(1.),step(.44,camoMask));
   coat=mix(coat,vec3(1.28,1.14,.86),step(.56,camoMask));
   diffuseColor.rgb*=mix(vec3(1.),coat,camo*vFinish.y);
   diffuseColor.rgb*=clamp(.17+.66*grain.r+.69*broad.r+.31*grain.a,.23,1.58);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.275,.263,.248),steel*.76);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.175,.114),dust*looseDust*.32);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.134,.09,.055)*(.17+1.67*grain.r),mud*.81);
   diffuseColor.rgb*=1.-.27*damage-.66*soot;`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(.82-.65*vFinish.x+.35*(grain.r-.5)
   -.18*steel+.21*mud+.13*damage,.21,.98);`)
  .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(vFinish.x,.75,steel)*(1.-.98*mud);')
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   // Surface gradient in view space. Mipmapping fades the cast texture
   // into a smooth silhouette as the camera pulls back.
   vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
   vec3 sx=cross(dy,normal),sy=cross(normal,dx);
   float det=dot(dx,sx);
   float bump=solid*(.003*grain.r+.0016*grain.b+.005*mud+.0019*polish);
   vec3 grad=(sx*dFdx(bump)+sy*dFdy(bump))*sign(det)/max(abs(det),.0000001);
   normal=normalize(normal-grad);`)
  .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=lamp*power;
   if(repair>0.){
    float wave=abs(vFinish.w-scanY);
    float glow=.11+.37*polish+.79*(1.-smoothstep(.015,.37,wave))+
               1.38*(1.-smoothstep(.006,.045,wave));
    totalEmissiveRadiance+=repair*vec3(.052,1.,.53)*(.68+.45*grain.g)*glow;
   }
   #if NUM_HEMI_LIGHTS > 0
    vec3 Vmetal=normalize(vViewPosition);
    vec3 refl=reflect(-Vmetal,normal);
    float kSky=dot(refl,hemisphereLights[0].direction);
    vec3 sky=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,smoothstep(-.43,.46,kSky));
    float sheen=1.-abs(dot(normal,Vmetal));
    totalEmissiveRadiance+=sky*(.72+.46*grain.r)*(.001+.054*metalnessFactor*metalnessFactor+.032*sheen*sheen*sheen)*(1.-damage*.86);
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
  const impeller=new Batch(.92);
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
   hull.disk(iron,s*x,.514,z,.801,.165,18);
   hull.disk(led,s*x,.47,z,.811,.026,18);
   hull.disk(paint,s*x,.78,z,.82,.25,18);
   hull.disk(team,s*x,.86,z,.84,.05,18);
   hull.disk(soot,s*x,.91,z,.72,.06,18);
   // Fixed guards span the lift fan above its spinning blades.
   for(const j of sides){
    const a=s*x+j*.717;
    hull.box(iron,a,.989,z,.131,.188,.161,.041);
    hull.rod(iron,[a,1.065,z],[s*x+j*.217,1.191,z],.036,.036,6);
    for(const b of sides)hull.box(ink,s*x+.562*j,.661,z+.53*b,.161,.324,.172,.042);
   }
   hull.disk(paint,s*x,1.187,z,.268,.068,14);
   hull.disk(iron,s*x,1.224,z,.171,.042,14);
   hull.disk(team,s*x,1.251,z,.087,.029,8);
  }
  return (d,spd,time)=>{let i=0;for(const s of sides)for(const t of sides)mount(mesh,i++,s*x,.91,t*(L-.48),0,s*(time*12+d));mesh.instanceMatrix.needsUpdate=true};
 }
 const count=drive==='six'?3:drive==='eight'?4:split?6:7;
 const r=wheeled?.625:split?min(.351,(L-.5)/4):min(.383,L/6), y=wheeled?r:r+.111;
 const wheel=new Batch(y), at=(c,a,b,start,end=start,n=16)=>wheel.rod(c,[a,0,0],[b,0,0],start,end,n);
 at(soot,-.29,.255,r);
 at(tire,.25,.33,r,r*.88);
 at(iron,.33,.352,.82*r);
 at(soot,.352,.36,.71*r);
 at(paint,.36,.39,.66*r,.54*r);
 at(iron,.39,.425,.39*r,.36*r,10);
 at(iron,.425,.46,.307*r,.259*r,10);
 at(paint,.46,.484,.19*r,.167*r,8);
 if(wheeled){
  wheel.part(paint,rotor,.416,0,0,1.13,'x');
  at(tire,.305,.379,.934*r,.836*r,24);
  at(iron,.377,.394,.801*r,.773*r,24);
  at(ink,.392,.401,.713*r,.704*r,24);
  at(iron,.462,.501,.32*r,.24*r,10);
  for(let j=0;j<8;j++){
   const a=j*PI/4;
   wheel.rod(silver,[.419,.228*cos(a),.228*sin(a)],[.477,.228*cos(a),.228*sin(a)],.032,.026,6);
  }
  for(let i=0;i<22;i++){
   const a=i*TAU/22,b=a+.146;
   for(const s of sides)wheel.rod(tire,[s*.312,r*.958*cos(a),r*.958*sin(a)],[s*.009,r*cos(b),r*sin(b)],.076,.061,4);
  }
 }else for(let i=0;i<5;i++){
  const a=i*TAU/5;wheel.box(ink,.40,r*cos(a)*.46,r*sin(a)*.46,.026,.046,.046);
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
   hull.armor(paint,x*s,z,[1.32,.83,1.28,.17],[1.49,.81,1.04,.11]);
   hull.box(iron,x*s,1.498,z,.632,.041,.84,.083);
   for(const t of sides){
    const X=s*(x+.221*t);
    hull.rod(ink,[X,1.533,z-.369],[X,1.533,z+.359],.028,.028,6);
    hull.box(j===0?team:iron,x*s,1.543,z+.288*t,.578,.042,.115,.014);
   }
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
    const z=a-.34+span*(j+.5), color=j===panels-2&&panels>2?team:paint;
    hull.armor(color,x*s,z,[.782,.702,span*.83,.09],[.865,.89,span*.97,.09],[1.24,.89,span*.97,.09],[1.36,.73,span*.85,.12]);
    // Segmented skirt with lower rubber flaps, inspection latches and
    // separately welded rail. Clear space for the detachable center panel.
    hull.box(tire,s*1.771,.803,z,.045,.206,span*.885);
    hull.box(iron,s*1.797,1.228,z,.047,.045,span*.749);
    for(const t of sides){
     hull.box(iron,s*1.802,1.166,z+t*span*.29,.052,.16,.103);
     hull.box(silver,s*1.836,1.201,z+t*span*.29,.033,.05,.047);
     hull.box(iron,s*1.798,.916,z+t*span*.28,.021,.073,.072);
    }
    if(j===0||j===panels-1){
     hull.box(ink,s*1.801,1.015,z,.028,.047,span*.56);
     hull.box(white,s*1.819,1.015,z,.009,.036,span*.4);
     hull.box(team,s*1.818,1.067,z,.015,.055,span*.42);
    }
   }
  }
  const link=new Batch(.26);
  // A cast shoe, its rubber pad, hinge blocks and exposed grouser.
  // Link spacing and perimeter are still shared with the wheel animation.
  link.box(iron,0,0,0,.84,.084,.204);
  link.box(tire,0,-.045,0,.59,.069,.164);
  link.box(iron,0,-.063,-.071,.876,.049,.036);
  for(const s of sides){
   link.box(iron,.423*s,.004,.026,.063,.103,.134);
   link.box(silver,.455*s,.002,.025,.013,.053,.057);
  }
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
   h.box(iron,s*1.53,1.46,.11,.68,.08,D*2-.59,.28);
   for(const t of [-1.3,0,1.3])h.box(ink,s*1.55,1.503,t,.7,.035,.155);
   h.rod(ink,[s*1.42,.97,D-.16],[s*1.42,.97,D+.15],.246,.22,12);
   h.rod(silver,[s*1.42,.97,D+.15],[s*1.42,.97,D+.2],.16,.195,12);
  }
  // Armored lamp housings and a pair of recessed running lights.
  const x=s*(wing?.76:1.15);
  h.armor(paint,x,-D+.37,[1.15,.74,.74,.15],[1.37,.66,.64,.126,.04],[1.51,.55,.46,.09,.12]);
  h.box(ink,x,1.235,-D+.013,.51,.185,.135,.052);
  h.box(glass,x,1.246,-D-.065,.405,.133,.026,.011);
  for(const j of [-1,0,1]){
   const X=x+j*.112;
   h.rod(silver,[X,1.247,-D-.073],[X,1.247,-D-.085],.056,.052,8);
   h.rod(led,[X,1.247,-D-.086],[X,1.247,-D-.093],.04,.034,8);
  }
  h.box(amber,x+s*.236,1.246,-D-.063,.058,.086,.039);
  // Open towing eyes with a shackle pin.
  const hook=s*.615;
  for(const j of sides){
   h.rod(iron,[hook+j*.083,.794,-D+.214],[hook+j*.081,.834,-D-.103],.057,.044,6);
   h.rod(iron,[hook+j*.081,.834,-D-.103],[hook+j*.051,.771,-D-.163],.044,.045,6);
  }
  h.rod(silver,[hook-.093,.774,-D-.15],[hook+.093,.774,-D-.15],.044,.042,6);
  h.box(iron,s*.852,1.563,-D+1.025,.223,.049,1.011,.042);
  for(const j of sides)h.box(team,s*.852,1.596,-D+.779+j*.099,.211,.026,.107);
  const rx=s*(wheels?1.07:1.268);
  h.armor(iron,rx,D-.63,[1.11,.75,1.08,.13],[1.449,.76,1.14,.154],[1.568,.6,.85,.077]);
  h.box(ink,rx,1.575,D-.63,.41,.028,.79,.045);
  for(let j=0;j<6;j++)h.box(silver,rx,1.605,D-.928+j*.116,.348,.035,.048);
  h.box(ink,rx,1.184,D-.055,.548,.268,.156,.041);
  h.box(red,rx,1.217,D+.026,.43,.071,.026);
  h.box(amber,rx,1.122,D+.026,.22,.047,.026);
  // Replaceable sloped glacis panels, lifting eyes and stencil bands.
  if(!wing)for(let j=0;j<2;j++){
   const u=s*(.232+.367*j);
   h.armor(j===1?team:paint,u,-D+.18,
    [1.155,.344,.173,.017,-.194],[1.491,.344,.158,.017,.214]);
   for(const y of [1.214,1.444]){
    const z=-D-.055+(y-1.155)*1.22;
    h.rod(iron,[u,y,z],[u,y+.023,z-.02],.034,.03,6);
   }
  }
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
 h.box(glass,0,1.627,-D+.662,.365,.027,.017);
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
   t.armor(paint,X,0,[-.22,.684,1.706,.128],[.219,.593,1.464,.153],[.82,.35,.827,.113,.116]);
   t.rod(iron,[s*.83,.55,.314],[s*.83,.116,-1.112],.113,.087,10);
   t.rod(silver,[s*.83,.289,-.556],[s*.83,.113,-1.149],.076,.075,8);
   t.box(gold,X,.834,.114,.296,.051,.412,.071);
  }else if(dart){
   t.armor(paint,X,-.242,[-.158,.606,2.2,.168],[.093,.573,2.452,.209],[H,.446,1.266,.148,.42]);
   t.rod(silver,[X,H+.027,.399],[X,.146,-1.296],.036,.028,6);
  }else{
   const l=bastion?2.57:pilot?1.836:2.248;
   t.armor(paint,X,-.086,[-.192,.754,l-.319,.22],[.031,.827,l,.267],[H*.665,.739,l-.291,.175,.101],[H,.533,l-.836,.155,.258]);
   t.armor(paint,X,.213,[H*.71,.668,l-.862,.135],[H+.026,.506,l-1.184,.107,.114]);
   t.box(ink,X,H+.05,.39,.323,.061,.414,.053);
   t.box(silver,X,H+.081,.4,.274,.021,.271,.033);
   t.box(team,X,H+.039,-.148,.411,.026,.111);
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
 t.disk(paint,hx,roof+.116,hz,.29,.045,16);
 for(let i=0;i<10;i++){
  const a=i*TAU/10;
  if(i!==7&&i!==8)t.disk(silver,hx+.328*cos(a),roof+.108,hz+.328*sin(a),.022,.034,6);
 }
 t.rod(ink,[hx-.166,roof+.211,hz],[hx+.166,roof+.211,hz],.024,.024,6);
 for(const s of sides)t.rod(iron,[hx+s*.139,roof+.136,hz],[hx+s*.162,roof+.205,hz],.026,.025,6);
 t.rod(iron,[hx-.16,roof+.129,hz+.271],[hx+.16,roof+.129,hz+.271],.047,.047,8);
 t.box(ink,hx,roof+.139,hz-.299,.416,.184,.141,.038);
 t.box(glass,hx,roof+.14,hz-.373,.372,.112,.042);
 t.box(0x328788,hx,roof+.15,hz-.397,.237,.063,.011);
 if(pilot){
  t.armor(paint,0,hz,[roof+.127,1.072,.91,.241],[roof+.286,.872,.768,.139],[roof+.554,.731,.584,.108]);
  t.box(glass,0,roof+.384,hz-.359,.631,.177,.119,.048);
  t.box(led,0,roof+.424,hz-.421,.482,.039,.024);
  t.box(iron,0,roof+.59,hz,.827,.088,.686,.141);
 }else if(!cradle){
  t.box(ink,.46,roof+.116,hz,.361,.253,.619,.044);
  t.box(paint,.46,roof+.276,hz,.372,.091,.664,.084);
  t.box(glass,.46,roof+.141,hz-.318,.334,.18,.034);
  t.rod(iron,[.413,roof+.148,hz-.338],[.413,roof+.148,hz-.372],.086,.087,12);
  t.rod(0x2c7172,[.413,roof+.148,hz-.372],[.413,roof+.148,hz-.38],.067,.062,12);
  t.rod(0xae522c,[.562,roof+.151,hz-.338],[.562,roof+.151,hz-.362],.039,.039,8);
  for(const s of sides){
   t.box(iron,.46+.181*s,roof+.128,hz+.048,.044,.234,.091);
   t.box(iron,.46+s*.103,roof+.33,hz+.11,.048,.032,.252);
  }
 }
 const ax=-width*.356;
 t.disk(ink,ax,roof+.078,rear-.291,.086,.315);
 for(let j=0;j<4;j++)t.disk(iron,ax,roof+.227+j*.033,rear-.27,.054,.02,8);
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
 tube(iron,.848,1.042,.309,.301,16);
 tube(iron,1.04,3.183,.218*scale,.141*scale);
 tube(silver,1.127,1.628,.201*scale,.191*scale);
 for(const s of sides){
  g.rod(ink,[s*.227,.056,-.052],[s*.227,.056,-1.462],.117,.081,8);
  g.rod(silver,[s*.227,.056,-1.462],[s*.172,.032,-1.81],.069,.061,8);
 }
 if(gun==='rail'){
  for(const s of sides){
   g.box(paint,s*.206,.01,-2.415,.156,.271,2.125,.063);
   g.box(ink,s*.288,.023,-2.383,.016,.101,1.91);
   g.box(led,s*.299,.041,-2.383,.016,.024,1.75);
   for(let j=0;j<5;j++)g.box(j<2?team:iron,s*.214,.01,-1.562-.413*j,.206,.303,.11,.024);
  }
 }else if(gun==='coil'){
  for(let j=0;j<7;j++){
   const start=1.54+j*.2;
   tube(j===2||j===3?team:iron,start,start+.152,.321,.311);
   tube(ink,start+.031,start+.062,.326,.326);
   tube(led,start+.156,start+.187,.241,.238);
  }
 }else if(big){
  tube(paint,1.524,2.786,.33,.307);
  for(let j=0;j<4;j++)tube(j===3?gold:ink,1.576+j*.354,1.654+j*.354,.347,.347);
 }else{
  tube(ink,1.652,1.874,.223*scale,.236*scale);
  tube(paint,1.797,2.511,.221*scale,.197*scale);
  tube(white,2.27,2.354,.214*scale,.209*scale);
  tube(team,2.355,2.511,.214*scale,.209*scale);
  tube(ink,2.824,2.927,.182*scale,.178*scale);
 }
 const k=scale,d=3.7-.355*k;
 tube(ink,2.984-.06*k,d-.184*k,.161*k,.158*k);
 tube(team,d-.392*k,d-.199*k,.208*k,.216*k,12);
 g.part(iron,cage,0,0,-d,k);
 tube(soot,d-.24*k,d-.17*k,.157*k,.149*k,12);
 tube(0x060605,d-.174*k,3.7-.046*k,.154*k,.154*k,12);
 tube(iron,1.487,1.572,.253*scale,.282*scale,18);
 // Annular clamps, thermal sleeve and the bore sight cable.
 for(const side of sides){
  g.rod(iron,[side*.226,.024,-.38],[side*.226,.024,-1.37],.094,.083,12);
  g.rod(iron,[side*.25,.06,-1.04],[side*.25,.06,-1.12],.112,.112,12);
  g.rod(ink,[side*.20,.121,-1.069],[side*.176,.145,-1.754],.022,.025,6);
 }
 if(gun==='vent'||slim){
  for(let j=0;j<5;j++)tube(iron,1.891+.065*j,1.916+.065*j,.226*k,.225*k,16);
  tube(iron,2.53,2.584,.183*k,.182*k,16);
 }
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
 const root=new T.Group(),h=new Batch(),g=new Batch(1.95);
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
 const turret=new Batch(1.95);
 turret.armor(team,0,.117,[-.232,2.226,2.184,.31],[.007,2.633,2.521,.451],[.56,1.816,1.755,.398,.203]);
 turret.disk(paint,0,.678,.362,.527,.27,10);
 turret.box(ink,0,.156,1.319,1.024,.316,.278);
 const top=turret.bake(root,mat);
 top.position.y=1.95;
 g.rod(iron,[0,0,0],[0,0,-3.7],.295,.175,7);
 g.rod(team,[0,0,-3.11],[0,0,-3.7],.25,.244,7);
 return {root,top,barrel:g.bake(top,mat)};
}

export function makeVehicle(index=0,color=0xff772e,paint=0x6a736d,camo=false,heightAt){
 const spec=vehicles[index]||vehicles[0],team=rgb(color).clone().lerp(rgb(0x786151),.23).multiplyScalar(.87).getHex();
 paint=paint??0x6a736d;
 const {mat,controls}=finish(camo);
 const root=new T.Group(),lod=new T.LOD(),near=new T.Group(),chassis=new T.Group();
 root.name=spec.name;root.rotation.order='YXZ';root.add(lod);near.add(chassis);
 const hull=new Batch(),turret=new Batch(1.95),gun=new Batch(1.95);
 const occlusion=underbody(root,spec,heightAt);
 const drive=runningGear(near,hull,mat,spec,paint,team);
 buildHull(hull,team,paint,spec);
 buildTurret(turret,team,paint,spec,index);
 buildLauncher(gun,team,paint,spec);
 fittings(turret,hull,team,paint,spec);
 fieldKit(turret,hull,team,paint,spec,index);
 const pads=outriggers(chassis,mat,team,spec);
 const smoke=exhaust(chassis,spec);
 const top=new T.Group();chassis.add(top);
 const scan=equipment(hull,turret,mat,top,index,team,paint,spec);
 hull.bake(chassis,mat);turret.bake(top,mat);
 const slide=new T.Group();top.add(slide);
 const barrel=gun.bake(slide,mat);
 const panel=new Batch(1.61);
 const cover=spec.length-.431;
 panel.box(paint,0,0,-.279,1.586,.086,.532,.077);
 panel.box(team,0,.042,-.279,.283,.056,.528,.019);
 for(const s of sides)panel.box(silver,s*.499,.07,-.221,.202,.034,.047);
 const door=panel.bake(chassis,mat);
 door.position.set(0,1.61,cover);
 const sideskirts=[];
 for(const s of sides){
  const fairing=new Batch(1.1), x=spec.drive==='float'?1.969:spec.drive==='fan'?1.586:1.766;
  fairing.armor(paint,0,0,[-.178,.133,1.322,.057],[.084,.156,1.572,.067],[.152,.111,1.384,.048]);
  fairing.box(ink,s*.077,-.01,0,.023,.203,.929);
  for(let i=-3;i<=3;i++)fairing.box(iron,s*.096,-.01,.121*i,.033,.19,.053);
  for(const j of sides)fairing.box(team,s*.078,-.003,.61*j,.034,.225,.086);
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
  controls.repair.value=repair*(.8+.2*sin(time*15));
  controls.scanY.value=(time*3.58)%3.8-.23;
  controls.power.value=healthK<=0?0:lights?1:.08;
  // Stabilized turret. Inverse bank and grade convert the world-level aim
  // into the local mount frame, so elevation stays true on a hillside.
  euler.set(-pitch,0,-roll,'ZXY');
  aim.set(sin(turret)*cos(elevation),sin(elevation),-cos(turret)*cos(elevation)).applyEuler(euler);
  far.top.rotation.y=top.rotation.y=Math.atan2(-aim.x,-aim.z);
  far.barrel.rotation.x=slide.rotation.x=Math.asin(T.MathUtils.clamp(aim.y,-1,1));
  top.position.y=far.top.position.y=1.95;
  barrel.position.z=.428*recoil;
  // The normal pivot is at the upper bearing. As the hull rolls over,
  // shift smoothly toward its center so the recovery lift stays continuous.
  const pivot=1.95-.585*T.MathUtils.smoothstep(abs(roll),.7,2.65);
  lod.position.set(0,pivot,0).applyEuler(euler);
  lod.position.y-=pivot;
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
  t.box(s===1?0x568e97:0xa54526,X,eye+.011,nose-.171,.183,.064,.012);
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
 h.box(ink,0,1.116,-D-.086,.342,.217,.071,.025);
 crest(h,white,[0,1.123,-D-.125],[-.217,0,0],[0,.199,0]);
 // Tie-down rails on the back deck.
 h.rod(iron,[-.422,.669,D+.097],[.422,.669,D+.097],.05,.05,8);
 for(const s of sides){
  h.box(ink,s*.352,.675,D+.03,.119,.214,.176,.038);
  h.box(silver,s*.352,.729,D+.119,.083,.038,.022);
 }
}

// Sloped cheek inserts, smoke dischargers, tie-downs and field stowage.
// Rigid pieces join the existing turret and deck draws and follow recoil.
function fieldKit(t,h,team,paint,spec,index){
 const {deck,drive,length:L}=spec;
 const bastion=deck==='bastion',dart=deck==='dart',pilot=deck==='pilot',cradle=deck==='cradle';
 const W=bastion?2.78:dart?1.86:cradle?2.18:2.37;
 const H=bastion?.785:dart?.391:pilot?.661:cradle?.36:.551;
 const rear=bastion?1.575:dart?.983:cradle?1.149:1.33;
 const canvas=index%2?0x625947:0x625f49;
 const D=L+.55;
 for(const s of sides){
  const X=s*W*.377;
  if(!dart&&!cradle){
   const length=bastion?2.57:pilot?1.836:2.248;
   const front=-.086-length*.5;
   // The contrasting front panel bends across two changes in slope.
   t.armor(team,X,front,[-.154,.309,.131,.023,.093],[.051,.348,.14,.027,.008],
    [H*.662,.362,.17,.022,.223],[H+.015,.294,.161,.02,.648]);
   t.armor(paint,X,front,[.071,.349,.098,.026,.018],[H*.555,.348,.124,.024,.136]);
   for(const j of sides){
    const x=X+.292*j;
    t.rod(iron,[x,.306,front+.322],[x-.051*j,H+.031,front+.767],.036,.034,6);
   }
   const forward=X+s*(bastion?.569:.401);
   if(index!==6&&index!==16)for(let j=0;j<2;j++){
    const z=front+.405+.276*j, panel=j?team:paint;
    t.armor(ink,forward,z,[-.144,.103,.214,.03],[.069,.174,.271,.026],[H*.718,.094,.221,.034,.129]);
    t.armor(panel,forward+s*.055,z,[-.094,.123,.246,.018],[.061,.161,.271,.021],[H*.666,.119,.232,.021,.127]);
    t.rod(iron,[forward+s*.116,.054,z],[forward+s*.15,.054,z],.036,.036,6);
   }
   // Recessed louvres atop the outer casting.
   t.box(ink,X,H+.101,.399,.236,.021,.222);
   for(let j=-1;j<=1;j++)t.box(iron,X+.071*j,H+.114,.399,.034,.024,.21);
  }else if(!cradle){
   t.armor(team,X,-1.285,[.107,.301,.306,.036],[.148,.327,.219,.031,.067],[H+.005,.206,.151,.029,.903]);
   t.armor(team,X+s*.283,-.673,[-.074,.095,.219,.019],[.12,.124,.261,.017],[.282,.06,.205,.019,.12]);
  }else{
   t.armor(team,X,-.58,[.111,.348,.427,.061],[.26,.342,.342,.042],[.717,.232,.156,.018,.269]);
  }
  // Pitched sets of three tubes on a common bracket. Keep the two heavy
  // rocket pods, the survey rig and the grader's larger set unobstructed.
  if(index!==6&&index!==16&&deck!=='grader'){
   const x=X+s*(dart?.222:cradle?.24:bastion?.535:.324);
   const z=dart?-.156:cradle?.088:-.076, y=H*(cradle?1:.658);
   t.box(iron,x,y,z,.148,.126,.594,.042);
   for(let j=-1;j<=1;j++){
    const a=[x,y,z+j*.186],b=[x+s*(.183+.038*j),y+.257,z+j*.229-.132];
    const p=q=>a.map((u,i)=>u+(b[i]-u)*q);
    t.rod(ink,a,b,.093,.095,9);
    t.rod(iron,p(.43),p(.86),.099,.099,9);
    t.rod(paint,p(.89),p(1.04),.102,.101,9);
    t.rod(soot,p(1.04),p(1.057),.079,.079,9);
   }
  }
  if(drive==='track'||drive==='split'){
   // Tool bins above the track return and tow cable along the fender.
   const x=s*1.445, z=drive==='split'?.872:.583;
   h.box(ink,x,1.379,z,.529,.091,.912,.037);
   h.box(paint,x,1.475,z,.483,.213,.881,.057);
   h.box(iron,x,1.579,z,.512,.051,.916,.061);
   for(const j of sides){
    h.box(ink,x+s*.241,1.509,z+j*.267,.042,.141,.073);
    h.box(silver,x+s*.272,1.54,z+j*.268,.032,.031,.06);
   }
   const points=[[1.321,1.411,-D+.687],[1.562,1.432,-D+.798],[1.621,1.401,-D+1.094],
    [1.612,1.398,-.448],[1.479,1.402,-.282],[1.251,1.478,-.169]];
   let prev;
   for(const p of points){
    p[0]*=s;
    if(prev)h.rod(iron,prev,p,.031,.031,6);
    prev=p;
   }
   for(const v of [-D+1.167,-.76])h.box(ink,s*1.618,1.377,v,.129,.131,.069);
  }
  // External tow fittings at the rear.
  const tx=s*.523;
  h.rod(iron,[tx,1.302,D-.081],[tx,1.353,D+.115],.071,.077,8);
  h.rod(iron,[tx,1.353,D+.115],[tx+s*.326,1.318,D+.122],.033,.033,6);
  h.rod(iron,[tx+s*.326,1.318,D+.122],[tx+s*.326,1.261,D-.062],.033,.033,6);
 }
 // Rolled cover secured to the rear bustle with two canvas straps.
 if(!cradle&&!dart){
  const y=H+.077,z=rear+.044;
  for(const s of sides){
   t.box(iron,.433*s,y-.144,z-.038,.106,.254,.249,.028);
   t.rod(canvas,[0,y,z],[s*.641,y+.015,z],.141,.129,12);
   t.rod(0x433e30,[s*.638,y+.015,z],[s*.66,y+.015,z],.11,.108,12);
   t.rod(canvas,[s*.66,y+.015,z],[s*.664,y+.015,z],.073,.072,12);
   t.rod(0x352f28,[s*.393,y+.01,z],[s*.492,y+.01,z],.144,.146,12);
   t.box(silver,s*.441,y+.026,z+.148,.073,.043,.017);
  }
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
   t.armor(paint,x,.189,[.128,.584,1.796,.16],[.608,.613,1.631,.193],[.883,.472,1.542,.139,.126]);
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
  const dish=new Batch(3);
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
const rotor=unpack('MQGwBAAAQAF1BHMBQAF1BHMBcP6wBAAAcP7LA8ECQAHLA8ECcP7BAssDQAHBAssDcP5zAXUEQAFzAXUEcP4AALAEQAEAALAEcP6N/nUEQAGN/nUEcP4//csDQAE//csDcP41/MECQAE1/MECcP6L+3MBQAGL+3MBcP5Q+wAAQAFQ+wAAcP6L+43+QAGL+43+cP41/D/9QAE1/D/9cP4//TX8QAE//TX8cP6N/ov7QAGN/ov7cP4AAFD7QAEAAFD7cP5zAYv7QAFzAYv7cP7BAjX8QAHBAjX8cP7LAz/9QAHLAz/9cP51BI3+QAF1BI3+cP5lBx0BQAE0CAAAQAHNB4kCQAEVBrAAQAEVBgAAQAGjBtIEQAF1BrEEQAHcBiIEQAENBgUDQAG+BHIDQAENBj8FQAHSBKMGQAG+BNIEQAGJAs0HQAFYA7AGQAGJApMFQAHhAckFQAE6AWAHQAEAADQIQAE6AQAGQAEA/7AGQAEw/pMFQAEw/s0HQAF3/c0HQAGJ/ZcHQAHh/GAHQAEu+6MGQAHh/AAGQAF8+yIEQAEU+5MDQAGs+j8FQAFd+dIEQAFd+XIDQAEz+IkCQAGs+gUDQAFV+R0BQAEk+gAAQAEF+LAAQAHM9wAAQAEF+AAAQAEF+FD/QAEz+Hf9QAFV+eP+QAGs+vv8QAEU+238QAFd+Y78QAFd+S77QAF8+977QAGs+sH6QAEu+135QAHh/AD6QAEw/m36QAHh/KD4QAF3/TP4QAGJ/Wn4QAEA/1D5QAEw/jP4QAEAAMz3QAE6AQD6QAHhATf6QAE6AaD4QAGJAjP4QAFYA1D5QAHSBF35QAGJAm36QAG+BC77QAG+BI78QAENBsH6QAGjBi77QAF1Bk/7QAHcBt77QAHNB3f9QAENBvv8QAEVBlD/QAFlB+P+QAEuCQAAlgC7CNYClgBtB2UFlgBlBW0HlgDWArsIlgAAAC4JlgAq/bsIlgCb+m0HlgCT+GUFlgBF99YClgDS9gAAlgBF9yr9lgCT+Jv6lgCb+pP4lgAq/UX3lgAAANL2lgDWAkX3lgBlBZP4lgBtB5v6lgC7CCr9lgAoCgAAlgCpCSMDlgA3CPgFlgD4BTcIlgAjA6kJlgAAACgKlgDd/KkJlgAI+jcIlgDJ9/gFlgBX9iMDlgDY9QAAlgBX9t38lgDJ9wj6lgAI+sn3lgDd/Ff2lgAAANj1lgAjA1f2lgD4Bcn3lgA3CAj6lgCpCd38lgAoCgAAXgGpCSMDXgE3CPgFXgH4BTcIXgEjA6kJXgEAACgKXgHd/KkJXgEI+jcIXgHJ9/gFXgFX9iMDXgHY9QAAXgFX9t38XgHJ9wj6XgEI+sn3XgHd/Ff2XgEAANj1XgEjA1f2XgH4Bcn3XgE3CAj6XgGpCd38XgHgCwAAXgFLC6sDXgGbCfsGXgH7BpsJXgGrA0sLXgEAAOALXgFV/EsLXgEF+ZsJXgFl9vsGXgG19KsDXgEg9AAAXgG19FX8XgFl9gX5XgEF+WX2XgFV/LX0XgEAACD0XgGrA7X0XgH7BmX2XgGbCQX5XgFLC1X8XgGADAAAyADjC90DyAAdClkHyABZBx0KyADdA+MLyAAAAIAMyAAj/OMLyACn+B0KyADj9VkHyAAd9N0DyACA8wAAyAAd9CP8yADj9af4yACn+OP1yAAj/B30yAAAAIDzyADdAx30yABZB+P1yAAdCqf4yADjCyP8yACADAAAcP7jC90DcP4dClkHcP5ZBx0KcP7dA+MLcP4AAIAMcP4j/OMLcP6n+B0KcP7j9VkHcP4d9N0DcP6A8wAAcP4d9CP8cP7j9af4cP6n+OP1cP4j/B30cP4AAIDzcP7dAx30cP5ZB+P1cP4dCqf4cP7jCyP8cP40CAAAcP5lBx0BcP4VBrAAcP4VBgAAcP7cBiIEcP51BrEEcP4NBgUDcP6+BHIDcP4NBj8FcP6+BNIEcP5YA7AGcP6JAs0HcP6JApMFcP7hAckFcP46AWAHcP46AQAGcP4w/s0HcP6J/ZcHcP4A/7AGcP4w/pMFcP7h/GAHcP7h/AAGcP6s+j8FcP5d+dIEcP58+yIEcP4U+5MDcP5d+XIDcP6s+gUDcP4k+gAAcP5V+R0BcP4F+LAAcP4F+AAAcP4F+FD/cP5V+eP+cP4U+238cP6s+vv8cP5d+Y78cP5d+S77cP58+977cP6s+sH6cP4w/m36cP7h/AD6cP7h/KD4cP6J/Wn4cP4A/1D5cP4w/jP4cP7hATf6cP46AQD6cP46AaD4cP6JAjP4cP6JAm36cP5YA1D5cP6+BI78cP6+BC77cP4NBsH6cP51Bk/7cP4NBvv8cP7cBt77cP4VBlD/cP5lB+P+cP4VBgAA2P91BrEE2P/hAckF2P+J/ZcH2P8U+5MD2P8F+AAA2P8U+2382P+J/Wn42P/hATf62P91Bk/72P8AAAEAAgAAAAIAAwABAAQABQABAAUAAgAEAAYABwAEAAcABQAGAAgACQAGAAkABwAIAAoACwAIAAsACQAKAAwADQAKAA0ACwAMAA4ADwAMAA8ADQAOABAAEQAOABEADwAQABIAEwAQABMAEQASABQAFQASABUAEwAUABYAFwAUABcAFQAWABgAGQAWABkAFwAYABoAGwAYABsAGQAaABwAHQAaAB0AGwAcAB4AHwAcAB8AHQAeACAAIQAeACEAHwAgACIAIwAgACMAIQAiACQAJQAiACUAIwAkACYAJwAkACcAJQAmAAAAAwAmAAMAJwAoACkAKgArACgAKgArACoAAQArAAEAAAArAAAALAAtAC4ALwAwADEABAAwAAQAAQAwAAEAKgAvADAAKgAvACoALQAyAC4ALQAyAC0AMwA0ADIAMwA0ADMABgA0AAYABAAEADEANAAzADUANgAzADYANwA3ADgACAAzADcACAAzAAgABgA5ADUAOgA7ADkAOgA7ADoACgA7AAoACAA7AAgAOAA8AD0ADAA8AAwACgA8AAoAOgA+ADwAOgA+ADoAPwA+AD8AQABBAEAAPwBBAD8AQgBDAEEAQgBDAEIADgBDAA4ADAAMAD0AQwBEAEUAEABEABAADgBGAEQADgBGAA4AQgBGAEIARwBIAEcASQBKAEgASQBKAEkAEgBKABIAEABKABAARQBLAEwAFABLABQAEgBLABIASQBNAEsASQBNAEkATgBOAE8ATQBQAE8ATgBQAE4AUQBSAFAAUQBSAFEAFgBSABYAFAAUAEwAUgBTAFQAGABTABgAFgBVAFMAFgBVABYAUQBRAFYAVQAYAFQAVwBYAFYAWQBXAFgAWQAYAFcAWQAYAFkAGgBaAFsAHABaABwAGgBaABoAWQBcAFoAWQBcAFkAXQBdAF4AXAAcAFsAXwBgAF4AXQBgAF0AYQBfAGAAYQAcAF8AYQAcAGEAHgBiAGMAIABiACAAHgBkAGIAHgBkAB4AYQBhAGUAZABmAGUAZwBoAGYAZwBoAGcAIgBjAGgAIgBjACIAIABpAGoAJABpACQAIgBpACIAZwBrAGkAZwBrAGcAbABsAG0AawBuAG0AbABuAGwAbwBwAG4AbwBwAG8AJgBqAHAAJgBqACYAJABxACwAAABxAAAAJgByAHEAJgByACYAbwBvACkAcgBzAHQAKgBzACoAKQB0AHUALQB0AC0AKgB1AHYAMwB1ADMALQB2AHcANQB2ADUAMwB3AHgAOgB3ADoANQB4AHkAPwB4AD8AOgB5AHoAQgB5AEIAPwB6AHsARwB6AEcAQgB7AHwASQB7AEkARwB8AH0ATgB8AE4ASQB9AH4AUQB9AFEATgB+AH8AVgB+AFYAUQB/AIAAWQB/AFkAVgCAAIEAXQCAAF0AWQCBAIIAYQCBAGEAXQCCAIMAZQCCAGUAYQCDAIQAZwCDAGcAZQCEAIUAbACEAGwAZwCFAIYAbwCFAG8AbACGAHMAKQCGACkAbwCHAIgAdACHAHQAcwCIAIkAdQCIAHUAdACJAIoAdgCJAHYAdQCKAIsAdwCKAHcAdgCLAIwAeACLAHgAdwCMAI0AeQCMAHkAeACNAI4AegCNAHoAeQCOAI8AewCOAHsAegCPAJAAfACPAHwAewCQAJEAfQCQAH0AfACRAJIAfgCRAH4AfQCSAJMAfwCSAH8AfgCTAJQAgACTAIAAfwCUAJUAgQCUAIEAgACVAJYAggCVAIIAgQCWAJcAgwCWAIMAggCXAJgAhACXAIQAgwCYAJkAhQCYAIUAhACZAJoAhgCZAIYAhQCaAIcAcwCaAHMAhgCbAJwAiACbAIgAhwCcAJ0AiQCcAIkAiACdAJ4AigCdAIoAiQCeAJ8AiwCeAIsAigCfAKAAjACfAIwAiwCgAKEAjQCgAI0AjAChAKIAjgChAI4AjQCiAKMAjwCiAI8AjgCjAKQAkACjAJAAjwCkAKUAkQCkAJEAkAClAKYAkgClAJIAkQCmAKcAkwCmAJMAkgCnAKgAlACnAJQAkwCoAKkAlQCoAJUAlACpAKoAlgCpAJYAlQCqAKsAlwCqAJcAlgCrAKwAmACrAJgAlwCsAK0AmQCsAJkAmACtAK4AmgCtAJoAmQCuAJsAhwCuAIcAmgCvALAAnACvAJwAmwCwALEAnQCwAJ0AnACxALIAngCxAJ4AnQCyALMAnwCyAJ8AngCzALQAoACzAKAAnwC0ALUAoQC0AKEAoAC1ALYAogC1AKIAoQC2ALcAowC2AKMAogC3ALgApAC3AKQAowC4ALkApQC4AKUApAC5ALoApgC5AKYApQC6ALsApwC6AKcApgC7ALwAqAC7AKgApwC8AL0AqQC8AKkAqAC9AL4AqgC9AKoAqQC+AL8AqwC+AKsAqgC/AMAArAC/AKwAqwDAAMEArQDAAK0ArADBAMIArgDBAK4ArQDCAK8AmwDCAJsArgDDAMQAsADDALAArwDEAMUAsQDEALEAsADFAMYAsgDFALIAsQDGAMcAswDGALMAsgDHAMgAtADHALQAswDIAMkAtQDIALUAtADJAMoAtgDJALYAtQDKAMsAtwDKALcAtgDLAMwAuADLALgAtwDMAM0AuQDMALkAuADNAM4AugDNALoAuQDOAM8AuwDOALsAugDPANAAvADPALwAuwDQANEAvQDQAL0AvADRANIAvgDRAL4AvQDSANMAvwDSAL8AvgDTANQAwADTAMAAvwDUANUAwQDUAMEAwADVANYAwgDVAMIAwQDWAMMArwDWAK8AwgDXANgAxADXAMQAwwDYANkAxQDYAMUAxADZANoAxgDZAMYAxQDaANsAxwDaAMcAxgDbANwAyADbAMgAxwDcAN0AyQDcAMkAyADdAN4AygDdAMoAyQDeAN8AywDeAMsAygDfAOAAzADfAMwAywDgAOEAzQDgAM0AzADhAOIAzgDhAM4AzQDiAOMAzwDiAM8AzgDjAOQA0ADjANAAzwDkAOUA0QDkANEA0ADlAOYA0gDlANIA0QDmAOcA0wDmANMA0gDnAOgA1ADnANQA0wDoAOkA1QDoANUA1ADpAOoA1gDpANYA1QDqANcAwwDqAMMA1gDXAOsA7ADXAOwA2ADtAO4AAwDtAAMAAgDsAO0AAgDsAAIA2ADvAPAA2QDxAO8A2QDxANkA2ADxANgAAgDxAAIABQDxAAUA8gDZAPAA8wDZAPMA9ADZAPQA2gD0APIABQD0AAUABwD0AAcA2gD1APYA2wD1ANsA2gD3APUA2gD3ANoABwD3AAcACQD3AAkA+ADbAPYA+QDbAPkA3AD6APgACQD6AAkACwD5APoACwD5AAsA3AD7APwA3QD9APsA3QD9AN0A3AD9ANwACwD+AP0ACwD+AAsADQDdAPwA/wDdAP8AAAHdAAAB3gAAAf4ADQAAAQ0ADwAAAQ8A3gABAQIB3wABAd8A3gADAQEB3gADAd4ADwAEAQMBDwAEAQ8AEQDfAAIBBQHfAAUB4AAGAQQBEQAGAREAEwAFAQYBEwAFARMA4AAVAAcBCAEVAAgBEwAJAQoB4QAIAQkB4QAIAeEA4AAIAeAAEwDhAAoBCwHhAAsBDAHhAAwB4gAMAQcBFQAMARUAFwAMARcA4gAZAA0BDgEPARAB4wAPAeMA4gAOAQ8B4gAZAA4B4gAZAOIAFwARAQ0BGQARARkAGwASAREBGwASARsA5AASAeQA4wASAeMAEAEdABMBFAEdABQBGwAVARYB5QAUARUB5QAUAeUA5AAUAeQAGwAXARMBHQAXAR0AHwAXAR8A5gAYARcB5gAYAeYA5QDlABYBGAEhABkBGgEbARwB5wAbAecA5gAaARsB5gAhABoB5gAhAOYAHwAdARkBIQAdASEAIwAeAR0BIwAeASMA6AAcAR4B6AAcAegA5wAlAB8BIAElACABIwAhASIB6QAgASEB6QAgAekA6AAgAegAIwAjAR8BJQAjASUAJwAjAScA6gAkASMB6gAiASQB6gAiAeoA6QADAO4AJQEmAesA1wAmAdcA6gAlASYB6gADACUB6gADAOoAJwDsAOsAKQDsACkAKADtAOwAKADtACgAKwAnAXEAJQEnASUB7gAnAe4A7QAnAe0AKwAnASsALAAnASwAcQAmASUBcQAmAXEAcgDrACYBcgDrAHIAKQAoATIA8wAoAfMA8AAoAfAA7wAoAe8ALwAoAS8ALgAoAS4AMgD0APMAMgD0ADIANADyAPQANADyADQAMQDxAPIAMQDxADEAMADvAPEAMADvADAALwD2APUANgD2ADYANQD5APYANQD5ADUAOQD6APkAOQD6ADkAOwApAfcA+AApAfgA+gApAfoAOwApATsAOAApATgANwApATcA9wD1APcANwD1ADcANgD7AP0APAD7ADwAPgAqAUEA/wAqAf8A/AAqAfwA+wAqAfsAPgAqAT4AQAAqAUAAQQAAAf8AQQAAAUEAQwD+AAABQwD+AEMAPQD9AP4APQD9AD0APAABAQMBRAABAUQARgACAQEBRgACAUYARwAFAQIBRwAFAUcASAAGAQUBSAAGAUgASgArAQMBBAErAQQBBgErAQYBSgArAUoARQArAUUARAArAUQAAwEIAQcBTAAIAUwASwAJAQgBSwAJAUsATQAsAVAACwEsAQsBCgEsAQoBCQEsAQkBTQAsAU0ATwAsAU8AUAAMAQsBUAAMAVAAUgAHAQwBUgAHAVIATAAtAQ4BDQEtAQ0BEQEtAREBVwAtAVcAVAAtAVQAUwAtAVMADgEPAQ4BUwAPAVMAVQAQAQ8BVQAQAVUAVgASARABVgASAVYAWAARARIBWAARAVgAVwATARcBXwATAV8AWwAUARMBWwAUAVsAWgAVARQBWgAVAVoAXAAuAWAAGAEuARgBFgEuARYBFQEuARUBXAAuAVwAXgAuAV4AYAAXARgBYAAXAWAAXwAdAR4BZgAdAWYAaAAvARoBGQEvARkBHQEvAR0BaAAvAWgAYwAvAWMAYgAvAWIAGgEbARoBYgAbAWIAZAAcARsBZAAcAWQAZQAeARwBZQAeAWUAZgAjASQBbgAjAW4AcAAfASMBcAAfAXAAagAgAR8BagAgAWoAaQAhASABaQAhAWkAawAwAW4AJAEwASQBIgEwASIBIQEwASEBawAwAWsAbQAwAW0AbgA=');
// cage = revolve([(.155,-.355),(.155,.355),(.209,.355),(.235,.318),(.235,-.24),(.19,-.355),(.155,-.355)],segs=12) | cut(box(.68,.25,.11,rot=(0,30,0)),at=[(0,0,i*.18) for i in (-1,0,1)]) | mat("brushed_steel")
const cage=unpack('ygAOBgAA/vI+BQcDdvM+BQcDIvIOBgAAIvI+BQcDbPgOBgAA9PcOBgAABvo+BQcDfvo+BQcDdP8OBgAA/P4OBgAADgE+BQcDhgE+BQcDfAYOBgAABAYOBgAA3g0+BQcD3g1jA+IEiPQHAz4FIvJjA+IEfvljA+IEkPtjA+IEhgBjA+IEmAJMA/kEiP5jA+IEjgcHAz4F3g0AAA4G3g0AAA4GIvL5/D4F3g35/D4FIvKd/OIEcvjC+gcDhPnC+gcDIvK0/PkEeAGd/OIEaP2d/OIEeAud/OIEggad/OIEcASd/OIEev/C+gcD3g3C+gcDigzC+gcDlAfC+gcDggXC+gcDjADC+gcDev7y+QAA/Pny+QAAIvLy+QAA8v7y+QAABAHy+QAA+gXy+QAADAjy+QAAAg3y+QAA3g3C+vn8hPnC+vn8IvLC+vn8ev7C+vn8jADC+vn8ggXC+vn8lAfC+vn8igzC+vn83g2d/B77cvj5/ML6IvKd/B77aP2d/B77ev+d/B77cASd/B77ggad/B77eAv5/ML63g20/Af7eAEAAPL53g0AAPL5IvIHA8L63g0HA8L6IvJjAx77iPQ+Bfn8dvM+Bfn8IvJMAwf7iP5jAx77fvljAx77jgdjAx77mAJjAx77hgBjAx77kPs+Bfn83g0+Bfn8fAY+Bfn8hgE+Bfn8dP8+Bfn8fvo+Bfn8bPgqCAAA3g0SBxUE3g0VBBIH3g0AACoI3g3r+xIH3g3u+BUE3g11+FEC3g11+AAA3g11+K/93g3u+Ov73g3r++743g0AANb33g0VBO743g0SB+v73g0uCQAAbAzzB5cEbAyXBPMHbAwAAC4JbAxp+/MHbAxH+eIEZQ3P+CcEqg1Y+OIEbAzP+Nn7qg1H+R77ZQ1p+w34bAxY+B77bAwAANL2bAyXBA34bAzzB2n7bAxbCBMDoPbzB5cE3PbzB5cE7vguCQAAOPguCQAAoPYuCQAALv3zB5cE5P3zB5cE9v8uCQAAQP8uCQAANgTzB5cE7ASoB+IEB/eoB+IEoPaXBPMHoPaoB+IEGfmoB+IEFwWoB+IEIQCoB+IED/4AAC4JoPZp+/MHoPYN+JcEoPYN+JcEFPtY+OIE6fpY+OIE3/8N+JcECgAN+JcEHAJY+OIE8QFY+OIE5wYN+JcEEgcN+JcEJAlY+OIE+QjI+FIFWQXS9gAAyvvS9gAAoPbS9gAAwADS9gAA0gLS9gAAyAfS9gAA2gkN+Gn7FPsN+Gn7oPYN+Gn7CgAN+Gn7HAIN+Gn7EgcN+Gn7JAlY+B776fpp+w34oPZe+Rj6HAFY+B773/9Y+B775wZY+B778QFY+B77+QgAANL2oPaXBA34oPaoBx77B/fzB2n73PbzB2n77vioBx77GfmoBx77D/7zB2n75P3zB2n79v+oBx77IQDkBlr6o/2oBx77oPaoBx77FwXzB2n77ARbCO38oPacBtEDrPJyBwAAMfJsBwAAIvJtBrYDIvIHCQAAPfbMBeIEJPO2A20GIvIAAGwHIvJK/G0GIvKT+bYDIvKU+AAAIvKT+Ur8IvJK/JP5IvIAAJT4IvK2A5P5IvJtBkr8IvKcBi/8rPLMBR77JPMf+f0AfA0AAAEAAgAAAAIAAwAEAAUABgAEAAYABwAIAAkACgAIAAoACwAMAA0ADgAMAA4ADwACAAEAEAACABAAEQASAAQABwASAAcAEwAUAAgACwAUAAsAFQAWABQAFQAWABUAFwAWABcAGAAWABgAEQAWABEAEAAWABAAEgAWABIAEwAWABMAFAAXAAwADwAXAA8AGAAYABkAGgAYABoAEQAZABsAHAAZABwAGgAdAB4AHwAdAB8AHAAgACEAHQAgAB0AHAAgABwAGwAgABsAIgAgACIAIwAgACMAJAAgACQAJQAgACUAIQAbACYAJwAbACcAIgAjACgAKQAjACkAJAAhACUAKgAhACoAKwAeACwALQAeAC0AHwAuACsAKgAuACoALwAwACkAKAAwACgAMQAyACcAJgAyACYAMwAsADQANQAsADUALQA2AC4ALwA2AC8ANwA4ADAAMQA4ADEAOQA6ADIAMwA6ADMAOwA1ADQAPAA1ADwAPQA+ADYANwA+ADcAPwBAADgAOQBAADkAQQBCADoAOwBCADsAQwBEAEEAQgBEAEIAQwBEAEMAPQBEAD0APABEADwAPgBEAD4APwBEAD8AQABEAEAAQQBDAEUARgBDAEYAPQBFAEcASABFAEgARgBJAEoASwBJAEsASABMAE0ASQBMAEkASABMAEgARwBMAEcATgBMAE4ATwBMAE8AUABMAFAAUQBMAFEATQBHAFIAUwBHAFMATgBPAFQAVQBPAFUAUABNAFEAVgBNAFYAVwBKAAAAAwBKAAMASwAFAFcAVgAFAFYABgAJAFUAVAAJAFQACgANAFMAUgANAFIADgBYAFkADwBYAA8ADgBZAFoAGABZABgADwBaAFsAGQBaABkAGABbAFwAGwBbABsAGQBcAF0AJgBcACYAGwBeAF8AMwBeADMAJgBeACYAXQBfAGAAYQBfAGEAOwBfADsAMwBhAGIAQwBhAEMAOwBiAGMARQBiAEUAQwBjAGQARwBjAEcARQBkAGUAUgBkAFIARwBlAFgADgBlAA4AUgBmAGcAWQBmAFkAWABnAGgAWgBnAFoAWQBoAGkAWwBoAFsAWgBpAGoAXABpAFwAWwBrAGwAXQBrAF0AXABtAGsAXABtAFwAagBsAF4AXQBgAG4AYQBhAG4AbwBhAG8AcABhAHAAYgBvAHEAcABwAHIAYwBwAGMAYgByAHMAZAByAGQAYwBzAHQAZQBzAGUAZAB0AGYAWAB0AFgAZQB1AHYAdwB1AHcAeAB1AHgAeQB6AHsAfAB6AHwAfQB+AH8AZwB+AGcAZgB3AHYAgACAAIEAggB3AIAAggB3AIIAgwCCAGgAZwCCAGcAhABnAH8AhACCAIQAhQCCAIUAfACCAHwAhgB8AHsAhgCCAIYAgwCCAIcAaQCCAGkAaACHAIgAagCHAGoAaQCJAIoAiwCMAI0AjgCMAI4AjwCQAJEAkgCQAJIAkwCUAJMAbQCUAG0AagCUAGoAiwCUAIsAjACUAIwAjwCUAI8AkACUAJAAkwCJAIsAagCJAGoAiACVAIoAiQCVAIkAlgCNAJcAmACNAJgAjgCRAJkAmgCRAJoAkgCbAJUAlgCbAJYAnACXAJ0AngCXAJ4AmACZAJ8AoACZAKAAmgChAJsAnAChAJwAogCjAKQAoQCjAKEAogCjAKIAcACjAHAApQCjAKUApgCjAKYApABwAHEApwCnAKAAnwBwAKcAnwBwAJ8ApQCkAKYAngCkAJ4AnQCiAKgAcgCiAHIAcACoAKkAcwCoAHMAcgCqAKsArACqAKwArQCuAK8AsACuALAAsQCyALMAqgCyAKoArQCyAK0ArgCyAK4AsQCyALEAtACyALQAcwCyAHMAqQCyAKkAswC0ALUAdAC0AHQAcwCrALYAeQCrAHkAeACrAHgArACvAHoAfQCvAH0AsAC1AH4AZgC1AGYAdAC3ALgAuQC3ALkAugC7AHUAeQC8ALcAugC8ALoAvQCBALwAvQCBAL0AggC9AL4AhwC9AIcAggC+AL8AiAC+AIgAhwC/AMAAiQC/AIkAiADAAMEAlgDAAJYAiQDBAMIAnADBAJwAlgDCAMMAogDCAKIAnADDAMQAqADDAKgAogDEAMUAqQDEAKkAqADGAMcAyADGAMgAxQDIALMAqQDIAKkAxQC4AMcAxgC4AMYAuQC2ALsAeQADAAIAugADALoAuQACABEAvQACAL0AugARABoAvgARAL4AvQAaABwAvwAaAL8AvgAcAB8AwAAcAMAAvwAfAC0AwQAfAMEAwAAtADUAwgAtAMIAwQA1AD0AwwA1AMMAwgA9AEYAxAA9AMQAwwBGAEgAxQBGAMUAxABIAEsAxgBIAMYAxQBLAAMAuQBLALkAxgC8ABAAAQC4ALcAvAC4ALwAAQC4AAEAAADIAMcAuADIALgAAADIAAAASgBKAEkAyAAeAB0AiwAsAB4AiwCKAJUAmwCKAJsAoQCKAKEANACKADQALACKACwAiwChADwANACqAE0AVwCqAFcABQC7ALYAqwC7AKsAqgC7AKoABQC7AAUABACAAHYAdQCAAHUAuwCAALsABACAAAQAEgCMACEAKwCkAJ0AlwCkAJcAjQCkAI0AjACkAIwAKwCkACsALgA2AD4ApAAuADYApAChAKQAPgChAD4APACqALMAyACqAMgASQCqAEkATQC8AIEAgAC8AIAAEgC8ABIAEACMAIsAHQCMAB0AIQCDABMABwCDAAcABgCtAKwAeACtAHgAdwCtAHcAgwCtAIMABgCtAAYAVgBWAFEArQAqACUAjwAvACoAjwCOAJgAngCOAJ4ApgCOAKYANwCOADcALwCOAC8AjwCmAD8ANwCuAFAAVQCuAFUACQB6AK8ArgB6AK4ACQB6AAkACACGAHsAegCGAHoACACGAAgAFACQACQAKQClAJ8AmQClAJkAkQClAJEAkAClAJAAKQClACkAMAA4AEAApQAwADgApQCmAKUAQACmAEAAPwCuAK0AUQCuAFEAUACDAIYAFACDABQAEwCQAI8AJQCQACUAJACFABUACwCFAAsACgCxALAAfQCxAH0AfACxAHwAhQCxAIUACgCxAAoAVABUAE8AsQAoACMAkwAxACgAkwCSAJoAoACSAKAApwCSAKcAOQCSADkAMQCSADEAkwCnAEEAOQC0AE4AUwC0AFMADQB+ALUAtAB+ALQADQB+AA0ADACEAH8AfgCEAH4ADACEAAwAFwBrACIAJwDJAG4AYADJAGAAXwDJAF8AXgDJAF4AbADJAGwAawDJAGsAJwDJACcAMgDJADIAbgA6AG8AbgA6AG4AMgA6AEIAbwCnAHEAbwCnAG8AQgCnAEIAQQC0ALEATwC0AE8ATgCFAIQAFwCFABcAFQBrAG0AkwBrAJMAIwBrACMAIgA=');
// vent = box(.78,.45,.085) | bevel(vertical,.08) | bevel(top_rim,.018) | cut(box(.054,.32,.3),at=[(.086*i,0,0) for i in range(-3,4)]) | mat("brushed_steel")
const vent=unpack('WQDk8zb3V/7E8Fb6V/7E8KoFV/7k88oIV/7e9EAGV/7e9MD5V/769kAGV/4AAG/5V/769sD5V/46+MD5V/5W+sD5V/6W+8D5V/6y/cD5V/7y/sD5V/4OAcD5V/5OAsD5V/5qBMD5V/6qBcD5V/7GB8D5V/4GCcD5V/4iC8D5V/4cDDb3V/5c9+IGV/5W+kAGV/46+EAGV/7h+eIGV/6y/UAGV/6W+0AGV/6K/0QHV/4cDMoIV/4OAUAGV/7y/kAGV/75BOIGV/5qBEAGV/5OAkAGV/5+B+IGV/7GB0AGV/6qBUAGV/4CCuIGV/4iC0AGV/4GCUAGV/48D6oFV/48D1b6V/548V8FqQF48aH6qQEv9Or3qQHe9MD5qQHe9EAGqQEv9BYIqQEAAIX5qQHRC+r3qQEiC8D5qQEGCcD5qQHGB8D5qQGqBcD5qQFqBMD5qQFOAsD5qQEOAcD5qQHy/sD5qQGy/cD5qQGW+8D5qQFW+sD5qQE6+MD5qQH69sD5qQH69kAGqQE6+EAGqQFW+kAGqQGW+0AGqQGy/UAGqQHy/kAGqQEOAUAGqQFOAkAGqQFqBEAGqQGqBUAGqQHGB0AGqQEGCUAGqQEiC0AGqQGIDqH6qQGIDl8FqQHRCxYIqQEAAHsGqQEcDDb39QDk8zb39QAcDMoI9QDk88oI9QDE8KoF9QDE8Fb69QA8D6oF9QA8D1b69QAAAAEAAgAAAAIAAwAAAAMABAAAAAQABQADAAYABAAHAAAABQAHAAUACAAHAAgACQAHAAkACgAHAAoACwAHAAsADAAHAAwADQAHAA0ADgAHAA4ADwAHAA8AEAAHABAAEQAHABEAEgAHABIAEwAHABMAFAAHABQAFQAHABUAAAAWAAMAFwAWABcAGAAWABgABgAWAAYAAwAIAAYAGAAIABgACQAZAAMAGgAZABoAGwAZABsAFwAZABcAAwAKABcAGwAKABsACwAcAB0AHgAcAB4AHwAcAB8AGgAcABoAAwAcAAMAHQAMABoAHwAMAB8ADQAgAB0AIQAgACEAIgAgACIAHgAgAB4AHQAOAB4AIgAOACIADwAjAB0AJAAjACQAJQAjACUAIQAjACEAHQAQACEAJQAQACUAEQAmAB0AJwAmACcAKAAmACgAJAAmACQAHQASACQAKAASACgAEwAUACcAHQAUAB0AKQAUACkAKgAUACoAFQArACwALQArAC0ALgArAC4ALwArAC8AMAAxAC0AMgAxADIAMwAxADMANAAxADQANQAxADUANgAxADYANwAxADcAOAAxADgAOQAxADkAOgAxADoAOwAxADsAPAAxADwAPQAxAD0APgAxAD4APwAxAD8ALgAxAC4ALQBAAD8APgBAAD4AQQBCAD0APABCADwAQwBEADsAOgBEADoARQBGADkAOABGADgARwBIADcANgBIADYASQBKADUANABKADQASwBMADMAMgBMADIATQBMAE0ATgBMAE4ATwBQAEsATABQAEwATwBQAE8AMABQADAALwBQAC8AQABQAEAAQQBQAEEAQgBQAEIAQwBQAEMARABQAEQARQBQAEUARgBQAEYARwBQAEcASABQAEgASQBQAEkASgBQAEoASwAAABUAUQAAAFEAUgBTAB0AAwBTAAMAVABVAAIAAQBVAAEAVgAqACkAVwAqAFcAWAAAAFIAVgAAAFYAAQAqAFgAUQAqAFEAFQBUAAMAAgBUAAIAVQBXACkAHQBXAB0AUwBRADIALQBRAC0AUgBSAC0ALABSACwAVgBYAE0AMgBYADIAUQBYAFcATgBYAE4ATQBOAFcAUwBOAFMATwBPAFMAVABPAFQAMAAwAFQAVQAwAFUAKwAsACsAVQAsAFUAVgAuAD8ACAAuAAgABQBAAC8ABABAAAQABgAvAC4ABQAvAAUABAA/AEAABgA/AAYACAA+AD0ACgA+AAoACQBCAEEAGABCABgAFwBBAD4ACQBBAAkAGAA9AEIAFwA9ABcACgA8ADsADAA8AAwACwBEAEMAGwBEABsAGgBDADwACwBDAAsAGwA7AEQAGgA7ABoADAA6ADkADgA6AA4ADQBGAEUAHwBGAB8AHgBFADoADQBFAA0AHwA5AEYAHgA5AB4ADgA4ADcAEAA4ABAADwBIAEcAIgBIACIAIQBHADgADwBHAA8AIgA3AEgAIQA3ACEAEAA2ADUAEgA2ABIAEQBKAEkAJQBKACUAJABJADYAEQBJABEAJQA1AEoAJAA1ACQAEgA0ADMAFAA0ABQAEwBMAEsAKABMACgAJwBLADQAEwBLABMAKAAzAEwAJwAzACcAFAA=');
