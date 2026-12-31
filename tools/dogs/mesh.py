"""A skin small enough for a phone, with what the big one looks like painted on to it. usage: mesh.py name triangles"""
import numpy as np,sys
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import fast_simplification,xatlas
from PIL import Image
name=sys.argv[1]; TRI=int(sys.argv[2]) if len(sys.argv)>2 else 13000; FURRY=dict(lab=0,dach=0,shep=1,collie=1,doodle=1,malt=2,wire=1)[name]
z=np.load(f'raw/{name}_s.npz'); P,N,C,legs=z['P'],z['N'],z['C'],z['legs']; H=float(z['H'])
vx=0.0062; lo=P.min(0)-vx*8; dim=np.ceil((P.max(0)-lo)/vx+8).astype(int); q=((P-lo)/vx).astype(int)
sh=np.zeros(dim,np.uint8); np.add.at(sh,(q[:,0],q[:,1],q[:,2]),1) if False else None; sh=np.zeros(dim,bool); sh[q[:,0],q[:,1],q[:,2]]=True
# what is inside him: everything the air cannot get to. Some of the skins have pinholes, so plug those first, as little as will do
ball=nd.generate_binary_structure(3,1)
for k in range(1,7):
    cl=nd.binary_dilation(sh,ball,iterations=k); lab,_=nd.label(~cl); out_=lab==lab[0,0,0]; full=~out_; vol=full.sum()*vx**3
    if k==1: thin=vol
    inner=nd.binary_erosion(full,ball,iterations=k)|sh; vv=inner.sum()*vx**3; print('  plug',k,'volume',round(float(vv),3))
    if vv>0.24: solid=inner; break
if FURRY: solid=nd.binary_opening(solid,nd.generate_binary_structure(3,1),iterations=FURRY)|(nd.binary_erosion(solid,iterations=1))
sd=nd.distance_transform_edt(solid)-nd.distance_transform_edt(~solid); sd=nd.gaussian_filter(sd.astype(np.float32),[0.9,1.3,1.6][FURRY])
V,F,_,_=marching_cubes(sd,0.55 if not FURRY else 0.8); V=V*vx+lo+vx*0.5; F=F[:,::-1]
# the biggest piece only
import scipy.sparse as sp
g=sp.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(V),)*2); k,l=sp.csgraph.connected_components(g,False); b=np.argmax(np.bincount(l)); F=F[l[F[:,0]]==b]
# more triangles where people look: blow his head up while it is being simplified
nz=P[:,2].max(); hc=np.array([0,V[V[:,2]>nz-0.5][:,1].mean(),nz-0.25]); d=np.linalg.norm(V-hc,axis=1); w=lambda X:1+0.6*np.clip(1-(np.linalg.norm(X-hc,axis=1)-0.33)/0.9,0,1)[:,None]
u,inv=np.unique(F,return_inverse=True); V,F=V[u],inv.reshape(-1,3).astype(np.int32); big=hc+(V-hc)*w(V)
v2,f2=fast_simplification.simplify(big.astype(np.float32),F,target_count=TRI,agg=4) if len(F)>TRI else (big.astype(np.float32),F)
# back to size: solve r from r*w(r)
r=np.linalg.norm(v2-hc,axis=1); rr=np.linspace(0,4,40000); fw=rr*(1+0.6*np.clip(1-(rr-0.33)/0.9,0,1)); back=np.interp(r,np.maximum.accumulate(fw),rr); V=hc+(v2-hc)*(back/np.maximum(r,1e-9))[:,None]; F=f2
# which way is out
nn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); vol=(V[F[:,0]]*nn).sum()/6; F=F if vol>0 else F[:,::-1]; print(name,'verts',len(V),'tris',len(F),'vol',round(float(abs(vol)),3))
def vn(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); o=np.zeros_like(V); 
    for i in range(3): np.add.at(o,F[:,i],n)
    return o/np.maximum(np.linalg.norm(o,axis=1),1e-12)[:,None]
