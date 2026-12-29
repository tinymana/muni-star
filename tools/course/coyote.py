"""Coyote Wash: the medium one. Bright desert morning, rolling gold hills, a dry riverbed wandering through the holes."""
import math, os, layout as L, numpy as np
AUTO = True; PINGAP, PINW, PINSL = 8, 60, 60; ID, NAME, TIER, SLOPE, SEED = 'coyote', 'Coyote Wash', 'Medium', 120, 311
BOUNDS = (-400., 440., -470., 430.); TILT = 9.; UNDULATE = .07; STIMP = 9.5
SUN = dict(az=112, el=36); WIND = dict(mph=[4, 13], dir=250)
SPEC = [
 dict(par=4, name='Trailhead', legs=[(200, 0), (128, 20)], w=[15, 19, 17, 13], green=(13, 12, .2), sand=[(196, 25, 6, 10), (228, -24, 5, 8)], gsand=[(-6, 17, 5, 8)], lift=1.6),
 dict(par=4, name='Rattler', legs=[(212, 0), (138, -26)], w=[14, 17, 15, 12], green=(11, 14, -.3), sand=[(205, -23, 6, 9)], gsand=[(2, -16, 5, 9), (-13, 9, 6, 4.5)], lift=2.4, tilt=.024),
 dict(par=3, name='Dry Throat', legs=[(152, 0)], w=[9, 9], green=(13, 11, .3), sand=[(74, 2, 26, 15, .3)], gsand=[(-13, -6, 8, 4.5), (3, 17, 4.5, 7)], lift=3.2, **{'raise': 1.4}),
 dict(par=5, name='Long Shadow', legs=[(215, 0), (165, 24), (112, -22)], w=[15, 18, 15, 16, 12], green=(12, 14, 0), sand=[(200, 24, 6, 11), (345, -23, 6, 9), (392, 20, 5, 8)], gsand=[(-4, -17, 5, 8), (13, 8, 7, 4)], lift=1.4),
 dict(par=4, name="Buzzard's Elbow", legs=[(188, 0), (122, -46)], w=[14, 17, 15, 12], green=(12, 12, 0), sand=[(196, -25, 8, 13), (186, 27, 5, 8)], gsand=[(-12, -8, 7, 4.5)], lift=2.),
 dict(par=3, name='Cactus Kiss', legs=[(171, 0)], w=[9, 9], green=(11, 14, -.4), gsand=[(-8, 14, 5, 9, .3), (-6, -14, 5, 8, -.3), (16, 2, 8, 4)], lift=4., **{'raise': 1.2}),
 dict(par=5, name='The Wash', legs=[(212, 0), (166, -20), (98, 16)], w=[15, 18, 16, 15, 12], green=(14, 11, .2), sand=[(262, 0, 30, 9, .2), (214, 25, 5, 9)], gsand=[(-13, 5, 8, 4.5), (0, -18, 5, 7)], lift=1.6),
 dict(par=4, name='Roadrunner', legs=[(200, 0), (84, 14)], w=[13, 15, 11, 10], green=(10, 12, .2), sand=[(212, -18, 5, 9), (232, 17, 5, 9), (170, 22, 5, 8)], gsand=[(-14, 0, 9, 4.5), (4, -15, 4.5, 8), (4, 15, 4.5, 8)], lift=2.6),
 dict(par=4, name='Happy Hour', legs=[(212, 0), (158, 18)], w=[15, 18, 16, 12], green=(14, 13, 0), sand=[(214, 25, 6, 11), (290, -21, 5, 8)], gsand=[(-6, -18, 5, 9), (-10, 15, 6, 5)], lift=1.8)]
ST = L.solve(SPEC, BOUNDS, cache=__file__[:-3] + '.layout.json'); HOLES, WATER = L.holes(SPEC, ST)
RANGE = dict(tee=(128, 232), len=212, greens=[(69, -14), (110, 12), (146, -8), (187, 10)])
HILLS = [(-330, 60, 110, 13), (360, -380, 130, 15), (-60, -420, 120, 12), (330, 60, 90, 9), (-150, -150, 90, 7), (90, -160, 80, 6)]
PADS, BUILDINGS, START, BEDS, LOBBY = L.CLUB['pads'], L.CLUB['buildings'], L.CLUB['start'], L.CLUB['beds'], L.CLUB['lobby']
GROVES = [(-60, 285, 0, 'palm', 5), (-105, 258, 6, 'palm', 9), (-70, 330, 5, 'oak', 9), (30, 278, 4, 'oak', 10)]
MIX, DENSITY, EDGE, MOUNDS = [.62, .30, .08], .30, .55, 1.3
SHOREN = 0; TEEBED = ['grass', 'purple', 'grass', 'boug']; SCRUB = dict(n=9000, p=.55, mix=dict(grass=.62, hedge=.18, rock=.16, purple=.04), f=6, cl=19)
WASH = [[(-410, -250, 9), (-300, -205, 8), (-215, -250, 10), (-120, -205, 8), (-30, -250, 9), (60, -205, 10), (150, -250, 8), (240, -200, 10), (330, -235, 9), (450, -190, 11)], [(60, -205, 6), (30, -120, 6), (70, -40, 7), (28, 30, 6), (44, 110, 5), (10, 170, 4)]]
def shape(b, X, Z, k):
    n = k['noise']; r = 1 - np.abs(n(38, 71)); hill = np.maximum(0, r)**2*7.5 + n(70, 72)*3.4; return b + hill*k['ss'](4, 40, np.minimum(np.minimum(k['F'], k['G']), k['RT'])) + n(60, 74)*2.2
SKY = 'coyote'
THEME = dict(sun=[1., .93, .80], sunI=6.6, amb=[.52, .70, 1.], ambG=[.52, .44, .30], ambI=1.75, hz=[[.58, .72, .92], [.96, .93, .86]], fog=7800, zen=[.20, .42, .82], back=[.95, .86, .42], rough=[1.62, 1.24, .84], dry=.5, fair=[1.02, 1., .92], sand=[.76, .60, .42], blade=[1.75, 1.26, .80], bladeH=1.35, rock=[.46, .33, .23], rockK=1, woods=520, woodsMix=[.72, .22, .06], path=[.37, .30, .22], exp=.90)
