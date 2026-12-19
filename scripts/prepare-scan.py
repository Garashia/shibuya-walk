import numpy as np, json, gzip, base64
from scipy import ndimage as nd
from pathlib import Path
import argparse, itertools, zipfile
parser=argparse.ArgumentParser(description="Generate the 2017 scan subsets from the original PTS archive.")
parser.add_argument("archive",type=Path)
parser.add_argument("--out",type=Path,default=Path(__file__).resolve().parents[1]/"scans")
args=parser.parse_args()
out=args.out;out.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(args.archive) as archive,archive.open("ShibuyaUnderground.pts") as source:
 source.readline()
 sample=itertools.islice(source,0,None,8)
 blocks=[]
 while True:
  lines=list(itertools.islice(sample,100000))
  if not lines:break
  raw=np.fromstring(b"".join(lines),sep=" ",dtype=np.float64).reshape(-1,7)
  blocks.append(raw[:,[0,1,2,4,5,6]].astype(np.float32))
 a=np.concatenate(blocks)
 del blocks
regions=[
 dict(id='passage',title='地下通路・西側',subtitle='2017年3月公開計測データ / 地下通路の一部',box=[-12050,-12010,-37787,-37753],floor=4.95,ceiling=8.1),
 dict(id='platform',title='深層ホーム周辺',subtitle='2017年3月公開計測データ / ホーム周辺の一部',box=[-11880,-11843,-37763,-37716],floor=-9.55,ceiling=-5.45)]
meta=[]
for r in regions:
 x0,x1,z0,z1=r['box'];floor=r['floor'];cx=(x0+x1)/2;cz=(z0+z1)/2
 m=(a[:,0]>=x0)&(a[:,0]<x1)&(a[:,1]>=z0)&(a[:,1]<z1)&(a[:,2]>=floor-1.6)&(a[:,2]<=r['ceiling'])
 q=a[m].copy(); p=np.stack([q[:,0]-cx,q[:,2]-floor,cz-q[:,1]],axis=1);rgb=q[:,3:6].astype(np.uint8)
 # 15cm voxel sampling retains genuine scan positions and measured RGB values.
 v=np.floor(p/.15).astype(np.int32);_,ids=np.unique(v,axis=0,return_index=True);p=p[ids];rgb=rgb[ids]
 # Sort by spatial x-z-y for better compression.
 order=np.lexsort((p[:,1],p[:,2],p[:,0]));p=p[order];rgb=rgb[order]
 # compact stream: three little-endian int16 centimetre coords, three measured uint8 colors
 dtype=np.dtype([('pos','<i2',(3,)),('rgb','u1',(3,))]);raw=np.empty(len(p),dtype=dtype);raw['pos']=np.round(p*100).astype(np.int16);raw['rgb']=rgb
 comp=gzip.compress(raw.tobytes(),compresslevel=9,mtime=0)
 chunks=[]
 for j in range(0,len(comp),85000):
  name=r['id']+'-'+str(j//85000)+'.bin';(out/name).write_bytes(comp[j:j+85000]);chunks.append(name)
 # Walkable cells are estimated from horizontal measured surfaces near the selected elevation.
 cell=.35;xMin=x0-cx;zMin=cz-z1;W=int(np.ceil((x1-x0)/cell));H=int(np.ceil((z1-z0)/cell))
 gx=np.clip(np.floor((q[:,0]-cx-xMin)/cell).astype(int),0,W-1);gz=np.clip(np.floor((cz-q[:,1]-zMin)/cell).astype(int),0,H-1);dy=q[:,2]-floor
 def counts(mask):
  g=np.zeros((H,W),np.int32);np.add.at(g,(gz[mask],gx[mask]),1);return g
 floor_count=counts(np.abs(dy)<.18)
 floor_valid=nd.binary_closing(floor_count>=1,iterations=2)
 # Reject vertical objects using mid-body-height point samples.
 obstacles=counts((dy>.45)&(dy<1.75))>=2
 obstacles=nd.binary_dilation(obstacles,iterations=1)
 valid=nd.binary_erosion(floor_valid,iterations=1)&~obstacles
 labels,n=nd.label(valid);sz=np.bincount(labels.ravel());sz[0]=0;best=int(sz.argmax());valid=labels==best
 dist=nd.distance_transform_edt(valid);spawn=np.unravel_index(dist.argmax(),dist.shape)
 # choose facing direction along the longest free corridor
 angles=np.linspace(0,np.pi*2,32,endpoint=False);bestA=0;bestD=-1
 for ang in angles:
  length=0
  for k in range(1,70):
   i=round(spawn[1]+np.sin(ang)*k);j=round(spawn[0]-np.cos(ang)*k)
   if i<0 or i>=W or j<0 or j>=H or not valid[j,i]:break
   length=k
  if length>bestD:bestD=length;bestA=ang
 # pack 1 byte / cell, base64
 entry={k:r[k] for k in ['id','title','subtitle']};entry.update(dict(count=len(p),chunks=chunks,grid=dict(w=W,h=H,cell=cell,x0=xMin,z0=zMin,mask=base64.b64encode(valid.astype(np.uint8).tobytes()).decode()),spawn=[round(xMin+(spawn[1]+.5)*cell,3),round(zMin+(spawn[0]+.5)*cell,3)],yaw=float(bestA),compressed=len(comp),floorElevation=floor))
 meta.append(entry);print(r['id'],'points',len(p),'gzip',len(comp),'chunks',len(chunks),'walkable area',int(valid.sum()),'spawn',entry['spawn'],'opening distance',bestD)
(out/'metadata.js').write_text('const SCAN_REGIONS='+json.dumps(meta,ensure_ascii=False,separators=(',',':'))+';\n')
