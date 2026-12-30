# Run inside golfer.py, after everything else is dressed: the rest of the wardrobe. Longer hair, more hats, brows and lashes,
# untucked shirts and hoodies, skirts, cargo pockets, sandals and boots.
def soften(o, z0, z1, n=22):
    """cloth that hangs moves with the hips, not with either leg: full strength below z0, none above z1"""
    w, md = PARTS[o.name][1]; v = bl.verts(o); E = np.array([e.vertices[:] for e in o.data.edges]); deg = np.bincount(E.ravel(), minlength=len(v)).clip(1)[:, None]; k = np.clip((z1 - v[:, 2])/(z1 - z0), 0, 1)[:, None]
    def go(a):
        a = a.astype(np.float64)
        for _ in range(n): s = np.zeros_like(a); np.add.at(s, E[:, 0], a[E[:, 1]]); np.add.at(s, E[:, 1], a[E[:, 0]]); a = a + (s/deg - a)*.6*k
        return a
    PARTS[o.name] = (o, (go(w).astype(np.float32), {q: go(x) for q, x in md.items()}))
def rayR(bv, z, t, cx=0., cy=None, far=.6):
    c = np.array([cx, th[1] if cy is None else cy, z]); dr = np.array([math.sin(t), -math.cos(t), 0]); h = ray(bv, c + dr*far, -dr, far); return h, dr
# ---- a body fattened below the belt, so whatever hangs outside the trousers clears them
def fat(lo, hi, z0, z1):
    b = bl.mesh('fat', tv, tf); n = G.normals(b); v = bl.verts(b).copy(); k = np.interp(v[:, 2], [z0, z1], [hi, lo])[:, None]; G.set_verts(b, v + n*k); return b
def hang_cloth(name, planes, sleeve, thick, belt_, z_hem, grow, frames, ratio, bend, mass, flare=.02, fall=.22):
    global suit
    keep = suit; suit = fat(.004, .020, WAIST - .02, WAIST + .035)
    def sf(v, n):
        v = v + n*(thick + belt_*np.clip((WAIST + .06 - v[:, 2])/.06, 0, 1) + flare*np.clip((WAIST - v[:, 2])/.14, 0, 1))[:, None]
        # from the widest part of the chest down the cloth falls: it never follows the waist in, and it goes straight across between the legs
        chest = nk[2] - .24; c = np.array([0, th[1]]); body_ = (v[:, 2] < chest + .02) & (np.abs(v[:, 0]) < .26); zs = np.arange(chest + .02, v[:, 2].min() - .02, -.012); A_ = np.linspace(-math.pi, math.pi, 73); prof = np.zeros((len(zs), 73))
        from scipy.spatial import ConvexHull
        for i, z in enumerate(zs):
            s = v[body_ & (np.abs(v[:, 2] - z) < .018)][:, :2] - c
            if len(s) < 8: prof[i] = prof[i - 1] if i else .1; continue
            h = s[ConvexHull(s).vertices]; h2 = np.roll(h, -1, 0)
            for j, a in enumerate(A_):
                d_ = np.array([math.sin(a), -math.cos(a)]); e_ = h2 - h; den = d_[0]*e_[:, 1] - d_[1]*e_[:, 0]; den = np.where(np.abs(den) < 1e-9, 1e-9, den); t_ = (h[:, 0]*e_[:, 1] - h[:, 1]*e_[:, 0])/den; u_ = (h[:, 0]*d_[1] - h[:, 1]*d_[0])/den; ok = (t_ > 0) & (u_ >= -1e-6) & (u_ <= 1 + 1e-6); prof[i, j] = t_[ok].max() if ok.any() else .1
        for i in range(1, len(zs)): prof[i] = np.maximum(prof[i], prof[i - 1] - .012*fall)
        from scipy.interpolate import RegularGridInterpolator as RI
        it = RI((zs[::-1], A_), prof[::-1], bounds_error=False, fill_value=None); q = v[body_]; dx = q[:, 0]; dy = q[:, 1] - c[1]; R = np.hypot(dx, dy); W_ = it(np.c_[np.clip(q[:, 2], zs[-1], zs[0]), np.arctan2(dx, -dy)]); k = np.clip((chest + .02 - q[:, 2])/.05, 0, 1); N_ = np.maximum(R, R + (W_ - R)*k); q[:, 0] *= N_/np.maximum(R, 1e-4); q[:, 1] = c[1] + dy*N_/np.maximum(R, 1e-4); v[body_] = q; return v
    o = cloth(name, planes, sleeve, grow, lambda v: 1.*(((v - neckP) @ neckN) > -.018), sf, frames, ratio, bend, mass); f = suit; suit = keep; bpy.data.objects.remove(f); return o
