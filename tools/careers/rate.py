# turns what cal.py measured into a rating and a slope for each course: a scratch golfer is a nothing everywhere, and a new one has the same handicap everywhere
# run cal.py COURSE 240 for all six first. Then put the numbers in RATE (src/history.js), run reg.py COURSE, and put each regular's skill in src/locals.js
import json; from lab import OUT
R = {c: json.load(open(f'{OUT}/cal_{c}.json')) for c in 'mulligan coyote harbor quarry lagoon moon'.split()}; m = R['mulligan']; out = {}
for c, d in R.items(): out[c] = dict(rate=round(36 + d['scratch'][1], 1), slope=round(108*(d['rookie'][1] - d['scratch'][1])/(m['rookie'][1] - m['scratch'][1]))); print(c, out[c])
json.dump(out, open(f'{OUT}/final.json', 'w'))
