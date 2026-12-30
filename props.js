// Field kit: instanced prefabs, local collision bins and detachable, settling fragments.
import * as T from './lib/three.js';

const tau=Math.PI*2, V=T.Vector3, col=c=>new T.Color(c), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function random(s) {
  return ()=>{s=(s+0x6D2B79F5)|0;let x=Math.imul(s^s>>>15,s|1);x^=x+Math.imul(x^x>>>7,x|61);return ((x^x>>>14)>>>0)/4294967296;};
}

// Draw individual conifer sprays into an alpha texture. Each whorl uses tilted,
// overlapping, two-sided sprays, so they retain their volume from above.
function leaves(kind,snow) {
  const r=random(80312), c=document.createElement('canvas'), n=c.width=c.height=512, g=c.getContext('2d');
  g.lineCap='round';
  function line(x,y,u,v,w,shade) {
    g.strokeStyle='rgb('+shade+','+shade+','+shade+')';g.lineWidth=w;
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  const snowTop=()=>snow&&r()>.42;
  if(kind==='crown'){
    c.height=1024;g.lineCap='round';
    for(let row=0;row<54;row++){
      const frac=row/54,side=row%2?1:-1;
      const x=256,y=868-808*frac+r()*24;
      const reach=(.71+.36*r())*(165*Math.pow(1-frac,.83)+6);
      const u=x+reach*side,v=y+reach*(.18+.4*r())-24;
      line(x,y,u,v,4-3*frac,105);
      for(let j=0;j<23;j++){
        const k=r(),ox=x+(u-x)*k,oy=y+(v-y)*k+Math.sin(k*Math.PI)*14;
        const dx=side*(.4+.8*r()),dy=.49-r()*.98,span=(26+37*r())*(1-.81*frac);
        const bx=ox+dx*span,by=oy+dy*span+14;
        const shade=81+117*k+52*r();
        line(ox,oy,bx,by,3,shade);
        for(let i=0;i<10;i++){
          const t=r(),a=ox+(bx-ox)*t,b=oy+(by-oy)*t;
          line(a,b,a+side*r()*17,b+21*(r()-.56),1.2+2.3*r(),shade*.65+r()*94);
        }
      }
    }
    return new T.CanvasTexture(c);
  }
  line(n/2,510,257,20,8,155);
  if(kind==='oak') {
    for(let i=0;i<64;i++){
      let a=r()*tau,d=188*Math.sqrt(r()),x=256+d*Math.sin(a),y=240+d*Math.cos(a);
      line(256,477,x,y,4,139);
      for(let j=0;j<14;j++){
        let b=r()*tau,u=x+Math.cos(b)*46*r(),v=y+Math.sin(b)*54*r();
        line(u,v,u+Math.cos(b)*14,v+Math.sin(b)*17,4+r()*5,snowTop()?255:145+r()*110);
      }
    }
  } else for(let i=0;i<39;i++){
    const sign=i%2?1:-1,f=(i+r())/40,x=256,y=501-f*461;
    let reach=(.76+r()*.27)*(kind==='palm'?205*Math.pow(Math.sin((.04+.91*f)*Math.PI),.55):155*(1-.82*f));
    let u=x+sign*reach,v=y-(kind==='palm'?(f-.4)*155:reach*.86+13);
    line(x,y,u,v,kind==='palm'?6+r()*7:5,160+r()*95);
    if(kind==='palm')continue;
    for(let j=0;j<9;j++){
      let p=r(),b=x+p*(u-x),d=y+p*(v-y),s=sign*(j%2?1:-1);
      let l=(32+r()*63)*(1-.65*f)*(1-.46*p),w=b+l*sign*.8+s*l*.63,h=d-l*.78+sign*s*l*.73;
      line(b,d,w,h,1.5+r()*2.2,snowTop()?255:136+108*r());
      for(let t=0;t<5;t++){
        let m=r(),qx=b+(w-b)*m,qy=d+(h-d)*m;
        line(qx,qy,qx+(r()-.3)*34*sign,qy-r()*28,1.5+r()*2.2,snowTop()?255:144+r()*105);
      }
    }
  }
  const tex=new T.CanvasTexture(c);
  return tex;
}

// Periodic multiscale grit for masonry, steel and rock. Projection is in model space.
function grit() {
  const n=256, a=new Uint8Array(n*n*4),r=random(37), buffer=new Float32Array(n*n);
  for(let d=4;d<=256;d*=2) {
    const cells=Float32Array.from({length:d*d},()=>r()-.5);
    const sample=(x,y)=>cells[(x%d)+(y%d)*d];
    for(let i=0;i<n*n;i++) {
      let x=(i%n)*d/n,y=(i>>8)*d/n,u=x|0,v=y|0,s=x-u,t=y-v;
      buffer[i]+=((1-t)*((1-s)*sample(u,v)+s*sample(u+1,v))+t*((1-s)*sample(u,v+1)+s*sample(u+1,v+1)))*(38-3*Math.log2(d));
    }
  }
  buffer.forEach((value,i)=>{
    let v=clamp(214+value*1.35+r()*39,70,255);
    a.set([v,v,v,255],i*4);
  });
  const tex=new T.DataTexture(a,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;tex.needsUpdate=true;
  return tex;
}


// Single geometry when intact, reusable component instances upon collapse.
// Prefabs are centered around their own rotation axes. Each record stores
// half-width, half-depth, full height and hit points.
const modules={
 cabinWindow:[1.06,.18,2.92,17],cabinDoor:[1.06,.18,2.92,18],gable:[2.5,.14,1.22,11],
 timberEnd:[2.22,.17,2.9,13],eave:[1.18,1.68,.36,13],chimney:[.34,.37,2.17,12],
 footing:[1.54,1.09,.64,18],steelToe:[2,.62,.82,21],armorPanel:[.98,.34,2.05,27],
 steelCap:[2,.39,.19,13],concretePanel:[1.63,.23,2.97,24],brickPanel:[1.63,.23,2.97,20],
 bay:[1.63,.19,2.99,20],officeEnd:[1.66,.21,2.97,21],floorPanel:[2.52,1.77,.32,18],
 airbox:[1.55,1.12,1.11,12],stackTube:[1.17,1.17,3.25,20],stackRing:[.86,.86,2.28,16],
 girder:[1.82,.12,6.79,12],booth:[1.47,1.47,2.58,22],canopy:[1.79,1.79,.35,14],
 lookoutDeck:[2.1,2.1,1.12,15],halfDeck:[1.79,2,.46,18],railTruss:[.13,2,1.26,12],
 crossbar:[3.53,.16,.48,14],pier:[.43,.43,7.18,16],battery:[1.9,1.52,1.97,22],
 shieldPlate:[1.88,.31,2.69,18],antenna:[1.26,1.26,3.6,17]
};
const framed=new Set(['house','works','block','tower','stack','wall','span','bridge','fort']);
const cladding=new Set(['cabinWindow','cabinDoor','gable','timberEnd','concretePanel','brickPanel','bay','officeEnd','shieldPlate','girder','armorPanel']);
const shafts=new Set(['chimney','stackTube','stackRing','pier']);
const co=Math.cos,si=Math.sin,pi=Math.PI;
function assembly(type){
 const kit=[];
 const part=(id,x,y,z,yaw=0,pitch=0)=>kit.push({id,x,y,z,yaw,pitch});
 const sides=[-1,1];
 if(type==='house'){
  for(let i=-1;i<=1;i++)for(let d of sides){
   part(i?'cabinWindow':'cabinDoor',i*2.12,1.91,d*2.28,d<0?pi:0);
   part('eave',i*2.36,3.86,d*1.48,0,d*.433);
  }
  for(let d of sides){
   part('timberEnd',d*3.05,1.89,0,pi*.5*d);
   part('gable',d*3.06,3.92,0,pi*.5*d);
   for(let a of sides)part('footing',d*1.57,.17,a*1.12);
  }
  part('chimney',1.8,4.32,.89);
 }else if(type==='works'||type==='block'){
  const levels=type==='block'?5:2;
  for(let i=0;i<levels;i++){
   const y=i*3;
   for(let d of sides){
    for(let j=-1;j<=1;j++){
     const id=!j&&!i&&d===1?'bay':type==='works'?'brickPanel':'concretePanel';
     part(id,3.27*j,1.46+y,3.38*d,d<0?pi:0);
    }
    for(let a of sides){
     part('officeEnd',d*4.74,1.46+y,a*1.635,d*pi*.5);
     part('floorPanel',d*2.53,2.91+y,a*1.78);
    }
   }
  }
  part('airbox',-2,levels*3+.61,.82);part('airbox',1.7,levels*3+.61,-1.1);
 }else if(type==='wall'){
  part('steelToe',0,.26,0);
  for(let d of sides)for(let j=0;j<2;j++)part('armorPanel',d*.996,1.68+2.07*j,0);
  part('steelCap',0,4.89,0);
 }else if(type==='tower'){
  for(let d of sides){
   part('girder',0,3.36,d*1.63,d<0?pi:0,-.055);
   part('girder',d*1.63,3.36,0,d*pi*.5,-.055);
  }
  part('lookoutDeck',0,7.15,0);part('booth',0,7.98,0);part('canopy',0,9.33,0);
 }else if(type==='stack'){
  for(let j=0;j<4;j++)part('stackTube',0,j*3.21+1.61,0);
  for(let j=0;j<2;j++)part('stackRing',0,13.97+j*2.28,0);
 }else if(type==='bridge'||type==='span'){
  const count=type==='bridge'?6:1;
  for(let j=0;j<count;j++){
   let z=(j-(count-1)/2)*4;
   for(let d of sides){
    part('halfDeck',1.795*d,.225,z);
    part('railTruss',3.53*d,1.03,z,d<0?pi:0);
    part('pier',2.76*d,-3.99,z);
   }
   part('crossbar',0,-.23,z);
  }
 }else if(type==='fort'){
  for(let d of sides)for(let e of sides){
   part('battery',d*1.92,.8,e*1.54);
   part('shieldPlate',d*1.92,1.87,e*3.08,e<0?pi:0);
   part('battery',d*1.92,2.79,e*1.54);
  }
  part('antenna',0,5.45,0);
 }
 return kit;
}

// Locally projected weathering, brick mortar, timber grain and glass.
function structuralMaterial(map){
 const mat=new T.MeshStandardMaterial({vertexColors:true,map,roughness:.81,metalness:.014});
 mat.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 surf;varying vec2 panelUV;varying float surfaceID;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n surfaceID=surf.x;panelUV=uv;').replace('#include <color_vertex>',`
    vColor.xyz=color.xyz;
    #ifdef USE_INSTANCING_COLOR
     vColor.xyz*=mix(vec3(1.),instanceColor,surf.y)*min(1.,max(instanceColor.r,max(instanceColor.g,instanceColor.b))*1.25);
    #endif
   `);
  s.fragmentShader='varying vec2 panelUV;varying float surfaceID;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 a=panelUV;
    float typeId=surfaceID;
    vec2 m=vec2(a.x*1.08,a.y*1.28);
    float grain=texture2D(map,m).r;
    float wide=texture2D(map,m*.28).r;
    float body=grain*.5+wide*.65;
    float mortar=0.;
    if(typeId>1.5 && typeId<2.5){
      vec2 b=a*vec2(2.17,4.95);
      b.x+=mod(floor(b.y),2.)*.5;
      vec2 t=abs(fract(b)-.5);
      vec2 line=smoothstep(vec2(.444,.395),vec2(.48,.47),t);
      mortar=max(line.x,line.y)*(1.-smoothstep(.05,.54,fwidth(b.y)));
      body*=.76+texture2D(map,floor(b)*.103).r*.3;
    }
    if(typeId>2.5 && typeId<3.5){
      body*=.6+.51*texture2D(map,a*vec2(.19,2.36)).r;
      float groove=smoothstep(.443,.492,abs(fract(a.y*4.)-.5));
      body*=1.-.57*groove*(1.-smoothstep(.06,.47,fwidth(a.y)*4.));
    }
    if(typeId>3.5 && typeId<4.5)body=.87+.13*grain;
    if(typeId>4.5)body=.95;
    diffuseColor.rgb=mix(diffuseColor.rgb*body,vec3(.24,.221,.19),mortar*.71);
   `).replace('#include <roughnessmap_fragment>',`
     float roughnessFactor=(typeId>4.5?.19:typeId>3.5?.48:.88)*(.9+.1*grain);
   `).replace('#include <metalnessmap_fragment>',`
     float metalnessFactor=typeId>4.5?.63:typeId>3.5?.58:.013;
   `).replace('#include <opaque_fragment>',`
     if(typeId>4.5){
       vec3 worldRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
       float sky=smoothstep(-.12,.65,worldRay.y);
       float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
       outgoingLight+=mix(vec3(.013,.018,.022),vec3(.115,.179,.225),sky)*(.45+rim)*grain;
     }
     #include <opaque_fragment>
   `);
 };
 return mat;
}