HEM = WAIST - (.125 if not FEM else .115)
out = hang_cloth('shirtOut', [((0, 0, HEM), (0, 0, -1)), (neckP, neckN)], (sl, d), .008, .014, HEM, .02, 30, .2, .7, .25, .006, .16 if not FEM else .10); soften(out, WAIST - .05, WAIST + .02)
wr_ = el + (wr - el)*.93; wd_ = (wr - el)/np.linalg.norm(wr - el)
hood_ = hang_cloth('hoodie', [((0, 0, WAIST - .085), (0, 0, -1)), (neckP + np.array([0, .004, .004]), neckN)], (wr_, wd_), .013, .012, WAIST - .085, .03, 34, .2, 1.1, .4, .004, .20 if not FEM else .13); soften(hood_, WAIST - .05, WAIST + .02)
# ---- hood lying on the back, two strings, and a ribbed collar for a T-shirt
hb_ = BV(hood_); rows = []
for i in range(41):
    t = -2.55 + 5.1*i/40; b_ = t + math.pi; k = np.interp(abs(t), [0, 1.2, 2.0, 2.55], [1, .85, .5, .12]); q = np.array([np.interp(b_ % (2*math.pi), phis, RG[:, j]) for j in range(3)]); dr = np.array([math.sin(b_), -math.cos(b_), 0]); c = q + dr*(.030*k + .006) + np.array([0, 0, .006 + .014*k]); r_ = []
    for j in range(13):
        a = j/12*2*math.pi; fold = 1 + .10*math.sin(3*a + t*2); r_.append(c + dr*(math.cos(a)*(.034*k + .008)*fold) + np.array([0, 0, 1.])*(math.sin(a)*(.046*k + .008)*fold - .030*k*max(0, math.cos(a))))
    rows.append(r_)
hood = grid('hood', np.array(rows)); st_ = []
for s in (1, -1):
    P = []; z0 = nk[2] - .055
    for i in range(9):
        z = z0 - i*.0135; h = ray(hb_, (s*(.026 + .004*math.sin(i*.8)), -.6, z), (0, 1, 0)); c = (h if h is not None else np.array([s*.026, -.1, z])) + [0, -.004, 0]; P.append([c + np.array([math.cos(a), math.sin(a), 0])*(.0026 if i < 8 else .0036) for a in np.linspace(0, 2*math.pi, 6)[:-1]])
    st_.append(grid('st', P[::-1], True))
strings = join('strings', st_)
R2 = np.array([[np.interp(p % (2*math.pi), phis, RG[:, j]) for j in range(3)] for p in np.linspace(0, 2*math.pi, 65)[:-1]])
for _ in range(8): R2 = (np.roll(R2, 1, 0) + 2*R2 + np.roll(R2, -1, 0))/4
c0 = R2.mean(0); L = []
for z, o_f in ((-.012, .003), (-.010, .0052), (-.002, .0044), (.005, .0020), (.006, -.0010), (-.001, -.001)):
    dr = R2 - c0; dr[:, 2] = 0; dr /= np.linalg.norm(dr, axis=1)[:, None]; L.append(R2 + dr*o_f + [0, 0, z])
