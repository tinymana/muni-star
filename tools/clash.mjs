// Game is one class with a lot of mixins. Two of them using the same name means one of them silently never runs, which happened once.
// usage: node tools/clash.mjs src
import fs from 'fs'; const S=process.argv[2], main=fs.readFileSync(S+'/main.js','utf8');
const line=main.match(/Object\.assign\(Game\.prototype,([^)]*)\)/); const names=line[1].split(',').map(s=>s.trim()).filter(Boolean);
const from={}; for(const m of main.matchAll(/import \{([^}]*)\} from '\.\/(\w+)\.js'/g)) for(const n of m[1].split(',')) from[n.trim().split(' as ').pop().trim()]=m[2];
const own={}, add=(k,w)=>(own[k]=own[k]||[]).push(w);
const cls=main.slice(main.search(/class Game/)); for(const m of cls.matchAll(/^  (?:async |get |set )?([a-zA-Z_]\w*)\([^)]*\) \{/gm)) add(m[1],'Game');
for(const n of names){const f=from[n]; if(!f){console.log('?',n);continue} const s=fs.readFileSync(`${S}/${f}.js`,'utf8'), i=s.search(new RegExp(`export const ${n} = \\{`)); const b=s.slice(i, s.indexOf('\n};',i)); for(const m of b.matchAll(/^  (?:async |get |set )?([a-zA-Z_]\w*)\(.*\) \{/gm)) add(m[1],n); }
for(const k in own) if(new Set(own[k]).size>1) console.log(k,own[k].join(' < '));
// and nothing may be both a method and something that gets assigned, or the value quietly replaces the method
const text={Game:cls}; for(const n of names){const f=from[n]; if(!f) continue; const q=fs.readFileSync(`${S}/${f}.js`,'utf8'), i=q.search(new RegExp(`export const ${n} = \\{`)); text[n]=q.slice(i,q.indexOf('\n};',i));}
let bad=0; for(const k in own) for(const w in text) if(new RegExp(`\\bthis\\.${k} = `).test(text[w])) { console.log(`${k}: a method of ${own[k][0]}, assigned in ${w}`); bad=1; }
console.log(names.length,'mixins',Object.keys(own).length,'methods');
process.exit(bad || Object.values(own).some((w) => new Set(w).size > 1) ? 1 : 0);
