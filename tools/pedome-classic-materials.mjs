import * as C from '../vendor/three/build/three.module.js';
// Classic material adapters. Keep original scene objects, geometry, textures and controller state.
const cache=new WeakMap();
const col=n=>{const c=new C.Color(n);return 'vec3('+[c.r,c.g,c.b].map(v=>v.toFixed(7)).join(',')+')';};
function hook(mat,key,{attrs='',vary='',vert='',frag='',color='',alpha='',emit='',uniforms={}}={}){
 mat.customProgramCacheKey=()=>key;
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms);
  s.vertexShader=attrs+'\n'+vary+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vert);
  s.fragmentShader=vary+'\n'+frag+'\n'+s.fragmentShader;
  if(color)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+color);
  if(alpha)s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',alpha+'\n#include <alphatest_fragment>');
  if(emit)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+emit);
 };
 return mat;
}
const worldV='varying vec3 msWorld;';
const worldVert='msWorld=(modelMatrix*vec4(position,1.0)).xyz;';
const noise=`float msHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float msNoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);return mix(mix(msHash(i),msHash(i+vec2(1,0)),u.x),mix(msHash(i+vec2(0,1)),msHash(i+vec2(1,1)),u.x),u.y);}
float msLine(float x,float period,float w){float q=x/period;float d=abs(fract(q+.5)-.5);float a=max(fwidth(q),.0001);return 1.0-smoothstep(w/period,w/period+a,d);}`;
function base(old,basic=false){
 const m=basic?new C.MeshBasicMaterial():new C.MeshStandardMaterial();
 for(const k of ['color','emissive','roughness','metalness','emissiveIntensity','map','normalMap','roughnessMap','metalnessMap','alphaMap','aoMap','envMap','transparent','opacity','depthWrite','depthTest','side','vertexColors','fog','toneMapped','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','flatShading','alphaTest','blending','visible'])if(k in m&&old[k]!==undefined){if(m[k]?.isColor&&old[k]?.isColor)m[k].copy(old[k]);else m[k]=old[k];}
 m.name=old.name;m.userData=old.userData;return m;
}
function road(old,kind){
 const m=base(old);m.color.set(0xffffff);m.roughness=.9;m.metalness=0;
 const asphalt=kind==='asphalt',curb=kind==='kerbs',path=kind==='footpaths';
 const lo=asphalt?0x34332f:curb?0x8a867c:path?0x958c78:0x7e7e7b;
 const hi=asphalt?0x53514b:curb?0xa39e92:path?0xb0a792:0x9c9c98;
 return hook(m,'mapslop-road-'+kind,{vary:worldV,vert:worldVert,frag:noise,color:`vec2 p=msWorld.xz;float footprint=length(fwidth(p));float detail=1.0-smoothstep(0.03,0.5,footprint);float grain=mix(.5,msNoise(p*3.2),detail);float broad=msNoise(p*.18);vec3 surface=mix(${col(lo)},${col(hi)},clamp(.22+.42*grain+.25*broad,0.0,1.0));${asphalt?'vec2 cell=floor(p/14.0);vec2 centre=(cell+vec2(msHash(cell+13.7),msHash(cell+29.1))*.6+.2)*14.0;float mh=length(p-centre);surface=mix(surface,'+col(0x4a433c)+'*(.85+.15*sin(mh*36.0)),(1.0-smoothstep(.52,.6,mh))*step(.66,msHash(cell))*detail);':'surface*=1.0-.35*max(msLine(p.x,'+(curb?'1.0':'.6')+',.015),msLine(p.y,'+(curb?'1.0':'.6')+',.015))*detail;'}diffuseColor.rgb*=surface;`});
}
function paint(old){
 const m=base(old);m.vertexColors=true;m.transparent=true;m.depthWrite=false;m.roughness=.62;
 return hook(m,'mapslop-road-paint',{attrs:'attribute vec3 paint;attribute vec2 side;',vary:'varying vec3 msPaint;varying float msFade;',vert:`msPaint=paint;vec4 e=projectionMatrix*modelViewMatrix*vec4(position,1.0);vec4 c=projectionMatrix*modelViewMatrix*vec4(position-vec3(side.x,0.0,side.y),1.0);float w=max(length(e.xy/e.w-c.xy/c.w),.000001);float widen=clamp(.002/w,1.0,16.0);transformed+=vec3(side.x,0.0,side.y)*(widen-1.0);msFade=1.0/widen;`,frag:'float msPulse(float t,float duty){return floor(t)*duty+clamp(fract(t)-(1.0-duty)*.5,0.0,duty);}',alpha:`float t=msPaint.x/max(msPaint.y,.0001);float f=max(fwidth(t),.0001);float d=(msPulse(t+f*.5,msPaint.z)-msPulse(t-f*.5,msPaint.z))/f;diffuseColor.a*=clamp(d,0.0,1.0)*msFade*.85;`});
}
function shadow(old){
 const m=base(old,true);m.color.set(0x020305);m.transparent=true;m.depthWrite=false;m.fog=false;
 return hook(m,'mapslop-contact-shadow',{vary:'varying vec2 msUV;',vert:'msUV=uv;',alpha:`vec2 p=abs(msUV*2.0-1.0);vec2 q=p-vec2(.64,.7);float d=length(max(q,0.0))+min(max(q.x,q.y),0.0);diffuseColor.a*=clamp((1.0-smoothstep(-.14,.3,d))*.72+(1.0-smoothstep(.12,.76,p.x))*(1.0-smoothstep(.16,.82,p.y))*.18,0.0,.88);`});
}
function actor(old,heli){
 const m=base(old);m.color.set(heli?0xf4f7fb:0x1f6f4a);m.roughness=.32;m.metalness=.18;
 const state=old.userData.carState||{value:new C.Vector4()};
 return hook(m,'mapslop-actor-'+heli,{attrs:'attribute float partId;',vary:'varying float msPart;varying vec3 msPos;varying vec3 msNormal;',vert:'msPart=partId;msPos=position;msNormal=normal;',frag:'uniform vec4 msCarState;',uniforms:{msCarState:state},color:heli?`if(msPart>1.5)diffuseColor.rgb=${col(0x22272e)};else if(msPart<.5&&msPos.y>1.02&&msPos.y<1.85&&msPos.z>-.8&&msPos.z<2.5)diffuseColor.rgb=${col(0x102234)};`:`float p=msPart;vec3 q=msPos;vec3 n=normalize(msNormal);if(p>.5&&p<1.5)diffuseColor.rgb=${col(0x15202b)};else if(p>1.5&&p<2.5)diffuseColor.rgb=${col(0x16181b)};else if(p>2.5&&p<3.5)diffuseColor.rgb=${col(0xb8bec4)};else if(p>3.5&&p<4.5)diffuseColor.rgb=${col(0x15181b)};else if(p>4.5&&p<5.5)diffuseColor.rgb=${col(0x7c8a94)};else if(p>5.5&&p<6.5)diffuseColor.rgb=${col(0xffe28a)};if(p<.5){float front=step(.25,n.z)*step(1.55,q.z);float rear=step(.25,-n.z)*step(q.z,-1.55);float lamp=step(.43,abs(q.x))*step(.40,q.y)*step(q.y,.78);diffuseColor.rgb=mix(diffuseColor.rgb,${col(0xe4e9eb)},front*lamp);diffuseColor.rgb=mix(diffuseColor.rgb,${col(0xae1821)},rear*lamp);float grille=front*step(abs(q.x),.38)*step(.23,q.y)*step(q.y,.63);diffuseColor.rgb=mix(diffuseColor.rgb,${col(0x15181b)},grille);}`,emit:heli?'':`if(msPart<.5&&msNormal.z<-.25&&msPos.z<-1.55&&abs(msPos.x)>.43&&msPos.y>.40&&msPos.y<.78)totalEmissiveRadiance+=${col(0xff0a12)}*msCarState.x*1.5;`});
}
function person(old){
 const m=base(old);m.color.set(0xffffff);m.roughness=.8;
 const pose=old.userData.classicPose,stride=old.userData.classicStride;
 if(!pose||!stride)throw Error('Missing classic person pose adapter');
 const count=stride;
 const uniform={value:Array.from({length:count},()=>new C.Vector4())};
 const material=hook(m,'mapslop-person-'+count,{attrs:'attribute vec4 skin;attribute vec3 extra;attribute vec3 femaleDelta;attribute vec3 hairDelta;uniform vec4 msPose['+count+'];vec3 msRotate(vec4 q,vec3 v){return v+2.0*cross(q.xyz,cross(q.xyz,v)+q.w*v);}',vary:'varying float msBody;',vert:`msBody=skin.w;vec4 info=msPose[${stride-1}];vec3 p=position+vec3(extra.x,0.0,extra.y)*(info.z-1.0)+femaleDelta*info.y+hairDelta*clamp(info.w*2.0,0.0,1.0);int ia=int(skin.x)*2;int ib=int(skin.y)*2;vec4 qa=msPose[ia],ta=msPose[ia+1],qb=msPose[ib],tb=msPose[ib+1];transformed=mix(msRotate(qa,p)*ta.w+ta.xyz,msRotate(qb,p)*tb.w+tb.xyz,skin.z);`,uniforms:{msPose:uniform},color:`diffuseColor.rgb=msBody>5.5?${col(0x30231e)}:msBody>3.5?${col(0xa77856)}:msBody>1.5?${col(0x30353a)}:${col(0x526778)};`});
 material.userData.classicSync=()=>{const ar=pose.value.array;for(let i=0;i<count;i++)uniform.value[i].fromArray(ar,i*4);};
 return material;
}
function converted(old,mesh,root){
 if(!old?.isNodeMaterial)return old;
 const a=mesh.geometry?.attributes||{};
 const kind=a.paint?'paint':a.partId?(root==='PlayerHelicopter'?'heli':'car'):a.skin?'person':old.isMeshBasicNodeMaterial&&old.transparent&&old.opacityNode&&old.fog===false?'shadow':['asphalt','sidewalks','kerbs','footpaths'].includes(mesh.name)?mesh.name:mesh.parent?.name==='bridges'?'asphalt':'base';
 let by=cache.get(old);if(!by){by=new Map();cache.set(old,by);}if(by.has(kind))return by.get(kind);
 const m=kind==='paint'?paint(old):kind==='car'||kind==='heli'?actor(old,kind==='heli'):kind==='person'?person(old):kind==='shadow'?shadow(old):kind==='base'?base(old,old.isMeshBasicNodeMaterial):road(old,kind);
 by.set(kind,m);return m;
}
export function prepareClassicScene(scene){
 let nodes=0,meshes=0;scene.traverse(o=>{
  if(!o.isMesh||!o.material)return;
  let root=o;while(root.parent&&root.parent!==scene)root=root.parent;
  if(Array.isArray(o.material))o.material=o.material.map(m=>converted(m,o,root.name));else o.material=converted(o.material,o,root.name);
  for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(m.isNodeMaterial)nodes++;m.userData.classicSync?.();}
  meshes++;
  if(o.name==='PeopleNear'||o.name==='PeopleFar')o.visible=o.count>0;
 });
 if(nodes)throw Error('Unconverted classic node materials: '+nodes);
 return {meshes,nodeMaterials:nodes};
}
export function classicUVMaterial(){return hook(new C.MeshBasicMaterial({toneMapped:false,fog:false}),'mapslop-uv',{vary:'varying vec2 msUV;',vert:'msUV=uv;',color:'diffuseColor.rgb=vec3(msUV,0.0);'});}