neckrib = grid('neckrib', L, True)
for o in (hood, strings, neckrib): add(o, bt)
# ---- skirt: a waistband and pleats, no cloth run needed
P = []; zt, zb = WAIST + .012, kn[2] + (.17 if FEM else .10); NS = 96
hipz = th[2] - .02; wring = [rayR(tbvh, WAIST - .004, i/NS*2*math.pi)[0] for i in range(NS)]; hring = [rayR(tbvh, hipz, i/NS*2*math.pi)[0] for i in range(NS)]
wr0 = np.array([np.hypot(q[0], q[1] - th[1]) if q is not None else .15 for q in wring]); hr0 = np.array([np.hypot(q[0], q[1] - th[1]) if q is not None else .17 for q in hring])
for _ in range(5): wr0 = (np.roll(wr0, 1) + 2*wr0 + np.roll(wr0, -1))/4; hr0 = (np.roll(hr0, 1) + 2*hr0 + np.roll(hr0, -1))/4
for j in range(13):
    z = zt + (zb - zt)*j/12; k = np.clip((zt - z)/(zt - hipz), 0, 1); low_ = np.clip((hipz - z)/(hipz - zb), 0, 1); r_ = []
    for i in range(NS):
        t = i/NS*2*math.pi; R = (wr0[i] + .006)*(1 - k) + (hr0[i] + .012)*k + .045*low_; pl_ = (abs(((i/6) % 1) - .5)*2)**.6; R += (.001 + .010*np.clip((zt - .03 - z)/.12, 0, 1))*(pl_ - .5); r_.append([math.sin(t)*R, th[1] - math.cos(t)*R, z])
    P.append(r_)
skirt = grid('skirt', np.array(P), True); add(skirt, bt); soften(skirt, WAIST - .10, WAIST, 60)
# ---- cargo pockets for the shorts
shb = BV(shorts); cp = []
for s in (1, -1):
    for z0, z1, y0, y1, lift in ((kn[2] + .20 - (0 if not FEM else -.03), kn[2] + .085 - (0 if not FEM else -.10), -.062, .062, .013), (kn[2] + .215 - (0 if not FEM else -.03), kn[2] + .165 - (0 if not FEM else -.03), -.068, .068, .019)):
        P = []
        for j in range(8):
            r_ = []
            for i in range(9):
                y = th[1] + y0 + (y1 - y0)*i/8; z = z0 + (z1 - z0)*j/7; e_ = min(i, 8 - i, j, 7 - j); h = ray(shb, (s*.5, y, z), (-s, 0, 0)); h = h if h is not None else np.array([s*.17, y, z]); r_.append(h + [s*(lift if e_ > 1 else lift*.9 if e_ == 1 else -.003), 0, 0])
            P.append(r_)
        cp.append(grid('cp', P if s < 0 else [q[::-1] for q in P]))
cargo = join('cargo', cp); add(cargo, bt)
# ---- hats
rimB = lambda t: np.interp(math.cos(t), [-1, -.5, 0, .5, 1], [-.20, -.16, -.03, .13, .19])
def dome2(rimf, off, n=72, m=16, puff_=.006, extra=0., wave=None):
    P = np.array([[np.linalg.norm(scalp(sph(i/n*2*math.pi, rimf(i/n*2*math.pi) + (math.pi/2 - .001 - rimf(i/n*2*math.pi))*j/(m-1)), 0)[0] - HC) for i in range(n)] for j in range(m)])
    for _ in range(6): P = (P + np.roll(P, 1, 1) + np.roll(P, -1, 1))/3
    for _ in range(3): P[1:-1] = (P[:-2] + P[1:-1]*2 + P[2:])/4
    return np.array([[HC + sph(i/n*2*math.pi, rimf(i/n*2*math.pi) + (math.pi/2 - .001 - rimf(i/n*2*math.pi))*(j/(m-1)))*(P[j][i] + off + puff_*math.sin(math.pi*min(1, j/(m-1)*1.15)) + extra*(j/(m-1)) + (wave(i/n*2*math.pi, j/(m-1)) if wave else 0)) for i in range(n)] for j in range(m)])
DB = dome2(rimB, .0075); capB = grid('capB', DB, True)
rows = []
for k in range(7):  # the bill, hanging off the back
    a = k/6; row = []
    for i in range(41):
        x = i/40*2 - 1; t = math.pi + x*1.02; ii = (t/(2*math.pi)*72) % 72; i0 = int(ii); f = ii - i0; b0 = DB[0][i0]*(1 - f) + DB[0][(i0 + 1) % 72]*f; e = math.cos(x*math.pi/2)**.55; row.append(b0 + np.array([math.sin(t)*.018*a, .066*e*a, -.026*a*e - .020*x*x*a*1.2]) + [0, 0, .001])
    rows.append(row)
