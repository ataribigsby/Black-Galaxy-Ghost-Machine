# Black Galaxy Ghost Machine: hologram library. Builds every form with Blender's
# Python (bpy) + numpy, saves an editable .blend and compact data for the browser.
import numpy as np,sys,math
sys.path.insert(0,'/home/claude/seance')
import sdf
from sdf import mesh,ell,cap,sph,smin,smax,L
tau=math.pi*2
rng=np.random.RandomState(79)
class Form:
    """aux: x=birth order along the form, y=material (0 veil .. 1 wire), z=hue/pattern, w=moving-part id"""
    def __init__(s,frames=1): s.F=frames;s.v=[];s.t=[];s.a=[];s.n=0
    def add(s,v,t,grow=0,mat=0,hue=0,part=0):
        v=np.asarray(v,float)
        if v.ndim==2: v=np.repeat(v[None],s.F,0)
        n=v.shape[1];s.v.append(v);s.t.append(np.asarray(t)+s.n);s.n+=n
        s.a.append(np.stack([np.broadcast_to(np.asarray(x,float),(n,)) for x in(grow,mat,hue,part)],-1))
    def arrays(s): return np.concatenate(s.v,1),np.concatenate(s.t),np.clip(np.concatenate(s.a),0,1)
def grid_tris(a,b,wrap=False):
    i=np.arange(a*b).reshape(a,b)
    if wrap: i=np.concatenate([i,i[:,:1]],1)
    p,q,r,u=i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]
    return np.concatenate([np.stack([p,q,r],-1).reshape(-1,3),np.stack([p,r,u],-1).reshape(-1,3)])
def tube(P,r,k=5,closed=False):
    P=np.asarray(P,float);n=len(P);r=np.broadcast_to(np.asarray(r,float),(n,))
    T=np.roll(P,-1,0)-np.roll(P,1,0) if closed else np.gradient(P,axis=0)
    T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-12
    N=np.zeros_like(P);u=np.cross(T[0],[.31,.17,.93]);
    if np.linalg.norm(u)<1e-3:u=np.cross(T[0],[1,0,0])
    u/=np.linalg.norm(u)
    for i in range(n):
        u=u-T[i]*(u@T[i]);u/=np.linalg.norm(u)+1e-12;N[i]=u
    B=np.cross(T,N);a=np.arange(k)/k*tau
    V=P[:,None]+(N[:,None]*np.cos(a)[None,:,None]+B[:,None]*np.sin(a)[None,:,None])*r[:,None,None]
    t=grid_tris(n+1 if closed else n,k,True)
    if closed:t=t%(n*k)
    return V.reshape(-1,3),t,np.repeat(np.arange(n)/max(1,n-1),k)
def ftube(form,Ps,r,k,grow,mat,hue,part=0):
    Ps=np.asarray(Ps);Ps=Ps[None] if Ps.ndim==2 else Ps
    out=[tube(p,r,k) for p in Ps];V=np.stack([o[0] for o in out])
    if len(out)==1:V=np.repeat(V,form.F,0)
    s=out[0][2];g=grow[0]+(grow[1]-grow[0])*s if isinstance(grow,tuple) else grow
    form.add(V,out[0][1],g,mat,hue,part)
def ball(form,c,r,grow,mat,hue,part=0,n=6):
    th=np.linspace(0,math.pi,n);ph=np.arange(n+2)/(n+2)*tau
    d=np.stack([np.sin(th)[:,None]*np.cos(ph),np.sin(th)[:,None]*np.sin(ph),np.repeat(np.cos(th)[:,None],n+2,1)],-1).reshape(-1,3)
    c=np.asarray(c,float);v=(c[:,None]+d*np.asarray(r)) if c.ndim==2 else c+d*np.asarray(r)
    form.add(v,grid_tris(n,n+2,True),grow,mat,hue,part)
def spline(pts,n):
    from scipy.interpolate import CubicSpline
    pts=np.asarray(pts,float);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1)**.6)]
    return CubicSpline(d/d[-1],pts)(np.linspace(0,1,n))
ease=lambda x:x*x*(3-2*x)

