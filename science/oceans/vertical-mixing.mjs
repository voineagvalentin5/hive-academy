// Two-layer bulk-Richardson analogue of Pacanowski–Philander shear mixing.
// This is not KPP or a resolved mixed-layer model. All coefficients in SI.
export function mixingParameters(options={}){
 const {backgroundK=1e-5,backgroundNu=1e-4,shearNu=.005,alpha=5}=options;
 if(![backgroundK,backgroundNu,shearNu,alpha].every(Number.isFinite)||backgroundK<0||backgroundK>.01||backgroundNu<0||backgroundNu>.01||shearNu<0||shearNu>.1||alpha<=0||alpha>100)throw Error('Invalid Richardson closure parameters');
 return {backgroundK,backgroundNu,shearNu,alpha};
}
export function bulkMix(h1,h2,rho1,rho2,du,dv,p,gravity=9.80665,rho0=1025){
 if(![h1,h2,rho1,rho2,du,dv].every(Number.isFinite)||h1<=0||h2<=0)throw Error('Invalid mixing column');
 const dz=(h1+h2)/2,shear2=du*du+dv*dv,buoyancy=gravity*(rho2-rho1)/rho0*dz;
 // Inversion is handled by the separate convective adjustment. No negative-Ri pole.
 const ri=shear2<=1e-16?(buoyancy<0?0:Infinity):Math.max(0,buoyancy/shear2);
 const suppression=1/(1+p.alpha*ri),enhanced=p.shearNu*suppression**2,nu=p.backgroundNu+enhanced,K=p.backgroundK+enhanced*suppression;
 return {ri,nu,K,exchange:K/dz,momentumRate:nu/dz*(1/h1+1/h2),dz};
}
export function columnMixing(grid,f,u,p){
 const n=grid.cells.length,cx=new Uint16Array(n),cy=new Uint16Array(n),dx=new Float64Array(n),dy=dx.slice(),columns=new Array(n);
 // Reconstruct interlayer velocity differences on cell centers (same C-grid averaging as momentum).
 for(let k=0;k<grid.edges.length;k++){const e=grid.edges[k],d=u[0][k]-u[1][k],count=e.axis?cy:cx,vel=e.axis?dy:dx;for(const i of [e.a,e.b]){count[i]++;vel[i]+=d}}
 for(let i=0;i<n;i++)if(grid.cells[i].wet)columns[i]=bulkMix(f.h[0][i],f.h[1][i],f.rho[0][i],f.rho[1][i],cx[i]?dx[i]/cx[i]:0,cy[i]?dy[i]/cy[i]:0,p);
 return columns;
}
