"""Cuts the second woman on each course's drink cart, one take each (mulligan.mp3, coyote.mp3 and so on), into assets/audio/cart_<course>_s.mp3.
usage: shift.py folder-of-takes assets/audio [course ...]. The words and their order are the ones in src/shift.js. The cutting is staff.py's."""
import os, re, json
here = os.path.dirname(os.path.abspath(__file__)); src_ = open(f'{here}/staff.py').read().split("\nfor c in ('coyote'")[0]; exec(src_)
T = open(f'{here}/../src/shift.js').read(); STAFF_F = re.search(r"const F = '([^']+)'", open(f'{here}/../src/staff.js').read()).group(1).split(); CARTK = K['cart']
for c in sys.argv[3:] or ('mulligan', 'coyote', 'harbor', 'quarry', 'lagoon', 'moon'):
    b = re.search(r'\n  ' + c + r': \{(.*?)\n  \},', T, re.S).group(1); w = [q.strip() for q in re.search(r'says: `(.*?)`', b, re.S).group(1).strip().split('\n')]
    for ln in re.search(r'talk: \[\n(.*?)\n    \],', b, re.S).group(1).split('\n'):
        s = [a or d for a, d in re.findall(r"'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"", ln)]; w += [s[0], s[2], s[4], s[6]] if ln.strip().startswith('[') else s
    keys = CARTK + STAFF_F; assert len(w) == len(keys), (c, len(w), len(keys)); S = head()
    for k, y in zip(keys, cuts(c, w)): S = add(S, k, y)
    save(S, f'cart_{c}_s')
json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':'))