bb_ = grid('bb_', rows); m_ = bb_.modifiers.new('s', 'SOLIDIFY'); m_.thickness = .003; G.apply(bb_); bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.007, location=DB[-1].mean(0)); kb = bpy.context.active_object; kb.scale = (1, 1, .5); bpy.ops.object.transform_apply(scale=True); capBbrim = join('capBbrim', [bb_, kb])
rimK = lambda t: np.interp(math.cos(t), [-1, -.4, .1, .5, 1], [-.34, -.30, -.10, .14, .20])
DK = dome2(rimK, .010, m=20, puff_=.004, extra=.016, wave=lambda t, a: .0016*math.cos(t*36)*(a > .20)); beanie = grid('beanie', DK, True)
cuff = []
for a, of in ((-.02, .004), (-.02, .0095), (.10, .0125), (.21, .0115), (.225, .004)):
    cuff.append([DK[0][i]*(1 - max(a, 0)*4) + DK[4][i]*max(a, 0)*4 + (lambda q: q/np.linalg.norm(q))((DK[1][i] - HC)*[1, 1, .15])*of + [0, 0, min(a, 0)*.2] for i in range(72)])
cuff = grid('cuff', cuff, True)
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=.026, location=DK[-1].mean(0) + [0, 0, .016]); pom = bpy.context.active_object; bpy.ops.object.transform_apply(location=True); pv = bl.verts(pom).copy(); pv += rng.normal(size=pv.shape)*.0022; G.set_verts(pom, pv); pom.data.shade_smooth(); pom.name = 'pom'
rimS = lambda t: np.interp(math.cos(t), [-1, 0, 1], [-.02, .02, .13])
DS = dome2(rimS, .012, m=14, puff_=.012, extra=.008); crownS = DS.copy(); tz = DS[..., 2].max(); crownS[..., 2] = np.where(DS[..., 2] > tz - .035, tz - .035 + (DS[..., 2] - (tz - .035))*.35, DS[..., 2]); pinch = np.exp(-((DS[..., 0])/.022)**2)*np.clip((DS[..., 2] - tz + .06)/.05, 0, 1); crownS[..., 2] -= .012*pinch
rows = []
for k in range(9):
    a = k/8; row = []
    for i in range(72):
        t = i/72*2*math.pi; dr = np.array([math.sin(t), -math.cos(t), 0]); row.append(crownS[0][i] + dr*.100*a + [0, 0, -.018*math.sin(a*math.pi*.5) - .010*a*math.cos(t) + .030*a*a*math.sin(t)**2 + .002*math.sin(t*5 + 1)*a])
    rows.append(row)
