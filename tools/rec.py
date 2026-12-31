"""Cuts what they say at the rec center, Coach Renfro (coach.mp3) and Mrs. Pak (pak.mp3), into assets/audio/call_rec.mp3 and adds where each line sits to index.json.
usage: rec.py folder-of-takes assets/audio. The words and their order are the ones in src/rec.js. The cutting is staff.py's."""
import os, re, json
here = os.path.dirname(os.path.abspath(__file__)); exec(open(f'{here}/staff.py').read().split("\nfor c in ('coyote'")[0])
T = open(f'{here}/../src/rec.js').read(); L = [(k, a or b) for k, a, b in re.findall(r"^  (\w+): (?:'(.*?)'|\"(.*?)\"),$", re.search(r'export const SAYS = \{(.*?)\n\};', T, re.S).group(1) + '\n', re.M)]
S = head()
for n, part in (('coach', [q for q in L if not q[0].startswith('pak')]), ('pak', [q for q in L if q[0].startswith('pak')])):
    for (k, _), y in zip(part, cuts(n, [w for _, w in part])): S = add(S, k, y)
save(S, 'call_rec'); json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':')); print(len(L), 'lines')
