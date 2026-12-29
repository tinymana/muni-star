"""Fog Harbor Links: the hard one. Dunes, pot bunkers, tall fescue, a cold sea down the west side and wind that never quits."""
import layout as L, numpy as np
AUTO = True; PINGAP, PINW, PINSL = 8, 60, 60; ID, NAME, TIER, SLOPE, SEED = 'harbor', 'Fog Harbor Links', 'Hard', 135, 524
BOUNDS = (-450., 430., -480., 430.); TILT = 0.; UNDULATE = .10; STIMP = 10.5
SUN = dict(az=248, el=27); WIND = dict(mph=[13, 25], dir=78)
P = lambda s, o, r=3.4: (s, o, r, r*1.08)
SPEC = [
 dict(par=4, name='Gangplank', legs=[(205, 0), (135, -16)], w=[13, 16, 14, 11], green=(14, 13, .2), sand=[P(192, 18), P(205, 21), P(228, -18), P(150, -17)], gsand=[(-13, 6, 3.4, 3.6), (-6, -16, 3.2, 3.6)], lift=1.5),
 dict(par=4, name='Foghorn', legs=[(220, 0), (165, 14)], w=[13, 16, 13, 11], green=(12, 16, .1), sand=[P(214, -19), P(236, 17), P(300, -15), P(318, 15)], gsand=[(0, 15, 3.4, 4), (-15, -4, 3.6, 3.2)], lift=2., tilt=.022),
 dict(par=5, name='Low Tide', legs=[(215, 0), (180, 12), (120, 14)], w=[14, 17, 14, 14, 11], green=(13, 13, 0), sand=[P(205, 20), P(222, 22), P(262, -17), P(372, 16), P(395, -17), P(408, -14)], gsand=[(-13, -8, 3.6, 3.6), (-12, 9, 3.4, 3.4), (2, 17, 3.3, 3.8)], lift=1.6),
 dict(par=3, name='Barnacle', legs=[(163, 0)], w=[9, 9], green=(12, 12, 0), gsand=[(-14, 3, 3.6, 3.4), (3, -16, 3.4, 3.8), (4, 16, 3.4, 3.8)], lift=3.5, **{'raise': 1.8}),
 dict(par=4, name="Widow's Walk", legs=[(208, 0), (172, -14)], w=[13, 15, 13, 11], green=(11, 15, 0), sand=[P(202, 18), P(222, 19), P(320, 15), P(332, 13)], gsand=[(-9, 13, 3.4, 3.6), (8, 14, 3.2, 3.6)], lift=2.6, cross=-.012),
 dict(par=4, name='Crosswind', legs=[(215, 0), (145, 28)], w=[13, 16, 13, 11], green=(13, 12, .3), sand=[P(208, 20), P(222, 24), P(236, 21), P(210, -20)], gsand=[(-13, -6, 3.5, 3.5), (3, -16, 3.3, 3.8)], lift=1.8),
 dict(par=3, name='Thimble', legs=[(117, 0)], w=[8, 8], green=(9, 9.5, 0), gsand=[(-11, -4, 3.2, 3.2), (-10, 6, 3.2, 3.2), (3, 13, 3.2, 3.5), (2, -13, 3.2, 3.5), (13, 0, 3.6, 3)], lift=4.5, **{'raise': 2.4}),
 dict(par=5, name='Shipwreck', legs=[(222, 0), (172, -22), (108, 10)], w=[13, 17, 14, 14, 11], green=(12, 14, .2), sand=[P(214, -20), P(230, -23), P(248, 18), P(360, -16), P(382, 17)], gsand=[(-14, 0, 3.8, 3.2), (0, -16, 3.3, 3.8)], lift=2.),
 dict(par=4, name='Harbor Lights', legs=[(222, 0), (178, 8)], w=[13, 16, 14, 12], green=(15, 14, 0), sand=[P(218, 19), P(232, 21), P(240, -18), P(338, -15)], gsand=[(-14, -9, 3.5, 3.5), (-14, 9, 3.5, 3.5), (5, -18, 3.4, 4)], lift=1.6)]
coast = lambda z: -352 + 20*np.sin(z*.0135 + .6) + 13*np.sin(z*.031 + 2)
SEA = lambda X, Z: X - coast(Z)
ST = L.solve(SPEC, (-352., 430., -480., 430.), cache=__file__[:-3] + '.layout.json', pulls={3: (-318, -120, .35, 1, .12), 4: (-300, 60, .35, 1, .12), 2: (-240, -330, .10, 1, .3)}); HOLES, WATER = L.holes(SPEC, ST)
RANGE = dict(tee=(128, 232), len=212, greens=[(69, -14), (110, 12), (146, -8), (187, 10)])
HILLS = []; PADS, BUILDINGS, START, BEDS, LOBBY = L.CLUB['pads'], L.CLUB['buildings'], L.CLUB['start'], L.CLUB['beds'], L.CLUB['lobby']
GROVES = [(-105, 262, 5, 'euc', 7), (-125, 300, 4, 'euc', 7)]; MIX, DENSITY, EDGE, MOUNDS = [.2, .8, 0], .012, .02, 1.2; BDEPTH = 1.55; WL = 0.; SHORE = (46, 4, .45, 14)
SHOREN = 14000; SHOREROCK = .8; TEEBED = ['grass', 'purple', 'grass', 'grass']; SCRUB = dict(n=12000, p=.62, mix=dict(grass=.74, purple=.12, hedge=.09, rock=.05), f=5, cl=15)
def shape(b, X, Z, k):
    n, ss = k['noise'], k['ss']; f = np.minimum(np.minimum(k['F'], k['G']), k['RT']); r = 1 - np.abs(n(19, 71)); s = 1 - np.abs(n(9, 73)); c = X - coast(Z)
    d = (np.maximum(0, r)**2*3.6 + np.maximum(0, s)**2*1.1)*ss(1, 16, f); return b*.45 + 5.2 + 4.2*ss(0, 120, c) + d
SKY = 'harbor'
THEME = dict(sun=[1., .95, .88], sunI=3.5, amb=[.72, .80, .92], ambG=[.46, .46, .40], ambI=2.6, hz=[[.60, .66, .72], [.86, .86, .84]], fog=1500, zen=[.42, .50, .58], back=[.80, .80, .52], rough=[1.42, 1.15, .78], dry=.45, fair=[.96, 1., .90], sand=[.80, .73, .60], blade=[1.65, 1.22, .74], bladeH=2.1, rock=[.30, .29, .28], rockK=1, woods=60, woodsMix=[.3, .7, 0], sea=1, shore=[.50, .45, .36], shoreW=3.2, shallow=[.09, .15, .15], deep=[.020, .050, .062], surf=1, path=[.33, .32, .30], exp=1.06)
