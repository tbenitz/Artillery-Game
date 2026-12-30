// Heightfield, skydome, watershed and weather. World units are fictional.
import * as T from './lib/three.js';

export const themes = [
  'Mountain Warfare','Industrial Ruins','Desert Canyon','Frozen Frontier',
  'Forgotten City','Island Conflict','Quarry Battle','Lunar Arena',
  'Dense Forest','Volcanic Landscape','Underground Caverns','Rural Farmland',
  'Coastal Cliffs','Abandoned Railway Yard','Futuristic Testing Facility','Arctic Industrial Complex'
].map(name=>({name}));
export const weathers = ['Clear','Overcast','Rain','Thunderstorm','Snow','Blizzard','Fog','Dust storm','Sunrise','Sunset','Moonlight'];

const {sin,cos,abs,exp,pow,min,max,floor,sqrt,PI} = Math;
const clamp=(n,a=0,b=1)=>max(a,min(b,n)), mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,t){ const u=clamp((t-a)/(b-a)); return u*u*(3-2*u) }
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function noise2D(seed){
  const lut=new Float32Array(65536), rand=rng(seed);
  for(let i=0;i<lut.length;i++)lut[i]=rand()*2-1;
  return (x,z)=>{
    let a=floor(x),b=floor(z);
    x-=a; z-=b; x*=x*(3-2*x);z*=z*(3-2*z);
    const c=(a+1)&255,d=((b+1)&255)<<8;
    a&=255;b=(b&255)<<8;
    return mix(mix(lut[b+a],lut[b+c],x),mix(lut[d+a],lut[d+c],x),z)
  }
}

