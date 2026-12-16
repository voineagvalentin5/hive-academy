/* Deterministic teaching models. No DOM, network, or dependencies. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.HiveMath=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const fmt=n=>Number(n.toFixed(3)).toString();
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const fraction=(a,b)=>{let g=gcd(a,b);return a/g+'/'+b/g;};
const control=(label,min,max,step,start,target)=>({label,min,max,step,start,target});
const tips={
 substitute:'Count two equal groups, then the three loose tiles.',
 collect:'Count the x groups first. The loose tiles have no x.',
 distribute:'Every pack contains two extra tiles. Count those in all three packs.',
 intercept:'Where does the line meet the vertical axis? At that point x is zero.',
 slope:'Divide the change in height by the change in x.',
 falling:'Each step right lowers y by two. Start from four and count down.',
 equivalence:'Split each half into three equal pieces. Count the pieces on both sides.',
 compare:'Divide both strips into twelfths so you can count pieces of the same size.',
 add:'The pieces are fifths before you join them. Do they change size?',
 cross:'Travel three steps from −3 to zero. How many of your five steps are left?',
 negative:'Walk four steps left from 4 to zero. You have one step left to take.',
 subtract:'Reverse the direction of a move of −4. Which way do you go now?',
 rectangle:'Count the squares in each row and multiply by the number of rows.',
 perimeter:'Compare the number of tiles inside each border. Try widths 2 and 5.',
 triangle:'Make a second copy of the triangle. Together they fill one rectangle.',
 chance:'Count every token in the bag, including the gold ones.',
 frequency:'Repeat the sample. Does the number of gold draws stay the same?',
 independent:'List the pairs GG, GB, BG and BB. Which pairs contain two gold draws?',
 sine:'Use the side across from the marked angle and the longest side.',
 cosine:'The adjacent side touches the angle and lies along the base.',
 tangent:'Compare the two short sides when the angle is 45°.',
 double:'Start at 3. Multiply the previous result by two at every step.',
 half:'After the first interval, half of 64 remains. Halve that result twice more.',
 compound:'After step one, find 10% of 110. The base changes each time.'
};
const round=(id,title,mode,controls,question,answers,correct,why,wrong,reasonIndex=0)=>({
 id,title,mode,controls,question,answers,correct,
 explain:[['why',why,'Exactly: '+why],['slip1',wrong[0],tips[id]],['slip2',wrong[1],tips[id]]].sort((a,b)=>((['why','slip1','slip2'].indexOf(a[0])+reasonIndex)%3)-((['why','slip1','slip2'].indexOf(b[0])+reasonIndex)%3)),right:'why'
});
const labs={
 fractions:{title:'Fraction Studio',branch:'Fractions',grade:'Grades 4–6',description:'Split a whole, compare equal parts, and add fractions with matching denominators.',rounds:[
 round('equivalence','Same amount, more pieces','equal',[control('Scale factor',1,5,1,1,3)],'If you split both halves of a whole into 3 pieces, what fraction is shaded?',['1/6','3/6','2/6'],1,'One half and three sixths cover the same amount: both numerator and denominator are multiplied by three.',['Only the denominator changes.','More pieces always means more of the whole.'],1),
 round('compare','Which part is larger?','compare',[control('First numerator (out of 4)',1,4,1,1,3),control('Second numerator (out of 3)',1,3,1,1,2)],'Which fraction is larger: 3/4 or 2/3?',['3/4','2/3','They are equal'],0,'Three quarters is 9/12 and two thirds is 8/12, so three quarters is greater.',['The larger denominator always wins.','Compare only the numerators, even if the pieces differ.'],2),
 round('add','Join matching pieces','add',[control('First number of fifths',0,3,1,1,2),control('Second number of fifths',0,2,1,0,2)],'What is 2/5 + 2/5?',['4/10','2/5','4/5'],2,'The pieces are the same size. Add the numerators and keep the denominator five.',['Add both the top and bottom numbers.','Adding two equal fractions leaves the amount unchanged.'])
 ]},
 integers:{title:'Number Line Navigator',branch:'Integers',grade:'Grades 6–7',description:'Move through zero, add signed numbers, and see why subtracting a negative reverses direction.',rounds:[
 round('cross','Across zero','signed',[control('Start',-5,5,1,-1,-3),control('Add',-5,5,1,1,5)],'Start at −3 and add 5. Where do you land?',['−8','2','−2'],1,'Adding a positive number moves right on the number line, even when you start below zero.',['Adding always moves away from zero.','A negative starting number makes the answer negative.'],1),
 round('negative','Add a negative','signed',[control('Start',-5,5,1,0,4),control('Add',-5,5,1,1,-5)],'What is 4 + (−5)?',['−1','9','1'],0,'Adding a negative amount moves left by its magnitude.',['The plus sign always moves right.','The result must be positive if the start is positive.'],2),
 round('subtract','Subtract a negative','subtract',[control('Start',-5,5,1,0,-2),control('Subtract',-5,5,1,2,-4)],'What is −2 − (−4)?',['−6','−2','2'],2,'Subtracting a negative is the same as adding its positive opposite.',['Subtraction always moves left.','Two negative signs always make a negative result.'])
 ]},
 geometry:{title:'Geometry Workshop',branch:'Geometry',grade:'Grades 5–8',description:'Build rectangles, compare area and perimeter, and discover the area of a right triangle.',rounds:[
 round('rectangle','Tile the floor','rect',[control('Width',2,8,1,3,6),control('Height',2,8,1,2,4)],'A rectangle is 6 units wide and 4 high. What is its area?',['20 square units','24 square units','10 square units'],1,'A rectangle has width × height unit squares; the perimeter instead counts the outside edge.',['Area is the distance around the shape.','Area is width plus height.'],1),
 round('perimeter','Same border, new area','perim',[control('Width',2,8,1,2,5)],'A 2 × 8 rectangle and a 5 × 5 square both have perimeter 20. Which covers more area?',['The square','The rectangle','Both cover the same area'],0,'Equal perimeters do not guarantee equal areas: 25 square units is more than 16.',['The area is always equal when the perimeter is equal.','The longest side determines the area all by itself.'],2),
 round('triangle','Half the rectangle','triangle',[control('Base',2,8,1,3,6),control('Height',2,8,1,3,4)],'A right triangle has base 6 and perpendicular height 4. What is its area?',['24 square units','10 square units','12 square units'],2,'The diagonal cuts its matching rectangle into two equal triangles, so the area is half the base times height.',['Use the full area of the rectangle.','Add the base and height.'])
 ]},
 probability:{title:'Probability Lab',branch:'Probability',grade:'Grades 6–9',description:'Inspect a two-color bag, compare exact chances and simulated outcomes, and explore independent draws.',rounds:[
 round('chance','Count the possible outcomes','chance',[control('Gold tokens',1,9,1,2,3),control('Blue tokens',1,9,1,2,7)],'There are 3 gold tokens and 7 blue tokens. What is the chance of drawing gold once?',['3/7','3/10','7/10'],1,'For equally likely tokens, probability is favorable outcomes divided by all possible outcomes.',['Divide gold tokens by blue tokens only.','The color with fewer tokens is more likely.'],1),
 round('frequency','Chance is not a promise','sample',[control('Gold tokens',1,9,1,3,3),control('Blue tokens',1,9,1,7,7),control('Draws',10,500,10,10,100)],'With a 30% gold chance and 100 independent draws with replacement, what should you expect?',['About 30 gold draws, not necessarily exactly 30','Exactly 30 gold draws every time','Exactly 70 gold draws every time'],0,'The expected count is n × p, but random short-run counts can differ from the expectation.',['Expected count is a guarantee.','Each new draw must compensate for earlier outcomes.'],2),
 round('independent','Two gold draws','twice',[control('Gold tokens',1,9,1,1,5),control('Blue tokens',1,9,1,3,5)],'If each draw has a 1/2 chance of gold and the token is replaced, what is the chance of two gold draws?',['1/2','1','1/4'],2,'With replacement the draws are independent, so multiply the individual probabilities.',['Add the two probabilities.','The second draw is guaranteed after a gold draw.'])
 ]},
 trigonometry:{title:'Triangle & Trig Lab',branch:'Trigonometry',grade:'Grades 9–12',description:'Adjust right triangles, measure sine and cosine, and explore the tangent ratio.',rounds:[
 round('sine','Opposite over hypotenuse','trig',[control('Angle (degrees)',15,75,15,15,30),control('Hypotenuse',2,12,1,4,10)],'At 30°, with a hypotenuse of 10, how long is the opposite side?',['10','5','8.66'],1,'Sine is opposite divided by hypotenuse; sin 30° = 0.5, so the opposite length is 5.',['Sine is adjacent divided by hypotenuse.','The opposite is always the full hypotenuse.'],1),
 round('cosine','Adjacent over hypotenuse','trig',[control('Angle (degrees)',15,75,15,30,60),control('Hypotenuse',2,12,1,4,10)],'At 60°, with a hypotenuse of 10, how long is the adjacent side?',['5','8.66','10'],0,'Cosine is adjacent divided by hypotenuse; cos 60° = 0.5.',['Cosine is opposite divided by hypotenuse.','Changing the angle never changes the side lengths.'],2),
 round('tangent','Slope as a ratio','trig',[control('Angle (degrees)',15,75,15,15,45),control('Hypotenuse',2,12,1,3,8)],'At 45°, what is the ratio opposite / adjacent?',['0','0.5','1'],2,'At 45° the two legs are equal, so the tangent ratio is one.',['Tangent is the angle in degrees.','Tangent is opposite divided by hypotenuse.'])
 ]},
 growth:{title:'Growth & Decay Observatory',branch:'Exponential functions',grade:'Grades 8–12',description:'Compare constant addition with multiplication, model doubling and halving, and explore compound growth.',rounds:[
 round('double','Add or multiply?','growth',[control('Starting amount',1,10,1,2,3),control('Steps',0,8,1,1,4)],'Start with 3. Double it four times. What do you get?',['15','48','12'],1,'Repeated doubling multiplies the start by 2 for each step: 3 × 2⁴ = 48.',['Add three at every step.','Multiply by the number of steps only.'],1),
 round('half','Half-life','decay',[control('Starting amount',16,128,16,32,64),control('Half-lives',0,8,1,1,3)],'Start with 64 units. After three half-lives, how much remains?',['8','32','16'],0,'Each half-life halves the remaining amount: 64 × (1/2)³ = 8.',['Subtract a fixed amount on each step.','Halve only once, regardless of elapsed half-lives.'],2),
 round('compound','Percent growth','compound',[control('Growth per step (%)',5,25,5,5,10),control('Steps',0,8,1,1,3)],'Start with 100 units and increase by 10% each step. What is the amount after three steps?',['130','103','133.1'],2,'Percent growth acts on the current amount, so 100 × 1.1³ = 133.1.',['Add the same 10 units each time.','A 10% increase means add one unit.'])
 ]},
 expressions:{title:'Algebra tiles',branch:'Expressions',grade:'Grades 6–8',description:'Build an expression with tiles, combine like terms and open up parentheses.',rounds:[
 round('substitute','Give x a value','tiles',[control('Value of x',1,6,1,1,4)],'Two bags each hold x tiles. You have three loose tiles too. If x = 4, what is 2x + 3?',['9','11','14'],1,'Two groups of four and three loose tiles give 8 + 3 = 11.',['2x means 2 + x.','Both x and the three loose tiles must be doubled.'],2),
 round('collect','Combine like terms','collect',[control('Value of x',1,6,1,1,3)],'Which expression always matches 2x + x + 2?',['3x + 2','5x','3x² + 2'],0,'Two groups of x plus one group of x make three groups. The two loose tiles stay separate.',['Two loose tiles count as two more groups of x.','Adding two x terms squares the variable.']),
 round('distribute','Unpack three groups','packs',[control('Value of x',1,6,1,1,4)],'Each pack holds x blue tiles and two gold tiles. Which expression matches 3(x + 2) for every x?',['3x + 2','x + 6','3x + 6'],2,'Three copies of the whole pack give three x groups and six extra tiles.',['Multiply only the x by three.','Multiply only the two by three.'],1)
 ]},
 linear:{title:'Linear functions',branch:'Linear functions',grade:'Grades 8–10',description:'Move a point along a line and see how slope and the starting value shape its graph.',rounds:[
 round('intercept','Find the starting value','line',[control('Slope',-2,2,1,1,2),control('Intercept',-4,4,1,1,3),control('Input x',-3,3,1,1,0)],'Where does y = 2x + 3 cross the y-axis?',['(3, 0)','(0, 2)','(0, 3)'],2,'On the y-axis x is zero, leaving y = 3.',['The constant gives the x-intercept.','The slope is the height at zero.'],1),
 round('slope','Read rise and run','line',[control('Slope',-2,2,1,1,2),control('Intercept',-4,4,1,0,-1),control('Input x',-3,3,1,1,3)],'A line passes through (0, −1) and (3, 5). What is its slope?',['2','6','5/3'],0,'The rise is 5 − (−1) = 6 over a run of 3. Dividing gives 2.',['The slope is the total rise.','Divide the final height by the final input, ignoring the starting height.'],2),
 round('falling','Follow a falling line','line',[control('Slope',-2,2,1,0,-2),control('Intercept',-4,4,1,1,4),control('Input x',-3,3,1,1,3)],'A tank starts with 4 liters and loses 2 liters per minute as long as it has water. At minute 3, what does y = −2x + 4 predict?',['2 liters','−2 liters','10 liters'],1,'The line gives −6 + 4 = −2. The tank empties at minute 2, so this rule stops describing the tank then.',['The equation automatically stops at zero.','A negative slope means the tank gains water.'])
 ]}
};
function evaluate(mode,v,seed=17){
 let [a,b,n]=v;
 if(['tiles','collect','packs'].includes(mode)){
   const count=mode==='tiles'?2:3,extra=mode==='packs'?6:mode==='collect'?2:3;
   const formula=mode==='tiles'?'2x + 3':mode==='collect'?'2x + x + 2':'3(x + 2)';
   const total=count*a+extra;
   return {x:a,count,extra,formula,total,summary:'For x = '+a+', '+formula+' gives '+count+' groups of '+a+' plus '+extra+' loose tiles, or '+total+'.',stats:[['Value of x',a],['Blue tiles',count*a],['Gold tiles',extra],['Total',total]]};
 }
 if(mode==='line'){
   const y=a*n+b,formula='y = '+(a===0?String(b):(a===1?'':a===-1?'−':a)+'x'+(b===0?'':b<0?' − '+(-b):' + '+b));
   return {slope:a,intercept:b,x:n,y,formula,summary:formula+'. From (0, '+b+') to ('+n+', '+y+'), the horizontal change is '+n+' and the vertical change is '+(y-b)+'.',stats:[['Slope',a],['Intercept',b],['Input x',n],['Output y',y]]};
 }
 if(mode==='equal'){return {bars:[[1,2],[a,2*a]],summary:'1/2 and '+a+'/'+(2*a)+' are equal.',stats:[['First','1/2'],['Second',a+'/'+(2*a)],['Value','50%']]};}
 if(mode==='compare'){let delta=a*3-b*4,op=delta>0?' > ':delta<0?' < ':' = ';return {bars:[[a,4],[b,3]],summary:a+'/4'+op+b+'/3.',stats:[['First',a+'/4'],['Second',b+'/3'],['Twelfths',a*3+'/12 vs '+b*4+'/12']]};}
 if(mode==='add'){return {bars:[[a,5],[b,5],[a+b,5]],summary:a+'/5 + '+b+'/5 = '+(a+b)+'/5.',stats:[['First',a+'/5'],['Second',b+'/5'],['Sum',(a+b)+'/5']]};}
 if(mode==='signed'||mode==='subtract'){let d=mode==='subtract'?-b:b,end=a+d;return {start:a,delta:d,end,summary:a+(mode==='subtract'?' − ':' + ')+'('+b+') = '+end+'. Move '+Math.abs(d)+' '+(d===0?'steps':d>0?'right':'left')+'.',stats:[['Start',a],['Movement',(d>0?'+':'')+d],['End',end]]};}
 if(['rect','perim','triangle'].includes(mode)){let h=mode==='perim'?10-a:b,area=a*h*(mode==='triangle'?.5:1),perimeter=mode==='triangle'?a+h+Math.hypot(a,h):2*(a+h);return {w:a,h,triangle:mode==='triangle',summary:'Width '+a+', height '+h+', area '+fmt(area)+' square units; perimeter '+fmt(perimeter)+' units.',stats:[['Width / base',a],['Height',h],['Area (units²)',fmt(area)],['Perimeter (units)',fmt(perimeter)]]};}
 if(['chance','sample','twice'].includes(mode)){let p=a/(a+b),hits=0;let random=seed>>>0;for(let i=0;i<(n||0);i++){random=(Math.imul(1664525,random)+1013904223)>>>0;if(random/4294967296<p)hits++;}let stats=[['Gold chance',fraction(a,a+b)],['Percent',fmt(p*100)+'%']];if(mode==='sample')stats.push(['Expected count',fmt(n*p)],['Simulated gold',hits+' / '+n]);if(mode==='twice')stats.push(['Two gold draws',fraction(a*a,(a+b)**2)]);return {gold:a,blue:b,p,hits,n,summary:stats.map(x=>x.join(': ')).join('. ')+'. All draws use replacement.',stats};}
 if(mode==='trig'){let rad=a*Math.PI/180,op=b*Math.sin(rad),adj=b*Math.cos(rad);return {angle:a,hyp:b,op,adj,summary:'Angle '+a+'°, hypotenuse '+b+', opposite '+fmt(op)+', adjacent '+fmt(adj)+'.',stats:[['Opposite',fmt(op)],['Adjacent',fmt(adj)],['sin θ',fmt(op/b)],['cos θ',fmt(adj/b)],['tan θ',fmt(op/adj)]]};}
 if(['growth','decay','compound'].includes(mode)){let start=mode==='compound'?100:a,factor=mode==='growth'?2:mode==='decay'?.5:1+a/100,series=Array.from({length:b+1},(_,i)=>start*factor**i),linear=Array.from({length:b+1},(_,i)=>start+i*start*(factor-1));return {series,linear,summary:'Start '+start+', factor '+fmt(factor)+', after '+b+' steps: '+fmt(series[b])+' units. Adding a fixed change gives '+fmt(linear[b])+' units.',stats:[['Start',start],['Factor',fmt(factor)],['Step',b],['Amount',fmt(series[b])]]};}
 throw Error('Unknown model '+mode);
}
return {labs,evaluate,fmt,fraction,gcd,tips};
});
