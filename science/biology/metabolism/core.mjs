// Educational, per-glucose accounting; not a cell-specific flux model.
export const R=8.31446261815324, F=96485.33212;
export function yieldATP(shuttle='malate',respiration=true){
 if(!['malate','glycerol'].includes(shuttle)||typeof respiration!=='boolean')throw new RangeError('Invalid pathway');
 const stages=[{name:'Glycolysis',location:'Cytosol',atp:2,nadh:2,fadh:0,co2:0}, {name:'Pyruvate oxidation',location:'Matrix',atp:0,nadh:2,fadh:0,co2:2}, {name:'Citric acid cycle',location:'Matrix',atp:2,nadh:6,fadh:2,co2:4}];
 if(!respiration)return {stages:[stages[0]],direct:2,oxidative:0,total:2,co2:0,shuttle,respiration};
 const direct=4, oxidative=8*2.5+2*1.5+2*(shuttle==='malate'?2.5:1.5);
 return {stages,direct,oxidative,total:direct+oxidative,co2:6,shuttle,respiration};
}
// Δψ = ψ_out − ψ_matrix, mV; ΔpH = pH_matrix − pH_out.
// Positive available energy denotes downhill H+ flow from outside to matrix.
export function protonEnergy(mV,deltaPH,T,n,demand){
 if(![mV,deltaPH,T,n,demand].every(Number.isFinite)||T<=0||n<=0||demand<=0)throw new RangeError('Invalid energy parameters');
 const electric=F*mV/1e6, chemical=R*T*Math.LN10*deltaPH/1000, perProton=electric+chemical, available=n*perProton, margin=available-demand;
 return {electric,chemical,perProton,available,margin,pmfMV:perProton*1e6/F,thresholdMV:(demand/n-chemical)*1e6/F,forward:margin>1e-9,reverse:margin< -1e-9};
}
export function hydrolysis(atp,adp,pi,T=310){
 if(![atp,adp,pi,T].every(Number.isFinite)||atp<=0||adp<=0||pi<=0||T<=0)throw new RangeError('Positive concentrations and T required');
 // Inputs mM; dimensionless activities approximated by concentration / 1 M.
 const logQ=Math.log(adp/1000)+Math.log(pi/1000)-Math.log(atp/1000);
 return -30.5+R*T*logQ/1000;
}
