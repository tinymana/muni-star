"""Bones into the small skin, and the lot into one file for the game. usage: rig.py out-folder names"""
import bpy,sys,os,json,struct,numpy as np
from mathutils import Vector
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from joints import J
STD=0.55
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def bones(n,z):
    j=J[n]; lg=z['legs']; B=[] # name, parent, head, tail (for the weights)
    P=lambda q,x=0: np.array([x,q[0],q[1]],float); T=j['tail']; T=[np.array([0,*q]) for q in T]
    B+= [('pelvis',-1,P(j['pel']),P(j['mid']),P((j['pel'][0],j['pel'][1]-.12))),('chest',0,P(j['mid']),P(j['neck']),None),('neck',1,P(j['neck']),P(j['head']),None),('head',2,P(j['head']),P((j['nose'][0],j['nose'][1]-.05)),None),('jaw',3,P(j['jaw']),P((j['chin'][0]+.03,j['chin'][1]-.03)),None)]
    for k,e in enumerate(j['ears']): B.append((f'ear{k}',3,np.array(e[:3]),np.array(e[3:]),None))
    for i in range(4): B.append((f'tail{i}',0 if i==0 else 6+i,T[i],T[i+1],None))
    mb,mf=lg[:2,1].mean(),lg[2:,1].mean()
    for i,nm in ((2,'FR'),(3,'FL')):
        x,dz=lg[i,0],lg[i,1]-mf; b=len(B)
        B+=[(nm+'a',1,P((j['sh'][0],j['sh'][1]+dz*.3),x*.95),P((j['elb'][0],j['elb'][1]+dz*.8),x),None),(nm+'b',b,P((j['elb'][0],j['elb'][1]+dz*.8),x),P((j['wri'][0],j['wri'][1]+dz),x),None),(nm+'c',b+1,P((j['wri'][0],j['wri'][1]+dz),x),P((j['fp'][0],j['fp'][1]+dz+.05),x),None)]
    for i,nm in ((0,'BR'),(1,'BL')):
        x,dz=lg[i,0],lg[i,1]-mb; b=len(B); s=np.sign(x)
        B+=[(nm+'a',0,P((j['hip'][0],j['hip'][1]+dz*.25),x*.72),P((j['knee'][0],j['knee'][1]+dz*.7),x*.95),None),(nm+'b',b,P((j['knee'][0],j['knee'][1]+dz*.7),x*.95),P((j['hock'][0],j['hock'][1]+dz),x),None),(nm+'c',b+1,P((j['hock'][0],j['hock'][1]+dz),x),P((j['paw'][0],j['paw'][1]+dz),x),None),(nm+'d',b+2,P((j['paw'][0],j['paw'][1]+dz),x),P((.03,j['paw'][1]+dz+.13),x),None)]
    return B
def heat(V,F,B):
    bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('m'); C=lambda q:(q[0],-q[2],q[1]) # y up to z up
    me.from_pydata([C(v) for v in V.tolist()],[],F.tolist()); me.update(); ob=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(ob)
    ar=bpy.data.armatures.new('a'); ao=bpy.data.objects.new('a',ar); bpy.context.collection.objects.link(ao); bpy.context.view_layer.objects.active=ao; bpy.ops.object.mode_set(mode='EDIT')
    for n,p,h,t,back in B:
        e=ar.edit_bones.new(n); e.head=Vector(C(back if back is not None else h)); e.tail=Vector(C(t))
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active=ao; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    W=np.zeros((len(V),len(B))); ix={g.index:[b[0] for b in B].index(g.name) for g in ob.vertex_groups}
    for v in me.vertices:
        for g in v.groups: W[v.index,ix[g.group]]=g.weight
    return W