def moth(hi=True):
    f=Form()
    fl=[(.03,.05),(.35,.34),(.8,.62),(1.22,.72),(1.42,.62)]
    ft=[(.03,-.02),(.42,.02),(.8,.02),(1.12,.22),(1.42,.62)]
    hl=[(.03,-.0),(.32,.04),(.66,-.05),(.86,-.34),(.74,-.66),(.56,-1.0),(.62,-1.42),(.74,-1.62)]
    ht=[(.03,-.09),(.09,-.3),(.2,-.55),(.34,-.72),(.42,-.86),(.46,-1.1),(.52,-1.42),(.74,-1.62)]
    for lead,trail,part,eye,er in((fl,ft,1.0,(.74,.34),.085),(hl,ht,.6,(.46,-.36),.1)):
        n,m=(64,26) if hi else (30,13);A=spline(lead,n);B=spline(trail,n);v=np.linspace(0,1,m)
        sc=.012*np.sin(np.linspace(0,1,n)*tau*5.5)*np.linspace(0,1,n)
        B=B+np.stack([np.zeros(n),sc],-1)
        P=A[:,None]*(1-v)[None,:,None]+B[:,None]*v[None,:,None]
        z=.055*np.sin(v*math.pi*1.0)[None]*np.sin(np.linspace(0,1,n)*math.pi)[:,None]+.012*np.sin(v*tau*3.5)[None]*np.linspace(1,.2,n)[:,None]
        d=np.hypot(P[...,0]-eye[0],P[...,1]-eye[1])/er
        u=np.linspace(0,1,n)[:,None]
        band=.5+.28*np.sin(u*9+v*3)+.22*np.sin(u*26+np.sin(v*9)*1.4)
        ring=np.where(d<2.1,.5+.5*np.cos(d*4.7),band)
        edge=np.minimum(v,1-v)
        hue=np.where(edge<.05,.96,np.clip(ring,0,1))
        for s in(-1,1):
            V=np.stack([P[...,0]*s,P[...,1],z],-1).reshape(-1,3)
            f.add(V,grid_tris(n,m),(u*np.ones(m)).ravel(),.12,hue.ravel(),part)
            for j in(0,.1,.22,.36,.5,.64,.78,.9,1):
                q=A*(1-j)+B*j;zz=.055*math.sin(j*math.pi)*np.sin(np.linspace(0,1,n)*math.pi)+.007
                C=np.stack([q[:,0]*s,q[:,1],zz],-1)
                ftube(f,C[::2 if hi else 3],np.linspace(.0085 if j in(0,1) else .0055,.002,n)[::2 if hi else 3]*(1 if hi else 1.5),4,(0,1),.85,.9,part)
            # cross veins + eyespot rings
            for i in (range(10,58,5) if hi else ()):
                j0=(i*7%5)*.14+.1;q=[A[i]*(1-j)+B[i+3]*j for j in np.linspace(j0,j0+.15,4)]
                ftube(f,np.array([[p[0]*s,p[1],.045*math.sin((j0+.07)*math.pi)] for p in q]),.0028,3,i/64,.8,.8,part)
            for rr,h in((er*.42,.1),(er*.95,.62),(er*1.3,.95)):
                a=np.linspace(0,tau,30);ftube(f,np.stack([(eye[0]+rr*np.cos(a))*s,eye[1]+rr*np.sin(a),np.full(30,.05)],-1),.0055,4,.5,1,h,part)
    # body: segmented, furred
    n,m=54,18;t=np.linspace(0,1,n);y=.3-t*.92
    r=.085*np.exp(-((t-.12)/.09)**2)+.125*np.exp(-((t-.3)/.13)**2)+.1*np.exp(-((t-.6)/.24)**2)*(1+.1*np.cos(t*70));r*=np.minimum(1,np.sqrt(np.minimum(t,1-t)*22))
    a=np.arange(m)/m*tau
    f.add(np.stack([r[:,None]*np.cos(a),np.repeat(y[:,None],m,1),r[:,None]*np.sin(a)*.85],-1).reshape(-1,3),grid_tris(n,m,True),np.repeat(t,m),.35,np.repeat(.4+.4*np.cos(t*70)*(t>.45),m),0)
    for i in range(420 if hi else 110):
        tt=rng.uniform(.02,.98);an=rng.uniform(0,tau);R=np.interp(tt,t,r)
        d=np.array([math.cos(an),rng.normal(-.35,.25),math.sin(an)*.85]);b=np.array([R*math.cos(an),.3-tt*.92,R*math.sin(an)*.85])
        ln=rng.uniform(.03,.075);ftube(f,np.array([b,b+d*ln*.6,b+d*ln+[0,-.022,0]]),[.003,.002,.0006],3,tt,.7,.55+.3*rng.rand(),0)
    for s in(-1,1):
        C=spline([(s*.03,.29,.03),(s*.13,.45,.05),(s*.31,.56,.05),(s*.44,.56,.02)],34)
        ftube(f,C,np.linspace(.007,.002,34),4,(.6,1),1,.9,0);T=np.gradient(C,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)
        for i in range(3,33,1 if hi else 2):
            p=np.array([-T[i][1],T[i][0],0]);l=.085*math.sin(i/34*math.pi)**.7
            for q in(-1,1): ftube(f,np.array([C[i],C[i]+(p*q*.7+T[i]*.35)*l,C[i]+(p*q+T[i]*.8)*l]),[.0028,.002,.0008],3,.6+.4*i/34,.9,.75,0)
        ball(f,(s*.045,.262,.055),.02,.6,1,.1,0,7)
        for k,(ax,ay) in enumerate(((.2,.24),(.27,.05),(.2,-.14))):
            ftube(f,spline([(s*.05,.12-k*.07,-.05),(s*ax*.6,ay+.03,-.13),(s*ax,ay,-.1)],9),np.linspace(.007,.003,9),4,.5,.8,.5,0)
    return f

