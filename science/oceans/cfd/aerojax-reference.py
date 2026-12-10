"""Headless reference using unmodified AeroJAX D2Q9/BGK/streaming primitives.
Local boundary adapter matches Hive's documented link bounce-back and open ends.
No import of GUI or modification of upstream code.
"""
import argparse, importlib.util, json, pathlib, subprocess
import numpy as np
import jax
jax.config.update("jax_enable_x64",True)
import jax.numpy as j
PIN="9e4fa16d5faa7b711ed546be19afad5806562430"
def load(root,name):
    spec=importlib.util.spec_from_file_location("upstream_"+name,root/"lbm"/(name+".py"))
    import sys
    mod=importlib.util.module_from_spec(spec);sys.modules[spec.name]=mod;spec.loader.exec_module(mod);return mod
def run(root,nx,ny,re,shape,steps,periodic=False,initial="flow"):
    lattice=load(root,"lattice").D2Q9Lattice();c=load(root,"collision");s=load(root,"streaming");o=load(root,"operators")
    cx,cy,w,cs=lattice.get_cx(),lattice.get_cy(),lattice.w,lattice.cs_squared
    cxn,cyn,opp=np.array(cx),np.array(cy),np.array(lattice.opposite)
    D=ny*.30;inlet=.04;nu=inlet*D/re;omega=1/(.5+3*nu)
    X,Y=j.meshgrid(j.arange(nx),j.arange(ny),indexing="ij")
    mask=((X-nx*.26)/(D/2))**2+((Y-ny*.49)/(D/2))**2<=1 if shape=="island" else j.zeros((nx,ny),dtype=bool)
    u=j.broadcast_to(inlet*j.sin(2*j.pi*Y/ny) if initial=="shear" else j.full((nx,ny),inlet),(nx,ny))
    v=j.zeros_like(u) if initial=="shear" else inlet*.012*j.sin(2*j.pi*X/nx)*j.sin(2*j.pi*Y/ny)
    f=c.equilibrium(j.ones_like(u),u,v,cx,cy,w,cs)*~mask[None,:,:]
    # From each fluid node, reflect populations whose destination is solid.
    # The upstream stream operator supplies the periodic bulk transport.
    blockers=j.stack([j.roll(mask,(-int(a),-int(b)),axis=(0,1)) for a,b in zip(cxn,cyn)])
    inlet_eq=c.equilibrium(j.ones((1,ny)),j.full((1,ny),inlet),j.zeros((1,ny)),cx,cy,w,cs)[:,0,:]
    @jax.jit
    def step(f):
        rho=j.sum(f,axis=0);safe=j.where(mask,1.,rho)
        u=j.sum(f*cx[:,None,None],axis=0)/safe
        v=j.sum(f*cy[:,None,None],axis=0)/safe
        post=c.bgk_collision(f,c.equilibrium(safe,u,v,cx,cy,w,cs),omega)*~mask[None,:,:]
        reflected=j.where(blockers,post,0.)
        streamed=s.stream(j.where(blockers,0.,post),cx,cy)
        result=(streamed+reflected[opp])*~mask[None,:,:]
        if not periodic:
            # Remove the periodic x-wrap by replacing both boundary columns.
            result=result.at[:,0,:].set(inlet_eq)
            result=result.at[:,-1,:].set(result[:,-2,:])
        return result
    @jax.jit
    def batch(f,n):
        return jax.lax.fori_loop(0,n,lambda _,state:step(state),f)
    f=batch(f,steps)
    rho=j.sum(f,axis=0);safe=j.where(mask,1.,rho)
    u=j.sum(f*cx[:,None,None],axis=0)/safe;v=j.sum(f*cy[:,None,None],axis=0)/safe
    # Also exercise unmodified upstream macroscopic operator on wet nodes.
    _,au,av=o.macroscopic_variables(f,cx,cy)
    assert float(j.max(j.where(mask,0.,j.abs(au-u)+j.abs(av-v))))<1e-12
    return {k:np.asarray(a).T.ravel().tolist() for k,a in [("u",u),("v",v),("rho",rho)]}
def main():
    p=argparse.ArgumentParser();p.add_argument("--upstream",type=pathlib.Path,required=True);p.add_argument("--output",type=pathlib.Path,required=True);a=p.parse_args()
    sha=subprocess.check_output(["git","-C",str(a.upstream),"rev-parse","HEAD"],text=True).strip()
    if sha!=PIN: raise ValueError("AeroJAX commit mismatch")
    cases=[]
    for nx,ny,re,shape,steps,periodic,initial in [(96,48,40,"none",200,True,"shear"),(120,60,80,"island",500,False,"flow")]:
        fields=run(a.upstream,nx,ny,re,shape,steps,periodic,initial)
        if not all(np.all(np.isfinite(v)) for v in fields.values()): raise ValueError("Nonfinite reference")
        cases.append({"nx":nx,"ny":ny,"re":re,"shape":shape,"steps":steps,"periodic":periodic,"initial":initial,**fields})
    a.output.write_text(json.dumps({"upstream":PIN,"cases":cases},separators=(",",":")))
if __name__=="__main__": main()
