# ratings: what a scratch golfer (decent thumbs, 85 across, good gear) and a brand new one shoot, in the way a handicap is worked out
import sys, json; from lab import play, OUT
c=sys.argv[1]; N=int(sys.argv[2]); p, done = play(c)
p.evaluate("""()=>{window.best=(a,k=8)=>{let s=0;for(let i=0;i<400;i++){const w=[];for(let j=0;j<20;j++)w.push(a[Math.floor(Math.random()*a.length)]);w.sort((x,y)=>x-y);s+=w.slice(0,k).reduce((x,y)=>x+y,0)/k}return s/400};window.many=(h,s,g,N)=>{const d={power:s,accuracy:s,touch:s,putting:s,recovery:s},o=[];for(let i=0;i<N;i++)o.push(round9(h,d,g)[0]);return o};return 1}""")
R={}
for n,(h,s,g) in dict(scratch=(.7,85,2),rookie=(.5,45,0),mid=(.6,65,1)).items():
    a=[]
    for k in range(N//40): a+=p.evaluate("([h,s,g])=>many(h,s,g,40)",[h,s,g])
    R[n]=[sum(a)/len(a),p.evaluate("(a)=>best(a)",a)]; print(c,n,[round(x,2) for x in R[n]],flush=True)
json.dump(R,open(f'{OUT}/cal_{c}.json','w')); done()
