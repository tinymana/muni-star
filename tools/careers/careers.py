# whole careers: 240 rounds, picking courses the way people do, practising what cost them, buying clubs when the pro lets them
import sys, json; from lab import play, OUT
hands=float(sys.argv[1]); seeds=int(sys.argv[2]); p, done = play()
# every nine is played at Mulligan: the ratings make a handicap from there good for anywhere
JS="""([h0,n])=>{const C=game.career,K=['power','accuracy','touch','putting','recovery'],D=C.constructor.roll();C.create('Sim',C.look,D);const g=C.g,out=[];g.life=null;let h=h0;
 for(let i=1;i<=n;i++){const [o,pu]=round9(h,C.form,g.gear);const s=Array(9).fill(4);s[8]=o+36-32;
  const L=g.log||(g.log=[]);L.unshift({c:'mulligan',t:36+o,p:36,s,at:0});L.length=Math.min(L.length,60);g.rounds=i;
  C.gain([['x',60+Math.max(0,3-o)*6]],['mulligan','coyote','harbor','quarry','lagoon','moon'][Math.min(5,Math.floor(i/16))]);
  while(g.lv.pts>0){const k=K.filter(q=>g.dna[q]<g.cap[q]).sort((a,b)=>g.dna[a]-g.dna[b])[0]||'power';if(!C.spend(k))break}
  C.learned({power:8,accuracy:14,touch:9,putting:Math.max(6,pu*.6),recovery:6},1+Math.min(4,Math.floor(i/24))*.8);C.practise(K.filter(q=>g.dna[q]<g.cap[q]).sort((a,b)=>g.dna[a]-g.dna[b])[0]||'touch');
  const H=C.handicap;if(H!==null){if(H<=22&&i>14)for(const k of ['driver','irons','wedges','putter','ball'])g.gear[k]=Math.max(g.gear[k],1);if(H<=8&&i>50)for(const k of ['driver','irons','wedges','putter','ball'])g.gear[k]=2}
  h=Math.min(1,h+(.95-h)*.004); if([6,12,30,48,72,96,120,150,180,210,240].includes(i))out.push([i,H,Math.round(K.reduce((a,k)=>a+g.dna[k],0)/5),o])}return out}"""
import collections
A=collections.defaultdict(list)
for k in range(seeds):
    for i,H,st,o in p.evaluate(JS,[hands,240]): A[i].append((H,st,o))
print('hands',hands,' '.join(f"{i}: {sum(x[0] for x in v)/len(v):.1f} ({sum(x[1] for x in v)/len(v):.0f})" for i,v in A.items()),flush=True); done()
