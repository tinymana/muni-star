"""Cuts the cart's skids (src/skid.js) and adds where each one sits to index.json. usage: skid.py folder-of-takes assets/audio.
path0.mp3, path2.mp3: rubber on concrete. turf1.mp3, turf2.mp3: wheels locked on grass. Trimmed to the noise, leveled, the rumble a phone cannot play taken off."""
import sys, json, subprocess, numpy as np
src, out = sys.argv[1:3]; SR = 44100
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, dtype=np.float32).astype(float)
def cut(f, lo, floor):
    x = load(f); F = np.fft.rfft(x); q = np.maximum(np.fft.rfftfreq(len(x), 1/SR), 1); x = np.fft.irfft(F/np.sqrt(1 + (lo/q)**4), len(x)); n = int(.02*SR); e = np.sqrt(np.convolve(x*x, np.ones(n)/n, 'same')); on = np.flatnonzero(e > e.max()*floor)
    y = x[max(0, on[0] - int(.01*SR)):on[-1] + int(.05*SR)].copy(); a, b = int(.01*SR), int(.18*SR); y[:a] *= np.linspace(0, 1, a); y[-b:] *= np.linspace(1, 0, b); r = np.sqrt((y*y).mean()); y *= .17/r; p = np.abs(y).max(); return np.tanh(y*1.1)/np.tanh(1.1)*.9 if p > .9 else y
buf = [np.zeros(int(.1*SR)), np.r_[np.full(24, .95), np.full(24, -.95)], np.zeros(int(.25*SR))]; M = json.load(open(f'{out}/index.json')); m = {}
for k, f, lo, fl in (('path_a', 'path0', 250, .08), ('path_b', 'path2', 250, .08), ('turf_a', 'turf1', 170, .18), ('turf_b', 'turf2', 170, .18)):
    y = cut(f'{src}/{f}.mp3', lo, fl); m[k] = [round(sum(map(len, buf))/SR, 4), round(len(y)/SR, 3)]; buf += [y, np.zeros(int(.12*SR))]
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '96k', f'{out}/skid.mp3'], input=np.concatenate(buf).astype(np.float32).tobytes(), check=True)
M['skid'] = m; json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':')); print(m)