function model(type,theme,quality,photo) {
  const structure=framed.has(type)||type==='truck'||!!modules[type];
  const local=new T.Matrix4(),S=[];

  let r=random(77),snow=theme===3||theme===15,dark=theme===9||theme===10||theme===7;
  const geometry=[], primitives=new Map(),rot=new T.Euler(),q=new T.Quaternion(),m=new T.Matrix4(),up=new V(0,1,0);
  function unit(id,create){ if(!primitives.has(id)) primitives.set(id,create());return primitives.get(id); }
  const P=[],N=[],C=[],U=[];
  function mesh(geo,x,y,z,sx,sy,sz,c,rx=0,ry=0,rz=0){
    if(rx?.isQuaternion) q.copy(rx);
    else q.setFromEuler(rot.set(rx,ry,rz,'YXZ'));
    m.compose(new V(x,y,z),q,new V(sx,sy,sz));
    const p=new V(),n=new V(),normal=new T.Matrix3().getNormalMatrix(m),tint=col(c);
    const id=c===glass?5:c===timber||c===wood?3:c===brick?2:
      [steel,rusty,soot,lead,accent,rust].includes(c)?4:1;
    const localNorm=new T.Matrix3().setFromMatrix4(local);
    for(let k=0;k<(geo.index?.count??geo.attributes.position.count);k++){
      const i=geo.index?geo.index.getX(k):k;
      p.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(m);
      n.fromBufferAttribute(geo.attributes.normal,i).applyMatrix3(normal).normalize();
      if(structure){
        const h=Math.abs(n.y)>.68,side=Math.abs(n.x)>.68;
        U.push(h?p.x:side?p.z:p.x,h?p.z:p.y);
        S.push(id,c===accent?1:0);
        p.applyMatrix4(local);n.applyMatrix3(localNorm);
      }
      P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);
      const shade=structure?.91+.09*n.y:clamp(.86+.14*n.y+.068*p.y,.54,1.06);
      C.push(tint.r*shade,tint.g*shade,tint.b*shade);
      if(!structure)U.push((p.x-.71*p.z)*.36,(p.y-.35*p.z-.53*p.x)*.36);
    }
  }
  function box(x,y,z,w,h,d,c,a,b,e) { mesh(unit(0,()=>new T.BoxGeometry()),x,y,z,w,h,d,c,a,b,e); }
  function cyl(x,y,z,w,h,c,t=1,a=0,b=0,e=0,n=9) {
    mesh(unit(t*1000+n,()=>new T.CylinderGeometry(t,1,1,n)),x,y,z,w,h,w,c,a,b,e);
  }
  function beam(x,y,z,X,Y,Z,w,c,d=w) {
    const a=new V(X-x,Y-y,Z-z),l=a.length();
    box((x+X)/2,(y+Y)/2,(z+Z)/2,w,l,d,c,new T.Quaternion().setFromUnitVectors(up,a.normalize()));
  }
  function finish(leaf){
    const geo=new T.BufferGeometry();
    for(const [key,values,dim] of [['position',P,3],['normal',N,3],['color',C,3],['uv',U,2]]){
      geo.setAttribute(key,new T.Float32BufferAttribute(values,dim));values.length=0;
    }
    if(structure){geo.setAttribute('surf',new T.Float32BufferAttribute(S,2));S.length=0;}geometry.push({geo,leaf});
  }
  function spray(angle,diam,h,reach,dip,c,tilt=0){
    const dx=Math.sin(angle),dz=Math.cos(angle),width=diam/2;
    function point(s,t) {
      const w=(s*2-1)*width, f=reach*t+.055;
      P.push(f*dx+dz*w,h+dip*t+w*tilt,f*dz-dx*w);
      const k=photo&&trunks.has(type)&&type!=='palm'&&type!=='oak'?.17+t*.43:.25+t*.64;
      N.push(dx*k,.95-.3*t,dz*k);
      U.push(s,t);
      const l=.67+t*.55;
      C.push(c.r*l,c.g*l,c.b*l);
    }
    point(0,0);point(0,1);point(1,0);point(0,1);point(1,1);point(1,0);
  }
  const steel=0x47545b, rusty=0x96563c, soot=0x212830, glass=0x203947, rust=0xbb6043;
  const timber=0x876447,wood=0xb48c63,brick=0xb28972,concrete=0xb7b3a6,white=0xeee6cd,yellow=0xffb12f;

  const accent=0xfffeff,lead=0x394144,basalt=0x525259,ash=0x928d7e,trim=0xd3cdc1;
  function panel(id){
    const sides=[-1,1];

    function frame(x,y,z,w,h,light=false) {
      const edge=light?trim:lead;
      box(x,y,z,w+.14,h+.14,.1,edge);
      box(x,y,z+.054,w,h,.069,glass);
      box(x,y+.42*h,z+.097,w,.09,.04,soot);
      box(x,y,z+.096,.054,h,.063,edge);
      box(x,y-.13*h,z+.096,w,.053,.063,edge);
      box(x,y-h*.5-.066,z+.051,w+.27,.102,.22,trim);
    }
    if(id==='cabinWindow'||id==='cabinDoor'||id==='timberEnd'){
      const d=id==='timberEnd',w=d?4.41:2.102;
      box(0,0,0,w,2.94,.212,theme===11?rust:timber);
      for(let side of sides)box(side*(w*.5-.056),0,.11,.099,2.95,.097,0x4b3c31);
      box(0,1.3,.126,w,.18,.14,soot);
      box(0,-1.37,.107,w,.16,.1,ash);
      if(id==='cabinDoor'){
        box(0,-.27,.142,1.4,2.41,.114,trim);
        box(0,-.32,.211,1.21,2.31,.087,0x402d20);
        frame(0,.15,.225,.74,.75);
        box(.418,-.51,.29,.155,.073,.11,yellow);
      }else if(d){
        frame(-1.13,.04,.135,1.29,1.22,true);frame(1.13,.04,.135,1.29,1.22,true);
      }else frame(0,.03,.134,1.22,1.19,true);
    }else if(id==='gable'){
      for(let j=0;j<7;j++)box(0,-.52+j*.174,0,4.81-j*.695,.178,.24,timber);
      for(let d of sides)beam(0,.615,.135,d*2.48,-.474,.135,.115,wood);
      for(let j=0;j<4;j++)box(0,-.24+j*.09,.158,.48,.049,.07,soot);
    }else if(id==='eave'){
      box(0,0,0,2.35,.172,3.34,snow?white:rusty);
      for(let j=-3;j<=3;j++)box(j*.338,.092,0,.044,.065,3.336,snow?trim:rust);
      for(let x of [-1.05,.05,1.13])box(x,-.142,0,.17,.14,3.39,timber);
      for(let z of [-1.642,1.642])box(0,-.085,z,2.36,.24,.123,wood);
    }else if(id==='chimney'){
      box(0,0,0,.61,2.12,.67,brick);
      box(0,1.02,0,.755,.17,.758,concrete);box(0,1.11,0,.445,.022,.495,soot);
    }else if(id==='footing'){
      box(0,0,0,3.14,.642,2.25,concrete);box(0,.236,0,3.23,.09,2.3,ash);
    }else if(id==='steelToe'){
      box(0,0,0,3.99,.548,1.25,ash);box(0,.281,0,3.94,.28,1.023,lead);
      for(let d of sides){
        box(d*1.77,.071,0,.32,.745,1.26,steel);
        for(let j=-3;j<=3;j++)box(j*.45,.05,d*.633,.21,.363,.03,yellow,0,0,-.42);
      }
    }else if(id==='armorPanel'){
      box(0,0,0,1.976,2.051,.515,concrete);
      for(let d of sides){
        box(d*.905,0,0,.145,2.067,.661,steel);
        box(0,0,d*.267,1.667,1.794,.073,ash);
        box(0,.5,d*.306,1.671,.294,.04,accent);
        box(0,-.48,d*.31,1.659,.087,.05,lead);
        for(let x of [-.665,.665])for(let y of [-.756,.736])cyl(x,y,d*.332,.067,.074,lead,1,pi/2,0,0,6);
      }
      box(0,-.928,0,1.983,.145,.635,lead);
    }else if(id==='steelCap'){
      box(0,0,0,4,.155,.763,steel);box(0,.02,0,3.89,.078,.803,accent);
    }else if(id==='bay'){
      box(0,0,0,3.22,2.975,.26,steel);
      for(let i=-5;i<=5;i++)box(0,i*.232,.162,2.96,.051,.088,ash);
      box(0,1.32,.151,3.14,.2,.14,soot);
      for(let j=-4;j<=4;j++)box(.342*j,1.32,.232,.165,.204,.019,yellow,0,0,.39);
    }else if(['brickPanel','concretePanel','officeEnd'].includes(id)){
      const clay=id==='brickPanel'||id==='officeEnd'&&theme===1;
      box(0,0,0,3.263,2.981,.267,clay?brick:concrete);
      box(0,-1.325,0,3.26,.22,.41,clay?rusty:ash);
      box(-1.58,0,.105,.116,3.01,.246,clay?lead:ash);
      frame(0,.093,.16,2.223,1.626);
      for(let d of sides)box(d*.548,.09,.258,.049,1.62,.064,lead);
      box(0,1.31,.204,3.262,.173,.26,ash);
    }else if(id==='floorPanel'){
      box(0,0,0,5.07,.257,3.58,ash);
      for(let d of sides)box(0,0,d*1.766,5.074,.278,.092,steel);
      box(0,-.15,0,4.9,.11,.124,lead);
    }else if(id==='airbox'){
      box(0,0,0,3.07,1.096,2.222,steel);
      for(let j=-2;j<=2;j++)box(0,j*.176,1.123,2.89,.081,.108,ash);
      for(let d of sides){cyl(d*.734,.566,0,.632,.067,soot);cyl(d*.734,.6,0,.252,.051,ash);}
    }else if(id==='stackTube'||id==='stackRing'){
      const radius=id==='stackTube'?1.17:.86;
      let h=modules[id][2],n=16;
      if(id==='stackTube')cyl(0,0,0,radius,h,brick,.975,0,0,0,n);
      else for(let i=-1;i<=1;i++)cyl(0,i*.76,0,radius,.771,i?rust:white,1,0,0,0,n);
      for(let d of sides)cyl(0,d*(h*.5-.061),0,radius*1.025,.095,lead,1,0,0,0,n);
      cyl(0,h*.5,0,radius*.77,.044,soot,1,0,0,0,n);
      for(let d of sides)box(d*.23,0,radius,.057,h,.057,steel);
      for(let i=-3;i<=3;i++)box(0,h*i/7,radius,.45,.062,.057,steel);
    }else if(id==='girder'){
      for(let d of sides){
        beam(d*1.752,-3.39,0,d*1.415,3.39,0,.175,steel);
        beam(d*1.74,-3.32,.036,-d*1.38,3.32,.036,.106,steel);
      }
      for(let j=-1;j<=1;j++)box(0,j*2.9,-.041,3.22-.24*j,.099,.143,rusty);
    }else if(id==='lookoutDeck'){
      box(0,-.46,0,4.19,.241,4.19,steel);
      for(let d of sides)for(let j of [-.06,.49]){
        box(d*2.036,j,0,.087,.077,4.15,yellow);box(0,j,d*2.036,4.15,.077,.087,yellow);
      }
      for(let d of sides)for(let j of sides)box(d*2.036,0,j*2.036,.104,1.075,.104,steel);
    }else if(id==='booth'){
      box(0,-.64,0,2.92,1.35,2.92,timber);
      box(0,.62,0,2.78,1.16,2.78,glass);
      for(let d of sides)for(let j of [-1,0,1]){
        box(d*1.426,.65,j*1.423,.097,1.34,.099,steel);box(j*1.423,.65,d*1.426,.097,1.34,.099,steel);
      }
      for(let h of [.08,1.217])box(0,h,0,2.995,.156,2.992,ash);
    }else if(id==='canopy'){
      box(0,0,0,3.58,.275,3.58,snow?white:rusty);
      for(let j=-3;j<=3;j++)box(.511*j,.143,0,.051,.104,3.56,snow?trim:rust);
    }else if(id==='halfDeck'){
      box(0,-.146,0,3.584,.175,3.99,steel);
      for(let j=0;j<7;j++)box(0,.093,(j-3)*.57,3.58,.268,.536,j%4===0?wood:timber);
      for(let d of sides){
        box(d*1.68,-.121,0,.159,.25,3.992,lead);
        if(quality>0)for(let j=-3;j<=3;j++)cyl(1.63*d,.24,j*.57,.044,.028,lead,1,0,0,0,6);
      }
    }else if(id==='railTruss'){
      for(let d of sides){
        box(0,.57*d,0,.218,.141,4.006,rusty);
        box(0,0,d*1.94,.172,1.22,.117,steel);
        beam(0,-.51,d*1.94,0,.51,0,.129,steel);
        box(0,.42,d*1.93,.185,.157,.125,white);
      }
      box(0,.015,0,.138,1.14,.137,steel);
    }else if(id==='pier'){
      cyl(0,0,0,.434,7.181,concrete,.896,0,0,0,12);
      for(let d of [-1,1])cyl(0,3.22*d,0,.473,.244,steel);
    }else if(id==='crossbar'){
      box(0,0,0,7.061,.399,.164,steel);
      for(let d of sides)box(0,.2*d,0,7.062,.067,.31,lead);
    }else if(id==='battery'){
      box(0,0,0,3.814,1.976,3.045,steel);
      box(0,.59,0,3.87,.537,3.05,concrete);
      for(let d of sides)box(d*1.911,0,0,.091,.313,3.019,accent);
    }else if(id==='shieldPlate'){
      box(0,0,0,3.83,2.69,.444,ash);
      for(let d of sides)box(d*1.66,0,.2,.36,2.695,.246,steel);
      box(0,.339,.232,3.72,.39,.05,accent);
      box(0,-.19,.254,2.623,.193,.092,soot);
    }else if(id==='antenna'){
      cyl(0,-1.42,0,1.26,.841,steel);cyl(0,-.823,0,.91,.37,accent);
      cyl(0,.287,0,.084,3.103,ash);box(.901,1.18,0,1.821,1.011,.066,accent);
    }
  }
  if(framed.has(type)||modules[type]){
    for(const {id,x,y,z,yaw,pitch} of (modules[type]?[{id:type,x:0,y:0,z:0,yaw:0,pitch:0}]:assembly(type))){
      local.makeRotationFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));local.setPosition(x,y,z);panel(id);
    }
  }else

  if(type==='tree'||type==='fir') {

    const loose=type==='tree',h=loose?10.6:8.7;
    const count=photo?3+quality:quality===0?6:10;
    const stem=photo?h*.46:h+.7;
    cyl(0,stem*.5-.65,0,loose?.175:.149,stem,0x584635,.19,0,0,0,7);
    for(let i=0;i<(photo?2:4);i++){
      const a=tau*i/4;
      beam(0,1+i*.15,0,Math.sin(a)*.72,1.08+i*.2,Math.cos(a)*.72,.049,timber);
    }
    finish();
    const top=photo?(loose?new T.Color(1.37,1.28,1.18):new T.Color(1.01,1.24,1.53)):snow?col(0xdce9ef):col(loose?0x789059:0x608170);
    const planes=photo?3:4;
    for(let i=0;i<planes;i++){
      const angle=i*pi/planes,dx=si(angle),dz=co(angle),width=loose?2.54:1.97,asym=(r()-.5)*.26;
      function crown(u,v){
        const k=u*2-1;
        const w=photo?width*(1.03-.39*v*v):width;
        const shift=photo?(loose?.21:-.14)*v*v:0;
        const lift=photo?(loose?.118:.074):.074;
        P.push(k*w*dx+dz*asym+shift,h*(lift+v*(1.03-lift))+asym,k*w*dz-dx*asym);
        N.push(k*dx*.69,.81,k*dz*.69);
        const l=photo?.64+.68*v:.73+v*.38;
        C.push(top.r*l,top.g*l,top.b*l);
        U.push(i%2?1-u:u,v);
      }
      const tiers=photo?2:1;
      for(let j=0;j<tiers;j++){
        const low=j/tiers,high=(j+1)/tiers;
        crown(0,low);crown(1,low);crown(1,high);crown(0,low);crown(1,high);crown(0,high);
      }
    }
    if(!photo)finish('crown');
    // Irregular whorls sit outside the dark core and break up its silhouette.
    for(let k=0;k<count;k++){
      const f=k/count,H=h*((photo?(loose?.32:.27):.22)+(photo?.65:.79)*f);
      let len=(loose?1.86:1.56)*Math.pow(1-f,.82)+.22;
      const n=photo?4+quality:6,jitter=r()*tau;
      for(let j=0;j<n;j++){
        const a=jitter+tau*(j+r()*.45)/n;
        const tint=photo?top.clone().multiplyScalar(.83+f*.33+r()*.2):snow?(r()<.56?col(0xe0ecf2):col(0x517775)):col(loose?0x374c2a:0x2e4e39).lerp(col(0x6c7f50),f*.31+r()*.2);
        spray(a,len*(1.12+r()*.43),H+.64*r(),len*(.86+r()*.28),len*(.16*f-.4*r()-.33)+.23,tint,(r()-.5)*1.06);
      }
    }
    if(!photo)for(let i=0;i<4;i++)spray(i*1.55,.59,h-.87,.21,1.25,col(snow?white:0x6c7c43));
    finish(photo?'crown':'tree');

  } else if(type==='oak'||type==='palm'){
    const palm=type==='palm';
    cyl(0,2.8,0,.31,7,0x69533f,.6);
    if(palm)for(let j=0;j<9;j++)cyl(0,3+.35*j,0,.255,.25,wood,.77);
    else for(let i=0;i<7;i++)beam(0,2.1+i*.36,0,Math.sin(i*2.37)*1.55,5.4+i*.23,Math.cos(i*2.37)*1.55,.23,timber);
    finish();
    for(let i=0;i<(palm?16:39);i++){
      const a=i*2.4,f=palm?i/16:i/39;
      const c=col(palm?0x398736:0x648136).lerp(col(0xa3b960),r()*.74);
      if(palm) spray(a,1.58,6,3.29-f*.77,-1.42+3.62*f,c,.24);
      else spray(a,3.8,4.2+1.61*f,3.56-1.97*f,-1.6+4.15*f,c,2*(r()-.5));
    }
    finish(type);
  } else if(type==='cactus'){
    cyl(0,1.89,0,.29,4.1,0x728c58,.79);
    for(let d of [-1,1]){
      let y=1.04+d*.47;
      cyl(d*.88,y+.98,0,.19,1.54,0x60764a,.86);
      beam(0,y,0,d*.88,y+.29,0,.31,0x697f4a);
    }
  } else if(type==='rock'||type==='spire'||type==='rubble'){
    const spike=type==='spire',rubble=type==='rubble',desert=theme===2;
    const base=desert?0xb6683d:dark?0x5d5350:theme===5?0xb7afa1:0x979288;
    const geo=new T.IcosahedronGeometry(1,rubble?0:1),p=geo.attributes.position;
    const s=spike?1.83:1;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const f=1+.139*Math.sin(9*x+5*z+6*y)+.054*Math.cos(8*z);
      p.setXYZ(i,f*x*(1-.12*y)+y*.17,Math.max(-.94,Math.min(.78,y*f*1.05+x*.09)),z*f);
    }
    geo.computeVertexNormals();
    mesh(geo,0,.23*s,0,1.62,s*1.56,1.37,base);
    for(let i=0;i<C.length;i+=9) {
      const color=col(base);
      if(snow&&N[i+1]>.45)color.set(0xe3edf6);
      color.multiplyScalar((.66+.39*r())*(.76+.28*N[i+1]));
      for(let j=0;j<9;j+=3){C[i+j]=color.r;C[i+j+1]=color.g;C[i+j+2]=color.b;}
    }
    geo.dispose();
    if(spike) {
      const t=theme===10?0x5fd4da:theme===9?0xe45428:base;
      for(let i=0;i<5;i++)cyl(Math.cos(i*2.4)*1.15,.77,Math.sin(i*2.4)*1.15,.53,1.85+r()*1.1,t,.22,.34*r(),0,.27*r(),5);
    }
  } else if(type==='fence'){
    for(let x of [-2.32,0,2.32])box(x,.58,0,.17,1.96,.17,timber);
    for(let h of [.47,1.18])box(0,h,.1,4.91,.16,.11,wood);
    beam(-2.31,.45,-.1,0,1.15,-.1,.11,wood);
    beam(0,1.15,-.1,2.31,.45,-.1,.11,wood);
  } else if(type==='barrier'){
    box(0,.18,0,4.56,.65,1.18,concrete);
    box(0,.99,0,4.56,1.34,.58,0xc5c1b5);
    for(const d of [-1,1])box(0,.61,.33*d,4.56,.71,.37,concrete,-d*.5);
    box(0,1.39,0,4.6,.42,.62,soot);
    for(let i=-4;i<=4;i++)box(i*.49,1.39,0,.23,.47,.64,yellow,0,0,-.46);
  } else if(type==='foam'){
    for(let i=-3;i<=3;i++) for(let k=0;k<3;k++)
      mesh(unit('orb',()=>new T.IcosahedronGeometry(1,1)),i*.93,.39+k*1.11,(r()-.5)*.4,.94+r()*.25,1,1.1,0x9feaeb);
  } else if(type==='container'||type==='wagon'){
    let y=type==='wagon'?1.05:0;
    box(0,1.24+y,0,6.38,2.57,2.61,0xbab9b9);
    for(let i=-9;i<=9;i++)box(i*.324,1.34+y,0,.15,2.48,2.72,0xe4e4e4);
    for(let d of [-1,1]){
      for(let z of [-1.25,1.25])box(3.19*d,1.31+y,z,.16,2.68,.16,white);
      for(let z of [-.92,-.38,.38,.92])box(3.23*d,1.34+y,z,.079,2.36,.08,0xdfdfdf);
      for(let h of [.11,2.57])box(0,h+y,d*1.29,6.54,.14,.2,0xffffff);
      box(-1.93,1.93+y,d*1.37,1.4,.55,.03,white);
      for(let i=0;i<3;i++)box(-1.93,1.78+y+i*.137,d*1.39,1.22,.061,.036,steel);
    }
    if(y) {
      box(0,.88,0,7.68,.35,2.89,steel);
      for(let d of [-1,1])for(let j of [-1,1])cyl(d*2.42+j*.49,.39,0,.47,2.38,soot,1,Math.PI/2);
    }

  } else if(type==='truck'){
    const enamel=0xab5535,foil=0xb3b4af,rubber=0x201f1c,rim=0x847e70,bed=0x6c6851;
    const pair=[-1,1];
    // Twin ladder rails, diffs, tandem rear axle and recessed hubs.
    box(0,.74,0,5.31,.46,1.35,soot);
    for(let x of [-1.62,.68,1.93]){
      cyl(x,.555,0,.175,2.44,lead,1,pi*.5);
      for(let d of pair){
        cyl(x,.555,d*1.148,.576,.45,rubber,1,pi*.5,0,0,14);
        cyl(x,.555,d*1.368,.381,.035,soot,1,pi*.5,0,0,12);
        cyl(x,.555,d*1.39,.316,.056,rim,.91,pi*.5,0,0,12);
        cyl(x,.555,d*1.428,.207,.066,lead,.78,pi*.5);
        if(quality>0){
          for(let i=0;i<6;i++)box(x+.252*co(i*pi/3),.555+.252*si(i*pi/3),d*1.425,.053,.054,.04,rubber);
          for(let i=0;i<14;i++){
            const a=i*tau/14;
            box(x+.562*co(a),.555+.562*si(a),d*1.148,.051,.09,.464,0x292825,0,0,a);
          }
        }
      }
    }
    // Forward control cab. The glazing is inset in bright metal seals.
    box(-1.56,1.522,0,2.06,.856,2.41,enamel);
    box(-1.45,2.248,0,1.736,.692,2.356,glass);
    box(-1.53,2.676,0,1.96,.149,2.482,enamel);
    box(-1.52,2.732,0,1.821,.12,2.235,0x97513a);
    box(-2.51,2.588,0,.127,.062,2.43,rust);
    box(-2.425,2.256,0,.076,.693,2.31,glass,0,0,-.187);
    box(-2.481,2.26,0,.05,.713,.063,lead,0,0,-.187);
    box(-2.575,1.467,0,.121,.711,1.32,soot);
    box(-2.583,1.885,0,.099,.086,2.411,rust);
    box(-2.607,.848,0,.305,.292,2.65,lead);
    box(-2.764,.861,0,.021,.173,.586,foil);
    for(let k=0;k<6;k++)box(-2.645,1.214+k*.1,0,.023,.029,1.26,steel);
    for(let d of pair){
      box(-2.57,1.343,d*.94,.133,.432,.511,lead);
      box(-2.649,1.322,d*.94,.044,.22,.368,white);
      box(-2.65,1.5,d*.94,.039,.073,.36,yellow);
      beam(-2.53,1.934,d*.99,-2.479,2.307,d*.23,.024,soot);
      beam(-2.52,1.961,d*1.167,-2.39,2.592,d*1.167,.102,enamel);
      box(-.677,2.251,d*1.155,.221,.767,.124,enamel);
      box(-1.97,2.259,d*1.186,.056,.67,.043,lead);
      beam(-2.398,2.44,d*1.16,-2.398,2.55,d*1.459,.04,lead);
      box(-2.389,2.387,d*1.456,.095,.358,.172,lead);
      box(-1.49,1.591,d*1.207,1.28,.659,.031,0x87472c);
      box(-1.471,1.589,d*1.231,1.218,.604,.023,enamel);
      box(-.986,1.793,d*1.266,.206,.043,.053,foil);
      box(-1.61,1.146,d*1.189,1.438,.102,.519,steel);
      box(-.67,.586,d*1.136,.497,.122,.46,steel);
      box(-.655,.827,d*1.146,.45,.365,.344,lead);
      // Sideboards with latches and rear lights.
      box(1.28,1.175,d*1.062,2.716,.083,.681,lead);
      for(let j=0;j<3;j++)box(1.158,1.47+j*.203,d*1.161,3.046,.187,.128,bed);
      for(let j=0;j<4;j++)box(-.319+j*.979,1.64,d*1.241,.09,.762,.062,steel);
      box(1.157,1.982,d*1.177,3.085,.072,.139,lead);
      box(2.593,.86,d*1.132,.075,.741,.466,rubber);
      box(2.682,1.109,d*.988,.1,.129,.25,0xb72a16);
      box(2.669,1.675,d*1.109,.12,.651,.127,steel);
    }
    box(1.16,1.268,0,3.075,.186,2.516,wood);
    for(let x of [-.33,2.63])for(let j=0;j<3;j++)box(x,1.47+j*.203,0,.099,.187,2.32,bed);
    for(let z of [-.539,.539]){
      box(.313,1.818,z,1.083,.961,1.035,0x8f7856);
      for(let d of pair)box(.313+d*.37,1.831,z,.066,.987,1.061,lead);
    }
    cyl(-.452,1.99,1.04,.083,1.666,lead);
    cyl(-.452,2.823,1.04,.05,.274,rubber);

  } else if(type==='digger'){
    box(0,.79,0,5.43,.54,2.19,steel);
    for(let d of [-1,1]){
      box(0,.52,d*1.26,4.81,.98,.7,soot);
      for(let x of [-1.94,-.58,1.87]){
        cyl(x,.58,d*1.24,.63,.51,soot,1,Math.PI/2);
        cyl(x,.58,d*1.63,.36,.15,steel,1,Math.PI/2);
      }
    }
    box(-1.58,1.71,0,2.05,.97,2.51,yellow);
    box(-1.56,2.48,0,1.71,.93,2.4,glass);
    box(-1.57,3.02,0,1.94,.18,2.61,yellow);
    for(let d of [-1,1]) box(-1.61,2.46,d*1.21,.16,1.15,.13,steel);
    box(1.03,1.75,0,3.39,1.32,2.39,yellow);
    for(let j=0;j<7;j++)box(.11+j*.32,1.71,0,.17,.69,2.41,steel);
    beam(-1,1.7,1,-3.7,4.77,1,.61,yellow,.42);
    beam(-3.8,4.72,1,-5.71,1.19,1,.49,yellow,.38);
    beam(-1.2,1.63,1,-3.2,3.6,1,.24,steel);
    box(-5.17,1.09,1,1.23,1.03,1.69,steel,0,0,-.47);
  } else if(type==='rail'){
    for(let j=-3;j<=3;j++)box(j*1.097,.063,0,.27,.19,2.74,timber);
    for(let d of [-1,1])box(0,.16,d*1.03,7.68,.16,.14,steel);
  } else if(type==='radar'){
    cyl(0,1.23,0,2.38,3.14,concrete,.88,0,0,0,12);
    cyl(0,2.52,0,2.54,.35,steel);
    cyl(0,3.36,0,.77,1.35,white,.39);
    cyl(0,4.61,0,1,1.19,white,2.64,.74,0,0,20);
    cyl(0,5.12,.45,2.55,.14,steel,1,.74,0,0,20);
    cyl(0,5.69,.97,.19,2.31,white,.57,.74);
    for(let i=0;i<3;i++){
      const a=tau*i/3;
      beam(Math.cos(a)*2.42,5.13-Math.sin(a)*1.61,.4+Math.sin(a)*1.81,0,6.37,1.61,.08,white);
    }
  } else if(type==='deck'){
    for(let j=-1;j<=1;j++)box(0,.106,j*.78,3.54,.23,.741,j===0?wood:0x987458);
    box(0,-.09,0,3.55,.19,.18,steel);
  } else if(type==='roof'){
    box(0,0,0,2.49,.18,3.42,snow?white:rust);
    for(let i=-1;i<=1;i++)box(.86*i,-.14,0,.138,.19,3.56,timber);
  } else if(type==='slab'){
    box(0,0,0,1.67,.43,.82,white);
    box(0,.16,0,1.75,.17,.49,concrete);
  } else if(type==='log'){
    cyl(0,.18,0,.22,5.31,timber,.78,Math.PI/2);
    cyl(0,.18,-2.67,.187,.09,wood,.86,Math.PI/2);
    beam(0,.2,.27,.44,.57,.69,.094,timber);
  }
  if(P.length)finish();
  primitives.forEach(g=>g.dispose());
  return geometry;
}