sb = grid('sb', rows, True); m_ = sb.modifiers.new('s', 'SOLIDIFY'); m_.thickness = .0035; G.apply(sb); straw = join('straw', [grid('sc', crownS, True), sb])
sband = grid('sband', [[crownS[j][i] + sph(i/72*2*math.pi, 0)*of + [0, 0, dz] for i in range(72)] for j, of, dz in ((0, .0015, .003), (0, .0032, .004), (3, .0040, 0), (3, .001, .002))], True)
D5 = dome2(rim, .010, puff_=.010, extra=.004); fl = D5.copy(); ty = -np.cos(np.arange(72)/72*2*math.pi)[None, :]; a_ = np.linspace(0, 1, 16)[:, None]; fl[..., 1] -= .030*np.sin(math.pi*np.clip(a_*1.0, 0, 1))*np.clip(-ty, 0, 1); fl[..., 2] = np.where(fl[..., 2] > HC[2] + .055, HC[2] + .055 + (fl[..., 2] - HC[2] - .055)*.62, fl[..., 2]); fl += (fl - HC)*[.05, .05, 0]*np.sin(math.pi*a_)[..., None]
bf = brim(D5, 'bf', .046, .95, .016); flat = join('flat', [grid('fc', fl, True), bf])
hbnd = grid('headband', [[(lambda b0, b1, f: b0*(1 - f) + b1*f)(D3[0][i], D3[3][i], dz/.05) + (lambda q: q/np.linalg.norm(q))(D3[0][i] - HC)*of for i in range(72)] for dz, of in ((-.006, -.003), (-.005, .0035), (.012, .0055), (.029, .0035), (.030, -.003))], True)
DH = dome2(lambda t: np.interp(math.cos(t), [-1, 0, 1], [-.02, .04, .16]), .020, m=16, puff_=.008, extra=.012, wave=lambda t, a: .0045*math.exp(-(min(abs(math.sin(t)), 1)/.16)**2)*min(1, a*3)*(a < .97) + .002*math.exp(-((abs(math.sin(t)) - .42)/.07)**2)*min(1, a*3)*(a < .8)); hd_ = [grid('hc', DH, True)]
hr_ = grid('hr', [[DH[0][i] + np.array([math.sin(i/72*2*math.pi), -math.cos(i/72*2*math.pi), 0])*(.006 + .040*max(0, math.cos(i/72*2*math.pi))**1.5)*a + [0, 0, -.010*a*max(0, math.cos(i/72*2*math.pi)) + dz] for i in range(72)] for a, dz in ((0, .004), (.5, .004), (1, .001), (1, -.002), (0, -.001))], True); hard = join('hard', [hd_[0], hr_])
for o in (capB, capBbrim, beanie, cuff, pom, straw, sband, flat, hbnd, hard): add(o, headb)
# ---- brows and lashes, so the eyes read from the tee box
def face_at(x, z): h = bb.bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)), 2); return np.array(h[0]), np.array(h[1])
sp = []; bn = 92
for i in range(bn*2):
    s = 1 if i < bn else -1; u_ = ((i % bn)*.6180339) % 1; bx = u_; ax_ = .012 + .040*bx; hw = (.0034 if FEM else .0050)*(1 - .60*bx**1.6)*(.72 + .28*min(1, bx*5)); z = eyeL[2] + (.0215 if FEM else .0195) + .0065*math.sin(bx*2.2) - .004*bx**3 + rng.uniform(-.9, .9)*hw
    p, n_ = face_at(s*ax_, z); up_ = np.interp(bx, [0, .18, .5, 1], [1.25, .75, .30, -.15]) - (z > eyeL[2] + .0195 + .0065*math.sin(bx*2.2))*.35*(bx > .15); g_ = np.array([s, 0, up_]); g_ -= n_*(g_ @ n_); g_ /= np.linalg.norm(g_); L_ = rng.uniform(.0075, .0115)*(1 - .25*bx); sd = np.cross(g_, n_); sd /= np.linalg.norm(sd)
    Q_ = [p + n_*.0002 - g_*L_*.2, p + g_*L_*.35 + n_*.0013, p + g_*L_*.8 + n_*.0009]; sp.append((np.array(Q_), np.array([sd*.0021, sd*.0021, sd*.0015]), int(rng.integers(0, 2))))
def finish_cards(o, src, nrm): o.data.normals_split_custom_set_from_vertices([tuple(x) for x in nrm])
brows = cards('brows', sp); bv_ = bl.verts(brows).copy(); add(brows, headb); finish_cards(brows, bv_, np.array([face_at(x[0], x[2])[1] for x in bv_]))
lv, lu, lf = [], [], []
for g_ in ('helper-l-eyelashes-1', 'helper-r-eyelashes-1', 'helper-l-eyelashes-2', 'helper-r-eyelashes-2'):
    F = [f for f in mh.FACES if f[0] == g_]; i_ = sorted({i for f in F for i in f[1]}); m = {a: b + len(lv) for b, a in enumerate(i_)}; uvs = np.array([mh.VT[t] for f in F for t in f[2]]); u0, u1 = uvs.min(0), uvs.max(0); lo_ = g_.endswith('2')
    for f in F: lf.append([m[i] for i in f[1]]); lu += [(((mh.VT[t][0] - u0[0])/(u1[0] - u0[0]))*.98 + .01, ((mh.VT[t][1] - u0[1])/(u1[1] - u0[1]))*.48 + (.01 if lo_ else .51)) for t in f[2]]
    lv += i_
