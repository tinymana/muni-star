"""Stands a dog up straight. The models look at the camera over a turned body; this finds the line down the middle of them and pulls it straight.
usage: straight.py name"""
import numpy as np,sys,json
from scipy.cluster.vq import kmeans2
from scipy.interpolate import splprep,splev
from scipy.spatial import cKDTree
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def run(name,dbg=False):
    z=np.load(f'raw/{name}.npz'); P,N,C=z['P'],z['N'],z['C']; m=np.load(f'raw/{name}_mesh.npz')
    lo,hi=P.min(0),P.max(0); o=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2],np.float32); P=P-o; H=P[:,1].max()
    h,f,_,_=json.load(open('raw/legs.json'))[name]; h,f=np.array(h),np.array(f); a=f.mean(0)-h.mean(0); L=np.linalg.norm(a); u=a/L; t=np.array([u[1],-u[0]]) # along, and to his left
    Q=P[::11]; xz=Q[:,[0,2]]-h.mean(0); s,l=xz@u,xz@t; y=Q[:,1]
    # torso: slices along the way he points, middle of each
    top=np.percentile(y[(s>0.2*L)&(s<0.6*L)],99.5); bot=np.percentile(y[(s>0.35*L)&(s<0.65*L)],0.5); band=(y>bot+0.15*(top-bot))&(y<top-0.02)
    pts=[]
    for q in np.linspace(-0.02,0.95,12):
        k=band&(abs(s-q*L)<0.03)&(abs(l)<0.45); lo_,hi_=np.percentile(l[k],[1,99]); pts.append(h.mean(0)+u*q*L+t*(lo_+hi_)/2)
    pts=np.array(pts)
    # head: nose is the furthest forward, and he looks straight down z
    nose=Q[np.argsort(Q[:,2])[-200:]].mean(0); k=(Q[:,2]>nose[2]-0.62)&(Q[:,2]<nose[2]-0.1)&(y>nose[1]-0.12); hx=[]
    for d in (0.05,0.15,0.25,0.32): 
        e=(abs(Q[:,2]-(nose[2]-d))<0.02)&(y>nose[1]-0.05); hx.append((np.percentile(Q[e,0],2)+np.percentile(Q[e,0],98))/2)
    hx=np.median(hx); head=[np.array([hx,nose[2]-d]) for d in (0.42,0.3,0.18,0.0)]
    # tail: straight on from the hips
    first=pts[0]; g=(pts[1]-pts[0]); g/=np.linalg.norm(g); tail=[first-g*d for d in (0.7,0.45,0.2)]
    keep=[p for p in pts[:-1] if np.dot(p-head[0],[0,1])<-0.10]; K=np.array(tail+keep+head)
    tck,_=splprep(K.T,s=0.002,k=3); uu=np.linspace(0,1,6000); X=np.array(splev(uu,tck)).T; D=np.gradient(X,axis=0); T=D/np.linalg.norm(D,axis=1)[:,None]
    # the head is straight already. Everything ahead of the back of the skull stays that way
    st=np.linalg.norm(np.diff(X,axis=0),axis=1); cum=np.concatenate([[0],np.cumsum(st)]); i0=int(np.argmin(abs(X[:,1]-(nose[2]-0.46)))); ya=np.arctan2(T[:,0],T[:,1])*(1-smooth(cum[i0]-0.3,cum[i0],cum)); T=np.stack([np.sin(ya),np.cos(ya)],1)
    inc=(T[1:]+T[:-1])/2*st[:,None]; Y=np.concatenate([[[0,0]],np.cumsum(inc,0)]); X=Y-Y[i0]+np.array([hx,X[i0,1]])
    # carry it on past both ends
    n=1500; step=0.0005; X=np.vstack([X[0]-T[0]*step*np.arange(n,0,-1)[:,None],X,X[-1]+T[-1]*step*np.arange(1,n+1)[:,None]]); T=np.vstack([np.repeat(T[:1],n,0),T,np.repeat(T[-1:],n,0)])
    S=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]); tree=cKDTree(X)
    yaw=np.degrees(np.arctan2(T[:,0],T[:,1])); print(name,'H',round(float(H),3),'yaw along',[round(float(yaw[i])) for i in np.linspace(n,len(X)-n-1,9).astype(int)])
    def pull(V):
        _,i=tree.query(V[:,[0,2]],workers=2); d=V[:,[0,2]]-X[i]; al=(d*T[i]).sum(1); la=d[:,0]*T[i,1]-d[:,1]*T[i,0]
        return np.stack([la,V[:,1],S[i]+al],1).astype(np.float32),T[i]
    def turnN(N,T): return np.stack([N[:,0]*T[:,1]-N[:,2]*T[:,0],N[:,1],N[:,0]*T[:,0]+N[:,2]*T[:,1]],1).astype(np.float32)
    A,Ta=pull(P); B,_=pull(m['V']-o); An=turnN(N,Ta)
    # paws: which way each one points, and turn it to the front
    k=A[(A[:,1]>0.10*H)&(A[:,1]<0.17*H)][::5]; best=None
    for q in range(12):
        c,l_=kmeans2(k[:,[0,2]],4,seed=q,minit='++'); e=((k[:,[0,2]]-c[l_])**2).sum()
        if best is None or e<best[0]: best=(e,c)
    c=best[1]; c=c[np.argsort(c[:,1])]; legs=[*sorted(c[:2].tolist()),*sorted(c[2:].tolist())] # back right, back left, front right, front left (his left is +x)
    twist=[]; ct=cKDTree(np.array(legs))
    foot=A[A[:,1]<0.035*H]; _,w=ct.query(foot[:,[0,2]])
    for i,q in enumerate(legs):
        e=foot[w==i][:,[0,2]]; v=np.cov(e.T); val,vec=np.linalg.eigh(v); d=vec[:,1]; mid=(e.max(0)+e.min(0))/2-np.array(q); d=d if d[1]>0 else -d; w0=float(np.arctan2(d[0],d[1])); twist.append(w0 if val[1]>1.25*val[0] and abs(w0)<0.95 else [-0.5,0.4,0.0,0.33][i])
    print('  legs',[[round(x,2) for x in q] for q in legs],'paw yaw',[round(np.degrees(t)) for t in twist])
    belly=np.percentile(A[(abs(A[:,2]-(c[:2,1].mean()+c[2:,1].mean())/2)<0.08)][:,1],1)
    def untwist(V,Nn=None):
        low=V[:,1]<belly; _,w=ct.query(V[:,[0,2]]); V=V.copy(); 
        for i,q in enumerate(legs):
            k=low&(w==i); a=-twist[i]*smooth(belly,0.13*H,V[k,1]); co,si=np.cos(a),np.sin(a); d=V[k][:,[0,2]]-q; V[k,0]=q[0]+d[:,0]*co+d[:,1]*si; V[k,2]=q[1]-d[:,0]*si+d[:,1]*co
            if Nn is not None: e=Nn[k]; Nn[k]=np.stack([e[:,0]*co+e[:,2]*si,e[:,1],-e[:,0]*si+e[:,2]*co],1)
        return V
    A=untwist(A,An); B=untwist(B); zc=np.array(legs)[:,1].mean(); A[:,2]-=zc; B[:,2]-=zc
    legs=[[q[0],q[1]-zc] for q in legs]
    # middle of the hips, shoulders and head on the middle line, and the tail straight out behind him
    hm,fm=[(legs[i][0]+legs[i+1][0])/2 for i in (0,2)]; hz,fz=[(legs[i][1]+legs[i+1][1])/2 for i in (0,2)]; e=A[::13]; nz=np.sort(e[:,2])[-300]; k=(e[:,2]>nz-0.2)&(e[:,2]<nz-0.05); hd=(np.percentile(e[k,0],2)+np.percentile(e[k,0],98))/2
    kz,kx=[hz-0.05,hz+0.1,fz,fz+0.12,nz-0.45,nz],[hm,hm,fm,fm,hd,hd]
    # the rump, behind the legs: whatever sticks out past it is tail
    tb=A[(A[:,1]>belly)][::9]; tz=np.arange(tb[:,2].min()+0.02,hz-0.16,0.05); 
    if len(tz)>2:
        tx=[]
        for q in tz: 
            e=tb[(abs(tb[:,2]-q)<0.03),0]; tx.append((np.percentile(e,3)+np.percentile(e,97))/2 if len(e)>40 else np.nan)
        tx=np.array(tx); ok=~np.isnan(tx); wd=np.interp(tz,[hz-0.35,hz-0.16],[1,0]); tx=np.where(ok,tx,hm); from scipy.ndimage import gaussian_filter1d; tx=gaussian_filter1d(tx,1)*wd+hm*(1-wd); kz,kx=[*tz,*kz],[*tx,*kx]
    if name in ('malt','wire'): kz,kx=[hz-0.05,hz+0.1,fz,fz+0.12,nz-0.45,nz],[hm,hm,fm,fm,hd,hd] # his tail goes up, not back
    from scipy.interpolate import PchipInterpolator; sh=PchipInterpolator(kz,kx); fx=lambda z:sh(np.clip(z,kz[0],kz[-1])).astype(np.float32)
    A[:,0]-=fx(A[:,2]); B[:,0]-=fx(B[:,2]); legs=[[q[0]-float(fx(np.array(q[1]))),q[1]] for q in legs]; print('  now',[[round(x,2) for x in q] for q in legs],'hd',round(hd,3),'belly',round(float(belly),2))
    np.savez(f'raw/{name}_s.npz',P=A,N=An,C=C,legs=np.array(legs),H=H,belly=belly)
if __name__=='__main__':
    for n in sys.argv[1:]: run(n)
