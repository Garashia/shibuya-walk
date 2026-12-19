"""Planar mesh reconstruction of the sampled 2017 Shibuya point cloud.
Usage: python scripts/reconstruct-mesh.py ShibuyaUnderground.zip --out scans
Also accepts a sampled NumPy XYZRGB array.
Floor/ceiling are plane fits; contours and pillars derive from measured evidence.
The texture is projected from measured RGB, with neutral colors for unsampled areas.
Lighting, closure faces, seams and trim are explicitly illustrative.
"""
import argparse,base64,json,gzip,io,math,struct,zipfile,itertools
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw
parser=argparse.ArgumentParser();parser.add_argument('sample',type=Path);parser.add_argument('--out',type=Path,default=Path('scans'));args=parser.parse_args()
out=args.out;out.mkdir(parents=True,exist_ok=True)
if args.sample.suffix.lower()=='.zip':
 with zipfile.ZipFile(args.sample) as archive,archive.open('ShibuyaUnderground.pts') as source:
  source.readline();sample=itertools.islice(source,0,None,8);blocks=[]
  while True:
   lines=list(itertools.islice(sample,100000))
   if not lines:break
   raw=np.fromstring(b"".join(lines),sep=" ",dtype=np.float64).reshape(-1,7)
   blocks.append(raw[:,[0,1,2,4,5,6]].astype(np.float32))
  a=np.concatenate(blocks);del blocks
else:a=np.load(args.sample)
metadata=json.loads((out/'metadata.js').read_text().split('=',1)[1].rstrip(';\n'))
RECS=[([-12050,-11880,-37787,-37745],4.85,8.1,2.53),([-11880,-11843,-37763,-37716],-9.55,-5.45,2.90)]
AT=2048; PAD=3
# trace the outside contour of a raster region. Vertices are grid corners.
def contour(mask):
 edges={}
 for z,x in zip(*np.nonzero(mask)):
  for dx,dz,A,B in [(0,-1,(x,z),(x+1,z)),(1,0,(x+1,z),(x+1,z+1)),(0,1,(x+1,z+1),(x,z+1)),(-1,0,(x,z+1),(x,z))]:
   if not(0<=z+dz<mask.shape[0] and 0<=x+dx<mask.shape[1]) or not mask[z+dz,x+dx]:
    edges.setdefault(A,[]).append(B)
 loops=[]
 while edges:
  start=next(iter(edges));p=start;loop=[]
  for _ in range(100000):
   loop.append(p)
   if p not in edges:break
   ns=edges[p];n=ns.pop()
   if not ns:del edges[p]
   p=n
   if p==start:break
  if p==start and len(loop)>3:loops.append(np.array(loop,dtype=float))
 return max(loops,key=len)
def rdp(P,eps):
 if len(P)<3:return P
 D=P[-1]-P[0];t=np.clip(((P-P[0])@D)/(D@D+1e-9),0,1);dist=np.linalg.norm(P-P[0]-t[:,None]*D,axis=1);i=dist.argmax()
 if dist[i]<eps:return P[[0,-1]]
 return np.concatenate((rdp(P[:i+1],eps)[:-1],rdp(P[i:],eps)))
def simplify(P,eps):
 # split closed curve at farthest point; simplify each arc
 i=np.argmax(np.linalg.norm(P-P[0],axis=1))
 S=np.concatenate((rdp(P[:i+1],eps)[:-1],rdp(np.vstack([P[i:],P[0]]),eps)[:-1]))
 return S
def cross(a,b):return a[0]*b[1]-a[1]*b[0]
def triangulate(P):
 ids=list(range(len(P)));out=[]
 area=sum(cross(P[i],P[(i+1)%len(P)]) for i in ids)
 if area<0:ids.reverse()
 for _ in range(len(P)**2):
  if len(ids)<=3:break
  found=False
  for j,i in enumerate(ids):
   l=ids[j-1];r=ids[(j+1)%len(ids)];A,B,C=P[l],P[i],P[r]
   if cross(B-A,C-B)<1e-7:continue
   test=P[[k for k in ids if k not in (l,i,r)]]
   if len(test):
    d1=(B[0]-A[0])*(test[:,1]-A[1])-(B[1]-A[1])*(test[:,0]-A[0]);d2=(C[0]-B[0])*(test[:,1]-B[1])-(C[1]-B[1])*(test[:,0]-B[0]);d3=(A[0]-C[0])*(test[:,1]-C[1])-(A[1]-C[1])*(test[:,0]-C[0])
    if np.any((d1>=-1e-7)&(d2>=-1e-7)&(d3>=-1e-7)):continue
   out.append((l,i,r));ids.pop(j);found=True;break
  if not found:raise ValueError('invalid contour')
 if len(ids)==3:out.append(tuple(ids))
 return out
