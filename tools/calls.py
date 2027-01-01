"""Cuts the phone calls into one small file per caller and adds where each line sits to index.json.
usage: calls.py folder-of-takes assets/audio [who ...]. Takes are her0.mp3 her1.mp3 ..., lines in the order of src/lines.js with a long pause between."""
import sys, json, subprocess, glob, os, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]; root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sr = 44100
js = "import('data:text/javascript;base64,'+require('fs').readFileSync('%s/src/lines.js').toString('base64')).then(m=>{const f=o=>Object.entries(o).flatMap(([k,c])=>[k,...(c.ask||[]).map((q,i)=>k+i)]);console.log(JSON.stringify({her:f(m.PARTNER),him:f(m.PARTNER),mom:f(m.MOM),pen:Object.keys(m.PENNY),bossm:f(m.BOSS),bossf:f(m.BOSS)}))})" % root
KEYS = json.loads(subprocess.check_output(['node', '-e', js])); SIZE = dict(her=12, him=12, mom=9, pen=12, bossm=12, bossf=12)
if sys.argv[3:]: KEYS = {k: KEYS[k] for k in sys.argv[3:]}
def env(x, ms=20): k = int(sr*ms/1000); return np.sqrt(np.convolve(x*x, np.ones(k)/k, 'same') + 1e-12)
def loud(x): e = env(x, 50); return np.sqrt((e[e > e.max()*.15]**2).mean())
def load(f): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', str(sr), '/tmp/q.wav'], check=True); return wavfile.read('/tmp/q.wav')[1].astype(np.float32)/32768
M = json.load(open(f'{out}/index.json'))
for who, keys in KEYS.items():
    buf = [np.zeros(int(.1*sr), np.float32), np.array([.95, -.95]*8, np.float32), np.zeros(int(.2*sr), np.float32)]; t = sum(map(len, buf)); m = {}
    for i, f in enumerate(sorted(glob.glob(f'{src}/{who}[0-9].mp3'))):
        ks = keys[i*SIZE[who]:(i + 1)*SIZE[who]]; x = load(f); on = np.flatnonzero(env(x) > env(x).max()*.02)
        gaps = np.diff(on); cut = np.sort(np.argsort(-gaps)[:len(ks) - 1]); short, over = gaps[cut].min()/sr, np.sort(gaps)[-len(ks)]/sr
        print(who, i, len(ks), 'shortest pause between lines %.2f, longest inside one %.2f' % (short, over), '' if short > over*1.12 else '<-- CHECK')
        for k, p, q in zip(ks, np.r_[on[0], on[cut + 1]], np.r_[on[cut], on[-1]]):
            y = x[max(0, p - int(.05*sr)):q + int(.16*sr)].copy(); e = int(.06*sr); y[-e:] *= np.linspace(1, 0, e); y *= .16/loud(y); c = np.abs(y).max(); y = y if c < .92 else np.tanh(y/c*1.15)/np.tanh(1.15)*.92 if c < 1.4 else y*.92/c
            m[k] = [round(t/sr, 4), round(len(y)/sr, 3)]; g = np.zeros(int(.12*sr), np.float32); buf += [y.astype(np.float32), g]; t += len(y) + len(g)
    assert len(m) == len(keys), (who, len(m), len(keys))
    wavfile.write('/tmp/x.wav', sr, (np.clip(np.concatenate(buf), -1, 1)*32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', f'{out}/call_{who}.mp3'], check=True); M[f'call_{who}'] = m
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