// Half extents, height, hit points. Narrow trunks keep the forest navigable.
const specs={
  ...modules,span:[3.59,2,.45,43],wall:[2,.625,5,90],
  tree:[.33,.33,10.9,19],fir:[.29,.29,9,17],oak:[.37,.37,7,21],palm:[.34,.34,7.8,18],cactus:[.38,.38,4,9],
  rock:[1.41,1.32,1.36,34],spire:[1.44,1.37,2.78,44],house:[3.23,2.47,4.16,47],
  tower:[1.77,1.77,9.19,38],works:[5.09,3.65,6.18,58],block:[5.09,3.65,15.17,65],stack:[1.31,1.31,16.8,41],
  truck:[2.72,1.35,2.8,31],digger:[3.39,1.51,3.24,39],fence:[2.45,.14,1.45,9],barrier:[2.28,.56,1.67,24],
  bridge:[3.59,12,.45,46],foam:[3.78,1.07,3.48,16],container:[3.24,1.35,2.63,31],wagon:[3.73,1.36,3.66,39],
  fort:[4.07,3.24,6.4,165],rail:[3.84,1.26,.19,15],radar:[2.33,2.19,5.66,42],
  deck:[1.77,1.16,.23,11],roof:[1.25,1.73,.13,12],rubble:[1.15,1.03,1.13,13],log:[.22,2.62,.37,9],slab:[.8,.4,.26,12]
};
const trunks=new Set(['tree','fir','oak','palm','cactus']);
const debris=new Set([...Object.keys(modules),'slab','log','rubble','deck','roof']);
const driveable=new Set(['span','bridge','slab','log','rail','deck','roof']);
const shipping=[0xb65b41,0x5e818e,0xcfa64c,0x75846b,0xba915d];