lash = bl.mesh('lash', V[lv], lf, lu); wl_, _ = headb(V[lv]); PARTS['lash'] = (lash, (wl_, {k: q[lv] for k, q in MD.items()}))
print('lash uv check', V[lv][:3], len(lv))
# ---- longer hair for everybody
def long_cards(n, length, phi, col, spread=.012, z_lo=-.05, tuck=0., front=True):
    out = []; c = 0
    while c < n:
        t = rng.uniform(-math.pi, math.pi); ph = rng.uniform(*phi)
        if not hairline(t, ph) and not (abs(math.cos(t)) < .3 and ph > -.1): continue
        if not front and math.cos(t) > -.12: continue
        p, dr = scalp(sph(t, ph), .004); L = length*rng.uniform(.82, 1.08); K = 7; P = [p]; Wd = []; wv = rng.uniform(0, 6.28)
        for i in range(K):
            q = P[-1]; dq = q - HC; dn = dq/np.linalg.norm(dq); a = i/K; down = np.array([0, 0, -1.]); side = np.array([(np.sign(dn[0]) or 1)*(.35 + abs(dn[0])*.35)*(1.6 if dn[1] < -.1 else .6), max(dn[1], .05)*.9, 0]) if q[2] > HC[2] - .02 else np.array([dn[0]*.05 - tuck*np.sign(dn[0])*.2, .10*(dn[1] > -.2), 0]); g = down*(.35 + .65*min(1, i/2)) + side*(1 - a); g += np.array([math.sin(wv + i*.9), math.cos(wv + i*.9), 0])*.07; g /= np.linalg.norm(g); q = q + g*L/K; dq = q - HC
            if q[2] > HC[2] - .10: dn = dq/np.linalg.norm(dq); s_, _ = scalp(dn, 0); mn = np.linalg.norm(s_ - HC) + spread*(.6 + .8*a); q = HC + dn*max(np.linalg.norm(dq), mn)
            else:  # round the neck, then out over the shoulders
                h = bt.bvh.find_nearest(Vector(q)); s_ = (Vector(q) - h[0]).dot(h[1]); q = q + np.array(h[1])*max(0, .014 - s_) if s_ < .014 else q; r_ = np.hypot(q[0], q[1] - nk[1] + .01); 
                if r_ < .070 and q[2] > nk[2]: q[:2] = np.array([0, nk[1] - .01]) + (q[:2] - [0, nk[1] - .01])*(.070/max(r_, 1e-3))
            if q[2] < HC[2] + .035 and q[1] < HC[1] + .012: q[0] = (np.sign(q[0]) or 1)*max(abs(q[0]), np.interp(q[2], [nk[2] - .04, nk[2] + .03, eyeL[2], HC[2] + .035], [.070, .064, .079, .062] if not FEM else [.064, .060, .074, .058]))
            P.append(q)
        P = np.array(P); P[1:-1] = (P[:-2] + 2*P[1:-1] + P[2:])/4
        for i in range(K + 1): a = P[min(i+1, K)] - P[max(i-1, 0)]; nn = P[i] - np.array([0, HC[1], min(HC[2], P[i][2] + .02)]); s = np.cross(a, nn); s /= np.linalg.norm(s) + 1e-9; Wd.append(s*.0125*(1 if i < K else .6))
        out.append((P, np.array(Wd), int(rng.choice(col)))); c += 1
    return out
def tress(root, L, r, n, drop, sway=.0, k=8):
    out = []
    for i in range(n):
        a = rng.uniform(0, 2*math.pi); q = r*math.sqrt(rng.uniform()); o = np.array([math.cos(a)*q, math.sin(a)*q*.6, math.sin(a)*q*.4]); P = [root + o*(.5 + .7*math.sin(math.pi*min(1, j/k*1.1))) + drop(j/k*L) for j in range(k + 1)]; sd = np.array([math.cos(a + 1.57), math.sin(a + 1.57), .1]); out.append((np.array(P), np.array([sd*.011*(1 - .5*(j/k)**2) for j in range(k + 1)]), int(rng.integers(0, 3))))
    return out
X_ = {'hairLong': long_cards(290, .27 if not FEM else .34, (-.35, .55), [0, 1, 2], .008)}
br = scalp((0, .92, .52), .020)[0]; bun = []
for i in range(300):
    dr = rng.normal(size=3); dr /= np.linalg.norm(dr); ax_ = np.cross(dr, rng.normal(size=3)); ax_ /= np.linalg.norm(ax_); P = [br + (dr*math.cos(j*.42) + np.cross(ax_, dr)*math.sin(j*.42))*(.031 + rng.uniform(-.002, .003)) for j in range(5)]; bun.append((np.array(P), np.array([ax_*.0085]*5), int(rng.integers(0, 2))))
