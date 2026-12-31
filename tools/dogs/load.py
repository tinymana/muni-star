# reads one of the big GLBs, and scatters coloured points all over it. usage: load.py name file
import json,struct,sys,io,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
name,f=sys.argv[1:3]
b=open(f,'rb'); b.read(12); n,_=struct.unpack('<II',b.read(8)); j=json.loads(b.read(n)); n,_=struct.unpack('<II',b.read(8)); B=b.read(n)
CT={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=CT[a['componentType']]; c=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride')
    if st and st!=np.dtype(t).itemsize*c: return np.lib.stride_tricks.as_strided(np.frombuffer(B,t,offset=o),(a['count'],c),(st,np.dtype(t).itemsize)).copy()
    return np.frombuffer(B,t,a['count']*c,o).reshape(a['count'],c)
p=j['meshes'][0]['primitives'][0]; P=acc(p['attributes']['POSITION']).astype(np.float32); N=acc(p['attributes']['NORMAL']); U=acc(p['attributes']['TEXCOORD_0']); I=acc(p['indices']).reshape(-1,3).astype(np.int64)
print(name,j['nodes'][:3],j['materials'][0],[ (t.get('source')) for t in j['textures']])
def img(k):
    v=j['bufferViews'][j['images'][k]['bufferView']]; return np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB'))
m=j['materials'][0]; C=img(j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']); print('tex',C.shape)
r=np.random.default_rng(1); A,Bb,Cc=P[I[:,0]],P[I[:,1]],P[I[:,2]]; ar=np.linalg.norm(np.cross(Bb-A,Cc-A),axis=1)/2; cs=np.cumsum(ar); K=7_000_000
t=np.searchsorted(cs,r.random(K)*cs[-1]).clip(0,len(I)-1); u,v=r.random((2,K)); s=u+v>1; u[s],v[s]=1-u[s],1-v[s]; w=1-u-v
mix=lambda X:(X[I[t,0]]*w[:,None]+X[I[t,1]]*u[:,None]+X[I[t,2]]*v[:,None]).astype(np.float32)
SP,SN,SU=mix(P),mix(N),mix(U); h,wd=C.shape[:2]; SC=C[((SU[:,1]%1)*h).astype(int).clip(0,h-1),((SU[:,0]%1)*wd).astype(int).clip(0,wd-1)]
np.savez(f'/home/claude/dogs/raw/{name}.npz',P=SP,N=SN,C=SC); 
# welded positions, for making it small
q=np.round(P/2e-5).astype(np.int64); _,first,inv=np.unique(q.view([('',q.dtype)]*3).ravel(),return_index=True,return_inverse=True); V=P[first]; F=inv.reshape(-1)[I]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
np.savez(f'/home/claude/dogs/raw/{name}_mesh.npz',V=V,F=F.astype(np.int32)); print('area',cs[-1],'welded',len(V),len(F))
