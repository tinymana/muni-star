// a person: hands 0..1 is how well they swipe, st is the golfer (five stats 0..100), gear 0..2, W extra wildness
async()=>{
 const P=await import('/src/physics.js'),L=await import('/src/locals.js'),C=await import('/src/course.js'),SH=await import('/src/shots.js');
 const {CLUBS,makeLaunch,simulate}=P,S=C.S,lerp=(a,b,t)=>a+(b-a)*t,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 const gs=(r)=>{let s=0;for(let i=0;i<6;i++)s+=r();return (s-3)/0.707};
 const A=await import('/src/ability.js');const gr=(g)=>typeof g==='object'?g:{driver:g,irons:g,wedges:g,putter:g,ball:g};
 const mods=(club,d,g)=>game.course.id==='moon'?A.suited(A.ability(club,d,gr(g))):A.ability(club,d,gr(g));
 const ss=(a,b,v)=>{v=cl((v-a)/(b-a),0,1);return v*v*(3-2*v)};
 const tem=(h,m,r)=>{const t=.215+gs(r)*lerp(.075,.022,h);return lerp(1,m.lazy,ss(m.early,m.early+.2,t))};
 const cup=(d,g)=>A.cupOf(d.putting,gr(g).putter);
 const shot=(G,h,d,g,b,first,r,X)=>{const c=G.course,hole=G.hole,pin=c.pin,lie=c.surfaceAt(b.x,b.z),D0=Math.hypot(pin.x-b.x,pin.z-b.z),w=G.windVec(1);
  if(lie===S.GREEN||lie===S.FRINGE){let aim=Math.atan2(pin.x-b.x,-(pin.z-b.z)),p;const range=18.3*(lie===S.GREEN?1:1.2),club=CLUBS[CLUBS.length-1],want=D0+.3,run=(a,q)=>simulate(c,b,makeLaunch({club,power:q,heading:a,puttRange:range}),{x:0,z:0},{cup:false,every:90});
   p=cl(want/range,.02,1.1);for(let i=0;i<5;i++){const e=run(aim,p).rest,ex=e.x-b.x,ez=e.z-b.z,went=Math.hypot(ex,ez)||.01;aim+=cl(Math.atan2(pin.x-b.x,-(pin.z-b.z))-Math.atan2(ex,-ez),-.3,.3)*.85;p=cl(p*cl(want/went,.5,1.8),.015,1.15)}
   const nz=A.rollOf(d.putting),a=aim+gs(r)*lerp(.03,.0045,h),q=cl(p*(1+gs(r)*lerp(.2,.05,h))*(1+gs(r)*A.paceOf(d.putting)*(c.id==='moon'?A.SUIT.pace:1)),.015,1.18);
   return {l:makeLaunch({club,power:q,heading:a,puttRange:range,lie,rand:r,mods:{noise:nz}}),w:{x:0,z:0},cup:cup(d,g,X)}}
  const long=first?0:lie===S.FAIRWAY||lie===S.PATH||lie===S.TEE?1:lie===S.ROUGH?4:9,rough=lie===S.ROUGH?.92:lie===S.SAND?.88:1,M=CLUBS.map(k=>k.head==='putter'?null:mods(k,d,g,X)),reach=i=>CLUBS[i].carry*M[i].power*(G.moonK||1);
  let ci=long;for(let i=CLUBS.length-2;i>=long;i--)if(reach(i)*rough>=D0*.97){ci=i;break}if(lie===S.SAND&&ci<11&&D0<90)ci=11;
  const club=CLUBS[ci],m=M[ci],R=reach(ci),go=R*rough*1.04>=D0,t=go?pin:c.target(hole,b.x,b.z,R*.95),D=Math.hypot(t.x-b.x,t.z-b.z);let aim=Math.atan2(t.x-b.x,-(t.z-b.z)),p=cl(D/R/rough,.08,1);
  const slope=SH.slopeAt(c,b.x,b.z,aim),LL=(a,q,dev,rand)=>makeLaunch({club,power:q,dev:dev*m.dev,heading:a,lie:lie===S.TEE||lie===S.PATH?S.FAIRWAY:lie,rand,mods:m,slope});
  for(let i=0;i<3;i++){const e=simulate(c,b,LL(aim,p,0,null),w,{trees:false,cup:false,every:90});if(e.mode==='water'){if(i%2)aim+=(r()<.5?-1:1)*.12;else p=cl(p*.84,.08,1);continue}if(!go&&i)break;const ex=e.rest.x-b.x,ez=e.rest.z-b.z,went=Math.hypot(ex,ez)||1;aim+=cl(Math.atan2(t.x-b.x,-(t.z-b.z))-Math.atan2(ex,-ez),-.2,.2)*.9;if(go)p=cl(p*cl(D/went,.7,1.35),.06,1.04)}
  if(c.id==='lagoon'&&!X){let top=1e9,pick=null;const sd=lerp(.28,.05,h),far=(x,z)=>{const q=Math.hypot(pin.x-x,pin.z-z);return 2.1+q/165};
   for(let j=0;j<(go?1:7);j++){const cj=ci+j;if(cj>CLUBS.length-2)break;const cb=CLUBS[cj],mj=M[cj],Rj=reach(cj),tj=go?{x:pin.x*.5+hole.green[0]*.5,z:pin.z*.5+hole.green[1]*.5}:c.target(hole,b.x,b.z,Rj*.95),Dj=Math.hypot(tj.x-b.x,tj.z-b.z);
    for(const da of go?[-.04,0,.04]:[-.07,0,.07]){let a2=Math.atan2(tj.x-b.x,-(tj.z-b.z))+da,p2=go?p:cl(Dj/Rj/rough,.08,1),v=0;for(const [dv,sp] of [[0,1],[-.9,1],[.9,1],[0,.9]]){const e=simulate(c,b,makeLaunch({club:cb,power:p2*sp,dev:dv*sd*mj.dev,heading:a2+dv*.02,lie:lie===S.TEE||lie===S.PATH?S.FAIRWAY:lie,rand:null,mods:mj,slope}),w,{trees:false,cup:false,every:90});
      v+=e.mode==='water'?far(e.rest.x,e.rest.z)+1.35:far(e.rest.x,e.rest.z)+(c.surfaceAt(e.rest.x,e.rest.z)===S.GREEN?-.35:0)}
     if(v<top){top=v;pick=[cb,mj,a2,p2]}}}
   const [cb,mj,a2,p2]=pick;return {l:makeLaunch({club:cb,power:cl(p2*(1+gs(r)*lerp(.085,.024,h))*(1+gs(r)*mj.strike)*tem(h,mj,r),.05,1.08),dev:cl(gs(r)*lerp(.28,.05,h),-.7,.7)*mj.dev,heading:a2+gs(r)*lerp(.04,.012,h),lie:lie===S.TEE||lie===S.PATH?S.FAIRWAY:lie,rand:r,mods:mj,slope}),w,cup:1}}
  // nobody stands exactly right, and a good swipe is not always straight
  return {l:LL(aim+gs(r)*lerp(.04,.012,h),cl(p*(1+gs(r)*lerp(.085,.024,h))*(1+gs(r)*m.strike)*tem(h,m,r),.05,1.08),cl(gs(r)*lerp(.28,.05,h),-.7,.7),r),w,cup:1}};
 window.round9=(h,d,g,X,r=Math.random)=>{const G=game,c=G.course;G.newDay();let tot=0,pu=0;for(let i=0;i<9;i++){const q=(G.hole=c.holes[i]);c.setPin(G.pins[i]);let b={x:q.tee[0],z:q.tee[1]},n=0;while(n<q.par*2+2){const gr=c.surfaceAt(b.x,b.z)===S.GREEN;const [m,x,z,pen]=L.after(G,b,L.playOut(G,shot(G,h,d,g,b,n===0,r,X),b,n));n+=1+pen;if(gr)pu++;if(m==='holed')break;b={x,z}}tot+=Math.min(n,q.par*2+2)}return [tot-c.holes.reduce((a,q)=>a+q.par,0),pu]};
 return 1}
