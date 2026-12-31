"""Cuts Merle's take (a.mp3) into assets/audio/call_merle.mp3 and adds where each line sits to index.json.
usage: merle.py folder-of-takes assets/audio. The words and their order are the ones in src/mower.js. The cutting is staff.py's."""
import os, re, json
here = os.path.dirname(os.path.abspath(__file__)); exec(open(f'{here}/staff.py').read().split("\nfor c in ('coyote'")[0])
T = open(f'{here}/../src/mower.js').read(); L = [(k, a or b) for k, a, b in re.findall(r"^  (\w+): (?:'(.*?)'|\"(.*?)\"),$", re.search(r'export const MERLE = \{(.*?)\n\};', T, re.S).group(1) + '\n', re.M)]
S = head()
for (k, _), y in zip(L, cuts('a', [w for _, w in L])): S = add(S, k, y)
save(S, 'call_merle'); json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':')); print(len(L), 'lines')
