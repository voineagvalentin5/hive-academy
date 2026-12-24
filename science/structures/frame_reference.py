"""Independent check of structures-core.mjs: a second frame solver, written separately with SciPy.
It uses sparse LU and ARPACK, 8 elements per wall instead of 2, and signed buckling factors.

  pip install numpy scipy && python science/structures/frame_reference.py

Prints the page solver next to the fine one. The rho = 0.10 rows are the REFERENCE table in structures-core.test.mjs.
"""
import json, subprocess, numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sla
from pathlib import Path

CORE = (Path(__file__).resolve().parent / 'structures-core.mjs').as_uri()
JS = """
import { SHAPES, fill, lattice, testBlock } from '%s';
const out = [];
for (const k of Object.keys(SHAPES)) for (const rho of [0.05, 0.1, 0.2]) for (const load of ['press', 'slide']) {
  const b = lattice(k), t = fill(b, rho), r = testBlock(b, t, load);
  out.push({ k, rho, load, t, nodes: b.nodes, walls: b.walls, W: b.width, H: b.height, modulus: r.modulus, maxStress: r.maxStress, buckle: r.buckle });
}
console.log(JSON.stringify(out));""" % CORE
cases = json.loads(subprocess.run(['node', '--input-type=module', '-e', JS], capture_output=True, text=True, check=True).stdout)


def solve(c, n):
    P=[tuple(p) for p in c['nodes']]; bars=[]
    for a,b in c['walls']:
        prev=a; A=np.array(c['nodes'][a]); B=np.array(c['nodes'][b])
        for i in range(1,n):
            P.append(tuple(A+(B-A)*i/n)); bars.append((prev,len(P)-1)); prev=len(P)-1
        bars.append((prev,b))
    X=np.array(P); t=c['t']; I=t**3/12; N=len(X)
    r,q,v,g=[],[],[],[]; els=[]
    for a,b in bars:
        d=X[b]-X[a]; L=np.hypot(*d); cs,s=d/L
        T=np.zeros((6,6)); T[:2,:2]=T[3:5,3:5]=[[cs,s],[-s,cs]]; T[2,2]=T[5,5]=1
        k=np.zeros((6,6)); k[np.ix_([0,3],[0,3])]=t/L*np.array([[1,-1],[-1,1]])
        k[np.ix_([1,2,4,5],[1,2,4,5])]=I/L**3*np.array([[12,6*L,-12,6*L],[6*L,4*L*L,-6*L,2*L*L],[-12,-6*L,12,-6*L],[6*L,2*L*L,-6*L,4*L*L]])
        G=np.zeros((6,6)); G[np.ix_([1,2,4,5],[1,2,4,5])]=1/(30*L)*np.array([[36,3*L,-36,3*L],[3*L,4*L*L,-3*L,-L*L],[-36,-3*L,36,-3*L],[3*L,-L*L,-3*L,4*L*L]])
        dof=[3*a,3*a+1,3*a+2,3*b,3*b+1,3*b+2]; els.append((dof,k@T,T.T@G@T)); K=T.T@k@T
        for i in range(6):
            for j in range(6): r.append(dof[i]); q.append(dof[j]); v.append(K[i,j])
    K=sp.csc_matrix((v,(r,q)),shape=(3*N,3*N)); H=c['H']; fix={}
    for i,(x,y) in enumerate(X):
        if y<1e-6: fix[3*i+1]=0.
        if y>H-1e-6: fix[3*i+1]=-1. if c['load']=='press' else 0.
        if c['load']=='slide' and (y<1e-6 or y>H-1e-6): fix[3*i]=0. if y<1e-6 else 1.; fix[3*i+2]=0.
    if c['load']=='press': fix[3*min((i for i in range(N) if X[i][1]<1e-6), key=lambda i:X[i][0])]=0.
    fd=np.array(sorted(fix)); fr=np.setdiff1d(np.arange(3*N),fd); u=np.zeros(3*N); u[fd]=[fix[i] for i in fd]
    Kff=K[fr][:,fr].tocsc(); lu=sla.splu(Kff); u[fr]=lu.solve(-K[fr][:,fd]@u[fd]); R=K@u
    top=[i for i in range(N) if X[i][1]>H-1e-6]; F=-sum(R[3*i+1] for i in top) if c['load']=='press' else sum(R[3*i] for i in top)
    stress=0; r,q,v=[],[],[]
    for dof,kT,G in els:
        f=kT@u[dof]; stress=max(stress,abs(f[3])/t+6*max(abs(f[2]),abs(f[5]))/t**2)
        for i in range(6):
            for j in range(6): r.append(dof[i]); q.append(dof[j]); v.append(f[3]*G[i,j])
    Kg=sp.csc_matrix((v,(r,q)),shape=(3*N,3*N))[fr][:,fr]
    n_=len(fr); op=sla.LinearOperator((n_,n_),matvec=lambda x:lu.solve(-(Kg@x)))   # (K + lam Kg) x = 0  ->  1/lam = eig(-K^-1 Kg)
    w=sla.eigs(op,k=6,which='LM',return_eigenvectors=False,tol=1e-7).real; pos=1/max(w); neg=1/min(w) if min(w)<0 else -np.inf
    return F/c['W']*H, stress, pos, neg
worst = np.zeros(3)
for c in cases:
    m, s, p, _ = solve(c, 8)
    err = abs(np.array([c['modulus'] / m, c['maxStress'] / s, c['buckle'] / p]) - 1); worst = np.maximum(worst, err)
    print(f"{c['k']:9s} rho {c['rho']:.2f} {c['load']:5s}  page {c['modulus']:.6g} {c['maxStress']:.5g} {c['buckle']:.5g}   fine {m:.6g} {s:.5g} {p:.5g}")
print('largest difference: stiffness %.3f%%, stress %.2f%%, buckling %.2f%%' % tuple(100 * worst))
