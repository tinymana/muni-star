import numpy as np,sys
from PIL import Image,ImageDraw
def splat(P,C,N,R,s=230,W=520,H=480,shade=True):
    # R rows: right, up, towards the eye
    q=P@R.T; x=(W/2+q[:,0]*s).astype(int); y=(H/2-q[:,1]*s).astype(int); ok=(x>=0)&(x<W)&(y>=0)&(y<H); x,y,z=x[ok],y[ok],q[ok,2]; c=C[ok].astype(np.float32)
    if shade: n=N[ok]@R.T; c=c*(0.55+0.55*np.clip(n@np.array([-0.4,0.6,0.69]),0,1))[:,None]
    o=np.argsort(z); im=np.full((H,W,3),(120,140,160),np.uint8); im[y[o],x[o]]=np.clip(c[o],0,255); return Image.fromarray(im)
def yaw(a):
    c,s=np.cos(a),np.sin(a); return np.array([[c,0,-s],[0,1,0],[s,0,c]])
if __name__=='__main__':
    names='lab dach shep collie doodle malt wire'.split(); O=Image.new('RGB',(4*420,7*380)); d=ImageDraw.Draw(O)
    for r,n in enumerate(names):
        z=np.load(f'raw/{n}.npz'); k=slice(None,None,7); P,N,C=z['P'][k],z['N'][k],z['C'][k]; P=P-(P.min(0)+P.max(0))/2
        for i in range(4): O.paste(splat(P,C,N,yaw(i*np.pi/2),190,420,380),(i*420,r*380))
        d.text((6,r*380+4),n,fill='white')
    O.save('raw/look.jpg',quality=88)
