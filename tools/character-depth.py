from pathlib import Path
from subprocess import check_output
import argparse
import hashlib
import torch
from transformers import AutoModelForDepthEstimation

base=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--source',type=Path,default=base/'sources/artwork/PolyU-Battleground-1.2/characters')
parser.add_argument('--model',type=Path,required=True)
parser.add_argument('--out',type=Path,default=base/'target/character-depth')
args=parser.parse_args()
weights=args.model/'model.safetensors'
if hashlib.sha256(weights.read_bytes()).hexdigest()!='3152477ce0d8d6978d76b995120de97cb5b928701fd0f817769f59e249a16b70':
    raise ValueError('Use the Depth Anything V2 Small checkpoint listed in docs/development.md')
torch.set_num_threads(3)
model=AutoModelForDepthEstimation.from_pretrained(args.model,local_files_only=True).eval()
args.out.mkdir(parents=True,exist_ok=True)
mean=torch.tensor([.485,.456,.406]).reshape(1,3,1,1)
std=torch.tensor([.229,.224,.225]).reshape(1,3,1,1)
decode="""require('sharp')(process.argv[1]).resize(518,518,{fit:'fill'}).flatten({background:'#989895'}).raw().toBuffer().then(data=>process.stdout.write(data))"""
with torch.inference_mode():
    for path in sorted((args.source/'portrait').glob('*.png')):
        out=args.out/(path.stem+'.f32')
        if out.exists() and out.stat().st_mtime>path.stat().st_mtime:continue
        pixels=check_output(['node','-e',decode,str(path.resolve())],cwd=base)
        plane=torch.frombuffer(bytearray(pixels),dtype=torch.uint8).reshape(1,518,518,3).permute(0,3,1,2)
        relief=model(pixel_values=(plane.float()/255-mean)/std).predicted_depth[0]
        relief.numpy().astype('<f4').tofile(out)
        print(path.stem,tuple(relief.shape))
