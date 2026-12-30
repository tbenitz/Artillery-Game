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

function model(type,theme,quality) {
  let r=random(77),snow=theme===3||theme===15,dark=theme===9||theme===10||theme===7;
  const geometry=[], primitives=new Map(),rot=new T.Euler(),q=new T.Quaternion(),m=new T.Matrix4(),up=new V(0,1,0);
  function unit(id,create){ if(!primitives.has(id)) primitives.set(id,create());return primitives.get(id); }
  const P=[],N=[],C=[],U=[];
  function mesh(geo,x,y,z,sx,sy,sz,c,rx=0,ry=0,rz=0){
    if(rx?.isQuaternion) q.copy(rx);
    else q.setFromEuler(rot.set(rx,ry,rz,'YXZ'));
    m.compose(new V(x,y,z),q,new V(sx,sy,sz));
    const p=new V(),n=new V(),normal=new T.Matrix3().getNormalMatrix(m),tint=col(c);
    for(let k=0;k<(geo.index?.count??geo.attributes.position.count);k++){
      const i=geo.index?geo.index.getX(k):k;
      p.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(m);
      n.fromBufferAttribute(geo.attributes.normal,i).applyMatrix3(normal).normalize();
      P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);
      const shade=clamp(.86+.14*n.y+.068*p.y,.54,1.06);
      C.push(tint.r*shade,tint.g*shade,tint.b*shade);
      U.push((p.x-.71*p.z)*.36,(p.y-.35*p.z-.53*p.x)*.36);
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
    geometry.push({geo,leaf});
  }
  function spray(angle,diam,h,reach,dip,c,tilt=0){
    const dx=Math.sin(angle),dz=Math.cos(angle),width=diam/2;
    function point(s,t) {
      const w=(s*2-1)*width, f=reach*t+.055;
      P.push(f*dx+dz*w,h+dip*t+w*tilt,f*dz-dx*w);
      const k=.25+t*.64;
      N.push(dx*k,.95-.3*t,dz*k);
      U.push(s,t);
      const l=.67+t*.55;
      C.push(c.r*l,c.g*l,c.b*l);
    }
    point(0,0);point(0,1);point(1,0);point(0,1);point(1,1);point(1,0);
  }
  const steel=0x47545b, rusty=0x96563c, soot=0x212830, glass=0x203947, rust=0xbb6043;
  const timber=0x876447,wood=0xb48c63,brick=0xb28972,concrete=0xb7b3a6,white=0xeee6cd,yellow=0xffb12f;
  if(type==='tree'||type==='fir') {
    const loose=type==='tree',h=loose?10.6:8.7,count=quality===0?6:10;
    cyl(0,h*.445-.26,0,.197,h+.7,0x6b4a30,.13,0,0,0,7);
    for(let i=0;i<4;i++){
      const a=tau*i/4;
      beam(0,1+i*.15,0,Math.sin(a)*.72,1.08+i*.2,Math.cos(a)*.72,.059,timber);
    }
    finish();
    const top=snow?col(0xdce9ef):col(loose?0x789059:0x608170);
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/4,dx=Math.sin(angle),dz=Math.cos(angle),width=loose?2.74:2.2,asym=(r()-.5)*.48;
      function crown(u,v){
        let k=(u*2-1);
        P.push(k*width*dx+dz*asym,h*(.074+v*.964)+asym,k*width*dz-dx*asym);
        N.push(k*dx*.58,.93,k*dz*.58);
        C.push(top.r*(.73+v*.38),top.g*(.73+v*.38),top.b*(.73+v*.38));
        U.push(u,v);
      }
      crown(0,0);crown(1,0);crown(1,1);crown(0,0);crown(1,1);crown(0,1);
    }
    finish('crown');
    for(let k=0;k<count;k++){
      const f=k/count,H=h*(.22+.79*f),scale=Math.pow(1-f,.76),jitter=r()*tau;
      let len=(loose?2.15:1.55)*scale+.2;
      for(let j=0;j<6;j++){
        const a=jitter+tau*(j+r()*.45)/6;
        const tint=snow?(r()<.56?col(0xe0ecf2):col(0x517775)):col(loose?0x52784d:0x4e6963).lerp(col(0x81945e),f*.35+r()*.29);
        spray(a,len*(1+r()*.35),H+.26*r(),len*(.84+r()*.21),len*(.15*f-.8*r()-.2)+.31,tint,(r()-.5)*.92);
      }
    }
    for(let i=0;i<4;i++)spray(i*1.55,.62,h-.96,.19,1.02,col(snow?white:0x7a9755));
    finish('tree');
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
  } else if(type==='house'){
    const h=theme===11,siding=h?0x9c4833:0x967355;
    box(0,.22,0,6.62,1.31,4.93,concrete);
    box(0,2.04,0,6.45,2.74,4.8,siding);
    for(let d of [-1,1]){
      for(let j=0;j<6;j++)box(0,1.12+j*.413,d*2.41,6.51,.12,.115,h?0x9f5545:timber);
      box(0,3.65,d*1.42,7.51,.27,3.42,snow?white:h?steel:rust,d*.43);
      box(0,3.44,d*1.42,7.61,.19,3.55,timber,d*.43);
      box(0,2.17,d*2.47,1.35,2.28,.15,wood);
      box(0,2.08,d*2.56,1.11,2.06,.13,soot);
      for(let x of [-2.15,2.15]){
        box(x,2.11,d*2.5,1.43,1.33,.12,white);
        box(x,2.11,d*2.59,1.22,1.12,.09,glass);
        box(x,2.11,d*2.65,.08,1.2,.08,white);
        box(x,2.11,d*2.65,1.28,.08,.08,white);
      }
      for(let j=0;j<6;j++)box(d*3.17,3.21+j*.185,0,.22,.2,4.57-j*.81,siding);
      box(d*3.22,2,0,.16,1.12,1.69,glass);
    }
    box(2.22,4.11,.97,.61,2.47,.74,brick);box(2.22,5.34,.97,.74,.21,.88,concrete);
    box(0,.39,2.96,2.57,.79,1.09,timber);box(0,.24,3.64,2.57,.44,.44,wood);
  } else if(type==='tower'){
    for(let d of [-1,1]){
      for(let a of [-1,1]){
        beam(1.91*d,-.8,1.91*a,1.43*d,6.73,1.43*a,.21,steel);
        beam(1.83*d,.24,1.83*a,-1.44*d,6.59,1.44*a,.12,steel);
        beam(1.83*d,.24,1.83*a,1.44*d,6.59,-1.44*a,.12,steel);
        box(d*1.42,7.9,a*1.42,.18,2.78,.18,steel);
      }
      for(let y of [7.13,7.49]){
        box(d*1.99,y,0,.08,.08,4.14,yellow);box(0,y,d*1.99,4.14,.08,.08,yellow);
      }
    }
    box(0,6.66,0,4.31,.31,4.31,steel);
    box(0,7.31,0,2.95,1.24,2.95,wood);
    box(0,8.46,0,2.71,1.08,2.71,glass);
    box(0,9.11,0,3.53,.28,3.53,dark?white:rusty);
    cyl(.96,10,.79,.067,2.46,steel);cyl(.96,11.21,.79,.139,.23,yellow);
  } else if(type==='works'||type==='block'){
    const tall=type==='block',floors=tall?5:2,h=floors*3;
    box(0,h*.5-.53,0,9.91,h+1.06,7.11,tall?concrete:brick);
    for(let i=0;i<floors;i++){
      const y=i*3+1.73;
      box(0,y+1.23,0,10.19,.24,7.39,steel);
      for(let d of [-1,1]){
        for(let j=-2;j<=2;j++){
          if(tall&&i>2&&j===-1)continue;
          box(j*1.9,y,d*3.57,1.49,1.69,.21,glass);
          box(j*1.9,y-.73,d*3.67,1.57,.19,.21,white);
        }
        box(d*4.97,y,0,.14,1.37,6.3,glass);
        for(let j=-1;j<=1;j++)box(d*5,y,j*2,.21,1.49,.16,steel);
      }
    }
    box(0,1.93,3.75,3.25,3.87,.38,steel);
    for(let i=0;i<8;i++)box(0,.31+i*.42,3.98,3,.067,.13,concrete);
    box(-2,h+.58,1,3.32,1.14,2.55,steel);
    for(let j=0;j<6;j++)box(-2,h+.21+.15*j,2.31,2.96,.068,.11+.018*j,concrete);
    for(let j=0;j<3;j++)cyl(3,h+.56,j*1.88-1.88,.72,1.22,concrete);
  } else if(type==='stack'){
    cyl(0,.55,0,2,2.23,concrete,.88);
    cyl(0,6.98,0,1.4,11.4,brick,.54);
    for(let j=0;j<6;j++)cyl(0,12.5+j*.74,0,.86-j*.04,.76,j%2?white:rust,.96);
    cyl(0,16.63,0,.75,.25,steel);
  } else if(type==='truck'||type==='digger'){
    const excavator=type==='digger';
    box(0,.79,0,5.43,.54,2.19,steel);
    for(let d of [-1,1]){
      if(excavator)box(0,.52,d*1.26,4.81,.98,.7,soot);
      for(let x of [-1.94,-.58,1.87]){
        cyl(x,.58,d*1.24,.63,.51,soot,1,Math.PI/2);
        cyl(x,.58,d*(excavator?1.63:1.5),.36,.15,steel,1,Math.PI/2);
      }
    }
    box(-1.58,1.71,0,2.05,.97,2.51,excavator?yellow:rusty);
    box(-1.56,2.48,0,1.71,.93,2.4,glass);
    box(-1.57,3.02,0,1.94,.18,2.61,excavator?yellow:rusty);
    for(let d of [-1,1]) box(-1.61,2.46,d*1.21,.16,1.15,.13,steel);
    box(1.03,1.75,0,3.39,1.32,2.39,excavator?yellow:0x76674c);
    for(let j=0;j<7;j++)box(.11+j*.32,1.71,0,.17,.69,2.41,steel);
    if(excavator){
      beam(-1,1.7,1,-3.7,4.77,1,.61,yellow,.42);
      beam(-3.8,4.72,1,-5.71,1.19,1,.49,yellow,.38);
      beam(-1.2,1.63,1,-3.2,3.6,1,.24,steel);
      box(-5.17,1.09,1,1.23,1.03,1.69,steel,0,0,-.47);
    }
  } else if(type==='fort'){
    box(0,.72,0,8.18,2.57,6.36,concrete);
    box(0,2.46,0,7.7,1.61,5.89,steel);
    box(0,3.4,0,7.99,.59,6.1,white);
    box(0,3.96,0,5.76,.72,4.18,steel);
    for(let d of [-1,1]){
      for(let x of [-3.25,-1.42,1.42,3.25]){
        box(x,1.68,3.12*d,1.06,3.74,.57,concrete,-.17*d);
        box(x,2.17,3.39*d,.95,.65,.23,white,-.17*d);
      }
      box(4*d,1.61,0,.44,3.69,3.79,concrete,0,0,.13*d);
      box(0,2.4,3*d,6.15,.69,.19,soot);
      for(let x of [-2,0,2])box(x,2.4,3.08*d,.68,.14,.08,white);
    }
    cyl(0,4.66,0,1.36,1.09,white,.8);cyl(0,5.39,0,.92,.64,steel);
    cyl(0,6.87,0,.083,3.39,white);
    box(.96,7.82,0,1.93,1.06,.086,0xffffff);
    box(.84,7.82,0,.18,.72,.098,soot);box(.84,7.82,0,.61,.18,.098,soot);
  } else if(type==='bridge'){
    // normalized to a 24-unit river span, including cross braces and piles
    box(0,.035,0,7.15,.35,24,steel);
    for(let j=-15;j<=15;j++)box(0,.33,j*.772,7.19,.24,.74,j%4===0?wood:0x987458);
    for(let d of [-1,1]){
      box(d*3.52,.44,0,.27,.41,24.16,rusty);
      box(d*3.52,1.55,0,.15,.15,24.13,steel);
      for(let j=-4;j<=4;j++){
        box(d*3.52,.96,j*3,.18,1.39,.18,rusty);
        if(j<4)beam(d*3.52,j%2===0?.49:1.55,j*3,d*3.52,j%2===0?1.55:.49,j*3+3,.13,steel);
      }
      for(let j of [-9,-3,3,9]) {
        cyl(d*2.82,-3.54,j,.47,7.22,concrete);
        beam(d*2.82,-2.11,j,0,-.12,j,.38,steel);
      }
      for(let j of [-1,1])box(d*3.42,1.32,j*11.88,.37,1.61,.36,white);
    }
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
  tree:[.33,.33,10.9,19],fir:[.29,.29,9,17],oak:[.37,.37,7,21],palm:[.34,.34,7.8,18],cactus:[.38,.38,4,9],
  rock:[1.41,1.32,1.36,34],spire:[1.44,1.37,2.78,44],house:[3.23,2.47,4.16,47],
  tower:[1.77,1.77,9.19,38],works:[5.09,3.65,6.18,58],block:[5.09,3.65,15.17,65],stack:[1.31,1.31,16.8,41],
  truck:[2.72,1.35,2.8,31],digger:[3.39,1.51,3.24,39],fence:[2.45,.14,1.45,9],barrier:[2.28,.56,1.67,24],
  bridge:[3.59,12,.45,46],foam:[3.78,1.07,3.48,16],container:[3.24,1.35,2.63,31],wagon:[3.73,1.36,3.66,39],
  fort:[4.07,3.24,5.4,165],rail:[3.84,1.26,.19,15],radar:[2.33,2.19,5.66,42],
  deck:[1.77,1.16,.23,11],roof:[1.25,1.73,.13,12],rubble:[1.15,1.03,1.13,13],log:[.22,2.62,.37,9],slab:[.8,.4,.26,12]
};
const trunks=new Set(['tree','fir','oak','palm','cactus']);
const debris=new Set(['slab','log','rubble','deck','roof']);
const driveable=new Set(['bridge','slab','log','rail','deck','roof']);
const shipping=[0xb65b41,0x5e818e,0xcfa64c,0x75846b,0xba915d];

