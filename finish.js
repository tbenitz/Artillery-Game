
// Optional WebGPU presentation for High/Ultra. The simulation and the
// WebGL2 scene continue independently if a GPU device isn't available.
const source=`
struct Data { sun:vec4f, pulse:vec4f, motion:vec4f }
@group(0) @binding(0) var screenColor:texture_2d<f32>;
@group(0) @binding(1) var linearClamp:sampler;
@group(0) @binding(2) var<uniform> data:Data;
@vertex fn vs(@builtin(vertex_index) id:u32)->@builtin(position) vec4f{
 let x=f32((id<<1u)&2u);let y=f32(id&2u);
 return vec4f(2.*x-1.,2.*y-1.,0.,1.);
}
fn color(uv:vec2f)->vec3f{return textureSampleLevel(screenColor,linearClamp,uv,0.).rgb;}
fn lum(c:vec3f)->f32{return dot(c,vec3f(.213,.715,.072));}
@fragment fn fs(@builtin(position) frag:vec4f)->@location(0) vec4f{
 let size=vec2f(textureDimensions(screenColor));let texel=vec2f(1.)/size;
 let aspect=vec2f(size.x/size.y,1.);
 var uv=frag.xy*texel;
 let dp=uv-data.pulse.xy;
 let wave=length(dp*aspect)-data.pulse.z;
 uv+=dp*(exp(-wave*wave*2600.)*.075*data.pulse.w);
 let c=color(uv);
 let n=color(uv-vec2f(0.,texel.y));let s=color(uv+vec2f(0.,texel.y));
 let e=color(uv+vec2f(texel.x,0.));let w=color(uv-vec2f(texel.x,0.));
 let avg=.25*(n+s+e+w);
 let contrast=abs(lum(n)-lum(s))+abs(lum(e)-lum(w));
 var graded=mix(c+.14*(c-avg),avg,.15*smoothstep(.12,.7,contrast));
 let ray=data.sun.xy-uv;
 let blur=data.motion.xy;
 var highlight=vec3f(0.);var shafts=0.;var blurColor=vec3f(0.);
 for(var j=0;j<8;j++){
   let k=f32(j);let a=k*2.39996;
   let p=color(uv+vec2f(cos(a),sin(a))*texel*(3.+k*2.2));
   highlight+=p*smoothstep(.78,1.,lum(p));
   shafts+=smoothstep(.74,.97,lum(color(uv+ray*(k*.046))))*(1.-k*.08);
   blurColor+=color(uv+blur*(k/7.-.5));
 }
 graded=mix(graded,blurColor*.125,data.motion.z);
 graded+=highlight*.014+vec3f(1.,.86,.65)*shafts*.017*data.sun.z*max(0.,1.-length(ray*aspect)*1.4);
 graded*=1.-.044*dot(uv-vec2f(.5),uv-vec2f(.5));
 return vec4f(graded,1.);
}`;
export class Finish{
 constructor(canvas){
  this.canvas=canvas;
  if(navigator.gpu)this.init().catch(()=>this.stop())
 }
 async init(){
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if(!adapter||this.closed||adapter.info?.isFallbackAdapter||adapter.isFallbackAdapter)return;
  const device=await adapter.requestDevice();
  if(this.closed){device.destroy();return}
  this.d=device;
  device.lost.then(()=>this.stop());device.addEventListener('uncapturederror',()=>this.stop());
  const mod=device.createShaderModule({code:source});
  const format=navigator.gpu.getPreferredCanvasFormat();
  this.pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module:mod,entryPoint:'vs'},fragment:{module:mod,entryPoint:'fs',targets:[{format}]}});
  if(this.closed)return;
  this.output=document.createElement('canvas');
  this.output.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  this.output.setAttribute('aria-hidden','true');
  this.ctx=this.output.getContext('webgpu');this.ctx.configure({device,format,alphaMode:'opaque'});
  this.sampler=device.createSampler({minFilter:'linear',magFilter:'linear'});
  this.uniform=device.createBuffer({size:48,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  this.ready=true
 }
 draw(sun,pulse,velocity){
  if(!this.ready)return;
  try{
   let {width,height}=this.canvas,d=this.d;
   if(!this.input||this.output.width!==width||this.output.height!==height){
    this.output.width=width;this.output.height=height;this.input?.destroy();
    this.input=d.createTexture({size:[width,height],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
    this.group=d.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),entries:[
     {binding:0,resource:this.input.createView()},{binding:1,resource:this.sampler},{binding:2,resource:{buffer:this.uniform}}
    ]})
   }
   d.queue.writeBuffer(this.uniform,0,new Float32Array([...sun,...pulse,...velocity]));
   d.queue.copyExternalImageToTexture({source:this.canvas},{texture:this.input},[width,height]);
   let enc=d.createCommandEncoder(),pass=enc.beginRenderPass({colorAttachments:[{view:this.ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]});
   pass.setPipeline(this.pipeline);pass.setBindGroup(0,this.group);pass.draw(3);pass.end();d.queue.submit([enc.finish()]);
   if(!this.output.isConnected)this.canvas.after(this.output)
  }catch{this.stop()}
 }
 stop(){
  if(this.closed)return;
  this.ready=false;this.closed=true;this.output?.remove();this.input?.destroy();this.uniform?.destroy();this.d?.destroy()
 }
}