// Retain the four decoded source images across matches, but let the renderer
// release each scene's GPU textures on disposal.
const sourceImages = new Map();
const placeholders = {rocky_terrain_02:'#505633',grass_path_3:'#736450',rock_face_03:'#8a735b',sky:'#719aca'};
const palettes=[
  [0x678344,0x987956,0x68686a], [0x736e62,0x8b7968,0x766861],
  [0xe8ae69,0xd8854e,0xb54d2e], [0xc0d9df,0x939ca5,0x586377],
  [0x877f75,0x736f69,0x5b5c62], [0x85a044,0xebca91,0x817368],
  [0xa49980,0xbd9667,0x78695d], [0xa8a2a0,0x888686,0x64636b],
  [0x5b742e,0x695032,0x615959], [0x42383c,0x7a4030,0x3c3437],
  [0x4d6565,0x416572,0x45414f], [0xc6a643,0x916337,0x96856f],
  [0x82a057,0xb59b72,0x776f63], [0x89765b,0x8b6047,0x645856],
  [0xb4bbbd,0x506173,0x626779], [0xcedeeb,0x8b949e,0x505462]
];
export function makeLandscape(scene,{seed=1,size=160,theme:t=0,weather:w=0,complexity=1,quality:q=1}={}){
  const root=new T.Group(); scene.add(root);
  const half=size/2, rand=rng(seed^53422), n=noise2D(seed^837);
  const snow=t===3||t===15, island=t===5, moon=t===7, cavern=t===10, lava=t===9;
  const grass=[0,5,8,11,12].includes(t), urban=[1,4,13,14,15].includes(t);
  const river=[0,3,5,8,11].includes(t), wet=river||t===12||lava||cavern;
  let water=wet?(t===3?-.12:0):-100;
  const bridge=river?{x:0,z:0,length:size*.19,y:2.7}:null;
  const dusk=w===8||w===9, night=w===10||moon||cavern;
  const storm=[1,2,3,4,5,6,7].includes(w);
  const tint=[0xacd1f4,0xb4c4cf,0x97a8b4,0x637085,0xc9d4dd,0xdde4ec,0xc8d4d7,0xe6b16d,0xfac592,0xf98c5e,0x253658];
  const fog=new T.Color(moon?0x0e1020:cavern?0x274453:tint[w]);
  scene.background=fog;
  scene.fog=new T.FogExp2(fog, moon?.0016:cavern?.009:[.003,.0048,.0065,.007,.006,.012,.010,.008,.004,.004,.004][w]);
  const textures=[];
  function loadTexture(name){
    let tex;
    if(sourceImages.has(name)){
      tex=new T.Texture(sourceImages.get(name));tex.needsUpdate=true;
    }else{
      tex=new T.TextureLoader().load(new URL('./textures/'+name+'.jpg',import.meta.url).href,ready=>sourceImages.set(name,ready.image));
      if(typeof document!=='undefined'&&!tex.image){
        const swatch=document.createElement('canvas');swatch.width=swatch.height=1;
        const c=swatch.getContext('2d');c.fillStyle=placeholders[name];c.fillRect(0,0,1,1);
        tex.image=swatch;tex.needsUpdate=true;
      }
    }
    tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.anisotropy=[1,2,4,4][q];
    textures.push(tex);return tex;
  }
  const meadow=loadTexture('rocky_terrain_02'), trail=loadTexture('grass_path_3'), stone=loadTexture('rock_face_03'), skyTex=loadTexture('sky');
  skyTex.colorSpace=T.SRGBColorSpace;skyTex.wrapT=T.ClampToEdgeWrapping;
  const env=new T.Texture();env.colorSpace=T.SRGBColorSpace;
  env.mapping=T.EquirectangularReflectionMapping;textures.push(env);
  scene.environment=q>0?env:null;
  scene.environmentIntensity=night?.09:storm?.23:.31;
  let envReady=false;
  const sunDir=new T.Vector3(w===8?1:-1,dusk?.42:1.22,.54).normalize();
  const sunStrength=moon?3.5:cavern?1.4:[3.5,1.25,1,.7,1.55,.72,1.02,1.75,3,3.1,1.2][w];
  const sun=new T.DirectionalLight(cavern?0x6bd4ff:night?0x9abfff:dusk?0xffa751:storm?0xebf3ff:0xffedd2,sunStrength);
  sun.position.copy(sunDir).multiplyScalar(size*1.6);sun.castShadow=q>0;
  const r=size*.68;Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:.5,far:size*3});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.06;sun.shadow.bias=-.00022;
  const sh=[512,1024,2048,3072][q];sun.shadow.mapSize.set(sh,sh);
  const hemi=new T.HemisphereLight(moon?0x5665ae:cavern?0xa8c3e7:dusk?0x9eaaff:storm?0xd2e6ff:0x99c8ff,
    lava?0xff6237:snow?0xadceed:0x94725a,night?.83:w===3?1.1:storm?1.84:1.45);
  root.add(hemi,sun,sun.target);
  function add(g,m){const mesh=new T.Mesh(g,m);root.add(mesh);return mesh}
  const sky=add(new T.SphereGeometry(1,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{pano:{value:skyTex},haze:{value:fog},mode:{value:moon?4:cavern?5:night?3:storm?2:dusk?1:0},
      azimuth:{value:Math.atan2(sunDir.z,sunDir.x)/(-2*PI)+.601},sunDir:{value:sunDir}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D pano;uniform vec3 haze,sunDir;uniform float mode,azimuth;varying vec3 dir;
      float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){
        vec3 d=normalize(dir);
        vec2 uv=vec2(atan(d.z,d.x)*.159155+azimuth,asin(clamp(d.y,-1.,1.))*.31831+.5);
        vec3 c=texture2D(pano,uv).rgb;
        float h=max(0.,d.y),l=max(0.,dot(d,sunDir));
        if(mode==0.)c=c*vec3(.95,1.47,2.04)+vec3(.0,.023,.04)+pow(l,200.)*vec3(3.,2.2,1.4);
        else if(mode==1.) c=mix(haze,vec3(.16,.15,.32),smoothstep(0.,.7,h))+c*vec3(1.,.5,.21)+vec3(4.,2.,.6)*pow(l,35.);
        else if(mode==2.) c=haze*(.37+.83*c.b);
        else if(mode==3.) c=c*vec3(.035,.068,.15)+vec3(.4,.68,1.)*pow(l,60.);
        else c=haze*.2;
        if(mode==4.||mode==3.){
          vec2 stars=vec2(atan(d.z,d.x),asin(d.y))*220.;
          c+=step(.997,hash(floor(stars)))*(1.-smoothstep(.04,.33,length(fract(stars)-.5)))*1.8;
          c+=vec3(.7,.88,1.)*(2.*smoothstep(.9994,.9996,l)+.2*pow(l,180.));
          if(mode==4.){
            vec3 axis=normalize(vec3(.39,.31,-1.));float a=dot(axis,d);
            if(a>.976) {
              vec2 disk=vec2(dot(normalize(cross(axis,vec3(0,1,0))),d),d.y-axis.y)*4.52;
              vec3 norm=normalize(vec3(disk,sqrt(max(0.,1.-dot(disk,disk)))));
              vec3 clouds=texture2D(pano,vec2(.65,.69)+disk*.26).rgb;
              c=mix(c,(vec3(.014,.13,.32)+clouds*1.15)*(.04+max(dot(norm,normalize(vec3(.9,.5,.22))),0.))+
              vec3(.1,.3,.5)*pow(1.-norm.z,3.),smoothstep(.976,.977,a));
            }
          }
        }
        c=mix(haze,c,smoothstep(-.01,.17,h));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-1000;sky.frustumCulled=false;

  // The playable grid is one unit per sample. Coarser rings extend the skyline.
  const N=Math.round(size), L=[27,43,65,80][q], M=N+2*L, D=M+1, unit=size/N;
  const geom=new T.PlaneGeometry(size,size,M,M).rotateX(-PI/2);
  const pos=geom.attributes.position,nor=geom.attributes.normal;
  const layer=new T.BufferAttribute(new Float32Array(D*D*4),4);
  geom.setAttribute('layers',layer);
  const scar=new Float32Array(D*D), originals=new Float32Array((N+1)*(N+1));
  const coords=Float32Array.from({length:D},(_,i)=>{
    const a=i-L;
    if(a>=0&&a<=N)return a*unit-half;
    const u=(a<0?-a:a-N)/L;
    return (a<0?-1:1)*(half+L*u+(565-half-L)*u*u);
  });
  const phase=rand()*6.283, bend=rand()*.65+.55;
  const channel=x=>size*(.043*sin(x*12/size)+.019*sin(x*28/size+phase))*smooth(0,17,abs(x))*bend;
  function ridge(x,z){
    let a=1,weight=1,value=0;
    for(let i=0;i<6;i++){
      let h=1-abs(n(x,z));h*=h;
      value+=h*weight*a; weight=clamp(h*1.55);
      const tmp=x;x=x*1.64+z*1.17+21;z=z*1.64-tmp*1.17-7;a*=.52;
    }
    return value;
  }
  const craters=Array.from({length:25},()=>[(rand()-.5)*size,(rand()-.5)*size,3+rand()*12]);
  const variation=n(1,45)*1.2;
  function elevation(x,z){
    const u=x/size,v=z/size,m=max(abs(u),abs(v)),edge=(m-.5)*size;
    const stream=abs(z-channel(x))/size;
    const a=n(u*6+6,v*6+6),b=n(x*.076,z*.076),c=n(x*.23,z*.23),d=n(x*.55,z*.55);
    const detail=b*.55+c*.22+d*.09;
    const side=smooth(.14,.55,abs(u));
    let h=4.5+complexity*(3.9*a+detail+side*(3.2+2*b));
    if(urban)h=3.3+complexity*(1.1*a+.28*detail+side*1.5);
    if(t===2){
      const wall=abs(u+.07*sin(v*12+phase))+.06*a+.025*b;
      h=2+(2*a+detail+smooth(.17,.22,wall)*7+smooth(.27,.31,wall)*8+smooth(.37,.39,wall)*6)*complexity;
      h-=smooth(.082,.02,abs(v+.12*sin(u*8+phase)))*6;
    }
    if(t===6)h=1.7+(.5*b+detail+smooth(.15,.18,m+.05*a)*3.5+smooth(.27,.3,m+.04*b)*5+smooth(.4,.43,m+.06*a)*6)*complexity;
    if(moon){
      h=4+(2*a+detail)*complexity;
      for(const [cx,cz,rad] of craters){const f=((x-cx)**2+(z-cz)**2)/(rad*rad);if(f<2)h+=rad*complexity*(.085*exp(-12*(f-1)**2)-.21*max(0,1-f)**2)}
    }
    if(lava||cavern)h-=smooth(.085,.018,stream+.025*b)*6;
    if(t===11) h=3.4+complexity*(2*a+.54*detail);
    if(t===12) h-=smooth(.235,.335,u+.07*a+.02*b)*16;
    const spawn=smooth(.23,.135,abs(u))*smooth(.133,.044,abs(abs(v)-.32));
    h=mix(h,(t===6?8.7:urban?3.5:5.8)+variation+.75*a+.38*detail,spawn);
    if(river){
      const margin=island?.064:.044,bank=smooth(margin-.027,margin+.046,stream+.005*b);
      const floor=t===3?0:-2.65+detail;
      const lip=mix(floor,2.7,bank);
      h=mix(lip,h,smooth(.078,.198,stream));
      h=mix(h,mix(floor,2.7,smooth(margin-.026,.085,abs(v))),smooth(11,4,abs(x))*smooth(.157,.098,abs(v)));
      if(island)h-=smooth(.342,.515,Math.hypot(u,(abs(v)-.22)*1.67)+a*.06)*16;
    }
    if(edge<=0)return h;
    if(island||t===12&&x>0)return mix(h,-8,smooth(0,40,edge));
    const p=n(x*.006,z*.006),k=ridge(x*.009+3.28,z*.009+7.7);
    const heightScale=[1,.37,.67,1,.27,.3,.66,.38,.59,1,.92,.42,.81,.38,.46,.73][t];
    let mountain=(k*.75+.22*p+.11)*heightScale;
    if(t===2||t===6)mountain=.15*mountain+Math.floor(mountain*7)*.13;
    const roll=3+(.6+.5*p)*(.28+k)*smooth(0,88,edge)*14;
    const peaks=3+(7+mountain*49)*smooth(40,226,edge);
    return mix(h,mix(roll,peaks,smooth(36,120,edge)),smooth(0,35,edge));
  }
  const depthBytes=new Uint8Array((N+1)**2);
  const depthTex=new T.DataTexture(depthBytes,N+1,N+1,T.RedFormat,T.UnsignedByteType);
  depthTex.minFilter=depthTex.magFilter=T.LinearFilter; textures.push(depthTex);
  const at=(i,j)=>i+L+(j+L)*D;
  const inside=(i,j)=>i>=L&&j>=L&&i<=L+N&&j<=L+N;
  for(let j=0;j<=M;j++)for(let i=0;i<=M;i++){
    const x=coords[i],z=coords[j],y=elevation(x,z);
    pos.setXYZ(i+j*D,x,y,z);
    if(inside(i,j))originals[i-L+(j-L)*(N+1)]=y;
  }
  function updateCell(i,j){
    const k=i+j*D,x=coords[i],z=coords[j],y=pos.getY(k),edge=max(abs(x),abs(z))-half;
    const dx=(pos.getY(k-1)-pos.getY(k+1))/(coords[i+1]-coords[i-1]);
    const dz=(pos.getY(k-D)-pos.getY(k+D))/(coords[j+1]-coords[j-1]);
    const sy=1/sqrt(1+dx*dx+dz*dz);
    nor.setXYZ(k,dx*sy,sy,dz*sy);
    const a=n(.061*x,.061*z),b=n(x*.21,z*.21),f=n(.019*x,.019*z),e=scar[k];
    let rock=smooth(.955,.72,sy+.063*b+.043*a), dirt=grass?smooth(.22,.72,a+.43*b+.22*f):.24+.18*a+.06*b;
    if(urban){
      const road=t===13?abs(x%18):min(abs(x-Math.round(x/28)*28),abs(z-Math.round(z/28)*28));
      dirt=mix(dirt,1,smooth(4.4,3.45,road));
    }
    if(river||t===12)dirt=max(dirt,smooth(2.8,.9,y-water+.66*b));
    if(river&&!island){
      const road=abs(x-4.8*sin(z*.1)*smooth(14,46,abs(z)));
      dirt=max(dirt,smooth(3.35,2.43,road+.7*b)*(.72+.19*cos(road*2.32)));
    }
    dirt=max(dirt,smooth(.09,.82,e));rock=max(rock,smooth(26,93,edge)*.8);
    let frost=snow?smooth(.69,.92,sy+.05*a)*.93:
      [0,8,11,12].includes(t)?smooth(18,44,y+6*b+10*f)*smooth(.44,.85,sy+.18*a):0;
    if(w===4||w===5)frost=max(frost,smooth(.78,.97,sy)*(.61+.25*a));
    const cavity=(pos.getY(k-1)+pos.getY(k+1)+pos.getY(k-D)+pos.getY(k+D))*.25-y;
    let shade=clamp(1+.22*f+.11*a+.08*b-max(0,cavity)*.23,.48,1.3)*(1-.49*e);
    if(t===11)shade*=.92+.08*sin(x*2.7);
    layer.setXYZW(k,rock,dirt,frost*(1-e),shade);
    if(inside(i,j))depthBytes[(i-L)+(j-L)*(N+1)]=clamp((water-y+.5)/4)*255;
  }
  function recalc(x0=1,z0=1,x1=M-1,z1=M-1){
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++)updateCell(i,j);
    pos.needsUpdate=nor.needsUpdate=layer.needsUpdate=depthTex.needsUpdate=true;
  }
  recalc();
  function height(x,z){
    const i=clamp((x+half)/unit,0,N-1e-6),j=clamp((z+half)/unit,0,N-1e-6);
    const a=floor(i),b=floor(j),k=at(a,b),u=i-a,v=j-b;
    if(u+v<=1)return pos.getY(k)*(1-u-v)+pos.getY(k+1)*u+pos.getY(k+D)*v;
    return pos.getY(k+D+1)*(u+v-1)+pos.getY(k+1)*(1-v)+pos.getY(k+D)*(1-u);
  }

  // Texture layers stay aligned in world space as the mesh is deformed.
  const mat=new T.MeshStandardMaterial({roughness:w===2||w===3?.58:.94});
  const colors=palettes[t].map(v=>new T.Color(v));
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{meadow:{value:meadow},trail:{value:trail},stone:{value:stone},
      paint:{value:colors[0]},dust:{value:colors[1]},rock:{value:colors[2]},
      grassy:{value:grass?1:0},cold:{value:t===3?1:0},slabs:{value:t===14?1:0},arid:{value:t===2?1:0}});
    s.vertexShader='attribute vec4 layers; varying vec4 blend;varying vec3 p,normalW;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n blend=layers;p=position;normalW=normal;');
    s.fragmentShader=`uniform sampler2D meadow,trail,stone;uniform vec3 paint,dust,rock;
      uniform float grassy,cold,slabs,arid; varying vec4 blend;varying vec3 p,normalW;
    `+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 st=p.xz;
      vec3 grassCol=texture2D(meadow,st*.065).rgb;
      vec3 gravel=texture2D(trail,st*.153).rgb;
      vec3 fine=texture2D(trail,mat2(.93,-.37,.37,.93)*st*.42).rgb;
      vec3 fissures=texture2D(stone,vec2(p.x-p.z*.58,p.y+p.z*.91)/21.).rgb;
      vec2 steepUV=mix(p.xz,vec2(p.x+p.z*.68,p.y),smoothstep(.05,.72,1.-abs(normalW.y)));
      vec3 slab=texture2D(stone,steepUV/8.).rgb;
      float rockLevel=smoothstep(.05,.8,blend.x+(.53-fissures.r)*1.25);
      float dirtLevel=smoothstep(.0,.95,blend.y+(.36-grassCol.g)*1.7);
      vec3 base=mix(gravel*vec3(2.23,2.46,3.0),grassCol*vec3(3.16,2.88,5.8),grassy);
      vec3 bed=paint*base*base*mix(1.2,.77,arid);
      vec3 road=dust*gravel*gravel*vec3(5.,6.,8.);
      vec3 cliff=rock*pow(max(vec3(.15),fissures*vec3(1.95,2.24,2.7)),vec3(2.45))*(.3+1.32*slab.r);
      if(arid>.5)cliff*=.84+.15*sin(p.y*1.7+fissures.r*4.);
      if(slabs>.5){
        float tile=max(abs(fract(p.x*.2)-.5),abs(fract(p.z*.2)-.5));
        bed=mix(paint*.75,dust*.55,smoothstep(.486,.496,tile));
      }
      float frost=smoothstep(.11,.88,blend.z+(fissures.r-.57)*2.43);
      vec3 surface=mix(mix(bed,road,dirtLevel),cliff,rockLevel);
      surface=mix(surface,vec3(.74,.83,.92)*(.79+.45*gravel.r),frost);
      if(cold>.5&&p.y<.17)surface=mix(vec3(.14,.41,.5),surface,smoothstep(.04,.17,p.y));
      diffuseColor.rgb=surface*blend.w*(.58+fine.r*1.02);
      float grain=dot(fine,vec3(.33))+.9*slab.r*rockLevel;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 bumps=clamp(vec2(dFdx(grain),dFdy(grain))*1.15,-.25,.25);
      normal=normalize(normal+vec3(-bumps,0.)*(1.-smoothstep(20.,65.,length(vViewPosition))));
    `);
  };
  const field=add(geom,mat);field.receiveShadow=true;
  // A separate low-cost belt of distant vegetation softens the transition
  // between the playable valley and the surrounding rock and snow line.
  if([0,3,8,11,12,15].includes(t)){
    const texels=new Uint8Array(64*128*4), gen=rng(seed^12764021);
    for(let j=0;j<128;j++)for(let i=0;i<64;i++){
      const h=j/128,v=abs(i-32)/32,tri=(1-h)*(.87+.19*sin((h+v*.19)*75)+.18*gen());
      const idx=(i+64*j)*4,sh=.59+.29*h+.21*gen()-.1*v;
      texels[idx]=texels[idx+1]=texels[idx+2]=clamp(sh)*255;
      texels[idx+3]=((h>.07&&v<tri&&gen()>.22*v)||v<.035*(1-h))?255:0;
    }
    const fir=new T.DataTexture(texels,64,128);textures.push(fir);
    fir.minFilter=T.LinearMipmapLinearFilter;fir.magFilter=T.LinearFilter;fir.generateMipmaps=true;fir.needsUpdate=true;
    const forest=new T.BufferGeometry(),verts=[],variety=[],uv=[],indices=[];
    const color=new T.Color();
    function tree(x,z,y,h,p){
      const w=h*(.18+.14*gen()),a=cos(p)*w,b=sin(p)*w;
      const base=verts.length/3;
      verts.push(x-a,y,z-b,x+a,y,z+b,x+a,y+h,z+b,x-a,y+h,z-b);
      uv.push(0,0,1,0,1,1,0,1);
      indices.push(base,base+1,base+2,base,base+2,base+3);
      for(let k=0;k<4;k++){
        const intensity=k>1?1.18:.34;
        variety.push(color.r*intensity,color.g*intensity,color.b*intensity);
      }
    }
    // Area-weighted placement at the actual triangle elevation keeps far trees grounded.
    for(let j=1;j<M-1;j++)for(let i=1;i<M-1;i++){
      const x=coords[i],z=coords[j],edge=max(abs(x),abs(z))-half;
      if(edge<3||edge>105)continue;
      const k=i+j*D,y=pos.getY(k);
      if(y>26||y<.7)continue;
      const v=n(.034*x,.034*z)+.35*n(x*.10,z*.10),density=smooth(-.31,.16,v)*smooth(25,12,y);
      const sx=coords[i+1]-x,sz=coords[j+1]-z;
      let count=gen()+density*sx*sz*[.035,.08,.11,.14][q];
      for(;count>=1;count--){
        let u=gen(),v=gen();
        const base=u+v<=1?y*(1-u-v)+pos.getY(k+1)*u+pos.getY(k+D)*v:
          pos.getY(k+D+1)*(u+v-1)+pos.getY(k+1)*(1-v)+pos.getY(k+D)*(1-u);
        const h=3+gen()*5,angle=gen()*PI;
        color.setHex(snow?0x9ab0b6:0x315237).multiplyScalar(.54+gen()*.89);
        tree(x+u*sx,z+v*sz,base-1.1,h,angle);tree(x+u*sx,z+v*sz,base-1.1,h,angle+PI*.5);
      }
    }
    forest.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    forest.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    forest.setAttribute('color',new T.Float32BufferAttribute(variety,3));
    forest.setIndex(indices);
    add(forest,new T.MeshBasicMaterial({map:fir,alphaTest:.44,vertexColors:true,side:T.DoubleSide}));
  }
  const waterMat=new T.MeshPhongMaterial({color:0xffffff,specular:0xc4d6dc,shininess:125,side:T.DoubleSide});
  const clock={value:0};
  waterMat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{depthMap:{value:depthTex},stream:{value:stone},skyMap:{value:skyTex},seconds:clock,
      heat:{value:lava?1:0},span:{value:size},lagoon:{value:island||t===12?1:0}});
    s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=position+modelMatrix[3].xyz;');
    s.fragmentShader=`uniform sampler2D depthMap,stream,skyMap;uniform float seconds,span,heat,lagoon;varying vec3 wp;
      `+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 bank=wp.xz/(span+1.)+.5;
      float depth=max(.0,texture2D(depthMap,bank).r*4.-.5);
      if(max(abs(bank.x-.5),abs(bank.y-.5))>.499) depth=3.;
      vec2 st=wp.xz;
      vec3 s1=texture2D(stream,st*vec2(.021,.106)+vec2(.027,.013)*seconds).rgb;
      vec3 s2=texture2D(stream,st.yx*vec2(.051,-.04)+vec2(-.014,.021)*seconds).rgb;
      vec2 waves=(vec2(s1.r,s2.r)-.55)*.73;
      vec3 wn=normalize(vec3(waves.x,1.,waves.y));
      vec3 vd=normalize(cameraPosition-wp);
      float edge=1.-smoothstep(.04,.45,depth+s1.r*.46-.21);
      float fr=.035+.69*pow(1.-abs(dot(vd,wn)),3.);
      vec3 refl=reflect(-vd,wn);
      vec3 skyTint=texture2D(skyMap,vec2(.5+atan(refl.z,refl.x)*.159155,.51+abs(refl.y)*.36)).rgb;
      vec3 tint=mix(vec3(.075,.36,.31),vec3(.009,.083,.12),smoothstep(.1,2.8,depth));
      tint=mix(tint,tint*vec3(.72,1.65,2.1),lagoon);
      diffuseColor.rgb=mix(tint*(s1.r+s2.r),skyTint,fr)+edge*(.14+.56*s2.r);
      if(heat>.5){
        float cool=smoothstep(.96,1.15,s1.r+s2.r);
        totalEmissiveRadiance=vec3(2.8,.32,.008)*cool;
        diffuseColor.rgb*=.22;
      }
    `).replace('#include <normal_fragment_maps>','normal=normalize(mat3(viewMatrix)*wn);');
  };
  const lake=add(new T.PlaneGeometry(1080,1080).rotateX(-PI/2),waterMat);
  lake.receiveShadow=true;lake.position.y=water;lake.visible=water>-95;
  function setWater(v){
    water=clamp(v,-100,45);lake.position.y=water;lake.visible=water>-95;recalc(L,L,L+N,L+N);
  }

  // Clumps of grass and angular weathered scree share a single draw. Their
  // vertices are reprojected after explosions, so the crater never has floating tufts.
  const scatter=new T.BufferGeometry(), points=[], rgb=[], patches=[];
  let count=[1150,3100,6000,8600][q]*(size/160);
  const c=new T.Color();
  for(let k=0;k<count;k++){
    const x=(rand()-.5)*size,z=(rand()-.5)*size,y=height(x,z);
    if(y<water+.4)continue;
    const key=at(Math.round((x+half)/unit),Math.round((z+half)/unit));
    const pebble=rand()<.13||!grass;
    if(!pebble&&(layer.getY(key)>.49||layer.getX(key)>.5||n(x*.16,z*.16)>.38))continue;
    if(pebble&&rand()<.33)continue;
    const start=points.length;
    c.copy(pebble?colors[2]:colors[0]).multiplyScalar(.57+rand()*.83);
    function vert(x,y,z,f){points.push(x,y,z);rgb.push(c.r*f,c.g*f,c.b*f)}
    if(pebble){
      const r=.055+rand()**3*.41;
      for(let j=0;j<5;j++){
        let a=j*1.25664,b=a+1.25664,shade=.47+.19*cos(a+2);
        vert(x+r*cos(a),y-.06,z+r*.72*sin(a),shade);
        vert(x+r*.27,y+r*.65,z-r*.1,shade+.49);
        vert(x+r*cos(b),y-.06,z+r*.72*sin(b),shade);
      }
    }else{
      const r=.19+rand()*.34;
      for(let j=0;j<9;j++){
        const a=rand()*6.283,dx=cos(a),dz=sin(a),l=rand()*.36;
        const bx=x+dx*l,bz=z+dz*l,hh=r*(.33+rand()*.67);
        vert(bx-.05*dz,y-.08,bz+.05*dx,.33);
        vert(bx+.05*dz,y-.08,bz-.05*dx,.4);
        vert(bx+dx*.11+.12,y+hh,bz+dz*.13,1.55);
      }
    }
    patches.push({x,z,y,start,end:points.length,key});
  }
  const herbs=new T.Float32BufferAttribute(points,3),tintData=new T.Float32BufferAttribute(rgb,3);
  scatter.setAttribute('position',herbs);scatter.setAttribute('color',tintData);
  scatter.computeVertexNormals();
  const scatterNorm=scatter.getAttribute("normal");
  for(let i=0;i<scatterNorm.count;i++)scatterNorm.setXYZ(i,0,1,0);
  const brush=add(scatter,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  brush.receiveShadow=q>0;brush.frustumCulled=false;
  brush.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_begin>","#include <normal_fragment_begin>\n normal*=faceDirection;")};
  function replant(x,z,r){
    for(const b of patches)if((b.x-x)**2+(b.z-z)**2<r*r){
      const shift=(scar[b.key]>.23?-55:height(b.x,b.z))-b.y;
      for(let i=b.start+1;i<b.end;i+=3)herbs.array[i]=points[i]+shift;
    }
    herbs.needsUpdate=true;
  }
  function deform(x,z,radius,depth){
    if(!(radius>0&&Number.isFinite(depth)))return 0;
    const a=clamp(floor((x-radius+half)/unit)+L,L,L+N),b=clamp(floor((z-radius+half)/unit)+L,L,L+N);
    const u=clamp(Math.ceil((x+radius+half)/unit)+L,L,L+N),v=clamp(Math.ceil((z+radius+half)/unit)+L,L,L+N);
    let volume=0;
    for(let j=b;j<=v;j++)for(let i=a;i<=u;i++){
      const d=sqrt((coords[i]-x)**2+(coords[j]-z)**2)/radius;
      if(d>=1) continue;
      const k=i+j*D, old=pos.getY(k);
      const bowl=depth>0?(max(0,1-d*d*1.64)**1.42-.122*exp(-100*(d-.82)**2)*(1+.6*n(i,j))):1-smooth(0,1,d);
      const y=clamp(old-depth*bowl,-33,58);
      pos.setY(k,y);scar[k]=clamp(scar[k]+abs(depth)*.48*(1-smooth(.45,1,d)));volume+=abs(old-y)*unit*unit;
    }
    recalc(a-1,b-1,u+1,v+1);replant(x,z,radius+1.5);return volume;
  }
  function save(){
    const edits=[];
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
      const k=at(i,j),id=i+j*(N+1);
      if(pos.getY(k)!==originals[id]||scar[k])edits.push(id,pos.getY(k),scar[k]);
    }
    return {water,edits,size};
  }
  function load(data){
    if(!data||data.size!==size||!Array.isArray(data.edits))return false;
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
      const k=at(i,j);pos.setY(k,originals[i+j*(N+1)]);scar[k]=0;
    }
    for(let m=0;m<data.edits.length;m+=3){
      const id=data.edits[m],k=at(id%(N+1),floor(id/(N+1)));
      pos.setY(k,data.edits[m+1]);scar[k]=data.edits[m+2];
    }
    setWater(data.water);replant(0,0,size);return true;
  }
  // Camera-relative weather volume. No per-drop scene objects or raycasts.
  const drops=w===2||w===3,flakes=w===4||w===5,ale=w===7||lava;
  let weather=null;
  if((drops||flakes||ale)&&!moon&&!cavern){
    const amount=(q+1)*(w===5||w===3?820:360);
    const positions=new Float32Array(amount*3);
    for(let i=0;i<positions.length;i++)positions[i]=(rand()-.5)*60;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{time:clock,drift:{value:new T.Vector3(w===5||w===7?13:2,drops?-24:flakes?-4:lava?2:-1,.5)},
        tint:{value:new T.Color(flakes?0xffffff:drops?0xcde6fa:lava?0xff712e:0xeea356)},rain:{value:drops?1:0}},
      vertexShader:`uniform float time,rain;uniform vec3 drift;varying float fade;
        void main(){
          vec3 v=mod(position+drift*time-cameraPosition,vec3(60.))-30.;
          vec4 p=modelViewMatrix*vec4(v+cameraPosition,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp((rain>.5?145.:36.)/max(.1,-p.z),1.,rain>.5?26.:8.);
          fade=smoothstep(1.,4.,-p.z)*(1.-smoothstep(20.,30.,length(v)));
        }`,
      fragmentShader:`uniform vec3 tint;uniform float rain;varying float fade;
        void main(){
          vec2 d=gl_PointCoord-.5;
          if(rain>.5)d.x=(d.x+d.y*.1)*6.;
          gl_FragColor=vec4(tint,fade*(rain>.5?.49:.81)*(1.-smoothstep(.1,.5,length(d))));
          #include <colorspace_fragment>
        }`});
    weather=new T.Points(geometry,material);weather.frustumCulled=false;weather.renderOrder=9;root.add(weather);
  }
  if(cavern){
    const ceiling=new T.PlaneGeometry(660,660,72,72).rotateX(PI/2),p=ceiling.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,97-ridge(p.getX(i)*.025,p.getZ(i)*.025)*22);
    ceiling.computeVertexNormals();
    const roof=add(ceiling,new T.MeshLambertMaterial({color:0x454253,map:stone}));roof.renderOrder=1;
  }
  function update(dt,camera,time){
    clock.value=Number.isFinite(time)?time:clock.value+dt;
    sky.position.copy(camera.position);sky.scale.setScalar(camera.far*.8);
    if(q>0&&!envReady&&skyTex.image?.width>1){
      const cube=document.createElement("canvas");cube.width=q===3?1024:512;cube.height=cube.width/2;
      cube.getContext("2d").drawImage(skyTex.image,0,0,cube.width,cube.height);
      env.image=cube;env.needsUpdate=true;envReady=true;
    }
    if(w===3){
      const f=clock.value%9.62;
      sun.intensity=sunStrength+((f>.34&&f<.42||f>.53&&f<.6)?4.9:0);
    }
  }
  function dispose(){
    root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    sun.shadow.dispose();textures.forEach(tex=>tex.dispose());root.removeFromParent();
    if(scene.background===fog){scene.environment=null;scene.background=null;scene.fog=null}
  }
  return {height,rockTexture:stone,get water(){return water},setWater,bridge,deform,update,dispose,save,load};
}

// Complete image decoding before WebGL allocates immutable texture storage.
export async function prepareTextures(){
  await Promise.all(Object.keys(placeholders).map(async name=>{
    const img=new Image();
    img.src=new URL('./textures/'+name+'.jpg',import.meta.url).href;
    try{await img.decode();sourceImages.set(name,img)}
    catch{
      const swatch=document.createElement('canvas');swatch.width=swatch.height=1;
      const c=swatch.getContext('2d');c.fillStyle=placeholders[name];c.fillRect(0,0,1,1);
      sourceImages.set(name,swatch)
    }
  }))
}
