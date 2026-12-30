"""Cleans the baked normal maps and copies everything the game needs."""
import numpy as np, shutil, glob, os, sys
from PIL import Image
from scipy.ndimage import gaussian_filter as g
S, D = sys.argv[1] + '/', sys.argv[2] + '/'; os.makedirs(D, exist_ok=True)
for f in glob.glob(S + '*_n.png'):
    a = np.asarray(Image.open(f).convert('RGB'), np.float32)/127.5 - 1; bad = a[..., 2] < .72; w = g((~bad).astype(float), 2.5)[..., None]
    m = np.stack([g(np.where(bad, 0, a[..., i]), 2.5) for i in range(3)], -1); m = np.where(w > .05, m/np.maximum(w, .05), [0, 0, 1]); a = np.where(g(bad.astype(float), 1.5)[..., None] > .08, m, a); a[..., :2] *= 1.35
    a /= np.linalg.norm(a, axis=-1, keepdims=True); Image.fromarray(((a*.5 + .5)*255).round().astype(np.uint8)).save(D + os.path.basename(f)[:-4] + '.webp', quality=88, method=6)
for f in ['male.bin', 'female.bin', 'male_x.bin', 'female_x.bin', 'hair.webp', 'eye.png'] + [s + x for s in ('male', 'female') for x in ('_head0.webp', '_head1.webp', '_body0.webp')]: shutil.copy(S + f, D + f)
# the hair now comes from hair.py, one style to a file, so the old cards stay behind
import json
def lighten(f):
    b = open(f, 'rb').read(); n = int(np.frombuffer(b[:4], np.uint32)[0]); h = json.loads(b[4:4+n]); B = b[4+n:]; out = []; off = 0; keep = []
    S_ = {'pos': 6, 'jt': 4, 'wt': 4, 'ao': 1, 'nrm': 3}
    for p in h['parts']:
        if p['n'].startswith(('hair', 'curl', 'brows', 'tie', 'lash', 'stache')): continue
        if p['n'] == 'shirtOut':  # the scrap of cloth that ran on down between the legs
            q = np.frombuffer(B[p['pos']:p['pos'] + p['nv']*6], np.uint16).reshape(-1, 3)/65535*(np.array(p['hi']) - p['lo']) + p['lo']; r_ = np.frombuffer(B[p['src']:p['src'] + p['nr']*2], np.uint16); t = np.frombuffer(B[p['idx']:p['idx'] + p['ni']*2], np.uint16).reshape(-1, 3); e = q[(np.abs(q[:, 0]) > .05) & (np.abs(q[:, 0]) < .11)][:, 2].min()
            z = q[r_[t]][..., 2]; x = np.abs(q[r_[t]][..., 0]); t = t[~((z.min(1) < e - .002) & (x.max(1) < .07))]; B = B + b'\0'*(-len(B) % 4); p['idx'] = len(B); B += t.astype(np.uint16).tobytes(); print(p['n'], 'hem', round(float(e), 3), p['ni']//3 - len(t), 'loose triangles gone'); p['ni'] = t.size
        L = {k: p['nv']*v for k, v in S_.items() if k in p}; L.update(src=p['nr']*2, uv=p['nr']*4, idx=p['ni']*2)
        def move(o, l):
            global off_
            c = B[o:o+l]; c += b'\0'*(-l % 4); out.append(c); r = off_; off_ += len(c); return r
        for k, l in L.items(): p[k] = move(p[k], l)
        p['mo'] = [move(o, p['nv']*3) if o >= 0 else -1 for o in p['mo']]; keep.append(p)
    h['parts'] = keep; j = json.dumps(h, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); open(f, 'wb').write(np.uint32(len(j)).tobytes() + j + b''.join(out))
for f in ('male.bin', 'female.bin', 'male_x.bin', 'female_x.bin'): off_ = 0; lighten(D + f)
