"""Cuts Fabrizio's two takes (a.mp3, b.mp3) into assets/audio/cart_fab.mp3 and adds where each line sits to index.json.
usage: fab.py folder-of-takes assets/audio. The words and their order are the ones in src/fab.js. The cutting is staff.py's."""
import os, re, json
here = os.path.dirname(os.path.abspath(__file__)); exec(open(f'{here}/staff.py').read().split("\nfor c in ('coyote'")[0])
T = open(f'{here}/../src/fab.js').read(); half = int(re.search(r'HALF = (\d+)', T).group(1)); L = re.findall(r"^  (\w+): '(.*)',$", re.search(r'export const FAB = \{(.*?)\n\};', T, re.S).group(1), re.M); S = head()
for n, part in (('a', L[:half]), ('b', L[half:])):
    for (k, _), y in zip(part, cuts(n, [w for _, w in part])): S = add(S, k, y)
save(S, 'cart_fab'); json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':')); print(len(L), 'lines')
