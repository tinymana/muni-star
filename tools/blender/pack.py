"""Cleans the baked normal maps and copies everything the game needs."""
import numpy as np, shutil, glob, os, sys
from PIL import Image
from scipy.ndimage import gaussian_filter as g
S, D = sys.argv[1] + '/', sys.argv[2] + '/'; os.makedirs(D, exist_ok=True)
for f in glob.glob(S + '*_n.png'):
    a = np.asarray(Image.open(f).convert('RGB'), np.float32)/127.5 - 1; bad = a[..., 2] < .72; w = g((~bad).astype(float), 2.5)[..., None]
    m = np.stack([g(np.where(bad, 0, a[..., i]), 2.5) for i in range(3)], -1); m = np.where(w > .05, m/np.maximum(w, .05), [0, 0, 1]); a = np.where(g(bad.astype(float), 1.5)[..., None] > .08, m, a); a[..., :2] *= 1.35
    a /= np.linalg.norm(a, axis=-1, keepdims=True); Image.fromarray(((a*.5 + .5)*255).round().astype(np.uint8)).save(D + os.path.basename(f)[:-4] + '.webp', quality=88, method=6)
for f in ['male.bin', 'female.bin', 'hair.webp', 'eye.png'] + [s + x for s in ('male', 'female') for x in ('_head0.webp', '_head1.webp', '_body0.webp')]: shutil.copy(S + f, D + f)
