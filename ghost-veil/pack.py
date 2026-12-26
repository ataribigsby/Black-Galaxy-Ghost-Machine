import numpy as np,pickle,json,gzip,base64,sys,os
sys.path.insert(0,'/home/claude/seance')
def decimate(v,t,ratio):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True);m=bpy.data.meshes.new('m');m.from_pydata(v.tolist(),[],t.tolist());o=bpy.data.objects.new('o',m);bpy.context.scene.collection.objects.link(o)
    d=o.modifiers.new('d','DECIMATE');d.ratio=ratio;e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
    a=np.empty(len(e.vertices)*3);e.vertices.foreach_get('co',a);b=np.empty(len(e.loop_triangles)*3,np.int32);e.loop_triangles.foreach_get('vertices',b);return a.reshape(-1,3),b.reshape(-1,3)
def cav(v,t):
    # crevice shading: how far each point sits below its smoothed neighbourhood
    import scipy.sparse as sp
    n=len(v);i=np.r_[t[:,0],t[:,1],t[:,2]];j=np.r_[t[:,1],t[:,2],t[:,0]];W=sp.coo_matrix((np.ones(len(i)),(i,j)),(n,n)).tocsr();W=W+W.T;W=sp.diags(1/np.maximum(1,np.asarray(W.sum(1)).ravel()))@W
    s=v.copy()
    for _ in range(14): s=W@s
    d=((v-s)*v).sum(1)/np.linalg.norm(v,axis=1);return np.clip(.5+d*22,0,1)
F=pickle.load(open('out/forms.pkl','rb'))
for k,ratio in(('bulb',min(.29,118000/len(F['bulb'][1]))),('skull',.75)):
    c=f'out/{k}_d.npz'
    if not os.path.exists(c):
        v,t=decimate(F[k][0][0],F[k][1],ratio);np.savez(c,v=v,t=t)
    z=np.load(c);v,t=z['v'],z['t'];r=np.linalg.norm(v,axis=1)
    if k=='bulb': A=np.stack([(r-r.min())/(r.max()-r.min()),r*0+.3,cav(v,t),r*0],-1)
    else: A=np.stack([(v[:,2].max()-v[:,2])/np.ptp(v[:,2]),r*0+.3,.5+.3*np.sin(v[:,2]*9),(v[:,2]<-.69)*1.],-1)
    F[k]=(v[None],t,A);print(k,len(v),len(t))
for k in('mourner','reacher'):
    if not os.path.exists(f'out/{k}.npz'): print('missing',k);continue
    z=np.load(f'out/{k}.npz');V=z['frames'].astype(float);N=int(z['N']);R=float(z['R']);n=N*N
    i=np.arange(n).reshape(N,N);a,b,c,d=i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]
    t=np.concatenate([np.stack([a,b,c],-1).reshape(-1,3),np.stack([a,c,d],-1).reshape(-1,3)])
    # rest-space radius tells the shader how close each thread is to the hem
    g=np.linspace(-1,1,N);w=np.sign(g)*(.55*abs(g)+.45*g*g);X,Y=np.meshgrid(w,w,indexing='ij');x=X*np.sqrt(1-Y*Y/2);y=Y*np.sqrt(1-X*X/2);r=np.hypot(x,y)
    A=np.stack([r,0*r,.5+.5*np.arctan2(y,x)/np.pi,0*r],-1).reshape(-1,4).clip(0,1);F[k]=(V,t,A);print(k,V.shape)
blob=b'';meta=[]
for k,(V,t,A) in F.items():
    V=V[...,[0,2,1]]*[1,1,-1] if k not in('moth','mothlet','eye','life','metatron','astrolabe','filigree','nautilus') else V    # Blender z-up -> screen y-up
    lo,hi=V.min((0,1)),V.max((0,1));c=(lo+hi)/2;s=float((hi-lo).max()/2)
    Q=np.round((V-c)/s*(4095 if V.shape[0]>4 else 16383)).astype(np.int32)
    D=Q.copy();D[1:]-=Q[:-1];D0=D[0].copy();D0[1:]-=Q[0][:-1];D[0]=D0
    if V.shape[0]>1:
        E=D[1:].copy();E[:,1:]-=D[1:][:,:-1];D[1:]=E
    p=D.astype(np.int16).transpose(0,2,1).tobytes();p=np.frombuffer(p,np.uint8).reshape(-1,2).T.tobytes()
    ix=np.asarray(t,np.int64).ravel();ix=np.diff(ix,prepend=0).astype(np.int32);n=V.shape[1];assert n<65536
    ib=ix.astype(np.int16).tobytes();ib=np.frombuffer(ib,np.uint8).reshape(-1,2).T.tobytes()     # wraps mod 65536
    ab=np.round(A*255).astype(np.uint8);ab=np.diff(ab.astype(np.int16),axis=0,prepend=0).astype(np.uint8).T.tobytes()
    meta.append(dict(k=k,f=V.shape[0],n=n,t=len(ix),c=[round(float(q),5) for q in c],s=round(s/(4095 if V.shape[0]>4 else 16383),9)));blob+=p+ib+ab
h=json.dumps(meta).encode();h+=b' '*(-len(h)%4);raw=len(h).to_bytes(4,'little')+h+blob;z=gzip.compress(raw,9)
open('../media/ghost-forms.js','w').write("/* The hologram models, compressed. Made by ghost-veil/pack.py */\nwindow.GHOST_FORMS='"+base64.b64encode(z).decode()+"';\n");print('raw',len(raw)/1e6,'gz',len(z)/1e6,'b64',len(z)*4/3/1e6)
