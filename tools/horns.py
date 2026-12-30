"""The four cart horns you earn. usage: horns.py dir_with_howl_fog_blast_ufo_mp3 out_dir"""
import sys, subprocess, numpy as np
from scipy.io import wavfile
src, out = sys.argv[1:3]
for n in ('howl', 'fog', 'blast', 'ufo'):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{src}/{n}.mp3', '-ac', '1', '-ar', '44100', '/tmp/h.wav'], check=True)
    sr, a = wavfile.read('/tmp/h.wav')
    x = a.astype(np.float32) / 32768
    e = np.convolve(np.abs(x), np.ones(441) / 441, 'same')
    on = np.where(e > e.max() * .06)[0]
    x = x[max(0, on[0] - 400):min(len(x), on[-1] + 2000)][:int(2.6 * sr)]
    f = min(len(x), int(.25 * sr))
    x[-f:] *= np.linspace(1, 0, f)
    x *= .85 / np.abs(x).max()
    wavfile.write('/tmp/h2.wav', sr, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/h2.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '72k', f'{out}/horn_{n}.mp3'], check=True)
    X = np.abs(np.fft.rfft(x)); fq = np.fft.rfftfreq(len(x), 1 / sr)
    print(n, round(len(x) / sr, 2), 's, strongest pitch', round(float(fq[X.argmax()])), 'Hz, loudness by 0.2 s', [round(float(np.sqrt((x[i:i + 8820] ** 2).mean())), 2) for i in range(0, len(x) - 8820, 8820)])