OPEN=[0,.3,.65,1]
def petal(form,ang,L0,W,base,close,open_,curl,cup,hue,grow,ruffle=0,seed=0,n=26,m=13,z0=0,shape=(.65,.55),veins=5):
    """A lofted petal whose whole curvature changes from bud to bloom."""
    u=np.linspace(0,1,n);v=np.linspace(-1,1,m);rs=np.random.RandomState(seed);ph=rs.rand(4)*tau
    w=W*np.sin(np.pi*u**shape[0])**shape[1]*(1-.0*u)+.012;w[-1]=.006;w[0]=max(.02,W*.18)
    fr=[]
    for o in OPEN:
        pitch=close+(open_-close)*o
        phi=pitch+curl*o*(u**1.6)-(1-o)*.75*u**1.3   # angle from vertical along the petal
        dr=np.sin(phi);dz=np.cos(phi);ds=L0/(n-1)
        r=base+np.r_[0,np.cumsum((dr[1:]+dr[:-1])/2*ds)];z=z0+np.r_[0,np.cumsum((dz[1:]+dz[:-1])/2*ds)]
        c=cup*(1.35-o*.75)
        X=v[None]*w[:,None];bow=(v[None]**2)*w[:,None]*c
        rf=ruffle*(.35+.65*o)*u[:,None]**2*(np.sin(v[None]*7+ph[0]+u[:,None]*5)+.6*np.sin(v[None]*13+ph[1]))*np.abs(v[None])**.6*W
        nr=-np.cos(phi)[:,None];nz=np.sin(phi)[:,None]
        R=r[:,None]+nr*(bow+rf);Z=z[:,None]+nz*(bow+rf)
        wrap=(1-o)*.8*(X)                                   # furl round the bud
        ca,sa=math.cos(ang),math.sin(ang)
        A=wrap*u[:,None]*1.2
        x,y=R*np.cos(A)-X*np.sin(A),R*np.sin(A)+X*np.cos(A)
        fr.append(np.stack([x*ca-y*sa,x*sa+y*ca,Z],-1))
    F=np.stack(fr);vv=np.abs(v)
    h=np.clip(hue+.12*np.cos(v*math.pi*5)[None]*(1-u[:,None]*.6)+.1*u[:,None],0,1)
    form.add(F.reshape(4,-1,3),grid_tris(n,m),(grow+.35*u[:,None]*np.ones(m)).ravel(),(.08+.25*(vv>.98)[None]*np.ones((n,1))).ravel(),h.ravel(),0)
    for j in np.linspace(0,m-1,veins).round().astype(int):
        ftube(form,F[:,:,j],np.linspace(.0045,.0014,n)*(1.4 if j in(0,m-1) else 1),3,(grow,grow+.35),.8,min(1,hue+.22),0)
    return F
def curve4(fn): return np.stack([fn(o) for o in OPEN])
def passion():
    f=Form(4)
    for i in range(5): petal(f,i*tau/5,1.02,.2,.1,.12,1.62,.28,.18,.62,.0,.03,i,shape=(.62,.6))
    for i in range(5): petal(f,(i+.5)*tau/5,1.0,.17,.1,.1,1.5,.3,.2,.72,.05,.04,9+i,shape=(.6,.6),z0=.015)
    for ring,(cnt,ln,z,ph) in enumerate(((84,.7,.05,1.36),(60,.42,.07,1.05),(44,.2,.1,.6))):
        for i in range(cnt):
            a=i/cnt*tau+ring*.03;w=rng.uniform(-1,1,3);l=ln*rng.uniform(.94,1.05)
            def fn(o):
                s=np.linspace(0,1,13);p=.05+(ph)*o;R=.12+l*np.sin(p)*s;Z=z+l*np.cos(p)*s+.05*np.sin(s*9+w[0])*s*o
                A=a+(.05*np.sin(s*11+w[1]*3)*s+.0)
                return np.stack([R*np.cos(A),R*np.sin(A),Z],-1)
            ftube(f,curve4(fn),np.linspace(.0095,.004,13),3,(.3,.7),.75,.95 if ring==1 else (.15 if i%2 else .3),0)
            ball(f,curve4(fn)[:,-1],.011,.7,1,.1,0,4)
    col=lambda o:np.stack([np.zeros(8),np.zeros(8),np.linspace(0,.46+.05*o,8)],-1);ftube(f,curve4(col),.034,8,(.2,.6),.5,.4)
    ball(f,curve4(lambda o:np.array([0,0,.5+.05*o])),(.075,.075,.1),.6,.5,.35,0,9)
    for i in range(5):
        a=i*tau/5+.3
        def st(o):
            s=np.linspace(0,1,9);R=.04+.3*s*(.35+.65*o);return np.stack([R*np.cos(a),R*np.sin(a),.42+.05*o+.1*np.sin(s*2.4)*(1-o*.6)],-1)
        S=curve4(st);ftube(f,S,.0135,5,(.6,.8),.6,.45)
        t=np.array([-math.sin(a),math.cos(a),0])*.085
        ftube(f,np.stack([np.linspace(e-t,e+t,7) for e in S[:,-1]]),np.array([.012,.026,.031,.032,.031,.026,.012]),7,.85,.7,.12)
    for i in range(3):
        a=i*tau/3
        def sg(o):
            s=np.linspace(0,1,11);R=.02+.25*s*(.3+.7*o);return np.stack([R*np.cos(a),R*np.sin(a),.58+.05*o+.16*np.sin(s*2.6)],-1)
        S=curve4(sg);ftube(f,S,np.linspace(.013,.009,11),5,(.7,1),.8,.85);ball(f,S[:,-1],(.036,.036,.026),1,.8,.8,0,7)
    return f
def peony():
    f=Form(4);G=math.pi*(3-math.sqrt(5))
    for i in range(46):
        k=i/45;petal(f,i*G,.34+.72*k,.13+.29*k,.02+.1*k,.05,.16+1.42*k**.85,.1+.35*k,.52-.25*k,.05+.5*(1-k),.45*(1-k),.05+.03*k,i,n=17,m=11,shape=(.78,.5),veins=3,z0=.1*(1-k))
    for i in range(36):
        a=i*G;r=.012*math.sqrt(i)*1.5
        def fn(o):
            s=np.linspace(0,1,7);R=r+.12*s*r/.1*o;return np.stack([R*np.cos(a),R*np.sin(a),.12+.24*s],-1)
        S=curve4(fn);ftube(f,S,.005,3,(.4,.8),.8,.3);ball(f,S[:,-1],(.012,.012,.022),.9,1,.12,0,5)
    return f
