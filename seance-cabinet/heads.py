# Sculpts the mourners from smooth shapes and saves them as meshes.
import numpy as np
from skimage.measure import marching_cubes
def grid(lo,hi,h):
    ax=[np.arange(a,b,h,dtype=np.float32) for a,b in zip(lo,hi)];return np.meshgrid(*ax,indexing='ij')
def ell(P,c,r):
    x,y,z=[(p-a)/b for p,a,b in zip(P,c,r)];k0=np.sqrt(x*x+y*y+z*z)+1e-6;k1=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2)+1e-6;return k0*(k0-1)/k1
def cone(P,a,b,ra,rb):
    a,b=np.array(a),np.array(b);ba=b-a;pa=[p-q for p,q in zip(P,a)];t=np.clip(sum(u*v for u,v in zip(pa,ba))/ba.dot(ba),0,1)
    return np.sqrt(sum((u-v*t)**2 for u,v in zip(pa,ba)))-(ra+(rb-ra)*t)
def U(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def S(a,b,k):return -U(-a,b,k)
def mesh(d,lo,h,name,shade=None):
    v,f,n,_=marching_cubes(d,0,spacing=(h,)*3);v+=np.array(lo);np.savez(name,v=v.astype('f4'),f=f[:,::-1],c=(shade(v) if shade else np.ones(len(v))).astype('f4'));print(name,len(v))
def head(name,op,a,b,seed,thin=1.):
    r=np.random.default_rng(seed);j=lambda s:float(r.uniform(-s,s))
    lo,hi,h=(-.5,-.62,-1.02),(.5,.66,.62),.0085;P=grid(lo,hi,h);x,y,z=P;ax=np.abs(x);M=(ax,y,z)
    dr=op*.09
    d=ell(P,(0,-.07,.13),(.355,.43,.39))
    d=U(d,ell(P,(0,.08,-.12-dr*.5),(.258*thin,.325,.40+dr*.5)),.14)
    d=U(d,ell(P,(0,.275,-.455-dr),(.075,.085,.065)),.12)                      # chin
    d=U(d,ell(M,(.175*thin,.255,-.045),(.075,.085,.055)),.13)                # cheekbones
    d=S(d,ell(M,(.235,.33,-.23-dr*.4),(.05,.10,.12)),.15)                    # hollow cheeks
    d=U(d,cone(M,(.075,.365,.125),(.20,.315,.110),.026,.020),.06)             # brow
    d=S(d,ell(M,(.137,.44,.045),(.092,.125,.068)),.05)                         # sockets
    lid=ell(M,(.132,.282,.030),(.080,.084,.066));crease=np.abs(z-(.008-.35*(ax-.135)**2*8))
    lid=lid+.013*np.exp(-(crease/.009)**2);d=U(d,lid,.022)                     # closed eyelids
    d=U(d,cone(P,(0,.362,.10),(0,.462+j(.012),-.100),.022,.036),.045)
    d=U(d,ell(M,(.036,.405,-.114),(.024,.038,.023)),.026)                       # nostril wings
    d=S(d,ell(M,(.022,.428,-.142),(.014,.03,.012)),.012)
    mz=-.262-dr*.45
    q=np.sqrt((x/a)**2+((z-mz)/b)**2)+1e-6;edge=(q-1)*np.sqrt(x*x+(z-mz)**2)/q
    d=U(d,ell(P,(0,.335,mz),(.135,.075,.085+b*.7)),.07)                        # muzzle
    yl=.397-.55*x*x-.10*np.abs(z-mz)
    lips=np.sqrt(edge**2+((y-yl)*.8)**2)-(.017+.007*np.exp(-(x/.045)**2))
    d=U(d,lips,.022)
    d=S(d,np.maximum(edge+.006,-(y-.12)),.012)                                # the open mouth
    d=S(d,cone(P,(0,.425,-.165),(0,.425,-.205),.008,.010),.02)                  # philtrum
    d=U(d,cone(P,(0,-.06,-.35),(0,-.10,-1.05),.145,.15),.10)
    d=U(d,cone(M,(.13,-.06,-.48),(.035,.05,-.98),.026,.024),.05)              # neck cords
    def shade(v):
        X,Y,Z=np.abs(v[:,0]),v[:,1],v[:,2];q=np.sqrt((v[:,0]/a)**2+((Z-mz)/b)**2);front=1/(1+np.exp(-(Y-.1)*30))
        c=np.ones(len(v))
        c*=1-.985*np.clip((1.06-q)/.16,0,1)*np.clip((.405-Y)/.03,0,1)*front             # inside the mouth: black
        c*=1-.55*np.clip((1.34-q)/.2,0,1)*front                                            # stained lips
        e=((X-.135)/.105)**2+((Z-.030)/.082)**2;c*=1-.90*np.exp(-e**1.3*1.0)*front        # shadowed eyes
        c*=1-.35*np.exp(-((X-.225)/.07)**2-((Z+.23)/.13)**2)*front                          # hollows under the cheekbones
        k=(X/.295)**2+((Z+.12)/.42)**2;c*=1-.72*np.clip((k-.70)/.32,0,1)**1.4*np.clip((Z+.05)/.12,0,1)*front   # hair shading the forehead
        return c
    mesh(d,lo,h,name,shade)
def hair(name):
    lo,hi,h=(-.56,-.80,-.62),(.56,.55,.72),.011;P=grid(lo,hi,h);x,y,z=P;ax=np.abs(x);M=(ax,y,z)
    g=ell(P,(0,-.09,.13),(.405,.455,.435));g=S(g,ell(P,(0,.47,-.12),(.295,.45,.42)),.05)
    g=U(g,ell(M,(.335,.02,-.12),(.075,.17,.20)),.07);g=U(g,ell(P,(0,-.52,-.12),(.2,.17,.2)),.05)
    g=S(g,np.maximum(ax-.006,-(z-.3)),.03);ang=np.arctan2(z-.1,ax+.02)
    g+=(.0035*np.sin(ang*40+3*np.sin(y*4))+.0015*np.sin(ang*85+y*5))*np.clip((.26-y)/.22,0,1)
    mesh(g,lo,h,name)
POSES=dict(rest=(.05,.070,.007),ooh=(.32,.036,.038),half=(.45,.060,.042),aah=(.95,.064,.090),eee=(.28,.098,.023))
if __name__=='__main__':
    hair('hair')
    for i,t in enumerate((1.,.95,1.03,.97,1.02,.98)):
        for p,(op,a,b) in POSES.items():head(f'm{i}_{p}',op,a*(1+.04*(i%3-1)),b*(1-.05*(i%2)),i+3,t)