export function makeProps(scene,land,{seed,size,theme,quality=1,spawns=[]}){
  let rng=random(seed^0x1bd6547),fx=random(seed^0x392718a);
  const group=new T.Group();group.name='Terrain structures';scene.add(group);
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,map:grit()});
  const rockMaterial=land.rockTexture?new T.MeshStandardMaterial({map:land.rockTexture,vertexColors:true,roughness:.96,color:new T.Color(1.79,1.74,1.69)}):material;
  const mats=new Map(),batches=new Map(),items=[],grid=new Map(),moving=[],timed=new Set(),scraps=[];
  const matrix=new T.Matrix4(),pos=new V(),q=new T.Quaternion(),sc=new V(),spin=new T.Euler();
  function getMat(kind){
    if(!kind)return material;
    if(!mats.has(kind)){
      const map=leaves(kind,theme===3||theme===15);
      const m=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.35,vertexColors:true,emissive:0x0c1607});
      m.onBeforeCompile=shader=>{
        // Keep the sunlit side of each spray visible from below, like translucent needles.
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;');
      };
      m.shadowSide=T.DoubleSide;mats.set(kind,m);
    }
    return mats.get(kind);
  }
  function createBatch(type){
    const b={parts:model(type,theme,quality),order:[],capacity:0,rock:['rock','spire','rubble'].includes(type)};
    batches.set(type,b);
    return b;
  }
  function resize(b){
    b.capacity=b.capacity?b.capacity*2:64;
    for(let part of b.parts){
      let prev=part.mesh,mesh=new T.InstancedMesh(part.geo,b.rock?rockMaterial:getMat(part.leaf),b.capacity);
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
    const c=Math.abs(p.cosYaw),s=Math.abs(p.sinYaw),rx=c*p.w+s*p.d+.3,rz=s*p.w+c*p.d+.3;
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
    if(type==='fort'&&opt.color!=null&&!opt.tinted)color=col(opt.color).lerp(col(0xffffff),.23).getHex();
    if((type==='container'||type==='wagon')&&opt.color==null)color=shipping[Math.floor(rng()*shipping.length)];
    const b=batches.get(type)??createBatch(type);
    if(b.order.length===b.capacity)resize(b);
    const p={type,x,y,z,yaw,cosYaw:Math.cos(yaw),sinYaw:Math.sin(yaw),scale,stretch,color,team:opt.team,
      w:spec[0]*scale,d:spec[1]*scale*stretch,h:spec[2]*scale,maxHp:spec[3],hp:opt.hp??spec[3],
      slot:b.order.length,bins:[],pitch:opt.pitch??0,roll:opt.roll??0,life:opt.life,
      walk:driveable.has(type),fragment:debris.has(type),gone:false};
    b.order.push(p);
    for(const {mesh} of b.parts)mesh.count=b.order.length;
    items.push(p);
    if(!opt.flying)index(p);
    if(p.life!=null)timed.add(p);
    if(p.fragment)scraps.push(p);
    paint(p);
    return p;
  }
  function remove(p) {
    if(!p||p.gone)return;
    p.hp=0;p.gone=true;
    unindex(p);timed.delete(p);
    const b=batches.get(p.type),last=b.order.pop();
    if(last!==p){last.slot=p.slot;b.order[p.slot]=last;paint(last);}
    for(let {mesh} of b.parts)mesh.count=b.order.length;
    items.splice(items.indexOf(p),1);
    if(p.fragment){const i=scraps.indexOf(p);if(i>=0)scraps.splice(i,1);}
  }
  function horizontal(p,x,z) {
    let dx=x-p.x,dz=z-p.z;
    const u=Math.max(0,Math.abs(dx*p.cosYaw-dz*p.sinYaw)-p.w);
    const v=Math.max(0,Math.abs(dx*p.sinYaw+dz*p.cosYaw)-p.d);
    return u*u+v*v;
  }
  function floor(x,z){
    let y=land.height(x,z);
    const bin=grid.get(key(Math.floor(x/8),Math.floor(z/8)));
    if(bin)for(const p of bin)if(p.walk&&horizontal(p,x,z)===0)y=Math.max(y,p.y+p.h);
    return y;
  }
  function intersect(x,y,z,r,vehicle) {
    const rr=r*r;
    for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++)
    for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++){
      const bin=grid.get(key(i,j));
      if(bin)for(const p of bin){
        if(vehicle&&p.walk)continue;
        if(!vehicle&&(y>p.y+p.h+r||y<p.y-r-.22))continue;
        if(horizontal(p,x,z)<=rr)return p;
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
  function snap(x,z,r) {
    for(const p of close(x,z,r)){
      if(p.type==='bridge')continue;
      p.y=land.height(p.x,p.z)+(['slab','roof','deck'].includes(p.type)?p.scale*.17:0);
      paint(p,false);
    }
  }
  function launch(p,vx,vy,vz,spin){
    unindex(p);
    moving.push({p,vx,vy,vz,spin,age:0,bounces:0});
  }
  function pull(x,z,r){
    let n=0;
    for(const p of close(x,z,r)){
      if(!['container','truck','digger','wagon','slab','rubble'].includes(p.type))continue;
      const dx=x-p.x,dz=z-p.z;
      launch(p,dx*1.48,4+fx(),dz*1.48,.51);n++;
    }
    return n;
  }
  function breakApart(p,x,z,force){
    const a=Math.atan2(p.x-x,p.z-z)+fx()*.59-.29;
    if(trunks.has(p.type)){
      unindex(p);p.yaw=a;p.hp=0;
      moving.push({p,age:0,fall:true});
      return;
    }
    remove(p);
    if(p.fragment||p.type==='foam')return;
    const rock=p.type==='rock'||p.type==='spire',bridge=p.type==='bridge';
    // The cabin roof separates into its six rafters and the deck into paired spans.
    // Each piece has its own trajectory and becomes a walkable surface when at rest.
    if(bridge||p.type==='house'){
      const sections=bridge?10:3;
      for(let j=0;j<sections;j++)for(let d of [-1,1]){
        const u=bridge?d*1.78:(j-1)*2.49*p.scale,v=bridge?((j+.5)/sections*2-1)*p.d:d*1.42*p.scale;
        const X=p.x+u*p.cosYaw+v*p.sinYaw,Z=p.z-u*p.sinYaw+v*p.cosYaw;
        const piece=add(bridge?'deck':'roof',X,Z,{y:p.y+(bridge?.21:3.65*p.scale),yaw:p.yaw,pitch:bridge?0:d*.43,scale:p.scale,stretch:bridge?p.stretch:1,flying:true});
        const distance=Math.hypot(X-x,Z-z),kick=force*(bridge?6.5:4.2)*Math.exp(-.18*distance);
        launch(piece,(X-x)*kick/Math.max(distance,1),kick*(1+fx()),(Z-z)*kick/Math.max(distance,1),(.1+kick)*d);
      }
    }
    const parts=bridge?6:rock?4:clamp(Math.round(p.w*p.h*.5),3,16);
    for(let i=0;i<parts;i++){
      let u=(fx()-.5)*1.66*p.w,v=(fx()-.5)*1.7*p.d;
      const b=a+(fx()-.5)*3.5;
      const speed=(1+6*fx())*force;
      const rubble=rock||(!bridge&&p.type!=='fence'&&fx()<.27);
      const scale=(rubble?.24+.52*fx():.48+.85*fx())*(rock?Math.min(1.5,p.scale):1);
      const color=rubble?p.color:bridge?0xba8b63:p.type==='fence'?0xac855f:p.type==='container'?p.color:fx()<.5?0x83746a:0x524b44;
      const piece=add(rubble?'rubble':'slab',p.x+u*p.cosYaw+v*p.sinYaw,p.z-u*p.sinYaw+v*p.cosYaw,
        {y:p.y+(p.h*.78)*fx()+.32,color,scale,yaw:bridge?0:b,flying:true});
      launch(piece,speed*Math.sin(b),1.4+fx()*force*6,speed*Math.cos(b),2+fx()*4);
    }
  }
  function blast(x,y,z,r,force=1){
    let destroyed=0;
    for(const p of close(x,z,r)){
      const dy=Math.max(0,y-p.y-p.h,p.y-y-.24);
      const dist=Math.sqrt(horizontal(p,x,z)+dy*dy);
      if(dist>r)continue;
      const strength=force*(1-Math.pow(dist/Math.max(.01,r),1.36));
      p.hp-=60*strength;
      if(p.hp<=0) {
        if(!p.fragment&&p.type!=='foam'&&p.type!=='rail')destroyed++;
        breakApart(p,x,z,Math.max(.4,strength));
      } else {
        if(p.type!=='bridge')p.y=land.height(p.x,p.z);
        paint(p);
      }
    }
    return destroyed;
  }
  function update(dt) {
    for(const p of timed)if((p.life-=dt)<=0)remove(p);
    for(let i=moving.length-1;i>=0;i--){
      const o=moving[i],p=o.p;
      if(p.gone){moving.splice(i,1);continue;}
      o.age+=dt;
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
      p.y+=o.vy*dt;p.pitch+=dt*o.spin;p.roll+=dt*o.spin*.65;
      const h=land.height(p.x,p.z)+(['slab','roof','deck'].includes(p.type)?p.scale*.17:0);
      if(p.y<h){
        p.y=h;
        if(o.bounces++>1||Math.abs(o.vy)<1.7||o.age>3){
          p.pitch=p.roll=0;
          moving.splice(i,1);
          if(Math.max(Math.abs(p.x),Math.abs(p.z))>size*.56){remove(p);continue;}
          index(p);
        } else {
          o.vy=Math.abs(o.vy)*.31;o.vx*=.53;o.vz*=.53;o.spin*=.64;
        }
      }
      paint(p,false);
    }
    while(scraps.length>84+quality*36)remove(scraps[0]);
  }
  function dispose(){
    scene.remove(group);
    for(const b of batches.values())for(const p of b.parts){p.geo.dispose();p.mesh.dispose();}
    if(rockMaterial!==material)rockMaterial.dispose();
    for(const m of [material,...mats.values()]){m.map.dispose();m.dispose();}
    group.clear();grid.clear();batches.clear();mats.clear();timed.clear();
    moving.length=items.length=scraps.length=0;
  }
  function save(){
    return items.filter(p=>p.hp>0).map(({type,x,y,z,scale,stretch,yaw,hp,team,life,color})=>({type,x,y,z,scale,stretch,yaw,hp,team,life,color,tinted:true}));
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

  return {items,add,remove,floor,blocked,hit,blast,pull,snap,save,load,update,dispose};
}