def main(n,out):
    z=np.load(f'out/{n}.npz'); V,F=z['V0'],z['F0']; j=J[n]; B=bones(n,z); names=[b[0] for b in B]; W=heat(V,F,B); bad=W.sum(1)<1e-4
    if bad.any(): # nobody claimed it: whoever is nearest
        for i in np.where(bad)[0]:
            d=[]; 
            for b in B: h,t=b[2],b[3]; u=t-h; k=np.clip(((V[i]-h)@u)/(u@u),0,1); d.append(np.linalg.norm(V[i]-h-u*k))
            W[i,int(np.argmin(d))]=1
    W/=W.sum(1)[:,None]; I=names.index
    # the jaw is whatever is under the line of his mouth, and nothing over it
    hd=smooth(j['jaw'][1]-.06,j['jaw'][1]+.05,V[:,2]); sel=(W[:,I('head')]+W[:,I('jaw')]+W[:,I('neck')]>.5)&(V[:,1]>j['chin'][0]-.12)
    if j['gap']:
        (hy,hz),(gy,gz)=j['jaw'],j['gap']; line=hy+(gy-hy)*(V[:,2]-hz)/(gz-hz); k=smooth(.012,-.012,V[:,1]-line)*hd; tot=W[:,I('head')]+W[:,I('jaw')]
        W[sel,I('jaw')]=(tot*k)[sel]; W[sel,I('head')]=(tot*(1-k))[sel]
    else: W[:,I('head')]+=W[:,I('jaw')]; W[:,I('jaw')]=0
    # his skull does not bend: everything in front of the ears is head
    f=smooth(j['head'][1]+.02,j['head'][1]+.16,V[:,2])*(V[:,1]>j['chin'][0]-.03)
    for q in ('neck','chest'): m=W[:,I(q)]*f; W[:,I(q)]-=m; W[:,I('head')]+=m
    # left stays left: no leg takes hold of the one next to it
    for q in names:
        if q[:2] in ('FR','FL','BR','BL'): W[(V[:,0]>.02) if q[1]=='R' else (V[:,0]<-.02),I(q)]=0
    W=np.maximum(W,0); W/=np.maximum(W.sum(1),1e-9)[:,None]
    # a little smoothing over the skin
    import scipy.sparse as sp; e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(V),)*2).tocsr(); A.data[:]=1; D=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1)); keep=W[:,[I('head'),I('jaw')]].copy(); rigid=(keep.sum(1)>.97)
    for _ in range(3): S=.5*W+.5*(D@A@W); S[rigid]=W[rigid]; W=S
    o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w/=w.sum(1)[:,None]
    vm=z['vm']; P,N,UV,F2=z['V'],z['N'],z['UV'],z['F']; o,w=o[vm],w[vm]; s=STD/j['up']; P=P*s
    lo,hi=P.min(0),P.max(0); q=((P-lo)/(hi-lo)*65535).round().astype(np.uint16); w8=(w*255).round().astype(np.uint8); w8[:,0]=255-w8[:,1:].sum(1)
    eyes=[]
    for ex,ey in j['eyes']: 
        k=np.hypot(z['V'][:,0]-ex,z['V'][:,1]-ey)<.03; eyes.append([ex*s,ey*s,float(z['V'][k,2].max())*s if k.any() else 0])
    H=dict(name=n,nv=len(P),ni=int(F2.size),lo=lo.round(5).tolist(),hi=hi.round(5).tolist(),bones=[dict(n=b[0],p=b[1],h=(b[2]*s).round(5).tolist(),t=(b[3]*s).round(5).tolist()) for b in B],eyes=[[round(v,4) for v in e] for e in eyes],nose=[0,round(j['nose'][0]*s,4),round(j['nose'][1]*s,4)],neck=[round(v*s,4) for v in j['neck']],head=[round(v*s,4) for v in j['head']])
    # order: position u16x3, normal i8x4, uv u16x2, bone u8x4, weight u8x4, index u16. All of it four bytes a time
    pad=np.zeros((len(P),1),np.uint16); hj=json.dumps(H,separators=(',',':')).encode(); hj+=b' '*((4-(len(hj)%4))%4)
    blob=struct.pack('<I',len(hj))+hj+np.hstack([q,pad]).tobytes()+np.hstack([(N*127).round().astype(np.int8),np.zeros((len(P),1),np.int8)]).tobytes()+(UV.clip(0,1)*65535).round().astype(np.uint16).tobytes()+o.astype(np.uint8).tobytes()+w8.tobytes()+F2.astype(np.uint16).tobytes()
    os.makedirs(out,exist_ok=True); open(f'{out}/{n}.bin','wb').write(blob)
    # paint, bumps, and a mask: red is hair you can dye, green is an eye that can shut, blue is wet
    c=Image.open(f'out/{n}_c.png'); c.resize((1024,1024),Image.LANCZOS).save(f'{out}/{n}.webp',quality=86,method=6); nn=np.asarray(Image.open(f'out/{n}_n.png')).astype(np.float32)/127.5-1; nn=nn.reshape(1024,2,1024,2,3).mean((1,3)); nn/=np.linalg.norm(nn,axis=2)[...,None]; Image.fromarray(((nn*.5+.5)*255).round().astype(np.uint8)).save(f'{out}/{n}_n.webp',quality=84,method=6)
    pos=z['pos']; pos=pos[::2,::2]; rgb=np.asarray(c.resize((512,512),Image.LANCZOS)).astype(np.float32)/255; mx,mn=rgb.max(2),rgb.min(2); hue=(rgb[...,0]-rgb[...,1:].mean(2))
    eye=np.zeros((512,512)); iris=np.zeros((512,512)); pale=n in ('lab','doodle','malt','wire')
    for ex,ey in j['eyes']:
        k=np.hypot(z['V'][:,0]-ex,z['V'][:,1]-ey)<.03; ez=float(z['V'][k,2].max()); d=np.sqrt((pos[...,0]-ex)**2+(pos[...,1]-ey)**2+((pos[...,2]-ez)*.6)**2); eye=np.maximum(eye,smooth(.046,.030,d))
        # what is never dyed: the eye itself, and not the hair round it
        iris=np.maximum(iris,smooth(.034,.024,d)*(smooth(.52,.38,mx) if pale else 1))
    nd=np.sqrt(pos[...,0]**2+(pos[...,1]-j['nose'][0])**2+(pos[...,2]-j['nose'][1])**2); nose=smooth(.085,.06,nd)*(mx<.42)
    pink=smooth(.0,.05,rgb[...,2]-rgb[...,1]+.012)*(rgb[...,0]>.45)*(hue>.10); mouth=np.zeros((512,512))
    if j['gap']: mouth=((pos[...,2]>j['jaw'][1]-.02)&(pos[...,1]<j['jaw'][0]+.02)&(pos[...,1]>j['chin'][0]-.03)&(abs(pos[...,0])<.09)&((mx<.30)|(pink>.3))).astype(float)
    wet=np.maximum(np.maximum(nose,mouth*.8),iris); m=np.stack([1-np.clip(wet*1.2,0,1),eye,wet],2); Image.fromarray((m*255).astype(np.uint8)).save(f'{out}/{n}_m.webp',quality=88,method=6)
    print(n,'verts',len(P),'bones',len(B),'unclaimed',int(bad.sum()),'kB',len(blob)//1024,[os.path.getsize(f'{out}/{n}{e}')//1024 for e in ('.webp','_n.webp','_m.webp')],'eyes',H['eyes'])
if __name__=='__main__':
    for n in sys.argv[2:]: main(n,sys.argv[1])
