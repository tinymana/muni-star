import numpy as np
from scipy.cluster.vq import kmeans2
from PIL import Image,ImageDraw
from look import splat
names='lab dach shep collie doodle malt wire'.split(); O=Image.new('RGB',(4*420,2*420)); d=ImageDraw.Draw(O)
import json; out={}
for r,n in enumerate(names):
    z=np.load(f'raw/{n}.npz'); k=slice(None,None,9); P,N,C=z['P'][k],z['N'][k],z['C'][k]; P=P-[*( (P.min(0)+P.max(0))/2)[[0]],P[:,1].min(),((P.min(0)+P.max(0))/2)[2]]; H=P[:,1].max()
    s=P[(P[:,1]>0.10*H)&(P[:,1]<0.17*H)][:,[0,2]]
    best=None
    for t in range(12):
        c,l=kmeans2(s,4,seed=t,minit='++'); e=((s-c[l])**2).sum()
        if best is None or e<best[0]: best=(e,c)
    c=best[1]; c=c[np.argsort(c[:,1])] # by z
    # the pairing whose midpoints are farthest apart is hind/front
    prs=[((0,1),(2,3)),((0,2),(1,3)),((0,3),(1,2))]; q=max(prs,key=lambda q:np.linalg.norm(c[list(q[0])].mean(0)-c[list(q[1])].mean(0))); h,f=c[list(q[0])],c[list(q[1])]
    if h.mean(0)[1]>f.mean(0)[1]: h,f=f,h
    v=f.mean(0)-h.mean(0); a=np.degrees(np.arctan2(v[0],v[1])); out[n]=(h.round(3).tolist(),f.round(3).tolist(),round(float(a),1),round(float(H),3)); print(n,out[n],'track',np.linalg.norm(h[0]-h[1]).round(2),np.linalg.norm(f[0]-f[1]).round(2),'base',np.linalg.norm(v).round(2))
    top=np.array([[1,0,0],[0,0,1],[0,1,0]],float) # right=x, up=+z(front up)
    im=splat(P-[0,H/2,0],C,N,top,200,420,420); g=ImageDraw.Draw(im)
    for w,col in ((h,'red'),(f,'lime')):
        for x,zz in w: g.ellipse((210+x*200-5,210-zz*200-5,210+x*200+5,210-zz*200+5),outline=col,width=2)
    O.paste(im,((r%4)*420,(r//4)*420)); d.text(((r%4)*420+6,(r//4)*420+4),n,fill='white')
O.save('raw/top.jpg',quality=88); json.dump(out,open('raw/legs.json','w'))