def norm(v):return v/(np.linalg.norm(v)+1e-9)
def rgb_project(tree,c,targets,limit,default):
 d,i=tree.query(targets,k=4,workers=2);w=1/np.maximum(d,.035)**2;w[d>limit]=0
 val=(c[i]*w[...,None]).sum(1)/np.maximum(w.sum(1)[:,None],1e-9)
 # fade uncertain regions instead of projecting distant samples to voids
 confidence=np.clip((limit-d[:,0])/(limit*.6),0,1)[:,None]
 return np.uint8(np.clip(val*confidence+np.array(default)*(1-confidence),0,255))
for r,(b,f,c,roof) in zip(metadata,RECS):
 x0,x1,z0,z1=b;cx=(x0+x1)/2;cz=(z0+z1)/2
 if r['id']=='passage':
  # Unified 170 m scan strip. No teleports within this measured corridor.
  cell=.35;W=int(np.ceil((x1-x0)/cell));H=int(np.ceil((z1-z0)/cell))
  r['grid']={'w':W,'h':H,'cell':cell,'x0':(x0-x1)/2,'z0':(z0-z1)/2}
  r['title']='地下連絡通路・西〜東';r['subtitle']='2017年実測 / 約170mの連続区間';r['floorElevation']=f
  r['spawn']=[-52.625,2.925];r['yaw']=float(np.pi/2)
  r.pop('chunks',None);r.pop('compressed',None);r.pop('count',None)
 g=r['grid'];W,H=g['w'],g['h'];cell=g['cell'];origin=np.array([g['x0'],g['z0']])
 raw=a[(a[:,0]>=x0)&(a[:,0]<x1)&(a[:,1]>=z0)&(a[:,1]<z1)&(a[:,2]>=f-.35)&(a[:,2]<=c)]
 p=np.stack([raw[:,0]-cx,raw[:,2]-f,cz-raw[:,1]],axis=1);colors=raw[:,3:6]
 x=np.clip(np.floor((p[:,0]-origin[0])/cell).astype(int),0,W-1);z=np.clip(np.floor((p[:,2]-origin[1])/cell).astype(int),0,H-1)
 if r['id']=='passage':
  near=np.zeros((H,W));sel=abs(p[:,1])<.35;np.add.at(near,(z[sel],x[sel]),1)
  vert=np.zeros((H,W));sel=(p[:,1]>.40)&(p[:,1]<1.75);np.add.at(vert,(z[sel],x[sel]),1)
  mask=nd.binary_closing(near>0,iterations=3)
  obs=nd.binary_dilation(vert>=2,iterations=1)
  valid=nd.binary_erosion(mask,iterations=1)&~obs
  lab,_=nd.label(valid);sizes=np.bincount(lab.ravel());sizes[0]=0;valid=lab==sizes.argmax()
  g['mask']=base64.b64encode(valid.astype(np.uint8).tobytes()).decode()
 else:valid=np.frombuffer(base64.b64decode(g['mask']),np.uint8).reshape(H,W).astype(bool)
 def count(sel):
  out=np.zeros((H,W));np.add.at(out,(z[sel],x[sel]),1);return out
 floorpts=count(abs(p[:,1])<(.35 if r['id']=='passage' else .20));v=count((p[:,1]>.3)&(p[:,1]<roof-.3))
 cand=nd.binary_closing(floorpts>0,iterations=3 if r['id']=='passage' else 2)|valid
 if r['id']=='platform':
  # Limit to the measured reachable platform strip; opposite tracks aren't reconstructed.
  cand &= nd.binary_dilation(valid,iterations=5)
 lab,_=nd.label(cand);ix=np.bincount(lab[valid].ravel()).argmax();extent=nd.binary_fill_holes(lab==ix);extent=nd.binary_dilation(extent,iterations=1)
 P=simplify(contour(extent)*cell+origin,.26);tri=triangulate(P)
 print(r['id'],'outline',len(P),'triangles',len(tri),'floor',extent.sum(),flush=True)
 # atlas shelf packing
 atlas=Image.new('RGB',(AT,AT),(156,160,158));cursor=[PAD,PAD,0];vertices=[]
 def alloc(im):
  w,h=im.size
  if cursor[0]+w+2*PAD>AT:cursor[0]=PAD;cursor[1]+=cursor[2]+2*PAD;cursor[2]=0
  if cursor[1]+h+PAD>AT:raise ValueError('atlas full')
  X,Y=cursor[:2];atlas.paste(im,(X,Y));arr=np.pad(np.array(im),((PAD,PAD),(PAD,PAD),(0,0)),mode='edge');atlas.paste(Image.fromarray(arr),(X-PAD,Y-PAD));cursor[0]+=w+2*PAD;cursor[2]=max(cursor[2],h)
  return np.array([X+.5,Y+.5])/AT,np.array([w-1,h-1])/AT
 def vertex(pt,uv,n,m):
  vertices.append(struct.pack('<hhhHHbbbBxx',*np.round(np.array(pt)*100).astype(int),*np.round(np.clip(uv,0,1)*65535).astype(int),*np.round(np.clip(n,-1,1)*127).astype(int),m))
 def face(pts,uvs,n,m):
  for k in [0,1,2,0,2,3]:vertex(pts[k],uvs[k],n,m)
 # texture reprojected from original RGB using nearest four points on floor/ceiling.
 lo=origin;hi=origin+np.array([W,H])*cell;span=hi-lo
 for isroof in [False,True]:
  s=(abs(p[:,1]-roof)<.20) if isroof else abs(p[:,1])<(.35 if r['id']=='passage' else .18)
  T=cKDTree(p[s][:,[0,2]]);C=colors[s];w,h=np.ceil(span*min(14,1900/span[0])).astype(int);X,Z=np.meshgrid(np.linspace(lo[0],hi[0],w),np.linspace(lo[1],hi[1],h));color=rgb_project(T,C,np.stack([X.ravel(),Z.ravel()],1),.65,[178,182,180] if isroof else [132,139,137]);img=color.reshape(h,w,3)
  img=np.uint8(nd.gaussian_filter(img.astype(float),(0.65,0.65,0)))
  uv0,uvs=alloc(Image.fromarray(img));y=roof if isroof else 0;normal=[0,-1 if isroof else 1,0];mat=1 if isroof else 0
  for t in tri:
   for k in t:vertex([P[k,0],y,P[k,1]],uv0+uvs*(P[k]-lo)/span,normal,mat)
 # vertical projections sampled along boundary per segment; missing coverage is neutral.
 sel=(p[:,1]>.13)&(p[:,1]<roof-.10);T=cKDTree(p[sel]);C=colors[sel]
 def wall(A,B,mat=2):
  direction=B-A;L=np.linalg.norm(direction)
  if L<.03:return
  n=norm(np.array([-direction[1],0,direction[0]]));n2=np.array([n[0],n[2]])
  w=max(4,int(np.ceil(L*19)));h=int(np.ceil(roof*19));u,vv=np.meshgrid(np.linspace(0,1,w),np.linspace(0,roof,h))
  targets=np.stack([A[0]+direction[0]*u,vv,A[1]+direction[1]*u],-1).reshape(-1,3)
  color=rgb_project(T,C,targets,.8,[171,178,179]);im=Image.fromarray(color.reshape(h,w,3));uv0,uvs=alloc(im)
  face([[A[0],0,A[1]],[B[0],0,B[1]],[B[0],roof,B[1]],[A[0],roof,A[1]]],[uv0,uv0+uvs*[1,0],uv0+uvs,uv0+uvs*[0,1]],n,mat)
 for i in range(len(P)):wall(P[i],P[(i+1)%len(P)])
 # isolated holes in walk mask reveal columns/obstacles. Fit their measured vertical cluster.
 holes=nd.binary_fill_holes(valid)&~valid;labels,n=nd.label(holes);distance=nd.distance_transform_edt(extent)
 pillars=[];obstacles=[]
 for labid in range(1,n+1):
  zz,xx=np.nonzero(labels==labid)
  if len(xx)<4 or len(xx)>(500 if r['id']=='passage' else 150) or distance[zz,xx].max()<3:continue
  # vertical points from the measured obstacle cell, not surrounding floor.
  select=(labels[z,x]==labid)&sel;xy=p[select][:,[0,2]]
  if len(xy)<20:continue
  low,high=np.percentile(xy,[4,96],axis=0);size=high-low
  if min(size)<.13:continue
  center=(low+high)/2
  # circular column when compact, straight rectangular obstacle otherwise.
  if max(size)/min(size)<1.55 and max(size)<1.65:
   theta=np.linspace(0,2*np.pi,12,endpoint=False);Q=center+np.stack([np.cos(theta),np.sin(theta)],1)*size/2
  else:Q=np.array([[low[0],low[1]],[high[0],low[1]],[high[0],high[1]],[low[0],high[1]]])
  for j in range(len(Q)):wall(Q[j],Q[(j+1)%len(Q)],3)
  pillars.append(center.tolist());obstacles.append(np.round(Q,3).tolist())
 # Recessed linear luminaires: illustrative fixtures placed within the measured walk envelope.
 # Position with an approximate 4 m spacing, choose cells with available ceiling.
 dist=nd.distance_transform_edt(valid)*cell;lights=[]
 # broad grid search, select clear cell near each grid center
 for j in range(5,H,11):
  for i in range(5,W,11):
   rj=slice(max(0,j-5),min(H,j+6));ri=slice(max(0,i-5),min(W,i+6));field=dist[rj,ri]
   k=np.unravel_index(field.argmax(),field.shape)
   if field[k]<.75:continue
   X=origin[0]+(ri.start+k[1]+.5)*cell;Z=origin[1]+(rj.start+k[0]+.5)*cell
   if any(np.hypot(X-l[0],Z-l[1])<3.0 for l in lights):continue
   lights.append([float(X),float(Z)])
 # fixture geometry: slim housings and emissive diffusers, no claims about actual fixtures.
 blank=np.array([.5/AT,.5/AT]);uv=[blank]*4
 for X,Z in lights:
  wx,wz=(1.75,.24) if r['id']=='passage' else (.24,1.75)
  def fixture(y,w,d,m):face([[X-w/2,y,Z-d/2],[X+w/2,y,Z-d/2],[X+w/2,y,Z+d/2],[X-w/2,y,Z+d/2]],uv,[0,-1,0],m)
  fixture(roof-.025,wx+.08,wz+.08,4);fixture(roof-.038,wx,wz,5)
 # compress vertex stream + RGB atlas into one gzip bundle
 jpg=io.BytesIO();atlas.save(jpg,format='JPEG',quality=82,optimize=True,subsampling=0);vb=b''.join(vertices)
 buf=struct.pack('<II',len(vertices),len(vb))+vb+jpg.getvalue();data=gzip.compress(buf,compresslevel=9,mtime=0)
 names=[]
 for i in range(0,len(data),80000):
  name=f'{r["id"]}{"-long" if r["id"]=="passage" else ""}-mesh-{i//80000}.bin';(out/name).write_bytes(data[i:i+80000]);names.append(name)
 r['mesh']={'chunks':names,'count':len(vertices),'bytes':len(data),'roof':roof,'pillars':len(pillars),'lights':lights,'outline':np.round(P,3).tolist(),'obstacles':obstacles,'span':round(float(np.ptp(P[:,0])),1)}
 g.pop('mask',None)
 print(r['id'],'mesh vertices',len(vertices),'pillars',len(pillars),'lights',len(lights),'image',len(jpg.getvalue()),'gzip',len(data),'atlas used',cursor[1]+cursor[2],flush=True)
(out/'mesh-v16-metadata.js').write_text('const MESH_REGIONS='+json.dumps(metadata,ensure_ascii=False,separators=(',',':'))+';\n')
