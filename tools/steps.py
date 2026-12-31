# walk, jog and run from the studio's own clips, turned into what a golfer needs: where the hips, chest, hands and feet go
# python3 tools/steps.py path/to/arena50/assets/animation/source   (needs bpy)
import bpy,json,math,base64,struct,sys
from mathutils import Vector,Quaternion,Matrix
A=sys.argv[1].rstrip('/')+'/'; N=32
SRC=[('walk','mxp_walking.fbx'),('jog','mx_Slow_Jog.fbx'),('run','mx_Standard_Run.fbx')]
out={}
for key,f in SRC:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=A+f)
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; sc=bpy.context.scene
    act=bpy.data.actions[0]; f0,f1=[int(x) for x in act.frame_range]
    B=lambda n:arm.pose.bones['mixamorig:'+n]; R=lambda n:arm.data.bones['mixamorig:'+n].matrix_local
    rest={n:R(n).to_quaternion() for n in [b.name.split(':')[1] for b in arm.data.bones]}
    L=R('Hips').translation.y
    def pose(fr):
        i=math.floor(fr); sc.frame_set(i,subframe=fr-i); bpy.context.view_layer.update()
        P=lambda n:B(n).matrix.translation.copy(); D=lambda n:(B(n).matrix.to_quaternion()@rest[n].inverted())
        v=[*(P('Hips')/L)]
        for n in('Hips','Spine2','Head','LeftShoulder','RightShoulder'): v+=list(D(n))
        for s in('Left','Right'):
            sh,el,wr,mid,ix,pk=P(s+'Arm'),P(s+'ForeArm'),P(s+'Hand'),P(s+'HandMiddle1'),P(s+'HandIndex1'),P(s+'HandPinky1')
            v+=[*(el-sh).normalized(),*(wr-el).normalized(),*(ix-pk).normalized()]
        for s in('Left','Right'):
            v+=[*(P(s+'Foot')/L),*(P(s+'Leg')/L)]
            v+=[*D(s+'Foot'),*D(s+'ToeBase')]
        return v
    T=f1-f0
    F=[pose(f0+i) for i in range(T)] # last frame repeats the first
    loop=pose(f1); err=max(abs(a-b) for a,b in zip(loop,F[0]))
    o=3+20+18; la,ra=o,o+14 # left/right ankle offset
    travel=loop[2]-F[0][2]
    for i,v in enumerate(F):
        d=travel*i/T; v[2]-=d; v[la+2]-=d; v[la+5]-=d; v[ra+2]-=d; v[ra+5]-=d
    # heel strike: the frame the left ankle is furthest in front of the hips
    z=[F[i][la+2]-F[i][2] for i in range(T)]; hs=max(range(T),key=lambda i:z[i])
    a,b,c=z[hs-1],z[hs],z[(hs+1)%T]; hs+=0.5*(a-c)/(a-2*b+c)
    yr=arm.data.bones['mixamorig:LeftFoot'].matrix_local.translation.y/L
    # how fast the planted foot goes back
    ys=[F[i][la+1] for i in range(T)]; lo=min(ys); st=[i for i in range(T) if ys[i]<lo+0.012+ (0.01 if key!='walk' else 0)]
    dz=sorted(-(z[(i+1)%T]-z[i])*30 for i in st); v0=dz[len(dz)//2]
    print(key,'frames',T,'loop err %.4f'%err,'travel %.3f'%travel,'leg %.1f'%L,'strike %.2f'%hs,'stance',len(st)/T,'speed(legs/s) %.3f'%v0,'stride(legs) %.3f'%(v0*T/30),'ankle rest %.4f lo %.4f'%(yr,lo),'hips y %.3f..%.3f'%(min(v[1] for v in F),max(v[1] for v in F)))
    U=lambda n:arm.data.bones['mixamorig:'+n].matrix_local.translation
    LL=(U('LeftLeg')-U('LeftUpLeg')).length+(U('LeftFoot')-U('LeftLeg')).length; ext=0
    for i in range(T):
        sc.frame_set(f0+i); ext=max(ext,(B('LeftUpLeg').matrix.translation-B('LeftFoot').matrix.translation).length/LL)
    d=U('LeftToeBase')-U('LeftFoot'); yaw=math.degrees(math.atan2(d.x,d.z)); d2=U('RightToeBase')-U('RightFoot'); err2=max(abs(a-b) for i,(a,b) in enumerate(zip(loop,F[0])) if i not in(2,la+2,la+5,ra+2,ra+5))
    print('  ext %.4f yaw %.2f %.2f LL/L %.3f hipx %.3f loop %.4f'%(ext,yaw,math.degrees(math.atan2(d2.x,d2.z)),LL/L,U('LeftUpLeg').x/L,err2))
    # smooth resample onto N frames from the strike
    def at(x):
        x%=T; i=int(x); u=x-i; p0,p1,p2,p3=[list(F[(i+k)%T]) for k in(-1,0,1,2)]
        for q in [p0,p2,p3]:
            for s in [3,7,11,15,19,o+6,o+10,o+20,o+24]:
                if sum(q[s+k]*p1[s+k] for k in range(4))<0:
                    for k in range(4): q[s+k]*=-1
        return [0.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3) for a,b,c,d in zip(p0,p1,p2,p3)]
    G=[at(hs+i*T/N) for i in range(N)]
    m=sum(v[2] for v in G)/N; mx=sum(v[0] for v in G)/N
    for v in G:
        for k in(2,la+2,la+5,ra+2,ra+5): v[k]-=m
        for k in(0,la,la+3,ra,ra+3): v[k]-=mx
    # the same sign all the way round
    for s in [3,7,11,15,19,o+6,o+10,o+20,o+24]:
        for v in G:
            if v[s]<0: # w first
                for k in range(4): v[s+k]*=-1
    W=len(G[0]); q=[max(-32767,min(32767,round(x*16000))) for v in G for x in v]
    out[key]={'n':N,'w':W,'len':round(travel,4),'ext':round(ext,4),'yaw':round(yaw,2),'ank':round(yr,4),'q':base64.b64encode(struct.pack('<%dh'%len(q),*q)).decode()}
open('src/steps.js','w').write('// How people walk, jog and run: the studio\'s own motion clips, boiled down to where the hips, chest, arms and feet go.\n// 32 moments of one stride each, left heel landing first. Made by tools/steps.py\nexport const STEPS = '+json.dumps(out).replace('"n"','n').replace('"w"','w').replace('"len"','len').replace('"ank"','ank').replace('"ext"','ext').replace('"yaw"','yaw').replace('"q"','q').replace('"walk"','walk').replace('"jog"','jog').replace('"run"','run').replace('"',chr(39))+';\n'); print({k:(v['w'],len(v['q'])) for k,v in out.items()})
