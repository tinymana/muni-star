"""Rain, crickets and thunder. Run after audio.py and voices.py: it adds to their index.json.
usage: weather.py dir_with_rain_night_thunder_mp3 out_dir"""
import sys, json, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]
def read(n):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{src}/{n}.mp3', '-ac', '1', '-ar', '44100', '/tmp/r.wav'], check=True)
    sr, a = wavfile.read('/tmp/r.wav')
    return sr, a.astype(np.float32) / 32768
def enc(sr, x, name, rate):
    wavfile.write('/tmp/x.wav', sr, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/x.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', rate, f'{out}/{name}.mp3'], check=True)
M = json.load(open(f'{out}/index.json'))
for n in ('rain', 'night'):
    sr, x = read(n)
    x = x[int(.05 * sr):-int(.1 * sr)]
    f = 2 * sr
    m = len(x) - f
    y, r = x[:m].copy(), np.linspace(0, 1, f)
    y[:f] = x[:f] * np.sqrt(r) + x[m:] * np.sqrt(1 - r)  # the end folds into the start
    p = sr // 2
    y = np.concatenate([y[-p:], y, y[:p]])
    rms = np.sqrt((y * y).mean())
    y *= min(.10 / rms, .9 / np.abs(y).max())
    enc(sr, y, f'amb_{n}', '72k')
    M['loops'][f'amb_{n}'] = [.5, round(.5 + m / sr, 4)]
    q = [float(np.sqrt((x[i:i + sr] ** 2).mean())) for i in range(0, len(x) - sr, sr)]
    print(n, round(m / sr, 2), 's, loudness by second', [round(20 * np.log10(v + 1e-9)) for v in q])
sr, x = read('thunder')
e = np.abs(x)
i = max(0, int(np.argmax(e > e.max() * .04)) - 200)
x = x[i:]
x[-sr:] *= np.linspace(1, 0, sr) ** 1.5
enc(sr, x * .8 / np.abs(x).max(), 'thunder', '72k')
print('thunder', round(len(x) / sr, 2), 's')
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
