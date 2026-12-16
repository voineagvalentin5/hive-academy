// Local horizontal f-plane parcel, constant pressure acceleration and linear drag.
// x east, y north; pressure acceleration = -grad(p)/rho.
export const OMEGA=7.292115e-5;
export function windModel({latitude=45,gradientX=-.001,gradientY=0,density=1.225,drag=0,u0=0,v0=0}={}){
 if(![latitude,gradientX,gradientY,density,drag,u0,v0].every(Number.isFinite)||Math.abs(latitude)>90||density<=0||drag<0||drag>.01)throw RangeError('Invalid wind parameters');
 const f=2*OMEGA*Math.sin(latitude*Math.PI/180),ax=-gradientX/density,ay=-gradientY/density,q=Math.hypot(f,drag);
 const equilibrium=q>1e-12?{u:(drag*ax+f*ay)/(q*q),v:(drag*ay-f*ax)/(q*q)}:null;
 // Complex velocity w = u+iv, w' = a - (drag+if)w.
 // Integrate via exact transition and series at small |k*t|.
 function at(t){if(!Number.isFinite(t)||t<0||t>172800)throw RangeError('Time outside 0–48h');const x=drag*t,y=f*t,decay=Math.exp(-x),c=decay*Math.cos(y),s=-decay*Math.sin(y);
 let gr,gi,hr,hi;
 if(Math.hypot(x,y)<.1){let tr=1,ti=0;gr=1;gi=0;hr=.5;hi=0;for(let n=1;n<=16;n++){const r=(tr*(-x)-ti*(-y))/(n+1),i=(tr*(-y)+ti*(-x))/(n+1);tr=r;ti=i;gr+=tr;gi+=ti;hr+=tr/(n+2);hi+=ti/(n+2)}gr*=t;gi*=t;hr*=t*t;hi*=t*t;}
 else{const den=q*q;gr=((1-c)*drag-s*f)/den;gi=(-s*drag-(1-c)*f)/den;hr=((t-gr)*drag-gi*f)/den;hi=(-gi*drag-(t-gr)*f)/den;}
 const u=c*u0-s*v0+gr*ax-gi*ay,v=s*u0+c*v0+gi*ax+gr*ay,px=gr*u0-gi*v0+hr*ax-hi*ay,py=gi*u0+gr*v0+hi*ax+hr*ay;
 return {t,u,v,x:px,y:py,speed:Math.hypot(u,v),kinetic:.5*(u*u+v*v),pressureWork:ax*px+ay*py,pressure:[ax,ay],coriolis:[f*v,-f*u],friction:[-drag*u,-drag*v],acceleration:[ax+f*v-drag*u,ay-f*u-drag*v]};
 }
 return {f,ax,ay,drag,equilibrium,inertialPeriod:f===0?null:2*Math.PI/Math.abs(f),at};
}
