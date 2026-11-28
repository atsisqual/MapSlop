#!/usr/bin/env python3
"""Rebuild corrected church from verified archived inputs; overlay on classic Pages runtime."""
import hashlib,json,os,shutil,subprocess,sys,tempfile
from pathlib import Path
def run(*args): subprocess.run([str(x) for x in args],check=True)
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def download(tag,out,*patterns):
    out.mkdir(parents=True,exist_ok=True)
    repo=os.environ["GITHUB_REPOSITORY"]
    draft=subprocess.check_output(["gh","release","view",tag,"--repo",repo,"--json","isDraft","--jq",".isDraft"],text=True).strip()
    if draft!="true": raise ValueError("Expected private archive "+tag)
    run("gh","release","download",tag,"--repo",repo,"--dir",out,*[v for p in patterns for v in ("--pattern",p)])
runtime=Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory(prefix="classic-church-") as tmp:
    w=Path(tmp)
    run(sys.executable,"-m","pip","install","-r","requirements-vegetation.txt","Pillow==11.3.0","PyYAML==6.0.3")
    download("geodata-dgt-local-church-46138928840-1",w/"v1","church.glb")
    download("geodata-dgt-local-church-46156457337-1",w/"v3","church.glb")
    for p,h in [(w/"v1/church.glb","26e9bce51daaf408408fe8e63de621c61aed0cc788c6cfcc13fcfd5a1ebe42b9"),(w/"v3/church.glb","adc7fe62ac33ec4dd0021c5cc1e85666d81b6432c9c8b2e9c2b0cc2f2f1209b1")]:
        if sha(p)!=h: raise ValueError("Archived church hash mismatch")
    download("geodata-dgt-pedome-20261127",w/"inputs",*[f"LO-{t}-07-2025_v05.laz" for t in (178494,178495,179494,179495)])
    run(sys.executable,"tools/fetch-cc0-materials.py",w/"cc0","--lock","data/pedome/references/materials.lock.json")
    run(sys.executable,"tools/build-local-church.py","--input",w/"inputs","--runtime",runtime,"--materials",w/"cc0","--approved-v1",w/"v1/church.glb","--output",w/"candidate")
    run("bash","tools/optimize-church.sh",w/"candidate",w/"v3/church.glb")
    run(sys.executable,"tools/install-local-church.py","--runtime",runtime,"--candidate",w/"candidate","--output",w/"installed")
    for p in ("js/terrain.bin","js/colliders.js","js/nairobi-geodata.js"):
        if sha(runtime/p)!=sha(w/"installed"/p):raise ValueError("Physics changed "+p)
    for p in ("js/pedome.js","js/pedome-buildings-detail.mjs","models/church.glb"):
        dest=runtime/p;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(w/"installed"/p,dest)
    evidence=Path("/tmp/pot-evidence");evidence.mkdir(exist_ok=True)
    shutil.copy2(w/"candidate/church-report.json",evidence/"church-report.json")
    print("CLASSIC_CHURCH_PREVIEW",sha(runtime/"models/church.glb"))