def lily():
    f=Form(4)
    for i in range(6): petal(f,i*tau/6,1.35,.2 if i%2 else .25,.05,.03,.52,1.65,.22,.86 if i%2 else .8,0,.05,30+i,n=34,m=13,shape=(.8,.62),z0=.01*(i%2),veins=5)
    for i in range(6):
        a=(i+.5)*tau/6
        def fn(o):
            s=np.linspace(0,1,14);p=(.08+.42*o)*s;R=.04+.95*np.sin(p)*s;return np.stack([R*np.cos(a),R*np.sin(a),.95*np.cos(p)*s],-1)
        S=curve4(fn);ftube(f,S,np.linspace(.011,.007,14),4,(.2,.8),.7,.5)
        t=np.array([-math.sin(a),math.cos(a),.1])*.075;ftube(f,np.stack([np.linspace(e-t,e+t,6) for e in S[:,-1]]),[.008,.02,.023,.023,.02,.008],6,.9,.9,.1)
    ftube(f,curve4(lambda o:np.stack([.04*np.sin(np.linspace(0,2.5,14))*o,np.zeros(14),np.linspace(0,1.2,14)],-1)),.016,6,(.2,1),.7,.7)
    for i in range(3): ball(f,curve4(lambda o:np.array([.03*math.cos(i*tau/3)+.024*o,.03*math.sin(i*tau/3),1.2])),.032,1,.8,.65,0,6)
    return f

def dna(n=44):
    f=Form();rise=.34*10/3.4/3;pitch=10.5;R=1.0;H=n*rise
    ang=lambda i:i/pitch*tau
    gap=2.25                                      # minor groove, as in B-DNA
    zc=lambda i:(i+.5)*rise-H/2
    for st,off in enumerate((0,gap)):
        i=np.linspace(-.5,n-.5,n*7);a=ang(i)+off
        for rr,rad,h in((R,.062,.1+.75*st),(R*1.11,.017,.45),(R*.9,.017,.55)):
            ftube(f,np.stack([rr*np.cos(a),rr*np.sin(a),(i+.5)*rise-H/2],-1),rad,7 if rad>.03 else 4,(0,1),.45 if rad>.03 else 1,h,.0)
        # flat sweeping ribbon outside the backbone
        w=np.linspace(-1,1,5);V=np.stack([np.stack([1.06*R*np.cos(a),1.06*R*np.sin(a),(i+.5)*rise-H/2+q*.15],-1) for q in w],1)
        f.add(V.reshape(-1,3),grid_tris(len(i),5),np.repeat(np.linspace(0,1,len(i)),5),.05,.1+.75*st,0)
        for k in range(n):
            a0=ang(k)+off;p=np.array([1.0*math.cos(a0),1.0*math.sin(a0),zc(k)]);ball(f,p,.1,k/n,.5,.2+.6*st,0,7)
            s=np.array([.83*math.cos(a0+.1),.83*math.sin(a0+.1),zc(k)+.05]);ftube(f,np.array([p,s]),.026,5,k/n,.7,.5,0)
            t=np.arange(6)/5*tau;e1=np.array([math.cos(a0),math.sin(a0),0]);e2=np.array([0,0,1.]);ftube(f,s+.075*(np.cos(t)[:,None]*e1+np.sin(t)[:,None]*e2),.014,4,k/n,.9,.5,0)
    kinds=rng.randint(0,4,n)
    for k in range(n):
        A=np.array([math.cos(ang(k)),math.sin(ang(k)),0]);B=np.array([math.cos(ang(k)+gap),math.sin(ang(k)+gap),0]);z=np.array([0,0,zc(k)])
        A,B=A*.78,B*.78;d=(B-A);ln=np.linalg.norm(d);d/=ln;p=np.cross(d,[0,0,1.])
        big=kinds[k]%2;mid=.6 if big else .4;hu=[(.02,.33),(.33,.02),(.6,.88),(.88,.6)][kinds[k]]
        part=.02+.96*k/(n-1)
        def ring(c,r,m,h,ph=0):
            t=np.arange(m+1)/m*tau+ph;ftube(f,c+z+r*(np.cos(t)[:,None]*d+np.sin(t)[:,None]*p),.02,4,k/n,.9,h,part)
            t=np.arange(m)/m*tau+ph;V=np.concatenate([[c+z],c+z+r*(np.cos(t)[:,None]*d+np.sin(t)[:,None]*p)]);f.add(V,[[0,1+q,1+(q+1)%m] for q in range(m)],k/n,.1,h,part)
        ctr=A+d*ln*mid
        ftube(f,np.array([A+z,ctr-d*.05+z]),.034,6,k/n,.6,hu[0],part);ftube(f,np.array([ctr+d*.05+z,B+z]),.034,6,k/n,.6,hu[1],part)
        for sgn,isbig,h in((-1,big,hu[0]),(1,1-big,hu[1])):
            c=ctr+d*sgn*.2;ring(c,.13,6,h)
            if isbig: ring(c+d*sgn*.2+p*.05,.1,5,h,.3)
        for o in(-.06,0,.06): ftube(f,np.array([ctr-d*.045+p*o+z,ctr+d*.045+p*o+z]),.008,3,k/n,1,.45,part)
    return f

def ring3(form,r,rad,part,hue,grow=(0,1),c=(0,0,0),k=5,n=None,z=0,mat=.9):
    n=n or int(40+r*60);a=np.linspace(0,tau,n);ftube(form,np.stack([c[0]+r*np.cos(a),c[1]+r*np.sin(a),np.full(n,c[2]+z)],-1),rad,k,grow,mat,hue,part)
