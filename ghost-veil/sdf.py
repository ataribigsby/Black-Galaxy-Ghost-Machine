import numpy as np
from skimage import measure
def L(p): return np.sqrt((p**2).sum(-1))
def ell(p,c,r):
    q=(p-np.array(c))/np.array(r); k=L(q); g=L(q/np.array(r))+1e-9
    return k*(k-1)/g
def sph(p,c,r): return L(p-np.array(c))-r
def cap(p,a,b,ra,rb=None):
    a=np.array(a,float);b=np.array(b,float); rb=ra if rb is None else rb
    ab=b-a;t=np.clip(((p-a)@ab)/(ab@ab),0,1)
    return L(p-a-t[...,None]*ab)-(ra+(rb-ra)*t)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def mesh(f,lo,hi,step):
    ax=[np.arange(l,h+step,step) for l,h in zip(lo,hi)]
    P=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(np.float32)
    v,t,_,_=measure.marching_cubes(f(P),0,spacing=(step,)*3)
    return v+np.array(lo),t
