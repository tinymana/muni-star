"""Tranquility Muni: WTF. Nine on the Moon. Sixty percent gravity's worth of trouble missing, no air, so nothing curves and nothing slows down."""
import layout as L, numpy as np
AUTO = True; PINGAP, PINW, PINSL = 10, 60, 50; ID, NAME, TIER, SLOPE, SEED = 'moon', 'Tranquility Muni', 'WTF', '???', 1969
BOUNDS = (-560., 560., -720., 430.); TILT = 0.; UNDULATE = .10; STIMP = 9.
SUN = dict(az=255, el=20); WIND = dict(mph=[0, 0], dir=0); PHYS = dict(g=.6, air=0)
R = lambda s, o, r: (s, o, r, r)
SPEC = [
 dict(par=4, name='One Small Step', legs=[(300, 0), (150, 14)], w=[17, 23, 22, 17], green=(18, 18, 0), sand=[R(296, 34, 12), R(330, -32, 9)], gsand=[(-20, 14, 7, 7)], lift=2.5, **{'raise': .4}),
 dict(par=3, name='Giant Leap', legs=[(236, 0)], w=[12, 12], green=(17, 17, 0), sand=[R(118, 4, 27)], gsand=[(6, 24, 7, 7)], lift=6, **{'raise': .6}),
 dict(par=5, name='The Eagle Has Landed', legs=[(305, 0), (240, 18), (135, -16)], w=[18, 24, 20, 20, 17], green=(17, 18, 0), sand=[R(300, -36, 12), R(425, 6, 19), R(560, 30, 10)], gsand=[(-20, -12, 7, 7)], lift=3, **{'raise': .4}),
 dict(par=4, name='Houston', legs=[(295, 0), (165, -34)], w=[17, 23, 20, 17], green=(17, 17, 0), sand=[R(300, 34, 13), R(262, -33, 8)], gsand=[(2, 24, 7, 7)], lift=3, **{'raise': .4}),
 dict(par=3, name='Sea of Nope', legs=[(262, 0)], w=[12, 12], green=(17, 16, 0), sand=[R(92, -8, 18), R(158, 10, 24)], gsand=[(-6, -24, 7, 7)], lift=8, **{'raise': .6}),
 dict(par=4, name='Dark Side', legs=[(310, 0), (190, 22)], w=[17, 23, 20, 17], green=(17, 18, 0), sand=[R(312, -35, 13), R(400, 28, 10)], gsand=[(-21, 8, 7, 7)], lift=3, **{'raise': .4}),
 dict(par=5, name='No Atmosphere', legs=[(310, 0), (232, -24), (150, 10)], w=[18, 24, 20, 20, 17], green=(18, 17, 0), sand=[R(306, 36, 12), R(440, -5, 21)], gsand=[(-20, 13, 7, 7), (4, -25, 7, 7)], lift=3, **{'raise': .4}),
 dict(par=4, name='Cheese', legs=[(280, 0), (120, 12)], w=[16, 21, 18, 16], green=(16, 17, 0), sand=[R(262, 30, 11), R(296, -28, 11), R(340, 24, 8)], gsand=[(-19, -9, 6, 6)], lift=3, **{'raise': .4}),
 dict(par=4, name='Splashdown', legs=[(310, 0), (205, -12)], w=[17, 23, 20, 18], green=(19, 18, 0), sand=[R(305, -35, 13), R(345, 33, 10)], gsand=[(-22, 0, 9, 7)], lift=3, **{'raise': .4})]
ST = L.solve(SPEC, BOUNDS, cache=__file__[:-3] + '.layout.json', rlen=420, extra=2.); HOLES, WATER = L.holes(SPEC, ST); WATER = []
RANGE = dict(tee=(128, 232), len=420, greens=[(120, -14), (190, 12), (270, -10), (350, 12)]); HILLS = []
PADS, BUILDINGS, START, BEDS, LOBBY = L.CLUB['pads'], L.CLUB['buildings'], L.CLUB['start'], [], L.CLUB['lobby']
GROVES = []; MIX, DENSITY, EDGE, MOUNDS = [0, 0, 1.], 0, 0, 0; BDEPTH = 2.3
SHOREN = 0; TEEBED = ['rock']; SCRUB = dict(n=5200, p=.75, mix=dict(rock=1.), f=4, cl=20, s=.9)
def shape(b, X, Z, k): n = k['noise']; return n(110, 81)*3.6 + n(48, 82)*1.6
def craters(X, Z, F, G, T, PT, ss, rng):
    play = np.minimum.reduce([F, G, T, PT + 4]); y = np.zeros_like(X); TX = float(X[0, 1] - X[0, 0])
    for r in np.concatenate([rng.uniform(16, 44, 34), rng.uniform(5, 15, 260), rng.uniform(1.6, 5, 1500)]):
        cx, cz = rng.uniform(X[0, 0], X[0, -1]), rng.uniform(Z[0, 0], Z[-1, 0]); m = int(r*1.9/TX) + 2; i, j = int((cz - Z[0, 0])/TX), int((cx - X[0, 0])/TX)
        if play[i, j] < r*1.25 + 2: continue
        s = np.s_[max(i-m, 0):i+m, max(j-m, 0):j+m]; d = np.hypot(X[s] - cx, Z[s] - cz)/r; y[s] += r*(.20*(np.minimum(d, 1)**2.4 - 1)*(d < 1) + .055*np.exp(-((d - 1.02)/.20)**2)) + 0*d
    return y
SKY = 'moon'
THEME = dict(sun=[1., .98, .95], sunI=8.2, amb=[.50, .56, .74], ambG=[.40, .40, .42], ambI=1.05, hz=[[.012, .013, .018], [.016, .016, .020]], fog=60000, zen=[.004, .004, .008], back=[.40, .42, .24], rough=[1., 1., 1.], dry=0, regolith=1, fair=[.90, 1., .92], sand=[.36, .355, .35], blade=[1., 1., 1.], bladeH=0, rock=[.40, .395, .39], rockK=.6, woods=0, flat=1, space=1, path=[.17, .168, .165], exp=1.)
