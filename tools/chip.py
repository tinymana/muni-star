"""Cuts Chip Pemberton (chip.mp3, one take) into assets/audio/chip.mp3 and adds where each line sits to index.json.
usage: chip.py folder-of-takes assets/audio. The words and their order are the ones in src/cause.js. The cutting is staff.py's."""
import os, re, json
here = os.path.dirname(os.path.abspath(__file__)); exec(open(f'{here}/staff.py').read().split("\nfor c in ('coyote'")[0])
T = re.search(r'export const CHIP = \{(.*?)\n\};', open(f'{here}/../src/cause.js').read(), re.S).group(1); L = [(k, t.replace('\\u2019', '’')) for k, t in re.findall(r"(\w+): '((?:[^'\\]|\\.)*)'", T)]; S = head()
for (k, _), y in zip(L, cuts('chip', [w for _, w in L])): S = add(S, f'chip_{k}', y)
save(S, 'chip'); json.dump(M, open(f'{out}/index.json', 'w'), separators=(',', ':')); print(len(L), 'lines')
