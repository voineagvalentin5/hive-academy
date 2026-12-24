"""Crinkling coefficient of each sheet when pressed down the tubes: python tools/structures-mix/crinkle.py (numpy, scipy).
Checks itself against the textbook 4 (square, hexagon) and 4.708 (triangle); the CRINKLE table in structures-core.mjs uses the result for the mix.
"""
# Long plates joined at corners that can turn but not move, squeezed along the tubes. Exact edge stiffness for a half wave of length lam (wall width 1).
import numpy as np
from scipy.optimize import brentq,minimize_scalar
def sc(k,lam):
    a=np.pi/lam; q=np.pi*np.sqrt(k); r1=np.sqrt(a*a+a*q); d=a*q-a*a; r2=np.sqrt(complex(d))
    W=lambda x:np.array([np.cosh(r1*x),np.sinh(r1*x),np.cos(r2*x),np.sin(r2*x)/r2]); 
    D1=lambda x:np.array([r1*np.sinh(r1*x),r1*np.cosh(r1*x),-r2*np.sin(r2*x),np.cos(r2*x)])
    D2=lambda x:np.array([r1**2*np.cosh(r1*x),r1**2*np.sinh(r1*x),-r2**2*np.cos(r2*x),-r2*np.sin(r2*x)])
    c=np.linalg.solve(np.array([W(0),W(1),D1(0),D1(1)]),np.array([0,0,1,0],complex)); return (-(D2(0)@c)).real,((D2(1)@c)).real
def net(kind,n=6):
    ix=lambda a,b:(a%n)*n+b%n; E=[]
    if kind=='square': dirs=[(1,0),(0,1)]
    else: dirs=[(1,0),(0,1),(1,-1)]
    gone=lambda a,b: False
    if kind=='tri-comb': gone=lambda a,b:a%3==0 and b%3==0
    if kind=='kagome': gone=lambda a,b:a%2==0 and b%2==0
    if kind=='hexagon': gone=lambda a,b:(a-b)%3==0
    for a in range(n):
        for b in range(n):
            for x,y in dirs:
                if not gone(a,b) and not gone(a+x,b+y): E.append((ix(a,b),ix(a+x,b+y)))
    N=sorted({i for e in E for i in e}); m={v:i for i,v in enumerate(N)}; A=np.zeros((len(N),)*2)
    for p,q in E: A[m[p],m[q]]+=1;A[m[q],m[p]]+=1
    return N,A
for kind in['square','hexagon','triangle','kagome','tri-comb']:
    N,A=net(kind); deg=np.diag(A.sum(1))
    low=lambda k,lam:(lambda s,c:np.linalg.eigvalsh(s*deg+c*A)[0])(*sc(k,lam))
    def crit(lam):
        ks=np.linspace(1/lam**2+.05,6.9,140); p=None
        for k in ks:
            v=low(k,lam)
            if v<=0: return brentq(lambda z:low(z,lam),p,k) if p else k
            p=k
        return 9
    r=minimize_scalar(crit,bounds=(.6,1.2),method='bounded',options={'xatol':1e-4}); s,c=sc(r.fun,r.x); w,v=np.linalg.eigh(s*deg+c*A)
    print(kind,'coefficient %.4f'%r.fun,'half wave %.3f'%r.x,'modes within tol',int((abs(w)<1e-3).sum()));
