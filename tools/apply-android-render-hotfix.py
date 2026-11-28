#!/usr/bin/env python3
"""Overlay only the rendering hotfix on the checksum-verified combined runtime."""
from pathlib import Path
import shutil
import sys

root=Path(__file__).resolve().parent
js=Path(sys.argv[1])/'js'
entry=js/'pedome.js'
s=entry.read_text()
def patch(old,new):
    global s
    if s.count(old)!=1:
        raise ValueError('Unexpected archived runtime: '+old)
    s=s.replace(old,new,1)
patch("import { installPedomeUI } from './pedome-ui.js';",
      "import { installPedomeUI } from './pedome-ui.js';\nimport { createRenderer,renderDiagnosticScene,installRenderDiagnostics,improveDepth } from './pedome-render-diagnostics.mjs';")
patch("new THREE.WebGPURenderer({antialias:true,forceWebGL:!navigator.gpu||new URLSearchParams(location.search).has('webgl')})",
      "createRenderer()")
patch("await renderer.init();","if(!renderer.isWebGLRenderer)await renderer.init();const renderDiagnostics=await installRenderDiagnostics(renderer);")
patch("const camera=cameras.camera;","const camera=cameras.camera;improveDepth(camera,scene);")
patch("const spawn=roadSpawn(null,0,0);","window.mapslop.renderDebug=()=>renderDiagnostics(scene,ortho,camera); const spawn=roadSpawn(null,0,0);")
if s.count('renderer.render(scene,camera);')!=2:raise ValueError('Unexpected archived render paths')
s=s.replace('renderer.render(scene,camera);','renderDiagnosticScene(renderer,scene,camera);')
entry.write_text(s)
for name in ("pedome-orthophoto-preview.mjs","pedome-render-diagnostics.mjs","pedome-classic-materials.mjs","pedome-selftest.mjs"):
    shutil.copy2(root/name,js/name)
person=js/'pedestrians.js'
s=person.read_text()
old='const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0 });'
if s.count(old)!=1: raise ValueError('Unexpected Nairobi pedestrian material')
person.write_text(s.replace(old,old+'\n  mat.userData.classicPose=pose;mat.userData.classicStride=STRIDE;'))
shutil.copy2(root/'selftest.html',js.parent/'selftest.html')
print("Classic default renderer overlay; archived TIN, images, buildings and vegetation unchanged")