def lotus_ring(form,r,n,l,w,part,hue,z=0,grow=.6):
    for i in range(n):
        a=i/n*tau;s=np.linspace(-1,1,17);x=r+l*(1-np.abs(s)**1.7);y=w*np.sign(s)*np.abs(s)**1.0*(1+.55*(1-s*s))
        for q,rad in((1,.007),(.62,.004)):
            X=r+(x-r)*q;Y=y*q;ftube(form,np.stack([X*np.cos(a)-Y*np.sin(a),X*np.sin(a)+Y*np.cos(a),np.full(17,z)],-1),rad,4,grow+.3*i/n,.9,hue,part)
        ball(form,(((r+l*1.09)*math.cos(a)),((r+l*1.09)*math.sin(a)),z),.011,grow+.3,1,hue,part,4)
def flower_of_life():
    f=Form();r=.27;cs=[(q+.5*s,s*math.sqrt(3)/2) for q in range(-3,4) for s in range(-3,4)]
    for x,y in cs:
        d=math.hypot(x,y)*r
        if d<2.05*r: ring3(f,r,.0062,.15,.15+.4*d/(2*r),(d*.5,d*.5+.4),(x*r,y*r,0),4,44)
        # outer ring of arcs clipped by the boundary
        elif d<3.05*r:
            a=np.linspace(0,tau,120);P=np.stack([x*r+r*np.cos(a),y*r+r*np.sin(a)],-1);ok=np.hypot(*P.T)<3*r+1e-6
            for run in np.split(np.arange(120),np.where(np.diff(ok.astype(int))!=0)[0]+1):
                if len(run)>3 and ok[run[0]]: ftube(f,np.c_[P[run],np.zeros(len(run))],.005,4,(.4,.7),.9,.6,.15)
    for q in(3*r,3*r+.03): ring3(f,q,.008,.3,.7)
    lotus_ring(f,.88,16,.17,.115,.45,.85);lotus_ring(f,1.1,32,.12,.075,.6,.2,.03)
    ring3(f,1.09,.006,.45,.5,z=.02);ring3(f,1.27,.009,.75,.75)
    for i in range(96):
        a=i/96*tau;l=.05 if i%8 else .1;ftube(f,np.array([[1.27*math.cos(a),1.27*math.sin(a),0],[(1.27+l)*math.cos(a),(1.27+l)*math.sin(a),0]]),.004,3,.9,1,.5,.75)
    return f
def metatron():
    f=Form();P=[(0,0)]+[(k*math.cos(i*tau/6+tau/12)*.42,k*math.sin(i*tau/6+tau/12)*.42) for k in(1,2) for i in range(6)]
    for i,p in enumerate(P):
        ring3(f,.21,.0065,.15,.2+.05*i,(i*.05,i*.05+.3),(p[0],p[1],0),4,44);ball(f,(p[0],p[1],0),.019,i*.06,1,.1,.15,6)
        for q in P[i+1:]: ftube(f,np.array([[*p,0],[*q,0]]),.0032,3,(.3,.8),.95,.55,.15)
    g=(1+5**.5)/2
    S={'tet':([(1,1,1),(1,-1,-1),(-1,1,-1),(-1,-1,1)],.5,.35),'tet2':([(-1,-1,-1),(-1,1,1),(1,-1,1),(1,1,-1)],.5,.35),
       'cube':([(a,b,c) for a in(-1,1) for b in(-1,1) for c in(-1,1)],.5,.35),
       'octa':([(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)],.31,.5),
       'icosa':([p for a in(-1,1) for b in(-g,g) for p in((0,a,b),(a,b,0),(b,0,a))],.98,.65),
       'dode':([(a,b,c) for a in(-1,1) for b in(-1,1) for c in(-1,1)]+[p for a in(-1/g,1/g) for b in(-g,g) for p in((0,a,b),(a,b,0),(b,0,a))],1.16,.85)}
    hues=dict(tet=.05,tet2=.6,cube=.35,octa=.8,icosa=.5,dode=.15)
    for k,(V,R,part) in S.items():
        V=np.array(V,float);V*=R/np.linalg.norm(V[0]);D=np.linalg.norm(V[:,None]-V[None],axis=-1);e=D[D>1e-6].min()
        for i in range(len(V)):
            ball(f,V[i],.022,.6,1,hues[k],part,6)
            for j in range(i+1,len(V)):
                if D[i,j]<e*1.01: ftube(f,np.linspace(V[i],V[j],3),.0085,5,(.5,1),.8,hues[k],part)
    ring3(f,1.2,.008,1,.7);ring3(f,1.24,.004,1,.4)
    return f

def scroll(form,p,ang,size,turn,depth,g0,rad,hue):
    """Rinceau: a stem that tightens into a volute, budding smaller scrolls and leaves."""
    n=70;s=np.linspace(0,1,n);k=turn*(1.3+1.2*s+15*s**5.2);th=ang+np.r_[0,np.cumsum((k[1:]+k[:-1])/2)]/(n-1)*1.55
    C=np.array(p)+np.c_[np.r_[0,np.cumsum(np.cos(th[1:]))],np.r_[0,np.cumsum(np.sin(th[1:]))]]*size/n
    r=rad*(1-.55*s)*(1+.35*np.exp(-((s-.35)/.16)**2));g1=g0+.24*size**.3*(.72**(3-depth) if depth<3 else 1)
    Z=.02*np.sin(s*5)
    ftube(form,np.c_[C,Z],r,6,(g0,min(1,g1)),.7,hue,.1*depth);ball(form,(*C[-1],Z[-1]),rad*1.9,min(1,g1),1,hue+.1,.1*depth,6)
    N=lambda i:np.array([-math.sin(th[i]),math.cos(th[i])])
    # acanthus leaves along the outer side
    for q in(.12,.24,.36,.48,.6):
        i=int(q*n);sd=-np.sign(turn);d0=th[i]+sd*.75;l=size*.2*(1-q*.6);u=np.linspace(0,1,12);a=d0-sd*u*1.5
        M=C[i]+np.c_[np.r_[0,np.cumsum(np.cos(a[1:]))],np.r_[0,np.cumsum(np.sin(a[1:]))]]*l/12
        nn=np.c_[-np.sin(a),np.cos(a)];w=l*.2*np.sin(np.pi*u**.75)*(1+.22*np.sin(u*20));v=np.linspace(-1,1,5)
        V=np.stack([np.c_[M+nn*(w*b)[:,None],.03*u+(b*b)*.25*w+.01] for b in v],1)
        g=g0+(g1-g0)*q;form.add(V.reshape(-1,3),grid_tris(12,5),np.clip(g+.08*np.repeat(u,5),0,1),.25,np.repeat(hue+.15*u,5),.1*depth)
        for b in(-1,0,1): ftube(form,V[:,2+2*b],rad*.24,3,(g,min(1,g+.08)),.95,hue+.25,.1*depth)
    if depth>0:
        for q,sc in((.3,.62),(.52,.46)):
            i=int(q*n);scroll(form,C[i],th[i]-np.sign(turn)*.5,size*sc,-turn*(1.02 if q<.4 else 1.1),depth-1,g0+(g1-g0)*q,rad*.72,hue+.13)