export function makeProps(scene,land,{seed,size,theme,quality=1,spawns=[]}){
  let rng=random(seed^0x1bd6547),fx=random(seed^0x392718a);
  const group=new T.Group();group.name='Terrain structures';scene.add(group);
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,map:grit()});
  const architecture=structuralMaterial(material.map);
  const rockMaterial=land.rockTexture?new T.MeshStandardMaterial({map:land.rockTexture,vertexColors:true,roughness:.96,color:new T.Color(1.79,1.74,1.69)}):material;
  const mats=new Map(),batches=new Map(),items=[],grid=new Map(),moving=[],timed=new Set(),scraps=[];
  const matrix=new T.Matrix4(),pos=new V(),q=new T.Quaternion(),sc=new V(),spin=new T.Euler();
  function getMat(kind){
    if(!kind)return material;
    if(!mats.has(kind)){
      const map=kind==='crown'&&land.firTexture?land.firTexture:leaves(kind,theme===3||theme===15);
      const m=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:map===land.firTexture?.51:.35,vertexColors:true,emissive:0x0c1607});
      m.onBeforeCompile=shader=>{
        // Keep the sunlit side of each spray visible from below, like translucent needles.
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;');
      };
      m.shadowSide=T.DoubleSide;mats.set(kind,m);
    }
    return mats.get(kind);
  }
  function createBatch(type){
    const b={parts:model(type,theme,quality,!!land.firTexture),building:framed.has(type)||type==='truck'||!!modules[type],order:[],capacity:0,rock:['rock','spire','rubble'].includes(type)};
    batches.set(type,b);
    return b;
  }
  function resize(b){
    b.capacity=b.capacity?b.capacity*2:64;
    for(let part of b.parts){
      let prev=part.mesh,mesh=new T.InstancedMesh(part.geo,b.rock?rockMaterial:b.building?architecture:getMat(part.leaf),b.capacity);
      mesh.frustumCulled=false;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.setColorAt(0,col(0xffffff));
      mesh.count=b.order.length;
      if(prev){
        mesh.instanceMatrix.array.set(prev.instanceMatrix.array);
        mesh.instanceColor.array.set(prev.instanceColor.array);
        group.remove(prev);prev.dispose();
      }
      group.add(mesh);part.mesh=mesh;
    }
  }
  function paint(p,recolor=true) {
    const b=batches.get(p.type);
    q.setFromEuler(spin.set(p.pitch,p.yaw,p.roll,'YXZ'));
    matrix.compose(pos.set(p.x,p.y,p.z),q,sc.set(p.scale,p.scale,p.scale*p.stretch));
    let tint;
    if(recolor)tint=col(p.color).multiplyScalar(.27+.73*clamp(p.hp/p.maxHp,0,1));
    for(let {mesh} of b.parts){
      mesh.setMatrixAt(p.slot,matrix);mesh.instanceMatrix.needsUpdate=true;
      if(recolor){mesh.setColorAt(p.slot,tint);mesh.instanceColor.needsUpdate=true;}
    }
  }

  // Broad phase. Store each static item in every overlapping 8-unit tile.
  const key=(x,z)=>x*4096+z;
  function index(p) {
    const c=Math.abs(p.cosYaw),s=Math.abs(p.sinYaw),rx=c*p.w+s*p.d+.84,rz=s*p.w+c*p.d+.84;
    for(let i=Math.floor((p.x-rx)/8);i<=Math.floor((p.x+rx)/8);i++)
    for(let j=Math.floor((p.z-rz)/8);j<=Math.floor((p.z+rz)/8);j++){
      const k=key(i,j);
      let bin=grid.get(k);
      if(!bin)grid.set(k,bin=[]);
      bin.push(p);p.bins.push(bin);
    }
  }
  function unindex(p) {
    for(const bin of p.bins){const i=bin.indexOf(p);if(i!==-1)bin.splice(i,1);}
    p.bins.length=0;
  }
  function add(type,x,z,opt={}) {
    const spec=specs[type];
    if(!spec)return null;
    const scale=opt.scale??1, yaw=opt.yaw??0;
    const stretch=opt.stretch??(type==='bridge'?(opt.length??size*.19)/24:1);
    let y=opt.y??land.height(x,z);
    if(type==='bridge'&&opt.y==null){
      const span=12*stretch*scale;
      y=Math.max(land.water+.5,land.height(x,z-span)-.42,land.height(x,z+span)-.42);
    }
    let color=opt.color??0xffffff;
    if((type==='fort'||type==='wall')&&opt.color==null)color=0xff7a31;
    if((type==='container'||type==='wagon')&&opt.color==null)color=shipping[Math.floor(rng()*shipping.length)];
    const b=batches.get(type)??createBatch(type);
    if(b.order.length===b.capacity)resize(b);
    const p={type,x,y,z,yaw,cosYaw:Math.cos(yaw),sinYaw:Math.sin(yaw),scale,stretch,color,team:opt.team,
      w:spec[0]*scale,d:spec[1]*scale*stretch,h:spec[2]*scale,maxHp:spec[3],hp:opt.hp??spec[3],
      slot:b.order.length,bins:[],pitch:opt.pitch??0,roll:opt.roll??0,life:opt.life,
      walk:opt.walk??driveable.has(type),fragment:debris.has(type),centered:!!modules[type],gone:false};
    if(p.centered){dimensions(p);if(opt.walk!=null)p.walk=opt.walk;}
    b.order.push(p);
    for(const {mesh} of b.parts)mesh.count=b.order.length;
    items.push(p);
    if(!opt.flying)index(p);
    if(p.life!=null)timed.add(p);
    if(p.fragment&&!p.centered)scraps.push(p);
    paint(p);
    return p;
  }
  function remove(p) {
    if(p?.children){for(const child of p.children)remove(child);p.children.length=0;}
    if(!p||p.gone)return;
    p.hp=0;p.gone=true;
    unindex(p);timed.delete(p);
    const b=batches.get(p.type),last=b.order.pop();
    if(last!==p){last.slot=p.slot;b.order[p.slot]=last;paint(last);}
    for(let {mesh} of b.parts)mesh.count=b.order.length;
    items.splice(items.indexOf(p),1);
    if(p.fragment&&!p.centered){const i=scraps.indexOf(p);if(i>=0)scraps.splice(i,1);}
  }
  function horizontal(p,x,z) {
    let dx=x-p.x,dz=z-p.z;
    const u=Math.max(0,Math.abs(dx*p.cosYaw-dz*p.sinYaw)-p.w);
    const v=Math.max(0,Math.abs(dx*p.sinYaw+dz*p.cosYaw)-p.d);
    return u*u+v*v;
  }

  const bridgePart=p=>p.type==='bridge'||p.type==='span';
  const top=p=>p.y+(p.centered?p.h*.5:p.h);
  function floor(x,z){
    let y=land.height(x,z);
    const bin=grid.get(key(Math.floor(x/8),Math.floor(z/8)));
    if(bin)for(const p of bin){
      if(!p.walk)continue;
      const d=horizontal(p,x,z);
      if(p.fragment){
        // Feather contact across the front of a track to climb low edges.
        if(d<.64)y=Math.max(y,top(p)-Math.sqrt(d)*1.14);
      }else if(d===0)y=Math.max(y,p.y+p.h);
    }
    return y;
  }
  // Narrow phase for shells threading the gaps between slanted fragments.
  function onPanel(p,x,y,z,r){
    const u=(x-p.x)*p.cosYaw-(z-p.z)*p.sinYaw;
    const v=(x-p.x)*p.sinYaw+(z-p.z)*p.cosYaw;
    const dy=y-p.y,k=dy*co(p.pitch)+v*si(p.pitch),a=modules[p.type];
    const dx=Math.max(0,Math.abs(u*co(p.roll)+k*si(p.roll))-a[0]*p.scale);
    const dz=Math.max(0,Math.abs(v*co(p.pitch)-dy*si(p.pitch))-a[1]*p.scale*p.stretch);
    const dh=Math.max(0,Math.abs(k*co(p.roll)-u*si(p.roll))-a[2]*p.scale*.5);
    return dx*dx+dz*dz+dh*dh<=r*r;
  }
  function intersect(x,y,z,r,vehicle) {
    const rr=r*r;
    let surface=null;
    for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)
    for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){
      const bin=grid.get(key(i,j));
      if(bin)for(const p of bin){
        if(vehicle&&p.walk)continue;
        if(horizontal(p,x,z)>rr)continue;
        if(vehicle){
          // A rebuilt crossing must clear the debris of its predecessor.
          if(p.fragment){
            surface??=floor(x,z);
            if(top(p)<Math.max(surface,land.water-.3)+.1)continue;
          }
        }else{
          if(bridgePart(p)){
            const dx=x-p.x,dz=z-p.z;
            const lateral=Math.abs(dx*p.cosYaw-dz*p.sinYaw);
            const v=dx*p.sinYaw+dz*p.cosYaw;
            if(y>p.y+p.h+r&&(lateral<3.36*p.scale-r||y>p.y+p.scale*1.69+r))continue;
            if(y<p.y-p.scale*.5-r){
              const spacing=4*p.stretch*p.scale;
              const offset=spacing*(p.type==='bridge'?.5:0);
              if(y<p.y-p.scale*7.6-r||Math.abs(lateral-2.76*p.scale)>.45*p.scale+r||
                 Math.abs(v-offset-Math.round((v-offset)/spacing)*spacing)>.45*p.scale*p.stretch+r)continue;
            }
          }else if(y>top(p)+r||y<p.y-(p.centered?p.h*.5:.22)-r)continue;
          else if(p.centered&&!onPanel(p,x,y,z,r))continue;
        }
        return p;
      }
    }
    return null;
  }
  const hit=(x,y,z,r=.1)=>intersect(x,y,z,r,false);
  const blocked=(x,z,r=1.6)=>!!intersect(x,0,z,r,true);
  function close(x,z,r) {
    const near=new Set();
    for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)
    for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){
      const bin=grid.get(key(i,j));
      if(bin)for(const p of bin)if(horizontal(p,x,z)<=r*r)near.add(p);
    }
    return near;
  }
  function rubble(x,z,r=1.6){
    let amount=0,base;
    for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)
    for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){
      const bin=grid.get(key(i,j));
      if(bin)for(const p of bin){
        if(!p.fragment||!p.walk)continue;
        const d=horizontal(p,x,z);if(d>r*r)continue;
        if(top(p)<(base??=floor(x,z))-.32)continue;
        amount=Math.max(amount,Math.min(1,.22+p.h)*(.97-.51*d/(r*r+.0001)));
      }
    }
    return amount;
  }
  function clearDebris(x,z,r=4){
    let n=0;
    for(const p of close(x,z,r))if(p.fragment){remove(p);n++}
    for(const {p} of moving)if(!p.gone&&p.fragment&&horizontal(p,x,z)<=r*r){remove(p);n++}
    if(n)resettle(close(x,z,r+6));
    return n;
  }
  // Orient settled colliders with each fragment. Low surfaces are driveable,
  // while leaning façades, fallen pylons and overlapping rubble form barriers.
  function dimensions(p){
    p.sinYaw=si(p.yaw);p.cosYaw=co(p.yaw);
    if(!p.centered)return;
    const a=modules[p.type],x=a[0]*p.scale,y=a[2]*p.scale*.5,z=a[1]*p.scale*p.stretch;
    const sn=Math.abs(si(p.pitch)),cs=Math.abs(co(p.pitch));
    const sy=Math.abs(si(p.roll)),cy=Math.abs(co(p.roll)),k=cy*y+sy*x;
    p.w=cy*x+sy*y;p.d=sn*k+cs*z;p.h=2*(cs*k+sn*z);
    p.walk=p.h<=.69;
  }
  function seat(p,stack){
    dimensions(p);
    let ground=land.height(p.x,p.z),h=ground;
    if(p.centered){
      const wide=.69*p.w,long=.69*p.d;
      for(const s of [-1,1]){
        // When the terrain slopes gently, support the section at its high end.
        const a=land.height(p.x+s*wide*p.cosYaw,p.z-s*wide*p.sinYaw);
        const b=land.height(p.x+s*long*p.sinYaw,p.z+s*long*p.cosYaw);
        h=Math.max(h,Math.min(ground+.49,Math.max(a,b)-.12));
      }
      if(stack){
        const bin=grid.get(key(Math.floor(p.x/8),Math.floor(p.z/8)));
        if(bin)for(const q of bin)if(q!==p&&q.fragment&&horizontal(q,p.x,p.z)<.035){
          // A sloping panel is lower at its midpoint than at its upper edge.
          const bearing=top(q)-Math.max(.042,(q.h-.48)*.42);
          h=Math.max(h,Math.min(ground+2,bearing));
        }
      }
      p.y=h+p.h*.5-.033;
      p.walk=p.walk&&top(p)-ground<=.72;
    }else p.y=ground+(['slab','roof','deck'].includes(p.type)?p.scale*.17:0);
  }
  // Rebuild local piles from the bottom up if their supports disappear.
  function resettle(near){
    const pieces=[...near].filter(p=>p.centered&&!p.gone).sort((a,b)=>a.y-b.y);
    for(const p of pieces)unindex(p);
    for(const p of pieces){seat(p,true);index(p);paint(p,false)}
  }
  function snap(x,z,r){
    const near=close(x,z,r);
    for(const p of near){
      if(bridgePart(p)||p.centered)continue;
      if(framed.has(p.type)&&p.type!=='wall'&&p.type!=='fort'){
        let lost=0;
        for(const a of [-.76,.76])for(const b of [-.76,.76]){
          const sx=p.x+a*p.w*p.cosYaw+b*p.d*p.sinYaw,sz=p.z-a*p.w*p.sinYaw+b*p.d*p.cosYaw;
          if(land.height(sx,sz)<p.y-2.1)lost++;
        }
        if(lost>=3){breakApart(p,x,z,.62);continue}
      }
      seat(p,false);paint(p,false);
    }
    resettle(near);
  }
  function launch(p,vx,vy,vz,spin,delay=0){
    unindex(p);
    let targetPitch=0,targetRoll=0;
    if(p.centered){
      const flip=fx()<.5?-1:1;
      if(p.type==='pier'){
        targetPitch=flip*(pi*.5-fx()*.033);
      }else if(cladding.has(p.type)||shafts.has(p.type)){
        targetPitch=flip*(pi*.5-(fx()<.36?.29+fx()*.53:.014*fx()));
      }else if(p.type==='railTruss')targetRoll=flip*pi*.5;
      else if(p.type==='halfDeck'||p.type==='floorPanel'||p.type==='eave'){
        targetPitch=flip*(fx()<.18?.20+fx()*.43:.027*fx());
      }
    }
    const grav=theme===7?9:24;
    const bed=land.height(p.x,p.z),height=Math.max(.02,p.y-bed);
    // Piers can start embedded in the riverbed. Ease them out as they tip.
    const buried=p.type==='pier'?Math.max(0,bed+.45*p.h-p.y):0;
    const duration=Math.max(.23,(vy+Math.sqrt(vy*vy+2*grav*height))/grav);
    const o={p,vx,vy,vz,spin,age:-delay,bounces:0,buried,duration,
      fromPitch:p.pitch,fromRoll:p.roll,targetPitch,targetRoll,turn:(fx()-.5)*Math.min(1.95,Math.abs(spin)*.64)};
    moving.push(o);
  }
  function pull(x,z,r){
    let n=0;
    for(const p of close(x,z,r)){
      if(!['container','truck','digger','wagon','slab','rubble','crossbar','girder','railTruss','steelCap','steelToe'].includes(p.type))continue;
      const dx=x-p.x,dz=z-p.z;
      launch(p,dx*1.48,4+fx(),dz*1.48,.51);n++;
    }
    return n;
  }
  function crumble(p,x,z,force){
    const scale=p.scale,span=p.type==='span';
    const axis=Math.atan2(p.x-x,p.z-z)+(fx()-.5)*.84;
    for(const part of assembly(p.type)){
      const u=part.x*scale,v=part.z*scale*p.stretch;
      const X=p.x+u*p.cosYaw+v*p.sinYaw,Z=p.z-u*p.sinYaw+v*p.cosYaw;
      const distance=Math.hypot(X-x,Z-z);
      const a=Math.atan2(X-x,Z-z)+(fx()-.5)*.54;
      const kick=force*Math.exp(-distance*.14)*(2+fx()*5);
      const pier=part.id==='pier';
      const lift=pier?1.13:kick*(.49+.52*fx());
      const sway=Math.max(0,part.y)*.088,scaleKick=span?1.31:1;
      const shard=add(part.id,X,Z,{y:p.y+part.y*scale,yaw:p.yaw+part.yaw,
        pitch:part.pitch,scale,stretch:p.stretch,color:p.color,team:p.team,flying:true});
      const delay=Math.min(.39,Math.max(0,part.y)*.016+distance*.016+.083*fx());
      launch(shard,si(a)*kick*scaleKick+si(axis)*sway,lift,co(a)*kick*scaleKick+co(axis)*sway,(fx()>.5?1:-1)*(.61+kick),delay);
    }
  }
  function breakApart(p,x,z,force,r=8){
    const a=Math.atan2(p.x-x,p.z-z)+fx()*.59-.29;
    if(trunks.has(p.type)){
      unindex(p);p.yaw=a;p.hp=0;
      moving.push({p,age:0,fall:true});
      return;
    }
    remove(p);
    if(p.fragment||p.type==='foam')return;
    if(framed.has(p.type)){
      api.onDebris?.(p.x,p.y,p.z,clamp(.52+force*.61,.4,1.5));
      if(p.type==='bridge'){
        // Split a continuous crossing only on failure. Intact bays keep their
        // driveable surfaces and can independently fail on later turns.
        const local=clamp((x-p.x)*p.sinYaw+(z-p.z)*p.cosYaw,-p.d,p.d);
        const width=p.d/3;
        p.children=[];
        for(let i=0;i<6;i++){
          const k=(i-2.5)*width;
          const span=add('span',p.x+k*p.sinYaw,p.z+k*p.cosYaw,
             {y:p.y,yaw:p.yaw,scale:p.scale,stretch:p.stretch,color:p.color,team:p.team});
          if(Math.abs(k-local)<width*.5+Math.max(width*.56,r*.31*force)){
            remove(span);crumble(span,x,z,force);
          }else p.children.push(span);
        }
      }else crumble(p,x,z,force);
      return;
    }
    const rock=p.type==='rock'||p.type==='spire';
    const parts=rock?4:clamp(Math.round(p.w*p.h*.5),3,16);
    for(let i=0;i<parts;i++){
      let u=(fx()-.5)*1.66*p.w,v=(fx()-.5)*1.7*p.d;
      const b=a+(fx()-.5)*3.5;
      const speed=(1+6*fx())*force;
      const rubble=rock||(p.type!=='fence'&&fx()<.27);
      const scale=(rubble?.24+.52*fx():.48+.85*fx())*(rock?Math.min(1.5,p.scale):1);
      const color=rubble?p.color:p.type==='fence'?0xac855f:p.type==='container'?p.color:fx()<.5?0x83746a:0x524b44;
      const piece=add(rubble?'rubble':'slab',p.x+u*p.cosYaw+v*p.sinYaw,p.z-u*p.sinYaw+v*p.cosYaw,
        {y:p.y+(p.h*.78)*fx()+.32,color,scale,yaw:b,flying:true});
      launch(piece,speed*Math.sin(b),1.4+fx()*force*6,speed*Math.cos(b),2+fx()*4);
    }
  }
  function blast(x,y,z,r,force=1){
    let destroyed=0,support=false;
    for(const p of close(x,z,r)){
      const dy=bridgePart(p)?Math.max(0,y-p.y-1.69*p.scale,p.y-y-3.6*p.scale):
        Math.max(0,y-top(p),p.y-y-(p.centered?p.h*.5:.24));
      const dist=Math.sqrt(horizontal(p,x,z)+dy*dy);
      if(dist>r)continue;
      const strength=force*(1-Math.pow(dist/Math.max(.01,r),1.36));
      p.hp-=60*strength;
      if(p.hp<=0) {
        if(!p.fragment&&p.type!=='foam'&&p.type!=='rail')destroyed++;
        support||=p.centered;
        breakApart(p,x,z,Math.max(.4,strength),r);
      } else paint(p);
    }
    if(support)resettle(close(x,z,r+4));
    return destroyed;
  }
  let beat=0;
  function update(dt) {
    beat-=dt;
    for(const p of timed)if((p.life-=dt)<=0)remove(p);
    for(let i=moving.length-1;i>=0;i--){
      const o=moving[i],p=o.p;
      if(p.gone){moving.splice(i,1);continue;}
      o.age+=dt;
      if(o.age<0)continue;
      if(o.fall){
        p.pitch=clamp(o.age*o.age*2.28,0,Math.PI/2);
        paint(p,false);
        if(p.pitch>=Math.PI/2){
          moving.splice(i,1);remove(p);
          const scale=Math.min(1.6,p.h/7.1);
          add('log',p.x+2.42*scale*Math.sin(p.yaw),p.z+2.42*scale*Math.cos(p.yaw),{scale,yaw:p.yaw});
        }
        continue;
      }
      p.x+=o.vx*dt;p.z+=o.vz*dt;
      o.vy-=(theme===7?9:24)*dt;
      p.y+=o.vy*dt;
      let h=land.height(p.x,p.z);
      if(p.centered){
        const k=clamp(o.age/o.duration,0,1),b=k*(2-k);
        p.pitch=o.fromPitch*(1-b)+o.targetPitch*b+si(pi*k)*o.spin*.141;
        p.roll=o.fromRoll*(1-b)+o.targetRoll*b+si(pi*k)*o.spin*.124;
        p.yaw+=o.turn*dt*(1-k)*2/o.duration;
        dimensions(p);
        h+=p.h*.45-o.buried*(1-k);
        if(o.buried&&k<1&&p.y<h){
          p.y=h;o.vy=0;
          paint(p,false);continue;
        }
      }else{
        p.pitch+=dt*o.spin;p.roll+=dt*o.spin*.65;
        if(['slab','roof','deck'].includes(p.type))h+=p.scale*.17;
      }
      if(p.y<=h&&o.vy<=0){
        if(p.centered&&o.bounces===0&&beat<=0&&o.vy<-5){
          api.onDebris?.(p.x,h,p.z,clamp(-o.vy*.042,.22,.76));beat=.067;
        }
        p.y=h;
        if(o.bounces++>1||Math.abs(o.vy)<1.7||o.age>3){
          moving.splice(i,1);
          if(Math.max(Math.abs(p.x),Math.abs(p.z))>size*.56){remove(p);continue;}
          p.pitch=o.targetPitch;p.roll=o.targetRoll;
          seat(p,true);index(p);
        } else {
          o.vy=Math.abs(o.vy)*(p.centered?.185:.31);o.vx*=.53;o.vz*=.53;o.spin*=.64;
        }
      }
      paint(p,false);
    }
    // Small decorative rubble is bounded. Architectural pieces persist
    // until destroyed again or cleared by an engineer.
    while(scraps.length>84+quality*36)remove(scraps[0]);
  }

  function dispose(){
    scene.remove(group);
    for(const b of batches.values())for(const p of b.parts){p.geo.dispose();p.mesh.dispose();}
    architecture.dispose();if(rockMaterial!==material)rockMaterial.dispose();
    for(const m of [material,...mats.values()]){if(m.map!==land.firTexture)m.map.dispose();m.dispose();}
    group.clear();grid.clear();batches.clear();mats.clear();timed.clear();
    moving.length=items.length=scraps.length=0;
  }
  function save(){
    return items.filter(p=>p.hp>0).map(({type,x,y,z,scale,stretch,yaw,pitch,roll,walk,hp,team,life,color})=>({type,x,y,z,scale,stretch,yaw,pitch,roll,walk,hp,team,life,color,tinted:true}));
  }
  function load(data){
    for(let i=items.length-1;i>=0;i--)remove(items[i]);
    moving.length=0;
    for(const p of data)add(p.type,p.x,p.z,p);
  }

  // Coherent patches and compounds. Spawn clearances include the opening chase camera.
  const amount=size/160,pick=a=>a[Math.floor(rng()*a.length)];
  const anywhere=()=>size*(rng()-.5)*.94;
  function clear(x,z,r) {
    if(Math.max(Math.abs(x),Math.abs(z))>size*.494||land.height(x,z)<land.water+.21)return false;
    if(Math.abs(x)<5+r&&Math.abs(z)<size*.39)return false;
    for(const p of spawns){
      if(Math.hypot(x-p.x,z-p.z)<8+r)return false;
      if(Math.abs(x-p.x)<4+r&&Math.abs(z-p.z)<size*.25)return false;
      if(Math.abs(x-p.x)<8+r&&Math.abs(z-p.z)<22)return false;
    }
    return !blocked(x,z,r)&&!Array.from(close(x,z,r)).some(p=>p.walk);
  }
  function place(type,x,z,opts={},radius) {
    const spec=specs[type],r=radius??Math.max(spec[0],spec[1])*(opts.scale??1);
    if(!clear(x,z,r))return;
    if(r>2&&type!=='spire'&&type!=='rock'){
      const y=land.height(x,z);
      for(let a=0;a<6;a++)if(Math.abs(land.height(x+r*Math.cos(a*tau/6),z+r*Math.sin(a*tau/6))-y)>1.46)return;
    }
    return add(type,x,z,opts);
  }
  if(land.bridge){
    const {x,z,length,y}=land.bridge;
    add('bridge',x,z,{length,y:y-.4});
  }
  if(theme===13){
    for(let z0 of [-.21,-.115,.12,.21]){
      for(let i=-Math.floor(size/16.5);i<=Math.floor(size/16.5);i++){
        let x=i*7.68,z=size*z0;
        if(!clear(x,z,1.36))continue;
        add('rail',x,z);
        if(Math.abs(x)>9&&rng()<.43)add('wagon',x,z);
      }
    }
  }
  if(theme===4||theme===1||theme===15||theme===14){
    const spacing=theme===4?18:23;
    for(let i=-Math.floor(.44*size/spacing);i<=Math.floor(.44*size/spacing);i++)
    for(let j=-Math.floor(.44*size/spacing);j<=Math.floor(.44*size/spacing);j++){
      if(i===0||rng()<.26)continue;
      const x=i*spacing,z=j*spacing;
      let type=theme===4?pick(['block','block','works','works','truck','barrier']):theme===14?pick(['radar','container','barrier','tower']):pick(['works','stack','works','container','tower']);
      place(type,x,z,{yaw:pick([0,Math.PI/2]),scale:type==='block'?.63+rng()*.53:1});
      place(theme===4?'barrier':'container',x,z+7);
    }
  }
  const sites=[
    ['house','tower','house','truck'],['works','stack','container','digger','truck'],['truck','tower','barrier','house'],
    ['house','house','tower'],['truck','barrier','container'],['tower','house','container'],
    ['digger','digger','truck','container','barrier'],['radar','container','barrier'],['tower','house'],
    ['barrier','truck','radar'],['container','digger'],['house','house','truck','tower'],
    ['house','tower','truck'],['truck','container','tower','works'],['radar','barrier','truck'],['works','container','stack','digger']
  ][theme];
  const density=[7,16,7,6,10,6,24,7,4,4,4,13,8,13,19,13][theme];
  for(let i=0;i<density*amount;i++){
    const type=pick(sites);
    for(let j=0;j<28;j++){
      let yaw=theme===0||theme===8||theme===11||theme===12?(rng()-.5)*1.4:pick([0,Math.PI/2]);
      let x=anywhere(),z=anywhere();
      if(!place(type,x,z,{yaw}))continue;
      if(type==='house'){
        const angle=yaw+Math.PI*.5;
        for(let n=0;n<(theme===11?6:3);n++)place('fence',x+Math.cos(yaw)*5.54+Math.sin(yaw)*4.79*n,z-Math.sin(yaw)*5.54+Math.cos(yaw)*4.79*n,{yaw:angle},1.28);
      }
      break;
    }
  }

  // Talus slopes in the alpine arenas and eroded stacks on the canyon rims.
  const stone=[44,14,65,41,6,32,68,69,29,71,82,13,51,8,10,21][theme];
  for(let i=0;i<stone*amount;i++){
    let x=anywhere(),z=anywhere(),spires=[2,9,10].includes(theme)&&rng()<.54;
    let scale=spires?.95+rng()*2.09:.51+rng()*.99;
    if(Math.abs(x)>size*.35)scale*=1.39;
    for(let j=0;j<4;j++){
      place(spires?'spire':'rock',x,z,{scale,yaw:rng()*tau,color:col(0xffffff).multiplyScalar(.67+rng()*.42).getHex()},scale*.91);
      x+=(rng()-.5)*scale*4.54;z+=(rng()-.5)*scale*4.54;scale*=.68;
    }
  }
  const count=[316,21,45,165,46,104,30,0,472,0,0,105,166,36,14,69][theme];
  if(count){
    let planted=0;
    const target=count*amount;
    const kind=()=>theme===2?'cactus':theme===5?'palm':theme===3||theme===15?pick(['tree','fir']):
      theme===0?pick(['tree','tree','fir','fir','tree','oak']):theme===11||theme===4?'oak':pick(['tree','oak','oak','fir']);
    for(let i=0;i<target*.68&&planted<target;i++){
      let x0=anywhere(),z0=anywhere(),type=kind(),range=6+rng()*12;
      const n=2+rng()*17;
      for(let j=0;j<n&&planted<target;j++){
        let x=x0+range*(rng()-.5),z=z0+range*(rng()-.5);
        if(!clear(x,z,theme===8?1.47:2.05))continue;
        const tree=j%4===3?kind():type;
        let scale=(.51+rng()*.81)*(Math.abs(x)>size*.37?1.14:1);
        let tint=col(0xffffff).lerp(col(theme===3||theme===15?0xc1d6e1:0x849d70),rng()*.63);
        add(tree,x,z,{yaw:rng()*tau,scale,color:tint.getHex()});
        planted++;
      }
    }
  }

  const api={items,add,remove,floor,blocked,hit,blast,pull,snap,save,load,update,dispose,rubble,clearDebris,onDebris:null};return api;
}
