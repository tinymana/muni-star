"""Lost Ball Lagoon: insane. Every hole is a string of islands joined by causeways. Miss the grass and it is gone."""
import layout as L, numpy as np
AUTO = True; PINGAP, PINW, PINSL = 8, 60, 60; ID, NAME, TIER, SLOPE, SEED = 'lagoon', 'Lost Ball Lagoon', 'Insane', 155, 1234
BOUNDS = (-400., 430., -470., 430.); TILT = 0.; UNDULATE = .10; STIMP = 11.5
SUN = dict(az=214, el=50); WIND = dict(mph=[7, 18], dir=300); ISLANDS = 7.; WETCOST = 1.6
SPEC = [
 dict(par=4, name='Shipshape', legs=[(205, 0), (130, 14)], w=[14, 16, 14, 12], fw=[(.36, .76, 16)], green=(13, 13, .2), sand=[(214, 19, 5, 9)], gsand=[(-13, 6, 6, 4.5)], lift=.7, **{'raise': .3}),
 dict(par=3, name='No Lifeguard', legs=[(148, 0)], w=[8, 8], fw=[(.80, .86, 7)], green=(13, 11, 0), gsand=[(4, 15, 4.5, 7), (-4, -15, 4.5, 7)], lift=1.1, **{'raise': .5}),
 dict(par=4, name='Stepping Stones', legs=[(200, 0), (138, -24)], w=[13, 15, 13, 11], fw=[(.28, .42, 13), (.52, .72, 14)], green=(12, 12, 0), sand=[(214, -18, 5, 8)], gsand=[(-2, 15, 4.5, 8)], lift=.7, **{'raise': .3}),
 dict(par=5, name='The Causeway', legs=[(208, 0), (160, 26), (104, 12)], w=[14, 16, 14, 13, 11], fw=[(.24, .47, 15), (.56, .80, 14)], green=(13, 12, 0), sand=[(196, 19, 5, 9), (352, -17, 5, 8)], gsand=[(-13, -5, 6, 4.5), (3, 16, 4.5, 8)], lift=.7, **{'raise': .3}),
 dict(par=3, name='Coconut', legs=[(121, 0)], w=[7, 7], fw=[(.84, .88, 6)], green=(10, 10, 0), gsand=[(12, 0, 7, 3.6)], lift=1.2, **{'raise': .6}),
 dict(par=4, name='Shark Week', legs=[(204, 0), (136, -40)], w=[13, 15, 12, 11], fw=[(.38, .73, 15)], green=(11, 13, 0), sand=[(214, 19, 5, 9)], gsand=[(-12, 7, 5.5, 4.5)], lift=.7, **{'raise': .3}),
 dict(par=4, name='Low Battery', legs=[(178, 0), (92, 18)], w=[12, 13, 11, 10], fw=[(.46, .74, 12)], green=(9.5, 11, 0), sand=[(172, 15, 4.5, 8), (190, -15, 4.5, 8)], gsand=[(-11, -4, 6, 4)], lift=.7, **{'raise': .3}),
 dict(par=5, name='Cannonball', legs=[(212, 0), (166, -20), (102, -22)], w=[14, 16, 14, 13, 11], fw=[(.24, .48, 15), (.57, .72, 13)], green=(12, 13, 0), sand=[(206, -19, 5, 9)], gsand=[(-13, 4, 6, 4.5), (0, -16, 4.5, 8)], lift=.7, **{'raise': .3}),
 dict(par=4, name='Glub', legs=[(214, 0), (164, 12)], w=[13, 15, 13, 11], fw=[(.32, .70, 15)], green=(12, 12, 0), sand=[(214, 19, 5, 9), (232, -18, 5, 9)], gsand=[(-13, -6, 6, 4.5), (2, 16, 4.5, 8)], lift=.7, **{'raise': .3})]
ST = L.solve(SPEC, BOUNDS, cache=__file__[:-3] + '.layout.json', extra=9.); HOLES, WATER = L.holes(SPEC, ST)
RANGE = dict(tee=(128, 232), len=212, greens=[(69, -14), (110, 12), (146, -8), (187, 10)]); HILLS = []
PADS, BUILDINGS, START, BEDS, LOBBY = L.CLUB['pads'], L.CLUB['buildings'], L.CLUB['start'], L.CLUB['beds'], L.CLUB['lobby']
GROVES = [(-60, 285, 0, 'palm', 5), (-105, 258, 8, 'palm', 10), (-70, 332, 7, 'palm', 9), (-35, 285, 5, 'palm', 8), (20, 262, 3, 'palm', 8)]; MIX, DENSITY, EDGE, MOUNDS = [0, 0, 1.], 2.2, 0., .5; WL = 0.; SHORE = (14, 1, .75, 6)
SHOREPALMS = 26000; SHOREN = 9000; SHOREROCK = .16; TEEBED = ['boug', 'purple', 'hedge', 'boug']; SCRUB = dict(n=7000, p=.9, mix=dict(hedge=.42, grass=.36, boug=.22), f=4, cl=9)
def shape(b, X, Z, k):
    n, ss = k['noise'], k['ss']; return 1.15 + n(26, 81)*.22 + 1.0*ss(0, 15, k['WT'])
SKY = 'lagoon'
THEME = dict(sun=[1., .96, .87], sunI=6.9, amb=[.52, .76, 1.], ambG=[.52, .56, .46], ambI=1.95, hz=[[.60, .78, .94], [.90, .95, .96]], fog=6200, zen=[.16, .42, .86], back=[.90, .95, .40], rough=[1.05, 1.14, .84], dry=.05, fair=[.98, 1.06, .90], sand=[.93, .86, .72], blade=[1.05, 1.16, .84], bladeH=1., rock=[.50, .46, .40], rockK=0, woods=0, sea=2, shore=[.88, .80, .64], shoreW=2.9, path=[.47, .43, .35], shallow=[.16, .62, .60], deep=[.012, .24, .36], surf=.6, exp=.86)