def filigree():
    f=Form()
    for m in(1,):
        h=Form();scroll(h,(.04,-.1),.42,2.7,1.0,2,0,.026,.1);scroll(h,(.02,0),1.25,1.7,-1.0,2,.05,.022,.35);scroll(h,(.1,-.22),-.12,2.1,1.15,1,.05,.02,.6)
        V,T,A=h.arrays()
        f.add(V[0],T,*A.T);W=V[0].copy();W[:,0]*=-1;f.add(W,T[:,::-1],*A.T)
    # crest: fan of lobes above a jewel
    for i in range(9):
        a=math.pi/2+(i-4)*.27;s=np.linspace(-1,1,19);l=.5-.028*abs(i-4)**1.4;x=.12+l*(1-np.abs(s)**2.2);y=.06*np.sign(s)*np.abs(s)*(1+1.2*(1-s*s))
        for q in(1,.6): X=.12+(x-.12)*q;ftube(f,np.stack([X*math.cos(a)-y*q*math.sin(a),X*math.sin(a)+y*q*math.cos(a),np.full(19,.03)],-1),.007*q,4,.1+.02*abs(i-4),.9,.8,0)
        ball(f,(.67*math.cos(a)*(l/.5),.67*math.sin(a)*(l/.5),.03),.018,.3,1,.1,0,6)
    ball(f,(0,0,.03),(.085,.11,.05),.05,.3,.55,0,12);ring3(f,.13,.011,0,.2,(0,.1))
    return f

def mandelbulb():
    def fn(P):
        z=P.copy();dr=np.ones(P.shape[:-1],np.float32);r=np.sqrt((z**2).sum(-1));act=np.ones(r.shape,bool);tr=np.full(r.shape,9.,np.float32)
        for _ in range(7):
            r=np.where(act,np.sqrt((z**2).sum(-1)),r);act=act&(r<2.2)
            th=np.arccos(np.clip(z[...,2]/np.maximum(r,1e-9),-1,1))*8;ph=np.arctan2(z[...,1],z[...,0])*8
            dr=np.where(act,r**7*8*dr+1,dr);zr=r**8
            q=np.stack([np.sin(th)*np.cos(ph),np.sin(th)*np.sin(ph),np.cos(th)],-1)*zr[...,None]+P
            z=np.where(act[...,None],q,z)
        return .5*np.log(np.maximum(r,1e-9))*r/dr
    v,t=mesh(lambda P:np.maximum(fn(P),-.05)-.0022,(-1.2,)*3,(1.2,)*3,.0115)
    return v,t
