import * as C from '../vendor/three/build/three.module.js';
import * as W from 'three/webgpu';
import {uv,vec4} from 'three/tsl';
import {classicUVMaterial} from './pedome-classic-materials.mjs';
import {loadOfflineTexture} from './pedome-render-diagnostics.mjs';
const $=id=>document.getElementById(id), size=256;
function texture(T,mips){
 const levels=[];for(let n=256;n>=1;n>>=1){const data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;data.set([Math.round(30+190*(x+.5)/n),Math.round(30+190*(y+.5)/n),100,255],i);}levels.push({data,width:n,height:n});}
 const t=new T.DataTexture(levels[0].data,256,256);if(mips==='offline')t.mipmaps=levels;
 t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=mips==='gpu';t.mipmapsAutoUpdate=t.generateMipmaps;t.minFilter=mips==='0'?T.LinearFilter:T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
function measure(p){let sum=0,bad=0,n=0,min=255,max=0;for(let y=72;y<184;y++)for(let x=72;x<184;x++){const i=(y*size+x)*4;for(let k=0;k<3;k++){const v=p[i+k];min=Math.min(min,v);max=Math.max(max,v);const d=Math.abs(v-(p[i-4+k]+p[i+4+k]+p[i-size*4+k]+p[i+size*4+k])/4);sum+=d;bad+=d>18;n++;}}return {mean:sum/n,outliers:bad/n,range:max-min};}
function diff(a,b){let sum=0,n=0;for(let y=72;y<184;y++)for(let x=72;x<184;x++){const i=(y*size+x)*4;for(let k=0;k<3;k++){sum+=Math.abs(a[i+k]-b[i+k]);n++;}}return sum/n;}
function gpu(gl){const e=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER),vendor:gl.getParameter(e?e.UNMASKED_VENDOR_WEBGL:gl.VENDOR),version:gl.getParameter(gl.VERSION)};}
async function run(){
 $('run').disabled=true;$('copy').disabled=true;const lines=['MapSlop GPU selftest','Browser: '+navigator.userAgent,'Three.js: '+C.REVISION,'SHA: '+await fetch('../version.txt').then(r=>r.ok?r.text():fetch('./version.txt').then(q=>q.text())).catch(()=>'?')]; // version is corrected below for nested previews
 lines[3]='SHA: '+(await fetch('./version.txt',{cache:'no-store'}).then(r=>r.ok?r.text():'unknown').catch(()=> 'unknown')).trim();
 const say=s=>{lines.push(s);$('report').textContent=lines.join('\n');};
 const baselines=new Map();
 let photo=null;try{const root=new URL('../ortho/',import.meta.url),m=await fetch(new URL('manifest.json',root)).then(r=>r.json());photo={root,d:m.tiles[Math.floor(m.tiles.length/2)].levels.near};}catch(e){say('Tile real indisponível: '+e.message);}
 for(const engine of ['classic','webgpu']){
  const classic=engine==='classic',T=classic?C:W;
  let r;try{
   r=classic?new C.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}):new W.WebGPURenderer({forceWebGL:true,antialias:false});
   if(!classic)await r.init();r.setPixelRatio(1);r.setSize(size,size);$('view').replaceChildren(r.domElement);
   const gl=classic?r.getContext():r.backend.gl;say(engine+(classic?' WebGLRenderer':' WebGPURenderer forceWebGL')+' GPU '+JSON.stringify(gpu(gl)));
   for(const [ortho,mips] of [['0','0'],['uv','0'],['flat','0'],...['0','offline','gpu'].map(m=>['basic',m]),...['0','offline','gpu'].map(m=>['standard',m])]){
    for(const real of (photo&&['basic','standard'].includes(ortho)?[false,true]:[false])){
     const key=ortho+'/'+mips+'/'+(real?'foto':'gradiente');
     let t,m,g;try{
      const scene=new T.Scene();scene.background=new T.Color(0x010203);
      const camera=new T.PerspectiveCamera(48,1,.1,100);camera.position.set(0,3,5);camera.lookAt(0,0,0);
      g=new T.PlaneGeometry(12,12,16,16);g.rotateX(-Math.PI/2.5);
      const textured=['basic','standard'].includes(ortho);
      if(textured){if(real){t=mips==='offline'?await loadOfflineTexture(photo.root,photo.d):await new T.TextureLoader().loadAsync(new URL(photo.d.path,photo.root).href);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=mips==='gpu';t.mipmapsAutoUpdate=t.generateMipmaps;t.minFilter=mips==='0'?T.LinearFilter:T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;}else t=texture(T,mips);}
      if(ortho==='uv'){m=classic?classicUVMaterial():new W.MeshBasicNodeMaterial();if(!classic)m.colorNode=vec4(uv(),0,1);}
      else if(ortho==='standard')m=classic?new C.MeshStandardMaterial({map:t,roughness:.95}):new W.MeshStandardNodeMaterial({map:t,roughness:.95});
      else m=classic?new C.MeshBasicMaterial({map:t||null,color:textured?0xffffff:0x65785d}):new W.MeshBasicNodeMaterial({map:t||null,color:textured?0xffffff:0x65785d});
      m.toneMapped=false;scene.add(new T.Mesh(g,m));scene.add(new T.HemisphereLight(0xffffff,0x77805d,2.2));const sun=new T.DirectionalLight(0xfff0d8,2.4);sun.position.set(3,5,2);scene.add(sun);
      r.render(scene,camera);gl.finish();const pixels=new Uint8Array(size*size*4);gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('GL error '+err);
      const stat=measure(pixels);const ref=baselines.get(key);if(classic)baselines.set(key,pixels);
      const delta=ref?diff(pixels,ref):null,refStats=ref?measure(ref):null;
      const noisy=real?(refStats&&stat.outliers>Math.max(.045,refStats.outliers*2+.015)):(stat.outliers>.025||stat.mean>6);
      const invalid=stat.range===0||(['uv','basic','standard'].includes(ortho)&&stat.range<15);
      const verdict=invalid?'INCONCLUSIVO':real&&!ref?'INCONCLUSIVO':noisy?'RUÍDO':'LIMPO';
      say(engine+' '+key+': '+verdict+' | residual='+stat.mean.toFixed(2)+' outliers='+(100*stat.outliers).toFixed(2)+'%'+(delta===null?'':' delta clássico='+delta.toFixed(2)));
     }catch(e){say(engine+' '+key+': ERRO '+e.message);}finally{m?.dispose();g?.dispose();t?.dispose();}
     await new Promise(resolve=>setTimeout(resolve,0));
    }
   }
  }catch(e){say(engine+': INDISPONÍVEL '+e.message);}finally{r?.dispose();}
 }
 say('Fim. LIMPO/RUÍDO é heurística de residual local; foto comparada com referência classic. WebGPU nativo não usa readPixels; webgpu significa forceWebGL nesta matriz.');$('run').disabled=false;$('copy').disabled=false;window.selftestDone=true;
}
$('run').onclick=()=>run().catch(e=>{$('report').textContent+='\nERRO '+e.message;$('run').disabled=false;$('copy').disabled=false;window.selftestDone=true;});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('report').textContent);}catch{const t=document.createElement('textarea');t.value=$('report').textContent;document.body.append(t);t.select();document.execCommand('copy');t.remove();}};
