"""The Old Quarry: very hard. Nine holes down, around and out of a pit, with cliffs for rough and a turquoise lake at the bottom."""
import layout as L, numpy as np
AUTO = True; PINGAP, PINW, PINSL = 8, 60, 60; ID, NAME, TIER, SLOPE, SEED = 'quarry', 'The Old Quarry', 'Very hard', 145, 909
BOUNDS = (-420., 440., -480., 430.); TILT = 4.; UNDULATE = .11; STIMP = 11.
SUN = dict(az=286, el=15); WIND = dict(mph=[4, 14], dir=100)
SPEC = [
 dict(par=4, name='Blast Zone', legs=[(215, 0), (158, 16)], w=[12, 15, 13, 10], green=(12, 13, .2), sand=[(214, 21, 6, 10), (300, -17, 5, 8)], gsand=[(-12, 9, 6, 4.5), (0, -16, 4.5, 8)], lift=9),
 dict(par=3, name='The Drop', legs=[(168, 0)], w=[8, 8], green=(12, 11, 0), gsand=[(-13, 0, 9, 4.5), (4, 16, 4.5, 8)], water=[(112, -26, 26, 20, .2)], lift=15),
 dict(par=4, name='Switchback', legs=[(195, 0), (152, 42)], w=[12, 15, 12, 10], green=(11, 12, 0), sand=[(196, -20, 7, 12), (212, 24, 5, 8)], gsand=[(-6, 15, 5, 8), (13, -4, 7, 4)], lift=6),
 dict(par=5, name='Haul Road', legs=[(218, 0), (178, -18), (128, -16)], w=[13, 16, 13, 13, 10], green=(12, 13, .2), sand=[(212, 22, 6, 10), (240, -21, 5, 9), (398, 18, 6, 9), (430, -17, 5, 8)], gsand=[(-13, -7, 6, 4.5), (2, 16, 4.5, 8)], lift=5),
 dict(par=4, name='Dynamite', legs=[(186, 0), (112, -30)], w=[12, 14, 11, 9], green=(9, 13, 0), sand=[(204, 20, 6, 11)], gsand=[(-2, 13, 4.5, 9), (-13, -3, 6, 4)], water=[(236, -34, 26, 34, 0)], lift=8, **{'raise': 2.}),
 dict(par=3, name='Ledge', legs=[(182, 0)], w=[8, 8], green=(11, 11, 0), gsand=[(-4, 15, 4.5, 8), (12, 0, 9, 4)], lift=10, **{'raise': 7.5}),
 dict(par=4, name='Gravel Gertie', legs=[(222, 0), (172, 12)], w=[12, 15, 12, 10], green=(12, 13, 0), sand=[(210, -20, 6, 11), (238, 20, 6, 11), (318, 17, 5, 8)], gsand=[(-13, 7, 7, 4.5), (0, -16, 4.5, 8)], lift=5),
 dict(par=5, name='Rock Bottom', legs=[(224, 0), (176, 24), (118, -14)], w=[13, 16, 13, 12, 10], green=(11, 13, 0), sand=[(220, -21, 6, 11), (372, 18, 5, 9)], gsand=[(3, -15, 4.5, 8)], water=[(450, 34, 34, 40, 0)], lift=7),
 dict(par=4, name='Last Whistle', legs=[(218, 0), (190, -10)], w=[12, 15, 13, 11], green=(13, 13, 0), sand=[(214, 20, 6, 10), (238, -20, 6, 10), (330, 16, 5, 8)], gsand=[(-13, -8, 6, 4.5), (-12, 10, 6, 4.5), (4, -17, 4.5, 8)], lift=6, tilt=.026)]
ST = L.solve(SPEC, BOUNDS, cache=__file__[:-3] + '.layout.json', obstacles=[(30, -165, 74, 52)], pulls={1: (30, -165, .02, 1, 1), 5: (30, -165, .02, 1, 1)}); HOLES, WATER = L.holes(SPEC, ST); WATER = WATER + [(30, -165, 66, 46, .3)]
RANGE = dict(tee=(128, 232), len=212, greens=[(69, -14), (110, 12), (146, -8), (187, 10)]); HILLS = []
PADS, BUILDINGS, START, BEDS, LOBBY = L.CLUB['pads'], L.CLUB['buildings'], L.CLUB['start'], L.CLUB['beds'], L.CLUB['lobby']
GROVES = [(-105, 262, 5, 'euc', 8), (-125, 306, 5, 'oak', 8)]; MIX, DENSITY, EDGE, MOUNDS = [.38, .60, .02], .14, .7, .6; WL = -21.; SHORE = (20, 2, .7, 40)
SHOREN = 6000; SHOREROCK = .93; TEEBED = ['grass', 'rock', 'grass', 'hedge']; SCRUB = dict(n=9000, p=.42, mix=dict(grass=.40, rock=.38, hedge=.22), f=5, cl=17, s=1.25)
def shape(b, X, Z, k):
    n, ss = k['noise'], k['ss']; q = np.hypot((X - 30)/1.12, (Z + 165)/1.0) + n(46, 81)*17; bowl = -22*ss(330, 66, q) + 15*ss(300, 480, np.hypot(X - 30, Z + 165)); raw = b*.8 + bowl + n(70, 82)*3.4
    st = 7.; u = raw/st + n(60, 83)*.15; t = (np.floor(u) + ss(.38, .62, u - np.floor(u)))*st; play = np.minimum.reduce([k['F'], k['G'], k['T'] - 3, k['PT'] + 1, k['RT']]); soft = k['gauss'](raw, 26); m = ss(3, 13, play); return soft*(1 - m) + (t + n(4.5, 84)*.35)*m
SKY = 'quarry'
THEME = dict(sun=[1., .60, .34], sunI=9.5, amb=[.62, .58, .90], ambG=[.46, .34, .28], ambI=2.25, hz=[[.52, .44, .62], [1.10, .56, .34]], fog=4300, zen=[.24, .27, .56], back=[1., .66, .30], rough=[1.12, .98, .74], dry=.3, fair=[1., 1., .94], sand=[.62, .58, .54], blade=[1.1, 1., .78], bladeH=1.1, rock=[.50, .42, .36], rockK=1, woods=900, woodsMix=[.35, .63, .02], shore=[.42, .37, .32], shoreW=2.2, shallow=[.10, .36, .34], deep=[.012, .15, .19], path=[.34, .31, .28], exp=1.12)