X_['hairBun'] = bun
afro = []
for i in range(1250):
    z = rng.uniform(-.45, 1); t = rng.uniform(-math.pi, math.pi); ph = math.asin(z)
    if not hairline(t, ph - .02): continue
    p, dr = scalp(sph(t, ph), .004); rr_ = rng.uniform(.05, .5) if i % 4 == 0 else rng.uniform(.72, 1); P = [p + dr*(.052*rr_ - .012)]
    for j in range(2): P.append(P[-1] + dr*.010 + rng.normal(size=3)*.0035)
    sd = np.cross(dr, rng.normal(size=3)); sd /= np.linalg.norm(sd); afro.append((np.array(P), np.array([sd*.0165]*3), 3))
X_['hairAfro'] = afro
if not FEM:
    X_['hairMullet'] = long_cards(170, .20, (-.50, -.05), [0, 1, 2], .008, front=False)
    X_['hairBack'] = scalp_cards('back', 520, .062, .012, .007, [0, 1], above=.02)
else:
    X_['hairShort'] = scalp_cards('short', 620, .040, .011, .009, [0, 1], above=.02); braid = []
    r0 = scalp((0, 1, .02), .016)[0]
    for i in range(330):
        s_ = i/330; j0 = s_*.27; cen = r0 + np.array([0, -.004 + .030*math.sin(min(1, s_*2.2)*math.pi/2) - .02*s_, -j0]); ph_ = i % 3*2.094 + s_*30; o_ = np.array([math.sin(ph_)*.011, abs(math.cos(ph_))*.008, 0])*(1 - .45*s_); P = [cen + o_ + np.array([math.cos(ph_)*.006*(k_2 - 1.5), 0, -.008*k_2]) for k_2 in range(4)]; braid.append((np.array(P), np.array([np.array([1, .2, 0])*.0085*(1 - .4*s_)]*4), int(rng.integers(0, 2))))
    X_['hairBraid'] = braid
# whiskers with some body to them: a handlebar, and a beard you could lose a tee in
lip = V[mh.group('body')]; lipz = V[13380 - 1] if False else None
nose_ = bodyv[(np.abs(bodyv[:, 0]) < .004) & (bodyv[:, 2] < eyeL[2]) & (bodyv[:, 2] > eyeL[2] - .06)]; ntip = nose_[np.argmin(nose_[:, 1])]; mz = ntip[2] - .0235
if not FEM:
    ms = []
    for i in range(230):
        s = 1 if i % 2 else -1; u_ = rng.uniform(0, 1)**.8; x = s*(.002 + .030*u_); z = mz - .002 - .010*u_**1.5 + rng.uniform(-.0045, .0045)*(1 - .4*u_); p, n_ = face_at(x, z); g_ = np.array([s*1., 0, -.45 + 1.1*max(0, u_ - .55)]); g_ -= n_*(g_ @ n_); g_ /= np.linalg.norm(g_); sd = np.cross(g_, n_); sd /= np.linalg.norm(sd); L_ = .017 + .010*(u_ > .7); ms.append((np.array([p + n_*.0008, p + g_*L_*.5 + n_*.0050, p + g_*L_ + n_*.0036 + np.array([0, 0, .006*(u_ > .75)])]), np.array([sd*.0030, sd*.0030, sd*.0018]), int(rng.integers(0, 2))))
    X_['stache'] = ms; bd = []; c = 0
    while c < 520:
        x = rng.uniform(-.066, .066); z = rng.uniform(mz - .075, mz + .012); h = bb.bvh.ray_cast(Vector((x*2.2, -1, z)), Vector((-x*1.2, 1, 0)), 2)
        if h[0] is None: continue
        p, n_ = np.array(h[0]), np.array(h[1]); ax_ = abs(p[0])
        if p[1] > eyeL[1] + .062 or p[2] > np.interp(ax_, [0, .026, .034, .055, .07], [mz - .024, mz - .018, mz - .004, mz + .008, mz + .035]): continue
        L_ = rng.uniform(.028, .046)*(1.25 - ax_*7); g_ = np.array([p[0]*1.5, -.25, -1.]); g_ /= np.linalg.norm(g_); sd = np.cross(g_, n_); sd /= np.linalg.norm(sd) + 1e-9; Q_ = [p + n_*.001]
        for j in range(3): Q_.append(Q_[-1] + g_*L_/3 + n_*[.006, .003, -.001][j] + rng.normal(size=3)*.0008)
        bd.append((np.array(Q_), np.array([sd*.0065, sd*.0068, sd*.006, sd*.0035]), int(rng.choice([0, 1, 2])))); c += 1
    X_['bigBeard'] = bd
