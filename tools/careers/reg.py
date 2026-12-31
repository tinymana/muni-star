# how good each regular has to be to play off what we say they play off
import sys, json; from lab import play, OUT
c=sys.argv[1]; p, done = play(c)
cal=json.load(open(f'{OUT}/final.json'))[c]
R=p.evaluate("""async([c,rate,slope])=>{const L=await import('/src/locals.js'),H=await import('/src/history.js'),G=game,out={};
 const best=(a)=>{let s=0;for(let i=0;i<300;i++){const w=[];for(let j=0;j<20;j++)w.push(a[Math.floor(Math.random()*a.length)]);w.sort((x,y)=>x-y);s+=w.slice(0,8).reduce((x,y)=>x+y,0)/8}return s/300};
 const run=(w,k,N)=>{const o=[];for(let i=0;i<N;i++){G.newDay();G.t=Math.random()*999;o.push(L.ghost(G,{...w,skill:k},[0,1,2,3,4,5,6,7,8]).reduce((a,b)=>a+b,0))}return [(best(o)-rate)*2*113/slope,o.reduce((a,b)=>a+b,0)/N,Math.min(...o)]};
 for(const w of L.localsOf(c)){const want=H.INDEX18[w.id];let lo=-1.2,hi=1.35;for(let i=0;i<7;i++){const m=(lo+hi)/2,v=run(w,m,60)[0];if(v>want)lo=m;else hi=m}const k=(lo+hi)/2;out[w.id]=[+k.toFixed(2),want,...run(w,k,100).map(x=>+x.toFixed(1)),w.skill]}return out}""",[c,cal['rate'],cal['slope']])
print(c,json.dumps(R),flush=True); done()
