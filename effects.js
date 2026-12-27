/* RS-FACEIT profile effects. draw(ctx,id,t,W,H,fx,fy): t in seconds, pure function of time; fx,fy = centre of the avatar.
   Every effect plays for LEN seconds over the whole profile card and leaves quiet particles behind. */
window.RSEffects=(()=>{
  const T=Math.PI*2,{sin,cos,abs,floor,max,min,pow,sqrt,PI}=Math,LEN=6;
  const h=(i,k=0)=>{const x=sin(i*127.1+k*311.7)*43758.5453;return x-floor(x);};
  const fr=x=>x-floor(x),cl=(x,a=0,b=1)=>max(a,min(b,x)),mix=(a,b,p)=>a+(b-a)*p,ease=x=>{x=cl(x);return x*x*(3-2*x);},out=x=>1-pow(1-cl(x),3);
  const env=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
  // Soft noise pictures, made once: smoke and glow
  let noise=null;const tint={};
  function base(){
    if(noise)return noise;const N=192,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),im=g.createImageData(N,N),v=(x,y,s)=>{const X=floor(x),Y=floor(y),a=x-X,b=y-Y,u=a*a*(3-2*a),w=b*b*(3-2*b),q=(i,j)=>h(i*7.13+j*57.7+s,s);return mix(mix(q(X,Y),q(X+1,Y),u),mix(q(X,Y+1),q(X+1,Y+1),u),w);};
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){let n=0,a=.5,f=5/N;for(let o=0;o<5;o++){n+=a*v(x*f,y*f,o);f*=2;a*=.5;}const d=sqrt((x-N/2)**2+(y-N/2)**2)/(N/2),m=pow(cl(1-d),1.1);const i=(y*N+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=255;im.data[i+3]=255*cl((n-.22)*2.1)*cl(m*1.7);}
    g.putImageData(im,0,0);return noise=c;
  }
  const puffOf=c=>{if(tint['p'+c])return tint['p'+c];const s=document.createElement('canvas');s.width=s.height=192;const g=s.getContext('2d');g.drawImage(base(),0,0);g.globalCompositeOperation='source-in';g.fillStyle=`rgb(${c})`;g.fillRect(0,0,192,192);return tint['p'+c]=s;};
  const dotOf=c=>{if(tint['d'+c])return tint['d'+c];const s=document.createElement('canvas');s.width=s.height=64;const g=s.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,`rgba(${c},1)`);r.addColorStop(.3,`rgba(${c},.5)`);r.addColorStop(1,`rgba(${c},0)`);g.fillStyle=r;g.fillRect(0,0,64,64);return tint['d'+c]=s;};
  const puff=(g,x,y,r,rot,c,a)=>{if(a<=.004)return;g.save();g.globalAlpha*=min(1,a);g.translate(x,y);g.rotate(rot);g.drawImage(puffOf(c),-r,-r,r*2,r*2);g.restore();};
  const dot=(g,x,y,r,c,a=1)=>{if(a<=.004)return;const k=g.globalAlpha;g.globalAlpha=k*min(1,a);g.drawImage(dotOf(c),x-r,y-r,r*2,r*2);g.globalAlpha=k;};
  const fill=(g,W,H,c)=>{g.fillStyle=c;g.fillRect(0,0,W,H);};
  const add=g=>{g.globalCompositeOperation='lighter';},over=g=>{g.globalCompositeOperation='source-over';};
  const glow=(g,c,w,a=1,core='255,255,255')=>{for(const[k,q]of[[7,.09],[3.2,.2],[1.6,.5]]){g.lineWidth=w*k;g.strokeStyle=`rgba(${c},${q*a})`;g.stroke();}g.lineWidth=w*.55;g.strokeStyle=`rgba(${core},${a})`;g.stroke();};
  const shade=(g,W,H,stops,a=1)=>{const l=g.createLinearGradient(0,0,0,H);stops.forEach(([p,c])=>l.addColorStop(p,c));g.globalAlpha*=a;fill(g,W,H,l);g.globalAlpha/=a||1;};
  const poly=(g,p)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();};
  function bolt(g,x0,y0,x1,y1,seed,w,c,a,depth=0){
    const n=11,p=[];for(let i=0;i<=n;i++){const q=i/n,k=sin(q*PI);p.push([mix(x0,x1,q)+(h(seed+i,3)-.5)*(y1-y0)*.17*(i&&i<n?1:0)*(.6+k*.4),mix(y0,y1,q)]);}
    g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.lineJoin='round';glow(g,c,w,a);
    if(depth<2)for(let i=2;i<n;i+=2)if(h(seed+i,9)>.4){const q=p[i],s=h(seed+i,5)<.5?-1:1;bolt(g,q[0],q[1],q[0]+s*(y1-y0)*(.12+.22*h(seed,i)),q[1]+(y1-y0)*(.14+.2*h(i,seed)),seed*3+i,w*.5,c,a*.65,depth+1);}
  }

  // ---- Effects drawn by the graphics card. One small hidden canvas is shared by all of them. ----
  const HEAD=`precision highp float;uniform vec2 r,f;uniform float t;
#define R(a) mat2(cos(a),-sin(a),sin(a),cos(a))
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+3.7));}
float n2(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h1(i),h1(i+vec2(1,0)),u.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),u.x),u.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03*R(.6)+vec2(3.1,1.7);a*=.5;}return s;}
float n3(vec3 p){vec3 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);float n=i.z*17.;return mix(mix(mix(h1(i.xy+n),h1(i.xy+vec2(1,0)+n),u.x),mix(h1(i.xy+vec2(0,1)+n),h1(i.xy+vec2(1,1)+n),u.x),u.y),mix(mix(h1(i.xy+n+17.),h1(i.xy+vec2(1,0)+n+17.),u.x),mix(h1(i.xy+vec2(0,1)+n+17.),h1(i.xy+vec2(1,1)+n+17.),u.x),u.y),u.z);}
float f3(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n3(p);p.xy=R(.8)*p.xy;p.yz=R(.9)*p.yz;p=p*2.02+vec3(1.7,3.1,2.3);a*=.5;}return s;}
vec3 stars(vec2 p,float d){vec3 c=vec3(0);for(float k=0.;k<3.;k++){vec2 q=p*(d+k*d*.8),i=floor(q),o=h2(i+k*31.)-.5,g=fract(q)-.5-o*.7;float b=h1(i+k*7.);float m=smoothstep(.93-.03*k,1.,b);c+=m*exp(-dot(g,g)*mix(900.,260.,h1(i+9.)))*(.6+.4*sin(t*3.*b+b*50.))*mix(vec3(.7,.8,1.),vec3(1.,.85,.65),h1(i+4.))*1.7;}return c;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
`;
  const GLSL={
    // light bends around the hole: every ray is followed through curved space
    blackhole:`void main(){vec2 p=(gl_FragCoord.xy*2.-r)/min(r.x,r.y);p*=1.05;if(r.x>r.y*1.8)p.x-=.55;float z=mix(17.,9.6,smoothstep(0.,4.5,t));float a=.13+.05*sin(t*.4);vec3 ro=vec3(0,z*sin(a),-z*cos(a));vec3 w=normalize(-ro),u=normalize(cross(w,vec3(sin(.32),cos(.32),0))),v=cross(u,w);vec3 rd=normalize(p.x*u+p.y*v+2.1*w),x=ro,d=rd;float hh=dot(cross(x,d),cross(x,d));vec3 c=vec3(0);float T=1.,hit=0.;
for(int i=0;i<130;i++){float r2=dot(x,x),l=sqrt(r2);if(l<1.02){hit=1.;break;}if(l>24.&&dot(x,d)>0.)break;float s=.055*l+.012;vec3 o=x;d+=-1.5*hh*x/(r2*r2*l)*s;x+=d*s;if(o.y*x.y<0.){float k=o.y/(o.y-x.y);vec3 q=mix(o,x,k);float m=length(q);if(m>2.5&&m<8.6){float an=atan(q.z,q.x),sp=an+9.*pow(m,-1.5)*t*.9+t*.0;float n=fb(vec2(m*2.6,(sp+0.)*1.6+0.))*.6+.4*fb(vec2(m*7.,cos(sp)*3.+sin(sp)*2.));float e=smoothstep(2.5,3.,m)*smoothstep(8.6,5.,m);float dop=1.+.75*dot(normalize(vec3(-q.z,0,q.x)),-normalize(d))*1.25/sqrt(m*.35);dop=max(dop,.05);vec3 col=mix(vec3(1.,.28,.05),vec3(1.,.83,.58),smoothstep(6.4,2.6,m));float A=clamp(e*(n*1.9-.32),0.,1.)*.92;c+=T*A*col*pow(dop,2.6)*3.4/(1.+.09*m*m);T*=1.-A*.86;}}if(T<.02)break;}
if(hit<.5){vec3 e=normalize(d);vec2 q=vec2(atan(e.x,e.z),e.y)*1.6;c+=T*(stars(q,16.)+vec3(.12,.07,.2)*pow(fb(q*2.2+4.),3.)*1.4);}gl_FragColor=vec4(aces(c),1);}`,
    // a cracked crust with rivers of lava
    magma:`float cr(vec2 p,out float id){vec2 i=floor(p),g=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y),q=h2(i+o);q=.5+.42*sin(q*6.28+t*.25);vec2 d=o+q-g;float e=dot(d,d);if(e<a){b=a;a=e;id=h1(i+o);}else if(e<b)b=e;}return sqrt(b)-sqrt(a);}
void main(){vec2 p=gl_FragCoord.xy/min(r.x,r.y);p.y+=t*.05;vec2 w=vec2(fb(p*3.),fb(p*3.+7.))-.5;float id,i2,e=cr(p*3.3+w*1.3,id),e2=cr(p*8.+w*2.,i2);float ht=min(e,e2*1.1+.085);float rock=fb(p*14.+w*3.)*.65+fb(p*40.)*.35;float br=smoothstep(.0,2.8,t)*(1.+.22*sin(t*1.7+id*6.));float gl=smoothstep(.105*br+.012,0.,ht),core=smoothstep(.045*br+.004,0.,ht);float fl=fb(p*9.+vec2(0,-t*.7)+w*5.);vec2 ep=vec2(.012,0);float hx=fb((p+ep)*14.+w*3.)-fb((p-ep)*14.+w*3.),hy=fb((p+ep.yx)*14.+w*3.)-fb((p-ep.yx)*14.+w*3.);float li=clamp(.5+hx*2.2-hy*2.6,0.,1.5);vec3 c=vec3(.05,.042,.04)*rock*li*3.4;c+=vec3(.9,.13,.02)*exp(-ht*15./br)*.6*(.6+rock);c+=mix(vec3(1.,.16,.01),vec3(1.,.72,.2),smoothstep(.35,.75,fl+core*.35))*gl*(.7+fl)*1.1;c+=vec3(1.,.85,.5)*core*core*fl*1.2;vec2 q=gl_FragCoord.xy/r;for(float k=0.;k<26.;k++){vec2 s=vec2(h1(vec2(k,1.)),h1(vec2(k,2.)));float y=fract(s.y+t*(.16+.2*s.x));vec2 g=(q-vec2(s.x+.03*sin(t*2.+k*3.),y))*r/min(r.x,r.y);c+=vec3(1.,.42,.08)*exp(-dot(g,g)*22000.)*(1.-y)*2.2;}gl_FragColor=vec4(aces(c),1);}`,
    // jump to light speed
    hyperspace:`void main(){vec2 p=(gl_FragCoord.xy-f*r)/min(r.x,r.y);float a=atan(p.y,p.x),d=length(p);float v=smoothstep(.4,2.1,t),go=t*.35+pow(max(t-.4,0.),2.)*.55;vec3 c=vec3(0);for(float k=0.;k<5.;k++){float n=70.+k*46.,s=floor((a/6.2832+.5)*n),fa=fract((a/6.2832+.5)*n)-.5;float q=h1(vec2(s,k)),z=fract(q*7.+go*(.25+.4*h1(vec2(k,s))));float R0=pow(z,2.6)*1.7+.015,len=mix(.006,.42,v)*pow(z,1.4)+.002;float al=smoothstep(R0-len,R0,d)*smoothstep(R0+.004+.01*z,R0,d);float wd=exp(-fa*fa*mix(26.,9.,z)*(d*4.+.6));c+=al*wd*mix(vec3(.45,.65,1.),vec3(1.),q)*(.25+z)*step(.35,h1(vec2(s,k+9.)))*2.6;}c+=v*vec3(.12,.3,1.)*(.05/(d+.05))*(.7+.5*fb(vec2(a*3.,t*2.)));c+=v*vec3(.16,.22,.65)*pow(fb(vec2(a*2.5+.0,d*2.-t*2.6)),2.)*smoothstep(.0,.7,d);c+=vec3(.8,.9,1.)*exp(-pow((t-2.15)*4.,2.))*.7;gl_FragColor=vec4(aces(c),1);}`,
    // a real volume of fire and smoke
    airstrike:`void main(){vec2 p=(gl_FragCoord.xy*2.-r)/min(r.x,r.y);if(r.x>r.y*1.8)p*=.92;float T0=1.05,e=t-T0;vec3 c=vec3(.012,.014,.02)+vec3(.05,.045,.05)*fb(p*1.4+t*.05)*.5;vec2 o=vec2(.12,-.12);
if(e<0.){vec2 a=vec2(1.7,1.5),b=o,m=mix(a,b,clamp(t/T0,0.,1.)),dr=normalize(b-a);vec2 q=p-m;float al=dot(q,-dr),pe=abs(dot(q,vec2(-dr.y,dr.x)));float tr=step(0.,al)*exp(-pe*pe/(.0006+.004*al))*exp(-al*1.2);c+=tr*mix(vec3(1.,.8,.5),vec3(.32,.33,.36),smoothstep(0.,.35,al))*(.55+.9*fb(vec2(al*9.-t*9.,pe*30.)));c+=vec3(1.,.75,.4)*.004/(dot(q,q)+.0012);}
else{float R=1.35*(1.-exp(-e*2.6))+.14*e;vec3 ro=vec3(p-o-vec2(0,.16*e),-2.6),rd=normalize(vec3(p*.13,1.));float A=0.;vec3 S=vec3(0);float z=2.6-R*1.15;for(int i=0;i<30;i++){vec3 q=ro+rd*(z+float(i)*R*.077);float l=length(q)/R;if(l<1.2){vec3 qq=q;qq.xy=R(.7)*qq.xy;qq.xz=R(.6)*qq.xz;float n=f3(qq*(2.7/R+2.)+vec3(0,-e*1.1,e*.4));float de=smoothstep(.1,.42,n*.95+.42-l);if(de>.01){float hot=clamp((1.2-l*.95+(n-.45)*1.5)-e*.36,0.,1.6);vec3 fi=mix(vec3(.9,.12,.02),vec3(1.,.72,.25),smoothstep(.35,.95,hot))*pow(hot,2.4)*3.1;float sh=.35+.65*clamp(q.y/R*.6+.5,0.,1.);vec3 sm=vec3(.3,.27,.26)*sh*(.45+.9*n)+vec3(.5,.13,.03)*exp(-e*.8);float a=de*.24;S+=(1.-A)*a*(sm+fi);A+=(1.-A)*a;}}if(A>.97)break;}c=c*(1.-A)+S;float w=e*1.7,dd=length((p-o)*vec2(1.,2.6));c+=vec3(1.,.75,.5)*exp(-pow((dd-w)*13.,2.))*exp(-e*2.3)*.9;c+=vec3(1.,.8,.55)*exp(-e*7.)*2.2;c+=vec3(1.,.38,.1)*exp(-length(p-o)*1.5)*exp(-e*1.3)*.9;}gl_FragColor=vec4(aces(c),1);}`,
    // ice grows from the edges
    frozen:`vec4 vo(vec2 p){vec2 i=floor(p),g=fract(p);float a=9.,b=9.;vec2 m;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y),q=o+.1+.8*h2(i+o)-g;float e=dot(q,q);if(e<a){b=a;a=e;m=i+o;}else if(e<b)b=e;}return vec4(sqrt(b)-sqrt(a),h2(m),sqrt(a));}
void main(){vec2 uv=gl_FragCoord.xy/r,p=gl_FragCoord.xy/min(r.x,r.y);float g=smoothstep(0.,3.,t)-smoothstep(4.6,5.8,t)*1.05;vec2 w=vec2(fb(p*3.),fb(p*3.+9.))-.5;vec4 A=vo(p*3.2+w*.9),B=vo(p*9.+w*1.6+A.yz*3.),C=vo(p*26.+w*3.);vec2 c0=(uv-.5)*2.;float ed=1.-pow(pow(abs(c0.x),3.2)+pow(abs(c0.y),3.2),1./3.2);float k=ed*.62+w.x*.3+(B.y-.5)*.16+(C.y-.5)*.07;float gr=g*1.02-.1;float fr=smoothstep(0.,.05,gr-k);vec3 n=normalize(vec3((A.yz-.5)*.75+(B.yz-.5)*.7+(C.yz-.5)*.35+w*.5,1.));vec3 l=normalize(vec3(-.5+.5*sin(t*.5),.7,.75));float df=max(dot(n,l),0.),sp=pow(max(reflect(-l,n).z,0.),40.);float bk=smoothstep(.05,.0,A.x)*.9+smoothstep(.055,.0,B.x)*.5+smoothstep(.07,.0,C.x)*.16;float fz=fb(p*42.+w*6.);vec3 ice=mix(vec3(.04,.17,.33),vec3(.5,.77,.93),pow(df,2.2)*.8+fz*.28);ice+=vec3(.75,.93,1.)*(bk*.5+sp*.95);ice+=vec3(.5,.85,1.)*exp(-pow((gr-k-.02)*26.,2.))*.7;float tw=h1(floor(p*34.));vec2 sg=fract(p*34.)-.5;ice+=step(.965,tw)*pow(.5+.5*sin(t*4.+tw*900.),10.)*exp(-dot(sg,sg)*60.)*2.4;float dk=.72*smoothstep(0.,1.,t)*(1.-smoothstep(4.7,5.9,t));vec3 c=mix(vec3(.01,.025,.045),ice,fr);float a=max(fr*.96,dk);gl_FragColor=vec4(aces(c)*a,a);}`,
    // sunlight under water
    ocean:`float cau(vec2 u){vec2 p=mod(u*3.1416,6.28318)-250.;float c=0.;vec2 i=p;for(int n=0;n<4;n++){float k=t*(1.-3.2/float(n+4));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.0055),p.y/(cos(i.y+k)/.0055)));}c=1.17-pow(c/4.,1.4);return pow(clamp(abs(c),0.,1.12),8.);}
void main(){vec2 uv=gl_FragCoord.xy/r,p=gl_FragCoord.xy/min(r.x,r.y);float dp=smoothstep(0.,4.,t);vec3 c=mix(vec3(.0,.03,.075),vec3(.02,.33,.47),pow(uv.y,1.35));vec2 s=vec2(r.x/min(r.x,r.y)*.62,1.45),d=p-s;float a=atan(d.x,-d.y);float ray=0.;ray+=smoothstep(.35,.95,n2(vec2(a*17.+t*.35,t*.25)))*.7;ray+=smoothstep(.4,1.,n2(vec2(a*41.-t*.5,t*.3+5.)))*.4;c+=vec3(.42,.86,.92)*ray*pow(uv.y,1.1)*exp(-length(d)*.55)*1.05;float su=smoothstep(.66,1.,uv.y);vec2 sp=vec2((p.x-s.x)/(1.32-uv.y),1./(1.32-uv.y))*1.5;c+=vec3(.6,.95,1.)*cau(sp*.8+3.)*su*.75;float fl=smoothstep(.3,.0,uv.y);vec2 fp=vec2((p.x-s.x)/(uv.y+.22),1./(uv.y+.22));float sd=fb(fp*vec2(3.,2.));c=mix(c,vec3(.07,.2,.23)*(.5+sd)+vec3(.35,.7,.7)*cau(fp*1.1)*.55,fl*.85);for(float k=0.;k<34.;k++){vec2 q=vec2(h1(vec2(k,3.)),h1(vec2(k,8.)));q.y=fract(q.y+t*.018);q.x+=.02*sin(t*.6+k);vec2 g=(uv-q)*r/min(r.x,r.y);c+=vec3(.5,.85,.9)*exp(-dot(g,g)*mix(60000.,9000.,h1(vec2(k,5.))))*.35;}c*=1.-.45*length(uv-.5);gl_FragColor=vec4(aces(c*1.35),1);}`,
    // a turning spiral galaxy
    galaxy:`void main(){vec2 p=(gl_FragCoord.xy*2.-r)/min(r.x,r.y);if(r.x>r.y*1.8)p.x-=.35;vec3 c=stars(p*.5+3.,20.);c+=vec3(.05,.03,.1)*fb(p*1.5+5.);float z=mix(1.75,1.02,smoothstep(0.,5.,t));vec2 q=p*z;q=R(.45)*q;q.y*=2.35;float d=length(q),a=atan(q.y,q.x);float sw=a+2.7*log(d+.06)+t*.32;float arm=pow(.5+.5*cos(sw*2.),1.9);vec2 w=R(-2.7*log(d+.06)-t*.32)*q;float n=fb(w*5.),n1=fb(w*13.+3.),du=smoothstep(.42,.78,fb(w*6.5+9.))*smoothstep(.12,.4,d);float ds=exp(-d*1.75);vec3 co=mix(vec3(1.,.77,.47),vec3(.42,.58,1.),smoothstep(.1,.85,d));float L=ds*(.2+1.75*arm*(.35+n*1.3));c+=co*L*1.55*(1.-.72*du);c+=vec3(1.,.28,.45)*arm*ds*smoothstep(.62,.82,n1)*2.6*smoothstep(.15,.4,d);c+=vec3(1.,.85,.62)*(.045/(d*d*1.6+.03))*(1.-.35*du);float st=step(.972,h1(floor(w*95.)));c+=st*(.4+arm)*ds*vec3(.85,.9,1.)*2.*(.5+.5*sin(t*4.+h1(floor(w*95.)+1.)*60.));gl_FragColor=vec4(aces(c),1);}`,
    // melted gold
    gold:`float H(vec2 p){float a=t*.22;vec2 q=vec2(fb(p+a),fb(p+vec2(5.2,1.3)-a)),s=vec2(fb(p+2.6*q+vec2(1.7,9.2)+.6*a),fb(p+2.6*q+vec2(8.3,2.8)-.5*a));return fb(p+2.9*s);}
void main(){vec2 p=gl_FragCoord.xy/min(r.x,r.y)*.62;float e=.006,h=H(p),hx=H(p+vec2(e,0))-h,hy=H(p+vec2(0,e))-h;vec3 n=normalize(vec3(-hx/e*.5,-hy/e*.5,1.)),v=vec3(0,0,1),rf=reflect(-v,n);float en=.5+.5*sin(rf.y*5.+rf.x*3.+1.);float sky=smoothstep(-.35,.95,rf.y*.75+rf.x*.35);vec3 c=mix(vec3(.07,.025,.005),vec3(1.,.63,.17),sky*sky);c+=vec3(1.,.83,.45)*pow(max(dot(rf,normalize(vec3(.45,.65,.6))),0.),26.)*2.3;c+=vec3(1.,.6,.25)*pow(max(dot(rf,normalize(vec3(-.7,.15,.6))),0.),14.)*.9;c*=.55+.75*en;c*=.45+1.1*smoothstep(.2,.7,h);vec2 q=p*46.,sg=fract(q)-.5;float s=step(.985,h1(floor(q)))*pow(.5+.5*sin(t*5.+h1(floor(q)+3.)*50.),16.)*exp(-dot(sg,sg)*30.)*2.;c+=s*vec3(1.,.95,.7)*2.;gl_FragColor=vec4(aces(c*1.12),1);}`,
    // northern lights over a lake
    aurora:`vec3 sky(vec2 p){vec3 c=mix(vec3(.012,.03,.075),vec3(.002,.006,.024),clamp(p.y*1.1,0.,1.))+stars(p*1.3,17.);for(float j=0.;j<5.;j++){float y0=.1+.075*j+.13*(fb(vec2(p.x*1.25+j*3.7+t*.05,t*.09+j))-.5)*(1.+j*.25),d=p.y-y0,m=j/4.;float a=smoothstep(-.012,.022,d)*exp(-max(d,0.)*mix(9.,4.6,m));float ra=.22+1.5*pow(n2(vec2(p.x*44.+j*9.+t*.35+sin(p.x*5.+t*.3)*2.,t*.45+j)),1.6);float pa=smoothstep(.22,.72,fb(vec2(p.x*2.1-t*.11+j*5.,j+t*.05)));vec3 cc=mix(mix(vec3(.1,1.,.5),vec3(.1,.75,.95),m*.7),vec3(.62,.2,1.),smoothstep(.03,.26,d));c+=cc*a*ra*pa*mix(1.15,.6,m)*smoothstep(0.,1.6,t);}return c;}
float mt(float x){return .015+.17*fb(vec2(x*1.7+2.,1.))+.05*fb(vec2(x*9.,4.));}
void main(){vec2 p=gl_FragCoord.xy/r.y;float L=.22;vec3 c;if(p.y>L){vec2 q=vec2(p.x-r.x/r.y*.5,p.y-L);c=sky(q);float m=mt(p.x);if(q.y<m){float sn=smoothstep(.36,.62,fb(vec2(p.x*9.,q.y*17.))+(q.y-m*.55)*1.6);c=mix(vec3(.006,.012,.022),vec3(.07,.15,.19)*(.7+.6*fb(p*30.)),sn);}}else{float d=L-p.y;vec2 q=vec2(p.x-r.x/r.y*.5+(n2(vec2(p.x*22.,d*110.-t*1.6))-.5)*.05*(d*7.+.12),d*1.12);c=sky(q)*vec3(.62,.75,.85);if(q.y<mt(p.x))c=vec3(.006,.012,.02);c*=.85+.2*n2(vec2(p.x*14.,d*160.+t));c+=vec3(.1,.35,.3)*smoothstep(.006,.0,d)*.4;}gl_FragColor=vec4(aces(c*1.5),1);}`,
    // the dragon's breath: a jet of fire from its mouth (f)
    breath:`void main(){float u=sqrt(r.x*r.y);vec2 p=(gl_FragCoord.xy-f*r)/u;float br=smoothstep(1.75,2.1,t)*(1.-smoothstep(3.85,4.3,t)),hd=smoothstep(1.75,2.35,t)*1.5;vec2 a=normalize(vec2(1.,-.2));float s=dot(p,a),d=dot(p,vec2(-a.y,a.x));d-=s*s*.2;float w=.024+.42*s*(1.-.22*s);vec2 q=vec2(s*3.6-t*5.2,d/max(w,.02)*1.15+7.);vec2 e=vec2(fb(q*.9+vec2(-t*1.3,3.)),fb(q*.9+vec2(-t,9.)))-.5;float n=fb(q+e*1.9),m=fb(q*2.4+e*3.-vec2(t*4.,0.));float x=abs(d+e.y*w*.9)/max(w,.001);float v=(1.12-x*x)*(.42+n*.85+m*.35)-smoothstep(hd-.55,hd,s+e.x*.3)*1.4-s*.32;v*=smoothstep(-.015,.03,s)*br;vec3 c=vec3(1.,.1,.008)*smoothstep(.05,.5,v)*.75+vec3(1.,.34,.03)*smoothstep(.34,.9,v)*1.05+vec3(1.,.7,.2)*smoothstep(.66,1.2,v)*.8;c+=vec3(1.,.22,.03)*exp(-dot(p-a*.35,p-a*.35)*5.)*.22*br;c=aces(c*1.2);gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}`,
    // a wall of flames
    inferno:`void main(){vec2 uv=gl_FragCoord.xy/r,p=gl_FragCoord.xy/min(r.x,r.y);float up=smoothstep(0.,1.9,t)*(1.-.75*smoothstep(4.3,5.6,t));vec2 q=vec2(p.x*2.7,p.y*1.75-t*1.55);vec2 w=vec2(fb(q*1.3+vec2(0,-t*.7)),fb(q*1.3+vec2(5.2,-t*.5)));float n=fb(q+w*1.7),n1=fb(q*2.6+w*2.4-vec2(0,t*1.4));float hgt=uv.y/(up*1.12+.05);float v=(n*1.25+n1*.55)*1.22-hgt*1.3-.17+.16*(fb(q*3.4+w*3.-vec2(0,t*2.))-.5);float fl=smoothstep(.0,.62,v);vec3 c=vec3(.03,.006,.002);c+=vec3(1.,.13,.015)*smoothstep(-.05,.35,v)*.85;c+=vec3(1.,.44,.05)*smoothstep(.18,.62,v)*1.2;c+=vec3(1.,.82,.36)*smoothstep(.62,1.15,v)*.6;c+=vec3(.6,.1,.02)*exp(-hgt*1.7)*.3;for(float k=0.;k<44.;k++){float s=h1(vec2(k,1.)),z=h1(vec2(k,2.));float y=fract(z+t*(.28+.4*s));vec2 g=(uv-vec2(h1(vec2(k,floor(z+t*(.28+.4*s))))+.05*sin(t*3.+k*2.+y*6.),y))*r/min(r.x,r.y);g.y*=.45;c+=vec3(1.,.5,.12)*exp(-dot(g,g)*mix(70000.,26000.,s))*(1.-y)*up*2.6;}gl_FragColor=vec4(aces(c*1.15),1);}`
  };
  let GLC=null,GLX=null;const PROG={};
  function gl(){
    if(GLX||GLX===0)return GLX;GLC=document.createElement('canvas');GLX=GLC.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'})||0;if(!GLX)return 0;
    GLC.addEventListener('webglcontextlost',e=>{e.preventDefault();Object.keys(PROG).forEach(k=>delete PROG[k]);GLX=null;});
    const b=GLX.createBuffer();GLX.bindBuffer(GLX.ARRAY_BUFFER,b);GLX.bufferData(GLX.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),GLX.STATIC_DRAW);return GLX;
  }
  function program(id){
    const x=gl();if(!x)return null;if(id in PROG)return PROG[id];const mk=(k,s)=>{const o=x.createShader(k);x.shaderSource(o,s);x.compileShader(o);if(!x.getShaderParameter(o,x.COMPILE_STATUS)){console.error('Effect',id,x.getShaderInfoLog(o));return null;}return o;};
    const v=mk(x.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'),f=mk(x.FRAGMENT_SHADER,HEAD+GLSL[id]);if(!v||!f)return PROG[id]=null;
    const p=x.createProgram();x.attachShader(p,v);x.attachShader(p,f);x.bindAttribLocation(p,0,'a');x.linkProgram(p);if(!x.getProgramParameter(p,x.LINK_STATUS))return PROG[id]=null;return PROG[id]={p,r:x.getUniformLocation(p,'r'),f:x.getUniformLocation(p,'f'),t:x.getUniformLocation(p,'t')};
  }
  // Heavier pictures are drawn smaller and enlarged
  const DETAIL={blackhole:.62,airstrike:.55,aurora:.72,gold:.6,frozen:1};
  function shader(g,id,t,W,H,fx,fy,a){
    const p=program(id),x=GLX;if(!p){fill(g,W,H,'rgba(8,8,12,.8)');return;}const s=min(1.25,sqrt(230000*(DETAIL[id]||.85)/(W*H)))*(QUALITY),w=max(40,floor(W*s)),hh=max(40,floor(H*s));
    if(GLC.width!==w||GLC.height!==hh){GLC.width=w;GLC.height=hh;}x.viewport(0,0,w,hh);x.useProgram(p.p);x.enableVertexAttribArray(0);x.vertexAttribPointer(0,2,x.FLOAT,false,0,0);x.uniform2f(p.r,w,hh);x.uniform2f(p.f,fx/W,1-fy/H);x.uniform1f(p.t,t);x.clearColor(0,0,0,0);x.clear(x.COLOR_BUFFER_BIT);x.drawArrays(x.TRIANGLES,0,3);
    const k=g.globalAlpha;g.globalAlpha=k*a;g.imageSmoothingQuality='high';g.drawImage(GLC,0,0,W,H);g.globalAlpha=k;
  }
  let QUALITY=1;
  // ---- The dragon and the wolf are 3D models, rendered beforehand into one picture with 36 steps ----
  const FILM={dragonfire:['dragon.webp',[[0.0,205,210,341,295],[0.255,204,208,336,295],[0.51,201,207,329,296],[0.765,197,206,321,297],[1.02,190,207,315,295],[1.275,186,208,313,293],[1.393,186,208,312,295],[1.454,187,207,311,298],[1.514,189,206,310,302],[1.575,191,205,309,306],[1.636,193,204,307,310],[1.697,195,203,305,314],[1.757,197,202,303,318],[1.818,199,201,302,321],[1.879,200,201,303,322],[1.939,200,201,304,323],[2.164,200,202,308,324],[2.419,201,203,312,324],[2.674,201,205,317,324],[2.929,201,207,321,325],[3.184,201,208,324,325],[3.439,201,209,326,325],[3.694,201,210,327,325],[3.949,200,210,326,325],[4.057,200,210,326,324],[4.128,199,210,327,322],[4.198,198,211,329,318],[4.269,196,212,332,313],[4.34,194,214,334,309],[4.411,193,215,335,304],[4.482,192,216,336,300],[4.553,191,216,336,298],[4.635,190,216,335,298],[4.89,190,215,331,299],[5.145,189,214,327,300],[5.4,188,212,323,300]]],wolf:['wolf.webp',[[0.0,217,187,408,261],[0.236,215,187,406,259],[0.472,211,188,400,258],[0.708,206,189,389,259],[0.944,200,190,375,263],[1.18,194,191,360,267],[1.416,189,192,347,272],[1.652,186,192,337,276],[1.888,184,192,335,279],[1.948,184,191,336,281],[1.999,185,191,336,284],[2.051,185,191,336,288],[2.102,186,191,336,294],[2.153,187,190,335,299],[2.205,187,190,335,303],[2.256,188,190,335,306],[2.307,188,190,336,308],[2.501,188,189,340,309],[2.737,190,187,343,308],[2.973,193,186,346,307],[3.209,194,185,350,304],[3.445,196,184,354,302],[3.681,196,184,357,301],[3.917,197,185,360,300],[4.115,197,186,362,300],[4.18,196,186,364,298],[4.246,195,187,366,295],[4.311,194,187,368,290],[4.377,193,188,370,285],[4.443,192,188,372,280],[4.508,191,188,372,276],[4.574,190,188,372,274],[4.692,190,188,371,275],[4.928,190,188,369,278],[5.164,189,188,365,281],[5.4,188,188,361,282]]]},IMG={};
  function film(id){if(IMG[id])return IMG[id];const i=new Image();i.src=FILM[id][0];i.onerror=()=>{i.failed=true;};return IMG[id]=i;}
  // each step: its moment, then where the eye and the mouth are
  function stepOf(id,t){const P=FILM[id][1];let n=0;while(n<34&&P[n+1][0]<=t)n++;return[n,cl((t-P[n][0])/(P[n+1][0]-P[n][0]))];}
  let MIX=null;
  function frame(g,id,t,x,y,s,a){
    const i=film(id);if(!i.complete||!i.naturalWidth)return;if(!MIX){MIX=document.createElement('canvas');MIX.width=478;MIX.height=438;}
    const[n,k]=stepOf(id,t),m=MIX.getContext('2d');m.globalAlpha=1;for(const[f,al]of[[n,1],[n+1,k]]){m.globalAlpha=al;m.drawImage(i,(f%6)*480+1,floor(f/6)*440+1,478,438,0,0,478,438);}
    const o=g.globalAlpha,c=g.globalCompositeOperation;g.globalAlpha=o*a;g.globalCompositeOperation='lighten';g.imageSmoothingQuality='high';g.drawImage(MIX,x,y,480*s,440*s);g.globalAlpha=o;g.globalCompositeOperation=c;
  }
  const spot=(id,t)=>{const P=FILM[id][1],[n,k]=stepOf(id,t);return P[n].map((v,i)=>mix(v,P[n+1][i],k)).slice(1);};
  const F={
    // Smoke grenade; laser sights search and lock on the player
    smoke(g,t,W,H,fx,fy){
      const u=sqrt(W*H),k=env(t,0,1.1,4.7,6);shade(g,W,H,[[0,'#07090bE0'],[1,'#0d1114F2']],k);
      for(let i=0;i<46;i++){const b=h(i)*1.3,p=cl((t-b)/3.6),x=mix(W*.06,W*(.02+h(i,1)*1.05),out(p*1.25)),y=H*(1.02-h(i,2)*.95*out(p*1.1))-sin(t*.6+i)*H*.02,r=u*(.13+.3*out(p))*(.7+.6*h(i,3));puff(g,x,y,r,h(i,4)*T+t*(h(i,5)-.5)*.5,i%4===0?'92,100,108':i%4===1?'150,158,165':'56,62,69',.62*ease(p*5)*k);}
      add(g);const lock=ease((t-2.5)/.9);
      for(let i=0;i<4;i++){const on=env(t,.9+i*.22,1.2+i*.22,4.6,5);if(on<=0)continue;const sx=i%2?W*1.02:W*(.55+.2*i),sy=i%2?H*(.1+i*.22):-H*.03,ax=mix(W*(.5+.42*sin(t*1.7+i*1.9)),fx,lock),ay=mix(H*(.5+.4*sin(t*2.1+i*2.6)),fy,lock)+(lock<1?0:sin(t*30+i)*.4);
        g.beginPath();g.moveTo(sx,sy);g.lineTo(ax,ay);for(const[w,a]of[[.05,.07],[.016,.25],[.004,1]]){g.lineWidth=max(1,u*w*(w<.005?1:.6+.4*h(floor(t*20),i)));g.strokeStyle=`rgba(255,${w<.005?120:30},${w<.005?110:30},${a*on})`;g.stroke();}
        for(let j=0;j<7;j++){const q=fr(h(i,j)+t*.12);dot(g,mix(sx,ax,q),mix(sy,ay,q),u*.035,'255,60,50',.35*on);}dot(g,ax,ay,u*.055,'255,40,40',on);dot(g,ax,ay,u*.014,'255,235,230',on);}
      if(t>3.2&&t<5.2){const p=(t-3.2)/.45,R=u*mix(.42,.145,out(p)),a=env(t,3.2,3.4,4.7,5.2);g.save();g.translate(fx,fy);g.rotate((1-out(p))*1.4);g.beginPath();g.arc(0,0,R,0,T);glow(g,'255,45,45',u*.005,a);for(let i=0;i<4;i++){g.rotate(T/4);g.beginPath();g.moveTo(R*.78,0);g.lineTo(R*1.28,0);glow(g,'255,45,45',u*.007,a);}g.restore();const f=env(t,3.62,3.68,3.7,4.1);dot(g,fx,fy,u*.7,'255,60,50',f*.7);}
      over(g);
    },
    // Shots crack the glass, then it falls apart
    shattered(g,t,W,H,fx,fy){
      const u=sqrt(W*H),shots=[[.5,.72,.3],[.85,.38,.62],[1.1,.86,.68],[1.75,.22,.24],[1.95,.58,.46],[2.15,.1,.74],[2.35,.47,.14]],brk=3.05,b=t-brk,k=env(t,0,.35,5.2,6);
      shade(g,W,H,[[0,'#0a1016'],[1,'#05080b']],.72*k*(b>0?1-ease(b/1.6)*.8:1));
      if(b<0){g.save();const l=g.createLinearGradient(0,0,W,H);l.addColorStop(0,'rgba(170,215,255,.13)');l.addColorStop(.45,'rgba(170,215,255,.03)');l.addColorStop(.5,'rgba(220,240,255,.17)');l.addColorStop(.62,'rgba(170,215,255,.02)');l.addColorStop(1,'rgba(170,215,255,.1)');g.globalAlpha=k;fill(g,W,H,l);g.restore();
        shots.forEach(([at,px,py],s)=>{const a=t-at;if(a<0)return;const x=px*W,y=py*H,gr=out(a/.13),R=u*(.42+.3*h(s,1));g.lineCap='round';
          const n=13,sp=[];for(let i=0;i<n;i++){const an=(i+h(s,i)*.7)/n*T,pts=[[x,y]];for(let j=1;j<=6;j++){const r=R*(.35+.65*h(i,s+9))*j/6*gr,q=an+(h(i*7+j,s)-.5)*.28;pts.push([x+cos(q)*r,y+sin(q)*r]);}sp.push(pts);for(const[w,c]of[[3,'rgba(120,180,220,.16)'],[1.1,'rgba(235,248,255,.85)']]){g.beginPath();pts.forEach((q,j)=>j?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.lineWidth=w*u/420;g.strokeStyle=c;g.stroke();}}
          for(let r=1;r<4;r++){g.beginPath();for(let i=0;i<n;i++)if(h(i+r*5,s)>.28){const p=sp[i][r],q=sp[(i+1)%n][r];g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);}g.lineWidth=.8*u/420;g.strokeStyle='rgba(225,242,255,.55)';g.stroke();}
          g.fillStyle='rgba(235,248,255,.5)';for(let i=0;i<9;i++){const q=sp[i][1],z=sp[i+1][1];if(h(i,s+3)>.5){poly(g,[[x,y],q,z]);g.globalAlpha=.32;g.fill();g.globalAlpha=1;}}
          g.beginPath();for(let i=0;i<9;i++){const r=u*.019*(.75+.5*h(i,s));g.lineTo(x+cos(i*T/9)*r,y+sin(i*T/9)*r);}g.closePath();g.fillStyle='#020304';g.fill();
          add(g);dot(g,x,y,u*.34,'255,190,110',(1-a/.16)*1);dot(g,x,y,u*.12,'255,250,235',(1-a/.12));for(let i=0;i<12;i++){const p=a/.5;if(p<1){const q=h(i,s+20)*T;dot(g,x+cos(q)*u*.3*out(p)*h(i,s),y+sin(q)*u*.3*out(p)*h(i,s)+p*p*u*.12,u*.012,'255,210,140',1-p);}}over(g);});
      }else{const nx=W>H*1.8?13:8,ny=W>H*1.8?6:10,P=(i,j)=>[(i+(i&&i<nx?(h(i,j)-.5)*.8:0))*W/nx,(j+(j&&j<ny?(h(j,i+50)-.5)*.8:0))*H/ny];
        for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(const q of[0,1]){const a=P(i,j),z=P(i+1,j+1),m=q?P(i+1,j):P(i,j+1),cx=(a[0]+z[0]+m[0])/3,cy=(a[1]+z[1]+m[1])/3,id=i*31+j*7+q,dx=cx/W-.5,dy=cy/H-.4,dl=h(id,2)*.55+sqrt(dx*dx+dy*dy)*.35,p=max(0,b-dl);
          const y=cy+p*p*H*1.5-p*H*.18*h(id,4),x=cx+dx*p*W*.5;if(y>H*1.25)continue;g.save();g.translate(x,y);g.rotate((h(id)-.5)*p*7);g.scale(1,cos(p*(3+5*h(id,6))));const s=1-p*.15;poly(g,[a,m,z].map(v=>[(v[0]-cx)*s,(v[1]-cy)*s]));const l=.5+.5*sin(id+p*9);g.fillStyle=`rgba(${mix(70,215,l)},${mix(120,238,l)},${mix(155,255,l)},${mix(.12,.42,l)})`;g.fill();g.lineWidth=1.1*u/420;g.strokeStyle='rgba(240,250,255,.8)';g.stroke();g.restore();}
        add(g);dot(g,W/2,H*.4,u*1.3,'190,225,255',(1-b/.22)*.8);for(let i=0;i<70;i++){const p=b/(1+h(i));if(p<1){const x=h(i,1)*W+(h(i,2)-.5)*p*W*.3,y=h(i,3)*H-p*H*.2+p*p*H*1.1;dot(g,x,y,u*.012,'215,240,255',(1-p)*(.4+.6*abs(sin(t*18+i))));}}over(g);}
    },
    storm(g,t,W,H,fx,fy){
      const u=sqrt(W*H),k=env(t,0,1,4.8,6),S=[[1.15,.74,11],[1.9,.2,23],[2.75,.88,37],[3.3,.46,41],[4.1,.66,59]];let fl=0;S.forEach(([a])=>{const d=t-a;if(d>=0)fl=max(fl,exp(d));});function exp(d){return d<.42?pow(1-d/.42,2):0;}
      shade(g,W,H,[[0,`rgb(${8+fl*50},${12+fl*62},${26+fl*92})`],[.6,`rgb(${14+fl*40},${22+fl*55},${42+fl*75})`],[1,'#05080f']],.9*k);
      for(let i=0;i<34;i++){const L=i%3,x=fr(h(i)+t*(.018+.016*L))*1.5*W-W*.25,y=H*(-.06+.17*L+.2*h(i,1)),r=u*(.24+.2*h(i,2)),c=fl>.45?['150,175,225','112,135,190','80,98,150'][L]:['44,56,86','32,42,68','23,30,51'][L];puff(g,x,y,r,h(i,3)*T+t*.06,c,.85*k);}
      add(g);S.forEach(([a,x,s])=>{const d=t-a;if(d<0||d>.42)return;const q=exp(d)*k;bolt(g,W*x,-H*.03,W*(x+(h(s)-.5)*.3),H*(s===41?1.02:.85+.2*h(s,1)),s+floor(d*14),u*.0075,'105,150,255',q);dot(g,W*x,H*.08,u*.75,'120,160,255',q*.55);});
      g.lineCap='round';for(let L=0;L<2;L++){g.beginPath();for(let i=0;i<90;i++){const v=L?2.1:1.4,y=(fr(h(i,L)+t*v*(.8+.4*h(i,L+5)))*1.25-.15)*H,x=h(i,L+2)*W*1.2-y*.17,l=H*(L?.13:.075);g.moveTo(x,y);g.lineTo(x-l*.17,y+l);}g.lineWidth=max(.7,u*(L?.0028:.0016));g.strokeStyle=`rgba(${165+fl*90},${195+fl*60},255,${(L?.34:.2)*k*(1+fl)})`;g.stroke();}
      for(let i=0;i<26;i++){const p=fr(t*2.2+h(i)),x=h(floor(t*2.2+h(i)),i)*W;g.beginPath();g.ellipse(x,H*.985,u*.03*p,u*.007*p,0,0,T);g.lineWidth=1;g.strokeStyle=`rgba(190,215,255,${(1-p)*.6*k})`;g.stroke();}over(g);
    },
    // A real dragon comes out of the dark and breathes fire
    dragonfire(g,t,W,H,fx,fy){
      const u=sqrt(W*H),k=env(t,0,.5,5.3,6),wide=W>H*1.6,s=wide?H*1.32/440:max(H*1.02/440,W*1.12/480),bob=sin(t*1.4)*u*.008,x=(wide?W*.5-480*s*.62:W*.5-480*s*.56)+(1-out(t/1.8))*-W*.3,y=H*.53-440*s*.5+bob,p=spot('dragonfire',t),mx=x+p[2]*s,my=y+p[3]*s,ex=x+p[0]*s,ey=y+p[1]*s,br=env(t,1.75,2.1,3.9,4.35);
      g.save();g.globalAlpha=k;fill(g,W,H,'#000');add(g);for(let i=0;i<12;i++)puff(g,fr(h(i)+t*.03)*W*1.3-W*.15,H*(.35+.7*h(i,1)),u*(.35+.2*h(i,2)),i+t*.08,i%3?'44,10,5':'20,17,23',.2+.32*br);frame(g,'dragonfire',t,x,y,s,1);
      over(g);for(let i=0;i<7;i++)puff(g,fr(h(i,51)+t*.05)*W*1.4-W*.2,H*(1-.06*h(i,52)),u*.36,i-t*.1,'12,9,10',.55);add(g);dot(g,ex,ey,u*.05,'255,170,40',.35+.4*br);
      if(br>0){if(gl()){add(g);shader(g,'breath',t,W,H,mx,my,1);}else dot(g,mx+u*.1,my+u*.03,u*.6,'230,70,8',.34*br);}
      for(let i=0;i<55;i++){const q=fr(t*(.22+.3*h(i,31))+h(i,32));dot(g,h(i,33)*W+sin(t*2+i)*u*.05,H*(1.05-q*1.15),u*(.005+.008*h(i,34)),'255,160,60',(1-q)*(.25+.75*br)*(.5+.5*abs(sin(t*9+i))));}
      g.restore();
    },
    // A wolf watches from the dark: first the eyes, then the teeth
    wolf(g,t,W,H,fx,fy){
      const u=sqrt(W*H),k=env(t,0,.5,5.3,6),wide=W>H*1.6,s=wide?H*1.3/440:max(H*1.04/440,W*1.16/480),x=(wide?W*.6-480*s*.5:W*.5-480*s*.5)+sin(t*.9)*u*.006,y=H*.54-440*s*.5+sin(t*1.7)*u*.005,p=spot('wolf',t),ex=x+p[0]*s,ey=y+p[1]*s,mx=x+p[2]*s,my=y+p[3]*s,li=ease((t-.75)/1.1),gr=env(t,2,2.4,4.1,4.6),eye=ease((t-.25)/.4)*(1-.9*env(t,1.5,1.56,1.58,1.68));
      g.save();g.globalAlpha=k;fill(g,W,H,'#010203');add(g);dot(g,W*.78,H*.1,u*.95,'40,66,110',.3*li);for(let i=0;i<11;i++)puff(g,fr(h(i)+t*.035)*W*1.4-W*.2,H*(.25+.8*h(i,1)),u*(.34+.2*h(i,2)),i+t*.07,'22,32,48',.32*li);
      frame(g,'wolf',t,x,y,s,li);dot(g,ex,ey,u*(.028+.022*gr),'255,190,40',eye);dot(g,ex,ey,u*.13,'255,150,20',eye*(.32+.35*gr));if(li<.6)dot(g,ex,ey,u*.012,'255,240,170',eye*(1-li));
      for(let i=0;i<26;i++){const q=fr(t*.55+h(i,11)),a=gr*(1-q)*.3+li*.06*(1-q);puff(g,mx+u*(.05+.42*q)+(h(i,12)-.5)*u*.1*q,my-u*.12*q*q+(h(i,13)-.5)*u*.12*q,u*(.035+.17*q),i+t,'150,175,205',a);}
      for(let i=0;i<70;i++){const z=h(i,74),q=fr(h(i,71)+t*(.1+.2*z)),X=fr(h(i,73)+t*(.03+.07*z)+sin(t*.8+i)*.012)*W*1.1-W*.05;dot(g,X,q*H*1.1-H*.05,u*(.004+.017*z*z),'215,230,250',(.25+.6*z)*li);}
      over(g);for(let i=0;i<6;i++)puff(g,fr(h(i,51)+t*.04)*W*1.4-W*.2,H*(1.02-.05*h(i,52)),u*.36,i-t*.1,'5,8,13',.7);g.restore();
    },
    fireworks(g,t,W,H){
      const u=sqrt(W*H),k=env(t,0,.6,5.1,6);g.save();g.globalAlpha=k;shade(g,W,H,[[0,'#02030d'],[.7,'#0a0c24'],[1,'#1a1330']]);add(g);
      const S=[[.75,.5,.3,'255,200,90',1.25,0],[1.35,.2,.42,'90,190,255',.95,1],[1.75,.82,.36,'255,80,130',1,0],[2.4,.38,.24,'150,255,160',1.05,2],[2.75,.68,.5,'255,150,60',.85,1],[3.2,.5,.33,'255,225,150',1.6,3],[3.45,.13,.27,'200,120,255',.9,0],[3.7,.88,.24,'100,230,255',.95,2],[3.95,.32,.52,'255,90,90',.9,1]];
      S.forEach(([a,px,py,c,z,ty],s)=>{const X=px*W,Y=py*H,up=(t-a+.65)/.65;if(up>0&&up<1){const y=mix(H*1.03,Y,out(up));for(let i=0;i<16;i++)dot(g,X+sin(i*2+t*20)*u*.002,y+i*u*.011,u*.011*(1-i/16),'255,210,150',.9*(1-i/16));}
        const e=t-a;if(e<0||e>2.4)return;dot(g,X,Y,u*.75*z,c,.55*pow(cl(1-e/.35),2));const n=ty===3?170:ty===2?70:105;for(let i=0;i<n;i++){const q=(i+.5)/n,ph=i*2.39996,cz=1-2*q,sr=sqrt(1-cz*cz),v=u*.42*z*(ty===2?(.92+.08*h(i,s)):ty===1&&i%3===0?.5:(.82+.28*h(i,s))),life=1.25+.95*h(i,s+20)*(ty===3?1.25:1);if(e>life)continue;const f=1-e/life,cc=ty===1&&i%3===0?'255,255,255':ty===3?(i%2?c:'255,255,255'):c;
          g.beginPath();for(let j=0;j<6;j++){const w=max(0,e-j*.035*(ty===3?2.1:1)),d=v*(1-Math.exp(-w*2.6)),gx=X+cos(ph)*sr*d,gy=Y+sin(ph)*sr*d+w*w*u*.075;j?g.lineTo(gx,gy):g.moveTo(gx,gy);if(!j)dot(g,gx,gy,u*.013*(.5+f*.6),cc,f*(e>.8?.55+.45*sin(t*38+i*7):1));}g.lineWidth=u*.0024;g.strokeStyle=`rgba(${c},${.5*f})`;g.stroke();}});
      over(g);g.fillStyle='#04040c';for(let i=0;i<34;i++){const w=W/26*(1+h(i,3)),x=i*W/33-w/2,hh=H*(.05+.12*h(i,1));g.fillRect(x,H-hh,w,hh);}add(g);for(let i=0;i<90;i++){const x=h(i,5)*W,y=H*(1-.13*h(i,6));if(h(i,7)>.35)dot(g,x,y,u*.004,'255,205,130',.5+.5*h(floor(t*1.5+i),i));}g.restore();
    },
    // Cherry blossoms in soft evening light
    sakura(g,t,W,H){
      const u=sqrt(W*H),k=env(t,0,1,4.9,6),wd=.05+.04*sin(t*.7);g.save();g.globalAlpha=k;shade(g,W,H,[[0,'#2a1636'],[.55,'#7a3558'],[1,'#d98a86']],.93);add(g);dot(g,W*.8,H*.3,u*.9,'255,190,150',.55);
      for(let i=0;i<26;i++)dot(g,fr(h(i,3)+t*.008*(1+h(i)))*W*1.2-W*.1,H*h(i,4),u*(.05+.09*h(i,5)),i%2?'255,170,195':'255,215,180',.1+.1*sin(t+i));over(g);
      // branch
      g.lineCap='round';const B=(x,y,a,l,w,d)=>{const X=x+cos(a)*l,Y=y+sin(a)*l;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+cos(a-.25)*l*.5,y+sin(a-.25)*l*.5,X,Y);g.lineWidth=w;g.strokeStyle='#2b1420';g.stroke();const s=floor(x*7+d*13);if(d<5){B(X,Y,a-.42+.2*h(s)+sin(t*.8+d)*.012,l*.74,w*.66,d+1);if(d>0||1)B(X,Y,a+.38+.25*h(s,2)+sin(t*.9+d)*.014,l*.62,w*.52,d+1);}if(d>=2)for(let i=0;i<(d>3?2:1);i++)bloom(X+(h(s+i,5)-.5)*u*.05,Y+(h(s+i,6)-.5)*u*.05,u*(.019+.012*h(s+i,7)),s+i,d);};
      const bloom=(x,y,q,s,d)=>{g.save();g.translate(x,y);g.rotate(s);const l=g.createRadialGradient(0,0,0,0,0,q);l.addColorStop(0,'#ff8fb4');l.addColorStop(.45,'#ffc3d6');l.addColorStop(1,d>3?'#fff0f4':'#ffdbe6');g.fillStyle=l;for(let i=0;i<5;i++){g.rotate(T/5);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-q*.62,-q*.35,-q*.45,-q*1.02,-q*.08,-q*.92);g.lineTo(0,-q*.8);g.lineTo(q*.08,-q*.92);g.bezierCurveTo(q*.45,-q*1.02,q*.62,-q*.35,0,0);g.fill();}g.fillStyle='#d8406f';for(let i=0;i<6;i++){g.rotate(T/6);g.fillRect(-q*.02,-q*.34,q*.04,q*.3);g.beginPath();g.arc(0,-q*.36,q*.055,0,T);g.fillStyle='#ffe08a';g.fill();g.fillStyle='#d8406f';}g.restore();};
      B(-W*.03,H*.02,.42,u*.27,u*.03,0);B(W*1.04,-H*.02,2.55,u*.2,u*.022,1);
      for(let i=0;i<64;i++){const z=h(i,54),q=fr(h(i,51)+t*(.1+.13*z)),x=fr(h(i,53)+q*(.3+wd*3))*W*1.25-W*.12+sin(t*1.7+i)*u*.03,y=q*H*1.2-H*.1,s=u*(.009+.024*z*z),f=cos(t*(1.6+h(i,55))+i);g.save();if(z>.93)g.filter='none';g.globalAlpha=k*(.55+.45*z);g.translate(x,y);g.rotate(t*(.7+h(i,56))+i);g.scale(1,.25+.75*abs(f));const l=g.createLinearGradient(0,-s,0,s);l.addColorStop(0,f>0?'#fff2f6':'#ffc9d9');l.addColorStop(1,f>0?'#ff9dbd':'#e8779c');g.fillStyle=l;g.beginPath();g.moveTo(0,s);g.bezierCurveTo(-s*1.05,s*.3,-s*.85,-s*.9,-s*.16,-s);g.lineTo(0,-s*.78);g.lineTo(s*.16,-s);g.bezierCurveTo(s*.85,-s*.9,s*1.05,s*.3,0,s);g.fill();g.restore();}
      g.restore();
    },
    blackhole(g,t,W,H,fx,fy){shader(g,'blackhole',t,W,H,fx,fy,env(t,0,0.8,5.1,6));},
    magma(g,t,W,H,fx,fy){shader(g,'magma',t,W,H,fx,fy,env(t,0,0.7,5,6));},
    hyperspace(g,t,W,H,fx,fy){shader(g,'hyperspace',t,W,H,fx,fy,env(t,0,0.4,5.1,6));},
    airstrike(g,t,W,H,fx,fy){shader(g,'airstrike',t,W,H,fx,fy,env(t,0,0.25,4.9,6));add(g);const u=sqrt(W*H),e=t-1.05;if(e>0)for(let i=0;i<90;i++){const l=.7+1.2*h(i,1);if(e>l)continue;const a=h(i,2)*T,v=u*(.35+.9*h(i,3)),d=v*(1-Math.exp(-e*1.9)),x=W*.53+cos(a)*d,y=H*.56+sin(a)*d*.8+e*e*u*.22;g.beginPath();g.moveTo(x,y);g.lineTo(x-cos(a)*u*.03*(1-e/l),y-(sin(a)*.8+e*.3)*u*.03*(1-e/l));g.lineWidth=u*.0035;g.strokeStyle=`rgba(255,190,100,${1-e/l})`;g.stroke();dot(g,x,y,u*.012,'255,170,70',1-e/l);}over(g);},
    frozen(g,t,W,H,fx,fy){shader(g,'frozen',t,W,H,fx,fy,env(t,0,0.1,5.7,6));},
    ocean(g,t,W,H,fx,fy){shader(g,'ocean',t,W,H,fx,fy,env(t,0,0.9,5,6));},
    galaxy(g,t,W,H,fx,fy){shader(g,'galaxy',t,W,H,fx,fy,env(t,0,0.9,5,6));},
    gold(g,t,W,H,fx,fy){shader(g,'gold',t,W,H,fx,fy,env(t,0,0.8,5,6));},
    aurora(g,t,W,H,fx,fy){shader(g,'aurora',t,W,H,fx,fy,env(t,0,0.9,5,6));},
    inferno(g,t,W,H,fx,fy){shader(g,'inferno',t,W,H,fx,fy,env(t,0,0.5,5,6));},
    // Something wakes up in the deep
    abyss(g,t,W,H){
      const u=sqrt(W*H),k=env(t,0,.9,5,6);g.save();g.globalAlpha=k;shade(g,W,H,[[0,'#02070a'],[.6,'#03151b'],[1,'#010507']]);const cx=W*(W>H*1.8?.62:.56),cy=H*.47,R=u*.3;
      add(g);for(let i=0;i<9;i++)puff(g,W*h(i,1),H*h(i,2),u*.45,i+t*.05,'10,80,90',.3);over(g);
      const op=ease((t-1.1)/.5)*(1-.96*env(t,2.55,2.66,2.7,2.86))*(1-ease((t-4.75)/.35)),look=.28*(ease((t-1.9)/.25)-2*ease((t-2.95)/.22)+ease((t-3.75)/.25)),px=look*R,py=.06*R*sin(t*1.3);
      const lid=(o,s)=>{g.beginPath();g.moveTo(cx-R*1.18*s,cy);g.quadraticCurveTo(cx-R*.2,cy-R*1.32*o*s,cx+R*1.18*s,cy-R*.1);g.quadraticCurveTo(cx+R*.15,cy+R*1.15*o*s,cx-R*1.18*s,cy);g.closePath();};
      for(let i=7;i>0;i--){lid(.62+.1*op,1+i*.1);g.fillStyle=`rgb(${3+(7-i)*3},${16+(7-i)*6},${20+(7-i)*6})`;g.fill();g.lineWidth=u*.0022;g.strokeStyle='rgba(60,130,130,.22)';g.stroke();}
      if(op>.02){g.save();lid(op*.72,1);g.clip();const s=g.createRadialGradient(cx,cy,0,cx,cy,R*1.2);s.addColorStop(0,'#d7e6b0');s.addColorStop(.6,'#7f9a5a');s.addColorStop(1,'#1c2c1c');fill(g,W,H,s);g.lineWidth=u*.0016;for(let i=0;i<34;i++){const a=h(i)*T;g.beginPath();g.moveTo(cx+cos(a)*R*1.2,cy+sin(a)*R);g.quadraticCurveTo(cx+cos(a+.2)*R*.95,cy+sin(a+.1)*R*.7,cx+cos(a+.1*h(i,2))*R*.68,cy+sin(a)*R*.55);g.strokeStyle='rgba(150,25,20,.5)';g.stroke();}
        const ir=R*.56,X=cx+px,Y=cy+py,z=g.createRadialGradient(X,Y,ir*.1,X,Y,ir);z.addColorStop(0,'#fff27a');z.addColorStop(.42,'#ffb000');z.addColorStop(.8,'#c23c00');z.addColorStop(1,'#2a0800');g.fillStyle=z;g.beginPath();g.arc(X,Y,ir,0,T);g.fill();for(let i=0;i<72;i++){const a=i/72*T+h(i)*.05;g.beginPath();g.moveTo(X+cos(a)*ir*(.22+.1*h(i,1)),Y+sin(a)*ir*(.3));g.lineTo(X+cos(a)*ir*(.75+.22*h(i,2)),Y+sin(a)*ir*(.75+.22*h(i,2)));g.lineWidth=u*.0024;g.strokeStyle=i%2?'rgba(255,235,120,.5)':'rgba(90,20,0,.55)';g.stroke();}
        const w=mix(.34,.11,ease((t-1.5)/.4))+.04*sin(t*5)+.12*env(t,3.7,3.8,3.9,4.3);g.beginPath();g.moveTo(X,Y-ir*.86);g.quadraticCurveTo(X+ir*w*2,Y,X,Y+ir*.86);g.quadraticCurveTo(X-ir*w*2,Y,X,Y-ir*.86);g.fillStyle='#050100';g.fill();g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.ellipse(X-ir*.32,Y-ir*.38,ir*.13,ir*.085,-.6,0,T);g.fill();const sh=g.createLinearGradient(0,cy-R*.8,0,cy+R*.2);sh.addColorStop(0,'rgba(0,0,0,.85)');sh.addColorStop(1,'rgba(0,0,0,0)');fill(g,W,H,sh);g.restore();lid(op*.72,1);g.lineWidth=u*.014;g.strokeStyle='#071d20';g.stroke();add(g);dot(g,cx+px,cy,u*.75,'255,140,20',.3*op);over(g);}
      else{g.beginPath();g.moveTo(cx-R*1.18,cy);g.quadraticCurveTo(cx,cy+R*.22,cx+R*1.18,cy-R*.1);g.lineWidth=u*.012;g.strokeStyle='#010506';g.stroke();}
      const TT=[[0,1.05,.9,-.7],[.18,1.08,.75,-1.15],[.86,1.08,.85,-1.95],[1.04,.85,.8,-2.5],[-.04,.3,.62,.1],[1.05,.2,.66,3.05],[.5,1.1,.42,-1.5]],gr=ease(t/1.6)*(1-.25*ease((t-4.8)/.8));
      TT.forEach(([sx,sy,l,a0],q)=>{let x=sx*W,y=sy*H,a=a0;const n=46,L=u*l*gr/n,pts=[];for(let i=0;i<=n;i++){const s=i/n;pts.push([x,y,a,u*.058*pow(1-s,.85)+u*.003]);a+=(.03+.06*s)*sin(t*1.25+q*1.7+s*4)*(1+s)+(q%2?.028:-.028)*s*2.2;x+=cos(a)*L;y+=sin(a)*L;}
        for(let i=0;i<=n;i++){const[X,Y,A,w]=pts[i];g.beginPath();g.arc(X,Y,w,0,T);g.fillStyle='#020b0d';g.fill();}for(let i=0;i<=n;i++){const[X,Y,A,w]=pts[i];g.beginPath();g.arc(X+cos(A-1.57)*w*.16,Y+sin(A-1.57)*w*.16,w*.8,0,T);g.fillStyle=`rgb(${10+i*.4},${44+i*.9},${50+i})`;g.fill();}
        for(let i=2;i<n;i+=2){const[X,Y,A,w]=pts[i],e=q%2?1.57:-1.57;g.beginPath();g.ellipse(X+cos(A+e)*w*.5,Y+sin(A+e)*w*.5,w*.34,w*.24,A,0,T);g.fillStyle='#8fb9a4';g.fill();g.beginPath();g.ellipse(X+cos(A+e)*w*.5,Y+sin(A+e)*w*.5,w*.17,w*.11,A,0,T);g.fillStyle='#12343a';g.fill();}});
      add(g);for(let i=0;i<36;i++){const p=fr(t*(.13+.13*h(i,81))+h(i,82)),x=h(i,83)*W+sin(t*2+i)*u*.015,y=H*(1.05-p*1.15),r=u*(.004+.011*h(i,84));g.beginPath();g.arc(x,y,r,0,T);g.lineWidth=u*.0015;g.strokeStyle=`rgba(150,235,230,${.55*sin(p*PI)})`;g.stroke();}over(g);g.restore();
    },
    // Blades of light cut the card
    slash(g,t,W,H,fx,fy){
      const u=sqrt(W*H),k=env(t,0,.35,5,6),C=[[.55,-.1,.95,1.1,.08,'70,215,255'],[1,.02,-.05,.98,1.05,'255,60,150'],[1.4,-.1,.42,1.1,.62,'70,215,255'],[1.72,.75,-.1,.3,1.1,'255,60,150'],[2.5,-.12,1.08,1.12,-.08,'255,255,255']];
      const kick=C.reduce((a,c)=>{const d=t-c[0];return d>=0&&d<.3?max(a,1-d/.3):a;},0);shade(g,W,H,[[0,'#06060c'],[1,'#0b0714']],.82*k);g.save();g.translate((h(floor(t*40))-.5)*u*.03*kick,(h(floor(t*40),2)-.5)*u*.03*kick);add(g);
      C.forEach(([a,x0,y0,x1,y1,c],s)=>{const d=t-a;if(d<0)return;const big=s===4,p=out(d/.11),fade=pow(cl(1-(d-.1)/(big?2.1:1.7)),1.5)*k,X0=x0*W,Y0=y0*H,X=mix(X0,x1*W,p),Y=mix(Y0,y1*H,p),L=sqrt((x1*W-X0)**2+(y1*H-Y0)**2)||1,nx=-(y1*H-Y0)/L,ny=(x1*W-X0)/L,w=u*(big?.05:.026)*(1+3*pow(cl(1-d/.2),2))*(.25+.75*fade);
        for(const[m,al,cc]of[[4.5,.14,c],[2,.38,c],[1,.95,c],[.42,1,'255,255,255']]){g.beginPath();g.moveTo(X0,Y0);g.quadraticCurveTo((X0+X)/2+nx*w*m,(Y0+Y)/2+ny*w*m,X,Y);g.quadraticCurveTo((X0+X)/2-nx*w*m,(Y0+Y)/2-ny*w*m,X0,Y0);g.fillStyle=`rgba(${cc},${al*fade})`;g.fill();}
        dot(g,W/2,H/2,u*1.4,c,cl(1-d/.14)*(big?1:.5));
        for(let i=0;i<(big?70:30);i++){const e=d/(.45+.8*h(i,s));if(e>=1)continue;const q=h(i,s+11),v=u*(.1+.45*h(i,s+12))*(h(i,s+13)<.5?-1:1),sx=mix(X0,x1*W,q)+nx*v*out(e),sy=mix(Y0,y1*H,q)+ny*v*out(e)+e*e*u*.15;g.beginPath();g.moveTo(sx,sy);g.lineTo(sx-nx*v*.13*(1-e),sy-ny*v*.13*(1-e));g.lineCap='round';g.lineWidth=u*.0045*(1-e);g.strokeStyle=`rgba(${i%3?c:'255,255,255'},${1-e})`;g.stroke();}});
      g.restore();over(g);
      for(let i=0;i<46;i++){const p=fr(h(i,51)+t*(.12+.1*h(i,52))),a=env(t,2.5,3.2,4.9,6);if(a<=0)break;const x=fr(h(i,53)+p*.35)*W*1.1-W*.05+sin(t*1.6+i)*u*.03,y=p*H*1.15-H*.08,r=u*(.014+.012*h(i,54));g.save();g.globalAlpha=a;g.translate(x,y);g.rotate(t*(1+h(i,55))+i);g.scale(1,.35+.65*abs(sin(t*2.3+i)));g.beginPath();g.moveTo(0,r);g.bezierCurveTo(-r*1.2,0,-r*.6,-r*1.1,0,-r*.62);g.bezierCurveTo(r*.6,-r*1.1,r*1.2,0,0,r);g.fillStyle=i%3?'#ff6fae':'#ffd0e4';g.fill();g.restore();}
    },
    // The card gets hacked: falling code, a scan and broken colour blocks
    breach(g,t,W,H,fx,fy){
      const u=sqrt(W*H),k=env(t,0,.6,5,6),fs=max(9,u*.034),cols=Math.ceil(W/fs),bad=pow(abs(sin(t*2.7)*sin(t*7.3+1)),3)*(t>.7&&t<4.8?1:0);g.save();g.globalAlpha=k;shade(g,W,H,[[0,'#020806F0'],[1,'#03110cF5']]);g.font=`700 ${fs}px ui-monospace,Menlo,Consolas,monospace`;g.textAlign='center';g.textBaseline='middle';const A='01#$%&*+=<>/[]{}ABCDEF789RSXZ';
      for(let c=0;c<cols;c++){const v=.35+.55*h(c),hd=fr(h(c,1)+t*v*.55)*1.7*H-H*.1,n=floor(8+9*h(c,2));for(let i=0;i<n;i++){const y=floor(hd/fs-i)*fs;if(y<-fs||y>H+fs)continue;const a=1-i/n;g.fillStyle=i?`rgba(${40+20*a},${230},${150},${a*.75})`:'#eafff5';g.fillText(A[floor(h(c*31+floor(y/fs),floor(t*7*v+i*.3))*A.length)],(c+.5)*fs,y);}}
      add(g);const sy=(.5-.5*cos(cl((t-.8)/3.6)*T*1.5))*H,on=env(t,.8,1,4.2,4.5),l=g.createLinearGradient(0,sy-H*.3,0,sy);l.addColorStop(0,'rgba(0,255,170,0)');l.addColorStop(1,'rgba(0,255,170,.32)');g.globalAlpha=k*on;g.fillStyle=l;g.fillRect(0,sy-H*.3,W,H*.3);g.beginPath();g.moveTo(0,sy);g.lineTo(W,sy);glow(g,'0,255,170',u*.006);g.globalAlpha=k;
      const o=env(t,1.4,1.9,4.4,4.9);if(o>0){const R=u*.21;for(let r=0;r<3;r++){const m=R*(1+r*.24)*(1+.35*(1-o));g.save();g.translate(fx,fy);g.rotate((r%2?-1:1)*t*(.7+.3*r));for(let i=0;i<3+r;i++){g.beginPath();g.arc(0,0,m,i*T/(3+r),i*T/(3+r)+T/(3+r)*.62);glow(g,r===1?'255,70,90':'0,255,170',u*.0055,o);}g.restore();}for(let i=0;i<6;i++){const a=i*T/6+t*.3;g.beginPath();for(let j=0;j<7;j++)g.lineTo(fx+cos(a)*R*2.05+cos(j*T/6)*u*.03,fy+sin(a)*R*2.05+sin(j*T/6)*u*.03);g.lineWidth=u*.003;g.strokeStyle=`rgba(0,255,170,${o*(.3+.7*fr(t*1.5+i/6))})`;g.stroke();}}
      if(bad>.12)for(let i=0;i<15;i++){const s=floor(t*17),y=h(i,s)*H,hh=H*(.008+.05*h(i,s+1)),x=(h(i,s+2)-.3)*W,w=W*(.12+.6*h(i,s+3));g.fillStyle=`rgba(${['255,30,80','0,255,190','70,90,255'][i%3]},${.42*bad})`;g.fillRect(x,y,w,hh);g.fillRect(x+u*.03,y+hh*.4,w*.5,hh*.5);}
      over(g);g.fillStyle='rgba(0,0,0,.2)';for(let y=(t*24)%4;y<H;y+=4)g.fillRect(0,y,W,1.3);g.restore();
    },
    // Cup winners: rays, gold rain and a crown of light
    champion(g,t,W,H,fx,fy){
      const u=sqrt(W*H),k=env(t,0,.8,4.9,6);g.save();g.globalAlpha=k;shade(g,W,H,[[0,'#1a0e02E6'],[1,'#2b1703F0']]);add(g);const cx=W*.5,cy=H*.42;
      for(let i=0;i<22;i++){const a=i/22*T+t*.16,w=.055+.045*sin(i*2.3+t),R=W+H,l=g.createRadialGradient(cx,cy,0,cx,cy,u*1.15);l.addColorStop(0,`rgba(255,205,90,${.3+.16*sin(t*2+i)})`);l.addColorStop(1,'rgba(255,170,40,0)');poly(g,[[cx,cy],[cx+cos(a-w)*R,cy+sin(a-w)*R],[cx+cos(a+w)*R,cy+sin(a+w)*R]]);g.fillStyle=l;g.fill();}
      dot(g,cx,cy,u*.8,'255,190,70',.6);over(g);const z=u*.0066*out((t-.6)/.5)*(1+.04*sin(t*2.6)),sh=fr(t*.42)*1.7-.35;g.save();g.translate(cx,cy);g.scale(z,z);const c=g.createLinearGradient(-30,-20,30,20);c.addColorStop(0,'#a8650a');c.addColorStop(cl(sh-.14,0,.98),'#ffc83a');c.addColorStop(cl(sh,.01,.99),'#ffffff');c.addColorStop(1,'#b26d0c');g.fillStyle=c;g.lineJoin='round';g.lineWidth=1.4;g.strokeStyle='#5d3703';
      for(const m of[-1,1]){g.save();g.scale(m,1);g.beginPath();g.moveTo(15,-20);g.bezierCurveTo(31,-23,29,-1,11,1);g.lineTo(11,-3);g.bezierCurveTo(23,-5,24,-17,15,-15.500);g.closePath();g.fill();g.stroke();g.restore();}
      g.beginPath();g.moveTo(-17,-25);g.lineTo(17,-25);g.bezierCurveTo(17,-3,11,5,3.500,8);g.lineTo(3.500,15);g.lineTo(11,19);g.lineTo(11,24);g.lineTo(-11,24);g.lineTo(-11,19);g.lineTo(-3.500,15);g.lineTo(-3.500,8);g.bezierCurveTo(-11,5,-17,-3,-17,-25);g.closePath();g.fill();g.stroke();g.beginPath();for(let i=0;i<10;i++){const r=i%2?3:7,a=-PI/2+i*PI/5;g.lineTo(cos(a)*r,-12+sin(a)*r);}g.closePath();g.fillStyle='#7a4705';g.fill();g.restore();
      for(let i=0;i<110;i++){const p=fr(h(i)+t*(.17+.2*h(i,1))),x=h(i,2)*W+sin(t*2+i)*u*.035,y=p*H*1.15-H*.07,s=u*(.007+.01*h(i,3)),f=cos(t*(3+4*h(i,4))+i);g.save();g.translate(x,y);g.rotate(i+t);g.scale(1,f);g.fillStyle=f>0?['#ffe08a','#ffc02e','#ffffff','#ff7a2f'][i%4]:'#9a5e08';g.fillRect(-s,-s*.55,s*2,s*1.1);g.restore();}
      add(g);for(let i=0;i<16;i++){const p=fr(t*.8+i/16),q=floor(t*.8+i/16),x=h(q,i)*W,y=h(q,i+30)*H,s=u*.05*sin(p*PI);dot(g,x,y,s,'255,215,120',.9);g.fillStyle=`rgba(255,255,255,${sin(p*PI)})`;g.beginPath();for(let j=0;j<8;j++){const r=j%2?s*.1:s*.75;g.lineTo(x+cos(j*T/8)*r,y+sin(j*T/8)*r);}g.closePath();g.fill();}over(g);g.restore();
    }
  };
  // Quiet particles between two plays: [colour, direction, size, amount]
  const REST={smoke:['200,205,212',-.25,.02,9],shattered:['215,238,255',.5,.006,16],storm:['160,195,255',2.6,.006,22],wolf:['230,242,255',.35,.011,24],dragonfire:['255,150,50',-.5,.01,22],abyss:['130,230,225',-.3,.008,16],slash:['255,120,180',.35,.012,14],breach:['60,255,170',.9,.008,16],blackhole:['255,190,120',.2,.006,14],magma:['255,120,40',-.5,.009,20],hyperspace:['170,205,255',.3,.006,18],airstrike:['255,150,70',-.35,.008,16],frozen:['215,240,255',.3,.009,20],ocean:['150,235,235',-.25,.009,16],galaxy:['190,200,255',.12,.007,22],gold:['255,205,90',-.2,.009,18],aurora:['120,255,190',-.12,.009,14],inferno:['255,130,40',-.6,.009,24],fireworks:['255,215,130',.35,.007,18],sakura:['255,175,205',.4,.013,14],champion:['255,205,90',.4,.011,22]};
  function rest(g,id,t,W,H,a){const[c,v,s,n]=REST[id],u=sqrt(W*H);g.save();add(g);for(let i=0;i<n;i++){const p=fr(h(i,91)+t*abs(v)*(.14+.14*h(i,92))),y=(v>0?p:1-p)*H*1.1-H*.05,x=fr(h(i,93)+sin(t*.7+i)*.02)*W;dot(g,x,y,u*s*(.8+.9*h(i,94)),c,.75*a*sin(p*PI));}g.restore();}
  // now = seconds since the card was opened; the show repeats every 16 seconds
  function draw(g,id,now,W,H,fx=W*.2,fy=H*.45,always=false){
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,g.canvas.width,g.canvas.height);if(!F[id])return;g.setTransform(g.canvas.width/W,0,0,g.canvas.height/H,0,0);g.globalAlpha=1;over(g);
    const t=now%(always?LEN+.6:16);if(t<LEN){g.save();F[id](g,t,W,H,fx,fy);g.restore();}if(!always)rest(g,id,now,W,H,t<LEN?1-env(t,0,.6,LEN-1,LEN):1);
  }
  // ready: the picture of a 3D animal has arrived. quality: 1 is best, slower phones get less.
  const ready=id=>{if(!FILM[id])return true;const i=film(id);return i.failed||i.complete&&i.naturalWidth>0;};
  return{draw,ready,quality(q){QUALITY=q;},has:id=>Object.hasOwn(F,id),ids:Object.keys(F),LEN,still:{smoke:3.6,shattered:2.6,storm:1.2,wolf:3,dragonfire:3,blackhole:4.4,magma:3.4,hyperspace:3.1,airstrike:1.75,frozen:2.1,ocean:3,galaxy:4.2,gold:3,aurora:3.4,inferno:3,fireworks:3.55,sakura:3,abyss:2.2,slash:2.56,breach:3,champion:2.4}};
})();