VN=vn(V,F)
at=xatlas.Atlas(); S=hc+(V-hc)*(1+0.6*np.clip(1-(np.linalg.norm(V-hc,axis=1)-0.33)/0.9,0,1))[:,None]; at.add_mesh(S.astype(np.float32),F.astype(np.uint32),VN.astype(np.float32))
co=xatlas.ChartOptions(); co.max_cost=8; co.normal_deviation_weight=1.2; po=xatlas.PackOptions(); po.resolution=1024; po.padding=3; po.bilinear=True; at.generate(co,po); vm,F2,UV=at[0]; print('  charts',at.chart_count,'atlas',at.width,at.height,'used',round(at.utilization,2),'verts',len(vm))
V2,N2=V[vm],VN[vm]
# paint
T=2048; tex=np.zeros((T,T,3),np.float32); nrm=np.zeros((T,T,3),np.float32); nrm[...]=(0,0,1); tr=cKDTree(P); 
pos=np.zeros((T,T,3),np.float32); nor=np.zeros((T,T,3),np.float32); tri=-np.ones((T,T),np.int32); uv=UV*T
for i,f in enumerate(F2):
    a,b_,c=uv[f]; x0,y0=np.floor(np.minimum(np.minimum(a,b_),c)-1).astype(int).clip(0,T-1); x1,y1=np.ceil(np.maximum(np.maximum(a,b_),c)+1).astype(int).clip(0,T-1)
    X,Y=np.meshgrid(np.arange(x0,x1+1)+0.5,np.arange(y0,y1+1)+0.5); D=(b_[1]-c[1])*(a[0]-c[0])+(c[0]-b_[0])*(a[1]-c[1])
    if abs(D)<1e-9: continue
    l0=((b_[1]-c[1])*(X-c[0])+(c[0]-b_[0])*(Y-c[1]))/D; l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/D; l2=1-l0-l1; e=-0.02; m=(l0>=e)&(l1>=e)&(l2>=e)
    if not m.any(): continue
    yy,xx=(Y[m]).astype(int),(X[m]).astype(int); L=np.stack([l0[m],l1[m],l2[m]],1); pos[yy,xx]=L@V2[f]; nor[yy,xx]=L@N2[f]; tri[yy,xx]=i
M=tri>=0; p=pos[M]; n=nor[M]; n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]
# from a little outside, so that the hair on top wins over what is under it
# and enough of it at once that tufts blend instead of turning into scales. His face stays sharp
K=36 if FURRY else 10; tex_=np.zeros((len(p),3),np.float32); hn=np.zeros((len(p),3),np.float32); fc=np.clip((p[:,2]-(nz-0.42))/0.12,0,1)*(p[:,1]>hc[1]-0.28); sig=0.0050-0.0031*fc if FURRY else np.full(len(p),0.0016)
for i0 in range(0,len(p),300000):
    e=slice(i0,i0+300000); pp,nn_=p[e],n[e]; dd,ii=tr.query(pp+nn_*(0.004 if FURRY else 0.0015),k=K,workers=2); dot=np.einsum('ijk,ik->ij',N[ii],nn_); out=np.einsum('ijk,ik->ij',P[ii]-pp[:,None],nn_); d0=dd-dd[:,:1]*0.7
    wt=np.clip(dot+0.15,0.002,1)*np.exp(-(d0/sig[e][:,None])**2)*(np.exp(np.clip(out,-0.012,0.012)/0.006) if FURRY else 1); wt/=wt.sum(1)[:,None]
    tex_[e]=np.einsum('ij,ijk->ik',wt,C[ii].astype(np.float32)); hn[e]=np.einsum('ij,ijk->ik',wt,N[ii])
tex[M]=tex_; hn/=np.maximum(np.linalg.norm(hn,axis=1),1e-9)[:,None]
# tangents per triangle, the way three.js works them out from the uvs
E1,E2=V2[F2[:,1]]-V2[F2[:,0]],V2[F2[:,2]]-V2[F2[:,0]]; U1,U2=UV[F2[:,1]]-UV[F2[:,0]],UV[F2[:,2]]-UV[F2[:,0]]; dt=(U1[:,0]*U2[:,1]-U2[:,0]*U1[:,1]); dt=np.where(abs(dt)<1e-12,1e-12,dt)[:,None]; TT=(E1*U2[:,1:]-E2*U1[:,1:])/dt; BB=(E2*U1[:,:1]-E1*U2[:,:1])/dt
t_=TT[tri[M]]; b2=BB[tri[M]]; t_-=n*(t_*n).sum(1)[:,None]; t_/=np.maximum(np.linalg.norm(t_,axis=1),1e-9)[:,None]; bt=np.cross(n,t_); bt*=np.sign((bt*b2).sum(1))[:,None]
nm=np.stack([(hn*t_).sum(1),(hn*bt).sum(1),np.maximum((hn*n).sum(1),0.12)],1); nm/=np.linalg.norm(nm,axis=1)[:,None]; nrm[M]=nm
def spread(img,M):
    _,ix=nd.distance_transform_edt(~M,return_indices=True); return img[ix[0],ix[1]]
tex,nrm,pos=spread(tex,M),spread(nrm,M),spread(pos,M)
Image.fromarray(tex.clip(0,255).astype(np.uint8)).save(f'out/{name}_c.png'); Image.fromarray(((nrm*0.5+0.5)*255).round().astype(np.uint8)).save(f'out/{name}_n.png')
np.savez(f'out/{name}.npz',V=V2.astype(np.float32),N=N2.astype(np.float32),UV=UV.astype(np.float32),F=F2.astype(np.int32),legs=legs,H=H,belly=z['belly'],pos=pos[::2,::2],V0=V.astype(np.float32),F0=F.astype(np.int32),vm=vm)
