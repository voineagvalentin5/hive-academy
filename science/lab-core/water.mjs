// How a cut block of sea is shaded, shared by the labs that show one. A drawing, no physics.
// Before it, the shader declares: const vec3 LO, HI (the corners of the block, sea level at y = 0),
// uniform vec3 uSun (toward the light), uniform float uTime, uWarm (0 cold, 1 warm).
//   n3(p) soft noise · room(d) what a reflection sees · water(p) color of the water at a point
//   through(p, d) color seen along a ray that has entered the water at p in direction d
export const WATER = `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(1.,0.);return mix(mix(mix(h31(i),h31(i+e.xyy),f.x),mix(h31(i+e.yxy),h31(i+e.xxy),f.x),f.y),mix(mix(h31(i+e.yyx),h31(i+e.xyx),f.x),mix(h31(i+e.yxx),h31(i+e.xxx),f.x),f.y),f.z);}
vec3 room(vec3 d){float s=max(dot(d,uSun),0.);return mix(vec3(.060,.105,.150),vec3(.32,.50,.66),pow(clamp(d.y,0.,1.),.8))+vec3(1.,.84,.62)*(pow(s,320.)*7.+pow(s,14.)*.42);}
vec3 water(vec3 p){float d=clamp(-p.y/1.05,0.,1.);vec3 c=mix(mix(vec3(.040,.300,.430),vec3(.050,.390,.400),uWarm),mix(vec3(.002,.030,.085),vec3(.003,.050,.090),uWarm),pow(d,.62));
vec2 q=p.xz-uSun.xz/uSun.y*p.y;float net=n3(vec3(q*4.2,uTime*.35))+.5*n3(vec3(q*9.,uTime*.5+3.));net=pow(1.-abs(net-.75)/.75,9.);return c+vec3(.13,.36,.40)*net*exp(-d*2.2);}
vec3 through(vec3 p,vec3 d){vec3 inv=1./d,far=max((LO-p)*inv,(HI-p)*inv);float end=min(far.x,min(far.y,far.z));return water(p+d*end*.06)*.46+water(p+d*end*.34)*.30+water(p+d*end*.72)*.24;}
`;