def nautilus():
    f=Form();b=.1759;n,m=230,22;th=np.linspace(0,tau*2.65,n);R=np.exp(b*th)/np.exp(b*th[-1]);c=np.linspace(0,tau,m)
    rib=1+.018*np.sin(th*26)
    W=.46
    V=np.stack([np.stack([(R*(.68+W*np.cos(p)*rib*.74))*np.cos(th),(R*(.68+W*np.cos(p)*rib*.74))*np.sin(th),R*W*.86*np.sin(p)*rib],-1) for p in c],1)
    g=np.linspace(0,1,n)
    stripe=.5+.5*np.sin(th[:,None]*9+2.2*np.sin(c[None]*1)+1.4*np.sin(th[:,None]*3.1))
    f.add(V.reshape(-1,3),grid_tris(n,m),np.repeat(g,m),.14,(.1+.75*stripe).ravel(),0)
    for j in(0,m//2): ftube(f,V[:,j],.012*R+.002,5,(0,1),.9,.2+.02*j,0)
    ftube(f,np.stack([R*.62*np.cos(th),R*.62*np.sin(th),0*th],-1),.018*R+.001,5,(0,1),1,.6,.5)
    for i,t in enumerate(np.linspace(1.2,th[-1]-1.3,30)):
        r=math.exp(b*t)/math.exp(b*th[-1]);u=np.linspace(-1,1,13);A=t-.34*(1-u*u);x=r*(.68+W*.74*u)
        P=np.stack([x*np.cos(A),x*np.sin(A),0*u],-1);gg=t/th[-1]
        ftube(f,P,.009*r+.002,4,gg,.95,.75,.5)
        for q in(.55,.85): f.add(np.stack([np.stack([x*np.cos(A),x*np.sin(A),np.full(13,k*r*W*.86)*np.sqrt(np.maximum(0,1-u*u))],-1) for k in(-q,0,q)],1).reshape(-1,3),grid_tris(13,3),gg,.1,.6,.5)
    e=V[-1];ftube(f,np.r_[e,e[:1]],.017,6,1,.9,.1,0)
    return f
def astrolabe():
    f=Form()
    def band(r0,r1,z,part,hue,n=120,mat=.1):
        a=np.linspace(0,tau,n);V=np.stack([np.stack([r*np.cos(a),r*np.sin(a),np.full(n,z)],-1) for r in np.linspace(r0,r1,3)],1);f.add(V.reshape(-1,3),grid_tris(n,3),np.repeat(np.linspace(0,1,n),3),mat,hue,part)
    def ticks(r,n,l,z,part,hue,big=5):
        for i in range(n):
            a=i/n*tau;q=l*(1.9 if i%big==0 else 1);ftube(f,np.array([[r*math.cos(a),r*math.sin(a),z],[(r-q)*math.cos(a),(r-q)*math.sin(a),z]]),.0035,3,i/n,1,hue,part)
    def gear(r,n,z,part,hue,c=(0,0),spokes=6,h=.05):
        a=np.linspace(0,tau,n*8+1);q=(a*n/tau)%1;rr=r+h*np.clip(np.minimum(np.minimum(q,1-q)*8-1,1),0,1);X,Y=c[0]+rr*np.cos(a),c[1]+rr*np.sin(a)
        ftube(f,np.stack([X,Y,np.full(len(a),z)],-1),.0075,4,(0,1),.8,hue,part);ftube(f,np.stack([X,Y,np.full(len(a),z-.05)],-1),.005,3,(0,1),.8,hue,part)
        ring3(f,r*.82,.006,part,hue,c=(*c,z));ring3(f,r*.2,.008,part,hue,c=(*c,z))
        for i in range(spokes):
            A=i/spokes*tau;s=np.linspace(.2,.82,9);B=A+.35*np.sin((s-.2)/.62*math.pi);ftube(f,np.stack([c[0]+r*s*np.cos(B),c[1]+r*s*np.sin(B),np.full(9,z)],-1),.0065,4,.5,.8,hue,part)
    band(1.02,1.16,0,.12,.12);ring3(f,1.16,.013,.12,.12);ring3(f,1.02,.009,.12,.15);ticks(1.15,120,.045,.012,.12,.2)
    gear(.9,72,.08,.3,.45);gear(.34,26,.13,.5,.75,(.42,.3));gear(.25,20,.13,.7,.6,(-.4,.38),5);gear(.42,32,.13,.85,.9,(-.18,-.4),7)
    # rete: eccentric ecliptic with flame pointers for stars
    ring3(f,.62,.012,.3,.05,c=(0,.24,.2));ring3(f,.52,.007,.3,.05,c=(0,.24,.2))
    for i in range(22):
        a=i/22*tau;b=np.array([.62*math.cos(a),.24+.62*math.sin(a),.2]);d=np.array([math.cos(a+.6),math.sin(a+.6),0]);e=np.array([math.cos(a-.4),math.sin(a-.4),0]);ftube(f,spline([b,b+d*.07,b+d*.09+e*.08],9),np.linspace(.01,.001,9),4,.6,.9,.1,.3)
    # armillary hoops in the round
    for ax,r,part,h in((0,1.3,.98,.55),(1,1.36,.98,.8),(2,1.42,.98,.3)):
        a=np.linspace(0,tau,120);P=np.stack([r*np.cos(a),0*a+0,r*np.sin(a)],-1);t=ax*1.05+.2;R=np.array([[math.cos(t),-math.sin(t),0],[math.sin(t),math.cos(t),0],[0,0,1]]);tl=.4;Q=np.array([[1,0,0],[0,math.cos(tl),-math.sin(tl)],[0,math.sin(tl),math.cos(tl)]])
        for q in(-.022,.022): ftube(f,(P+[0,q,0])@R.T@Q.T,.006,4,(0,1),.9,h,part)
        for i in range(0,120,3): ftube(f,(np.array([P[i]+[0,-.022,0],P[i]+[0,.022,0]]))@R.T@Q.T,.003,3,i/120,1,h,part)
    # alidade
    ftube(f,np.array([[-1,0,.24],[0,0,.25],[1,0,.24]]),[.002,.022,.002],6,.8,.7,.95,.6);ball(f,(0,0,.27),.05,.8,.6,.1,.6,9)
    return f
def eye():
    f=Form();n=34;m=52;th=np.linspace(0,math.pi*.62,n);a=np.linspace(0,tau,m)
    f.add(np.stack([.6*np.sin(th)[:,None]*np.cos(a),.6*np.sin(th)[:,None]*np.sin(a),np.repeat(.6*np.cos(th)[:,None],m,1)*.98-.05],-1).reshape(-1,3),grid_tris(n,m),.1,.02,.5,.5)
    for i in range(210):
        A=i/210*tau;w=rng.uniform(-1,1,4);s=np.linspace(0,1,10);r=.115+.03*rng.rand()+(.2+.018*w[0])*s;B=A+.05*w[1]*np.sin(s*7+w[2]*3)
        ftube(f,np.stack([r*np.cos(B),r*np.sin(B),.5-.07*s+.012*np.sin(s*9+w[3]*3)],-1),np.linspace(.0026,.0042,10),3,(.2,.6),.9,(.12+.4*s.repeat(3)+.06*w[0]).clip(0,1),.5)
    ring3(f,.115,.009,.5,.05,z=.5);ring3(f,.335,.012,.5,.7,z=.43);ring3(f,.35,.005,.5,.9,z=.42)
    x=np.linspace(-1,1,60)
    for s,h in((1,.48),(-1,.36)):
        sh=(1-np.abs(x)**2.25)**.92;y0=s*h*sh+.1*x*(1 if s>0 else .4)*0+.05*x;Z=np.sqrt(np.maximum(.02,.74-x*x*.62-y0**2))-.28
        E=np.stack([x*.98,y0,Z],-1);layers=[E+np.array([0,s*q*1.0,0])*sh[:,None]+np.array([0,0,-.9*q*q+.12*math.sin(q*16)*q]) for q in np.linspace(0,.34,9)]
        f.add(np.stack(layers,1).reshape(-1,3),grid_tris(60,9),np.repeat(np.abs(x),9),.05,np.tile(np.linspace(.3,.9,9),60),1. if s>0 else .8)
        ftube(f,E,.011,5,(.0,.5),.8,.15,1. if s>0 else .8);ftube(f,layers[4],.006,4,(0,.5),.8,.7,1. if s>0 else .8)
        for i in range(3,57,1 if s>0 else 2):
            u=x[i]+rng.uniform(-.01,.01);l=(.24 if s>0 else .11)*(1-.35*u*u)*rng.uniform(.8,1.1);b=np.array([np.interp(u,x,E[:,k]) for k in range(3)]);d=np.array([u*.75,s*.42,.75]);ftube(f,np.array([b+d*l*t+np.array([0,s*.95*l*t*t,-.3*l*t*t]) for t in np.linspace(0,1,8)]),np.linspace(.0062,.0009,8),3,(.5,.8),.8,.45,1. if s>0 else .8)
    for i in range(48):
        a=i/48*tau;r0=1.16;l=(.55 if i%4==0 else .32 if i%2==0 else .18);w=.022 if i%2==0 else .012;s=np.linspace(0,1,12);wv=.02*np.sin(s*12)*(i%4==0)
        r=r0+l*s;ftube(f,np.stack([r*np.cos(a)-wv*np.sin(a),(r*np.sin(a)+wv*np.cos(a))*.86,0*s-.1],-1),np.linspace(w,.001,12)*.6,4,(.6,1),.8,.12 if i%2 else .85,.1)
    for r in(1.08,1.13): a=np.linspace(0,tau,120);ftube(f,np.stack([r*np.cos(a),r*.86*np.sin(a),0*a-.1],-1),.006,4,(.3,.8),.9,.6,.1)
    return f
def skull():
    def sk(P):
        p=P.copy();x=np.abs(p[...,0]);q=np.stack([x,p[...,1],p[...,2]],-1)       # front = -y
        d=ell(q,(0,.12,.3),(.62,.8,.6));d=smin(d,ell(q,(0,-.2,.22),(.5,.46,.46)),.15)
        d=smin(d,cap(q,(.08,-.68,.1),(.42,-.52,.12),.075,.07),.1)                  # brow
        d=smin(d,ell(q,(0,-.42,-.33),(.31,.3,.28)),.12)                              # maxilla
        d=smin(d,cap(q,(.3,-.56,-.2),(.52,-.3,-.15),.085,.05),.07);d=smin(d,cap(q,(.52,-.3,-.15),(.59,.08,-.1),.045,.05),.04) # zygomatic arch
        d=smax(d,-ell(q,(.66,-.2,.02),(.14,.3,.2)),.08)                              # temple hollow
        d=smax(d,-ell(q,(.225,-.68,-.045),(.165,.3,.145)),.045)                      # orbit
        nose=ell(q,(.055,-.75,-.265),(.062,.2,.125));d=smax(d,-nose,.025);d=smin(d,cap(q,(0,-.7,-.03),(0,-.83,-.14),.05,.03),.05)
        d=smax(d,-ell(q,(.24,-.62,-.4),(.09,.1,.09)),.06)
        jaw=cap(q,(.0,-.6,-.93),(.2,-.56,-.92),.085,.085);jaw=smin(jaw,cap(q,(.2,-.56,-.92),(.47,-.02,-.66),.08,.075),.07);jaw=smin(jaw,cap(q,(.47,-.02,-.66),(.52,.1,-.2),.075,.05),.06)
        jaw=smin(jaw,ell(q,(0,-.66,-.95),(.12,.07,.09)),.06)
        d=np.minimum(d,jaw)
        for i in range(8):
            a=.1+i*.215;c=np.array([.27*math.sin(a),-.3-.42*math.cos(a),0]);w=.036 if i<3 else .043
            d=smin(d,cap(q,(*c[:2],-.5),(c[0],c[1]-.008,-.655),w,w*.8),.012)
            d=smin(d,cap(q,(c[0]*.95,c[1]+.015,-.72),(c[0]*.95,c[1]+.03,-.86),w*.78,w),.012)
        return d
    return mesh(sk,(-.75,-1,-1.12),(.75,1.0,1.0),.0245)
FORMS=dict(moth=moth,mothlet=lambda:moth(False),passion=passion,peony=peony,lily=lily,dna=dna,life=flower_of_life,metatron=metatron,filigree=filigree,nautilus=nautilus,astrolabe=astrolabe,eye=eye)
if __name__=='__main__':
    import pickle,time;out={}
    for k,fn in FORMS.items():
        t=time.time();V,T,A=fn().arrays();out[k]=(V,T,A);print(k,V.shape,len(T),V.min((0,1)).round(2),V.max((0,1)).round(2),round(time.time()-t,1),flush=True)
    for k,fn in(('bulb',mandelbulb),('skull',skull)):
        v,t=fn();out[k]=(v[None],t,None);print(k,v.shape,len(t),flush=True)
    pickle.dump(out,open('/home/claude/seance/out/forms.pkl','wb'))
