/* Shared adapter for six independent Math laboratories. Model: engine.js; renderer: Canvas 2D. */
(function(){
'use strict';
const H=window.HiveLab,M=window.HiveMath,id=document.body.dataset.mathLab,lab=M.labs[id],$=x=>document.getElementById(x);
const colors={gold:'#ecc27a',cyan:'#7fdcee',muted:'#b9b4ab',grid:'#34353d',bg:'#14151a',violet:'#b5a0fa'};
const start=r=>r.controls.map(c=>c.start),target=r=>r.controls.map(c=>c.target);
function draw(canvas,r,m){
 const ctx=canvas.getContext('2d');if(!ctx){canvas.hidden=true;return;} const W=640,H=380;
 ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.clearRect(0,0,W,H);
 const grad=ctx.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#1d1e25');grad.addColorStop(1,'#0e0f13');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 function line(x,y,x2,y2,c=colors.grid,width=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke();}
 function text(t,x,y,c=colors.muted,size=23,align='center'){ctx.font='600 '+size+'px Inter,system-ui,sans-serif';ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(String(t),x,y);}
 function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
 function dot(x,y,c,rad=8){ctx.beginPath();ctx.arc(x,y,rad,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#0e0f13';ctx.lineWidth=2;ctx.stroke();}
 function poly(pts,color){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=color;ctx.fill();}
 for(let x=20;x<W;x+=30)line(x,0,x,H,'#212229',.6);for(let y=20;y<H;y+=30)line(0,y,W,y,'#212229',.6);
 text(r.title,24,36,colors.gold,23,'left');
 if(m.count){
   text(m.formula,320,83,colors.cyan,32);
   const packs=r.mode==='packs';
   for(let i=0;i<m.count;i++){
     const y=109+i*69;
     rect(76,y, packs?487:326,60,'#2b2c34');
     text('x',107,y+37,colors.cyan,25);
     for(let j=0;j<m.x;j++)rect(144+41*j,y+12,35,35,colors.cyan);
     if(packs)for(let j=0;j<2;j++)dot(458+j*55,y+30,colors.gold,17);
   }
   if(!packs)for(let j=0;j<m.extra;j++)dot(490,138+j*53,colors.gold,18);
   text(m.count+' × '+m.x+' + '+m.extra+' = '+m.total,320,355,colors.gold,27);
 }else if(m.slope!==undefined){
   const X=x=>318+x*60,Y=y=>201-y*13;
   text(m.formula,611,35,colors.cyan,23,'right');
   for(let x=-4;x<=4;x++){
     line(X(x),58,X(x),344,x===0?colors.muted:colors.grid,2);
     text(x,X(x),366,colors.muted,18);
   }
   for(let y=-10;y<=10;y+=2){
     line(78,Y(y),558,Y(y),y===0?colors.muted:colors.grid,2);
     text(y,66,Y(y)+6,colors.muted,17,'right');
   }
   text('x',581,207);text('y',301,63);
   ctx.save();ctx.beginPath();ctx.rect(78,58,480,286);ctx.clip();
   line(X(-4),Y(m.intercept-4*m.slope),X(4),Y(m.intercept+4*m.slope),colors.cyan,4);
   ctx.setLineDash([7,5]);line(X(0),Y(m.intercept),X(m.x),Y(m.intercept),colors.gold,3);
   line(X(m.x),Y(m.intercept),X(m.x),Y(m.y),colors.gold,3);ctx.restore();
   dot(X(0),Y(m.intercept),colors.cyan,10);dot(X(m.x),Y(m.y),colors.gold,8);
   text('('+m.x+', '+m.y+')',X(m.x)+16,Y(m.y)+(m.slope>0?(m.y<-7?-14:28):(m.y>7?28:-12)),colors.gold,20,'left');
 }else if(m.bars){
   m.bars.forEach(([num,den],i)=>{let y=70+i*(m.bars.length===3?98:145),sx=48,w=544,h=m.bars.length===3?52:80;
     text(num+'/'+den,sx,y+23,colors.gold,23,'left');let x=sx+75,ww=w-75;
     for(let k=0;k<den;k++){let xx=x+k*ww/den;rect(xx+2,y,ww/den-4,h,k<num?(i===1?colors.cyan:colors.gold):'#2f3039');}
     text(Math.round(100*num/den)+'%',x+ww,y+h+26,colors.muted,19,'right');
   });
 }else if(m.end!==undefined){
   const map=v=>48+(v+10)*27.2, y=205;
   line(48,y,592,y,colors.muted,3);
   for(let v=-10;v<=10;v++){let x=map(v);line(x,y-9,x,y+9,v===0?colors.gold:colors.muted,v===0?3:1);if(v%2===0)text(v,x,y+35,v===0?colors.gold:colors.muted,18);}
   const x=map(m.start),e=map(m.end);dot(x,y,colors.cyan,11);dot(e,y,colors.gold,12);
   line(x,y-12,x,114,colors.cyan,2);line(e,y-12,e,114,colors.gold,2);line(x,114,e,114,colors.gold,4);
   if(e!==x){let d=Math.sign(e-x);poly([[e,114],[e-d*15,104],[e-d*15,124]],colors.gold);}
   text((m.delta>0?'+':'')+m.delta,320,85,colors.gold,32);
   text('Start '+m.start,160,321,colors.cyan,24);text('End '+m.end,480,321,colors.gold,24);
 }else if(m.w!==undefined){
   const unit=Math.min(440/m.w,212/m.h),w=m.w*unit,h=m.h*unit,x=(640-w)/2,y=80+(215-h)/2;
   rect(x,y,w,h,'#25262d');
   if(m.triangle)poly([[x,y+h],[x+w,y+h],[x,y]],'#3b8492');else rect(x,y,w,h,'#3b8492');
   for(let i=0;i<=m.w;i++)line(x+i*unit,y,x+i*unit,y+h,colors.cyan,1);
   for(let j=0;j<=m.h;j++)line(x,y+j*unit,x+w,y+j*unit,colors.cyan,1);
   if(m.triangle){poly([[x+w,y],[x+w,y+h],[x,y]],'rgba(14,15,19,.68)');line(x,y,x+w,y+h,colors.gold,3);}
   line(x,y+h,x+w,y+h,colors.gold,4);line(x,y,x,y+h,colors.gold,4);
   text(m.w+' units',x+w/2,y+h+29,colors.gold,21);
   text(m.h,x-16,y+h/2,colors.gold,21,'right');
 }else if(m.gold!==undefined){
   const total=m.gold+m.blue,cols=Math.min(6,total),rows=Math.ceil(total/cols),spacing=56;
   for(let i=0;i<total;i++){let row=Math.floor(i/cols),col=i%cols,rr=Math.min(cols,total-row*cols);dot(320-(rr-1)*spacing/2+col*spacing,76+row*spacing,i<m.gold?colors.gold:colors.cyan,20);}
   let y=76+rows*spacing+22;rect(76,y,488*m.p,22,colors.gold);rect(76+488*m.p,y,488*(1-m.p),22,colors.cyan);
   text(m.gold+' gold',78,y+53,colors.gold,21,'left');text(m.blue+' blue',562,y+53,colors.cyan,21,'right');
   if(m.n)text('Simulated: '+m.hits+' gold out of '+m.n,320,y+86,colors.muted,19);
 }else if(m.angle!==undefined){
   const x=96,y=298,scale=Math.min(360/m.adj,218/m.op);
   const xe=x+m.adj*scale,yt=y-m.op*scale;
   poly([[x,y],[xe,y],[xe,yt]],'#1f444d');
   line(x,y,xe,y,colors.cyan,4);line(xe,y,xe,yt,colors.gold,4);line(x,y,xe,yt,colors.violet,4);
   line(xe-14,y,xe-14,y-14,colors.muted,2);line(xe-14,y-14,xe,y-14,colors.muted,2);
   ctx.beginPath();ctx.arc(x,y,36,-m.angle*Math.PI/180,0);ctx.strokeStyle=colors.gold;ctx.lineWidth=2;ctx.stroke();
   text(m.angle+'°',x-10,y+7,colors.gold,23,'right');
   text('adj '+M.fmt(m.adj),x+(xe-x)/2,y+34,colors.cyan,21);
   text('opp '+M.fmt(m.op),xe+14,(y+yt)/2,colors.gold,20,'left');
   text('hyp '+m.hyp,(x+xe)/2-12,(y+yt)/2-20,colors.violet,21,'right');
 }else if(m.series){
   const left=78,right=594,top=75,bottom=310,n=Math.max(1,m.series.length-1),max=Math.max(...m.series,...m.linear,1),min=Math.min(0,...m.linear),span=max-min;
   const X=i=>left+(right-left)*i/n,Y=v=>bottom-(bottom-top)*(v-min)/span;
   for(let i=0;i<=4;i++){let v=min+span*i/4;line(left,Y(v),right,Y(v),colors.grid,1);text(M.fmt(v),left-8,Y(v)+6,colors.muted,15,'right');}
   for(let i=0;i<=n;i++){line(X(i),top,X(i),bottom,colors.grid,1);text(i,X(i),334,colors.muted,17);}
   function series(vals,c){vals.forEach((v,i)=>{if(i)line(X(i-1),Y(vals[i-1]),X(i),Y(v),c,3);dot(X(i),Y(v),c,6);});}
   ctx.setLineDash([9,7]);series(m.linear,colors.cyan);ctx.setLineDash([]);series(m.series,colors.gold);text('● Multiply',190,363,colors.gold,19);text('– – Add fixed change',440,363,colors.cyan,19);
 }
}
function stage(r,api,interactive,values){
 const container=api.stage;H.clear(container);
 container.appendChild(H.el('h2',{text:interactive?'Try it':api.step===0?'Starting model':'Your result'}));
 if(interactive)container.appendChild(H.el('p',{class:'math-task',text:task(r)}));
 const canvas=H.el('canvas',{class:'math-canvas',width:1280,height:760,'aria-hidden':'true'});
 container.appendChild(canvas);const stats=H.el('div',{class:'math-stats'}),summary=H.el('p',{class:'math-summary'});container.appendChild(stats);container.appendChild(summary);
 let v=values.slice(),seed=api.scratch.seed||17,steppers=[];
 function update(announce){
   const m=M.evaluate(r.mode,v,seed);draw(canvas,r,m);H.clear(stats);m.stats.forEach(([key,val])=>stats.appendChild(H.el('div',{class:'math-stat'},[H.el('span',{text:key}),H.el('strong',{text:String(val)})])));summary.textContent=m.summary;if(announce){H.announce(m.summary);if(api.changed)api.changed();}
 }
 if(interactive){
   const panel=H.el('div',{class:'math-controls'});
   r.controls.forEach((c,i)=>{let step=H.stepper({name:c.label,min:c.min,max:c.max,step:c.step,value:v[i],onChange:n=>{v[i]=n;update(true);}});steppers.push(step);panel.appendChild(H.el('div',{class:'math-control'},[H.el('span',{text:c.label}),step.node]));});
   if(r.mode==='sample')panel.appendChild(H.action('Repeat random sample','',()=>{seed=(seed+7919)>>>0;api.scratch.seed=seed;update(true);}));
   container.appendChild(panel);
 }
 update(false);if(document.fonts&&document.fonts.load)document.fonts.load('600 23px Inter').then(()=>draw(canvas,r,M.evaluate(r.mode,v,seed)),()=>{});
 return {unmet:()=>r.controls.find((c,i)=>c.target!==v[i]),summary:()=>M.evaluate(r.mode,v,seed).summary};
}
function guess(r,api){
 stage(r,api,false,start(r));H.head(api,'Make a guess',()=>r.question+' '+r.answers.join('. '));const q=H.choiceGroup({legend:r.question,options:r.answers.map((label,i)=>({label,value:String(i)})),onChange:()=>H.off(button,false)});api.coach.appendChild(q.node);
 const button=H.action('Try the model','btn-lab--gold',()=>{api.scratch.guess=Number(q.value());api.next();});H.off(button,true);api.coach.appendChild(H.el('div',{class:'btn-row'},[button]));
}
function task(r){
 return 'Set '+r.controls.map(c=>c.label.toLowerCase()+' to '+c.target).join(' and ')+'.';
}
function tryIt(r,api){
 const view=stage(r,api,true,start(r));
 H.head(api,'Test your prediction',()=>r.question+' '+task(r)+' '+view.summary());
 api.coach.appendChild(H.el('p',{class:'prompt',text:r.question}));
 api.coach.appendChild(H.el('p',{class:'guessline',text:'Your guess was '+r.answers[api.scratch.guess]+'.'}));
 api.coach.appendChild(H.el('p',{text:task(r)}));
 const fb=H.feedback(api.coach),next=H.action('Say why','btn-lab--gold',()=>api.next());
 H.off(next,true);
 api.changed=()=>{fb.clear();H.off(next,true);};
 const check=H.action('Check model','',()=>{
   const missing=view.unmet();
   if(missing){fb.show('info','Try this', 'Set '+missing.label.toLowerCase()+' to '+missing.target+'. Then check again.');return;}
   const matched=api.scratch.guess===r.correct;
   fb.show(matched?'good':'info',matched?'Your guess matches':'Here is what happens',r.answers[r.correct]+'. '+view.summary());
   H.off(next,false);
 });
 api.coach.appendChild(H.el('div',{class:'btn-row'},[check,next]));
}
function explain(r,api){const view=stage(r,api,false,target(r));H.explainStep(api,r,'Which explanation fits the model?',view.summary());}
const flow=H.Flow({lab:id,rounds:lab.rounds,els:{rounds:$('rounds'),rail:$('rail'),stage:$('stage'),coach:$('coach')},render:[guess,tryIt,explain],focus:[null,'stage',null]});$('reset').addEventListener('click',()=>flow.reset());flow.start();H.registerOffline();
})();
