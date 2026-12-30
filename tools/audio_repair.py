import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt, resample
sr,a=wavfile.read('repair.wav'); a=a.astype(float)/32768; seg=lambda i:a[int(i*4*sr):int((i+1)*4*sr)]
lp=lambda x,f,o=4: sosfiltfilt(butter(o,f,'low',fs=sr,output='sos'),x); bp=lambda x,l,h: sosfiltfilt(butter(2,[l,h],'band',fs=sr,output='sos'),x)
def hit(x,pre=.03,post=.22): p=np.argmax(np.abs(x)); y=x[max(0,p-int(pre*sr)):p+int(post*sr)].copy(); y=np.r_[np.zeros(max(0,int(pre*sr)-p)),y]; n=len(y); y*=np.exp(-np.maximum(0,np.arange(n)/sr-pre)/.075); return y/np.abs(y).max()
taps=[hit(seg(2)),hit(seg(3))]; r=np.random.default_rng(7); out={}
for i,(t,sp) in enumerate(((0,1.55),(1,1.75),(0,1.9))):
    # tool into firm turf: the thud sped up and muffled, with a short fibrous give a moment later
    y=resample(taps[t],int(len(taps[t])/sp)); y=np.r_[y,np.zeros(int(.2*sr))]; n=len(y); T=np.arange(n)/sr; p=np.argmax(np.abs(y))/sr
    g=bp(r.normal(size=n),260,1300)*np.where(T>p,np.exp(-(T-p-.012).clip(0)/.028),np.exp((T-p)/.006))*(1+.7*np.sin(2*np.pi*(38+9*i)*T)); y=lp(y,1500)/np.abs(lp(y,1500)).max()*.75+g/np.abs(g).max()*.34; out[f'mend_{"abc"[i]}']=y
nz=lambda x:x/np.abs(x).max()
for i,t in enumerate(taps):  # small speakers cannot play the low thud alone, so bring up the knock above it
    k=resample(t,int(len(t)/1.9)); k=np.r_[k,np.zeros(len(t)-len(k))]; o=int(np.argmax(np.abs(t))-np.argmax(np.abs(k))); out[f'tamp_{"ab"[i]}']=nz(lp(t,3200))*.7+np.roll(nz(bp(k,350,2000)),o)*.6
for i,(k,t) in enumerate(((4,0),(5,1))):  # a flap of turf pressed back: leafy, but with the hiss taken out, over the thud
    x=lp(seg(k),2000,3)[:int(3*sr)]; p=np.argmax(np.abs(x)); y=x[max(0,p-int(.12*sr)):p+int(.35*sr)]; y=y/np.abs(y).max()*.5; q=lp(taps[t],900); q=q/np.abs(q).max(); o=max(0,np.argmax(np.abs(y))-np.argmax(np.abs(q))); z=np.zeros(max(len(y),o+len(q))); z[:len(y)]+=y; z[o:o+len(q)]+=q*.8; out[f'turf_{"ab"[i]}']=z
S=wavfile.read('../radio/songs.wav')[1].astype(float)/32768
for i in (0,1): out[f'dial_{"ab"[i]}']=lp(S[int((950+95*i)*sr):int((950+95*i+1.5)*sr)],7000)  # radio tuning
U=wavfile.read('v4.wav')[1].astype(float)/32768
for k,(p,q) in dict(range=(0,3.05),number=(4.66,8.6),cartup=(9.3,10.62),tip=(11.68,15.8),face=(16.24,19.1),climb=(19.5,22.64)).items():  # more of the starter's lines
    y=U[int(p*sr):int(q*sr)]; e=np.sqrt(np.convolve(y*y,np.ones(1323)/1323,'same')); d=np.flatnonzero(e>e.max()*.03); y=y[max(0,d[0]-1700):d[-1]+5000].copy(); y[-2000:]*=np.linspace(1,0,2000); out[f'vx_{k}']=y
r1,b=wavfile.read('all_v1.wav'); idx=[q for q in open('index_v1.txt').read().split() if not q.startswith('pat_')]; old=[q.split(':') for q in open('index_v1.txt').read().split() if q.startswith('pat_a')][0]
def st(x): X=np.abs(np.fft.rfft(x))**2; f=np.fft.rfftfreq(len(x),1/sr); return f'len {len(x)/sr:.2f} centroid {(X*f).sum()/X.sum():.0f} Hz, above 3k {X[f>3000].sum()/X.sum():.3f}'
o=b[int(old[1]):int(old[1])+int(old[2])].mean(1)/32768; print('OLD pat',st(o))
c=[b]; n=len(b)
for k,y in out.items(): y=y/np.abs(y).max()*.9; print(k,st(y)); idx.append(f'{k}:{n}:{len(y)}'); q=(np.r_[y,np.zeros(4410)]*32767).astype(np.int16); c.append(np.c_[q,q]); n+=len(q)
wavfile.write('all.wav',sr,np.concatenate(c)); open('index.txt','w').write(' '.join(idx)+'\n')
