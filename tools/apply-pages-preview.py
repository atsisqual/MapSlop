#!/usr/bin/env python3
"""Apply lighting to the already staged classic renderer runtime."""
import shutil,subprocess,sys,tempfile
from pathlib import Path
runtime=Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory(prefix="classic-lighting-") as tmp:
    out=Path(tmp)/"installed"
    subprocess.run([sys.executable,"tools/install-lighting-preview.py",str(runtime),str(out)],check=True)
    for p in ("js/pedome.js","js/pedome-lighting.mjs"):
        shutil.copy2(out/p,runtime/p)
print("CLASSIC_LIGHTING_PREVIEW")
