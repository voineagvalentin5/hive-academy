// Independent Stommel model: steady linear barotropic beta-plane circulation.
// psi nondimensional, u=-psi_y, v=psi_x; epsilon lap(psi)+beta psi_x=forcing.
// First-order upwind for the -beta advection operator, Dirichlet psi=0 at walls.
export function basin(n=65,epsilon=.035,beta=1,wind=1){
 if(!Number.isInteger(n)||n<9||n>129||epsilon<=0||beta<0||wind<0)throw RangeError('invalid basin parameters');
 const h=1/(n-1),a=epsilon/(h*h),b=beta/h,diag=4*a+b;
 const psi=new Float64Array(n*n),forcing=new Float64Array(n*n);
 for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++)forcing[j*n+i]=-wind*Math.sin(Math.PI*j*h);
 let iterations=0,residual=Infinity;
 function sweep(count=10){
 for(let k=0;k<count;k++){
 for(let j=1;j<n-1;j++)for(let i=n-2;i>0;i--){const p=j*n+i;const next=(a*(psi[p-1]+psi[p+1]+psi[p-n]+psi[p+n])+b*psi[p+1]-forcing[p])/diag;psi[p]+=.95*(next-psi[p])}
 iterations++;
 }
 residual=0;
 for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const p=j*n+i;residual=Math.max(residual,Math.abs(a*(psi[p-1]+psi[p+1]+psi[p-n]+psi[p+n]-4*psi[p])+b*(psi[p+1]-psi[p])-forcing[p]))}
 return residual;
 }
 function field(){
 const u=new Float64Array(n*n),v=new Float64Array(n*n);let max=0,west=0,east=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const p=j*n+i;
 u[p]=-(psi[Math.min(n-1,j+1)*n+i]-psi[Math.max(0,j-1)*n+i])/(h*(j===0||j===n-1?1:2));
 v[p]=(psi[j*n+Math.min(n-1,i+1)]-psi[j*n+Math.max(0,i-1)])/(h*(i===0||i===n-1?1:2));
 max=Math.max(max,Math.hypot(u[p],v[p]));
 if(i<=Math.floor(n*.15))west=Math.max(west,Math.abs(v[p]));
 if(i>=Math.ceil(n*.85))east=Math.max(east,Math.abs(v[p]));
 }
 return {u,v,max,west,east,iterations,residual};
 }
 return {n,h,psi,forcing,sweep,field};
}
