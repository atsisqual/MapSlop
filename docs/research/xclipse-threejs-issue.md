# Upstream report draft — three.js Xclipse 920
Revision 187dev, commit f17eb5d689094a3fbd4cd0d64d54729a48036ce0. Owner reports clean classic WebGLRenderer versus corrupted colors with WebGPURenderer forceWebGL on Samsung Xclipse 920 / ANGLE Vulkan, MapSlop preview 98fd79b. Mip and sRGB variants failed. This is a user-reported observation; the owner subsequently ran the selftest on physical Xclipse 920 (preview 1e4f7b3): every WebGPURenderer forceWebGL case was CLEAN. The reduced scene DOES NOT reproduce the full-game bug and is NOT a valid upstream reproduction. Do not submit this example as a reproducible issue. Issue creation attempted via GitHub API returned 403. Next investigation: reduce the actual game scene incrementally, retaining terrain mesh attributes/index buffers, materials, texture upload and scene composition until the corruption persists. The classic full game was visually approved; #46 merged at 2852f3568d2cb317a85b863126eb9543aecaa162.

```html
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/gh/mrdoob/three.js@f17eb5d689094a3fbd4cd0d64d54729a48036ce0/build/three.module.js","three/webgpu":"https://cdn.jsdelivr.net/gh/mrdoob/three.js@f17eb5d689094a3fbd4cd0d64d54729a48036ce0/build/three.webgpu.js"}}</script>
<script type="module">
import * as C from 'three';import * as W from 'three/webgpu';
const classic=location.search.includes('classic'),T=classic?C:W;
const r=classic?new C.WebGLRenderer():new W.WebGPURenderer({forceWebGL:true});
if(!classic)await r.init();r.setSize(640,480);document.body.append(r.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,640/480,.1,100);
camera.position.set(0,3,5);camera.lookAt(0,0,0);
const n=256,pixels=new Uint8Array(n*n*4);
for(let y=0;y<n;y++)for(let x=0;x<n;x++)pixels.set([x,y,100,255],4*(y*n+x));
const t=new T.DataTexture(pixels,n,n);t.colorSpace=T.SRGBColorSpace;t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;
const m=classic?new C.MeshBasicMaterial({map:t}):new W.MeshBasicNodeMaterial({map:t});
const p=new T.Mesh(new T.PlaneGeometry(8,8,16,16),m);p.rotation.x=-Math.PI/2.5;scene.add(p);
r.setAnimationLoop(()=>r.render(scene,camera));
</script>
```