for n, s in X_.items():
    o = cards(n, s); src = bl.verts(o).copy(); wt = np.zeros((len(src), len(bones)), np.float32); wt[:, bones.index('head')] = 1
    if n in ('hairLong', 'hairMullet', 'hairBraid'):  # the ends rest on the shoulders and stay there
        wb, _ = bt(src); f = np.clip((nk[2] + .045 - src[:, 2])/.10, 0, 1)[:, None]*.85; wt = wt*(1 - f) + wb*f
    far_ = np.linalg.norm(src - HC, axis=1) > .19; near_ = np.where(far_[:, None], np.repeat(np.array([q[0][0] for q in s]), [len(q[0])*2 for q in s], 0), src); _, md = headb(near_); PARTS[n] = (o, (wt, {k: q*(k not in FACE) for k, q in md.items()}))
    if n == 'hairBun': nr = src - br
    elif n in ('stache', 'bigBeard'): nr = src - np.array([0, ntip[1] + .085, mz - .01])
    else: nr = src - np.where((src[:, 2] < HC[2])[:, None], np.c_[np.zeros(len(src)), np.full(len(src), HC[1]), src[:, 2] - .01], HC)
    nr /= np.linalg.norm(nr, axis=1)[:, None] + 1e-9; o.data.normals_split_custom_set_from_vertices([tuple(x) for x in nr])
# ---- feet, for people who play in sandals, and boots for people who should not
bodypart('feet', lambda c, f: c[2] < an[2] + .045)
ftb = BVHTree.FromPolygons([tuple(x) for x in V], [tuple(map(int, f[1])) for f in mh.FACES if f[0] == 'body' and V[f[1]].mean(0)[2] < an[2] + .06]); sp_ = []
for s in (1, -1):
    for y0, y1 in ((an[1] - .118, an[1] - .066),):
        P = []
        for j in range(6):
            y = y0 + (y1 - y0)*j/5; r_ = []
            for i in range(15):
                a = math.pi*(i/14); c = np.array([s*(an[0] + (an[1] - y)*.16), y, gz + .012]); dr = np.array([math.cos(a), 0, math.sin(a)]); h = ftb.ray_cast(Vector(c + dr*.12), Vector(-dr), .12); q = np.array(h[0]) if h[0] else c + dr*.045; r_.append(q + dr*(.0055 if 0 < j < 5 else .0035))
            P.append(r_)
        g_ = grid('sp', P); m_ = g_.modifiers.new('s', 'SOLIDIFY'); m_.thickness = .003; G.apply(g_); sp_.append(g_)
slides = join('slides', sp_); add(slides, bt)
lgb = bt.bvh; bo = []
for s in (1, -1):
    P = []
    for j in range(11):
        z = an[2] + .020 + .235*j/10; cx = s*np.interp(z, [an[2], kn[2]], [an[0], kn[0]]); cy = np.interp(z, [an[2], kn[2]], [an[1], kn[1]]); r_ = []
        for i in range(28):
            t = i/28*2*math.pi; dr = np.array([math.sin(t), -math.cos(t), 0]); h = ray(lgb, np.array([cx, cy, z]), dr, .2); r0 = np.linalg.norm(h - [cx, cy, z]) if h is not None else .05; dip = .030*np.clip(abs(math.sin(t)) - .2, 0, 1)*(j/10)**3 - .0*j; r_.append(np.array([cx, cy, z]) + dr*(max(r0, .040) + .009 + .006*(j/10)**2) + [0, 0, dip])
        P.append(r_)
    P.append([np.array(q) + (np.array([s*kn[0]*.9, kn[1], q[2]]) - q)*.10 for q in P[-1]]); bo.append(grid('bo', P, True))
shaft = join('shaft', bo); add(shaft, bt)
print('extras done')
