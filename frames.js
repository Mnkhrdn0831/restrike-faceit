/* RS-FACEIT avatar frames. Every frame is a pure function of time, drawn on one canvas over the avatar.
   Unit space: the avatar has radius 1, the canvas shows -1.6 … 1.6. */
window.RSFrames=(()=>{
  const T=Math.PI*2,{sin,cos,abs,floor,max,min,pow}=Math;
  const h=(i,k=0)=>{const x=sin(i*127.1+k*311.7)*43758.5453;return x-floor(x);};
  const fr=x=>x-floor(x),mix=(a,b,p)=>a+(b-a)*p;
  const sprites={};
  const sprite=c=>{if(sprites[c])return sprites[c];const s=document.createElement('canvas');s.width=s.height=64;const g=s.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,`rgba(${c},1)`);r.addColorStop(.35,`rgba(${c},.45)`);r.addColorStop(1,`rgba(${c},0)`);g.fillStyle=r;g.fillRect(0,0,64,64);return sprites[c]=s;};
  const dot=(g,x,y,r,c,a=1)=>{g.globalAlpha=max(0,min(1,a));g.drawImage(sprite(c),x-r,y-r,r*2,r*2);g.globalAlpha=1;};
  const glow=(g,c,w,core='255,255,255',a=1)=>{for(const[k,q]of[[6,.1],[3,.2],[1.5,.55]]){g.lineWidth=w*k;g.strokeStyle=`rgba(${c},${q*a})`;g.stroke();}g.lineWidth=w*.55;g.strokeStyle=`rgba(${core},${.95*a})`;g.stroke();};
  const arc=(g,r,a=0,b=T)=>{g.beginPath();g.arc(0,0,r,a,b);};
  const add=g=>{g.globalCompositeOperation='lighter';},over=g=>{g.globalCompositeOperation='source-over';};
  const poly=(g,p)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();};
  const spark=(g,x,y,s,c,a)=>{dot(g,x,y,s*1.1,c,a*.8);g.fillStyle=`rgba(255,255,255,${max(0,a)})`;g.beginPath();for(let i=0;i<8;i++){const r=i%2?s*.13:s,k=i*T/8;g.lineTo(x+cos(k)*r,y+sin(k)*r);}g.closePath();g.fill();};
  const metal=(g,r,w,cols,rot)=>{const c=g.createConicGradient(rot,0,0);cols.forEach((q,i)=>c.addColorStop(i/(cols.length-1),q));arc(g,r);g.lineWidth=w;g.strokeStyle=c;g.stroke();};

  const F={
    inferno(g,t,q){
      add(g);
      for(const[c,k,al]of[['190,20,5',1,.75],['255,95,10',.72,.8],['255,205,80',.42,.9]]){const m=q?34:20;for(let i=0;i<m;i++){const a=i/m*T,fl=.5+.5*sin(t*(6+h(i)*5)+i*2.4)*sin(t*3.1+i),up=.62+.38*max(-.4,-sin(a)),l=(.16+.36*fl)*k*up,wd=T/m*.85,x=cos(a),y=sin(a),tx=x*(1.04+l)+sin(t*5+i)*.05*k,ty=y*(1.04+l)-l*.45;
        g.beginPath();g.moveTo(cos(a-wd)*1.02,sin(a-wd)*1.02);g.quadraticCurveTo(cos(a-wd*.45)*(1.04+l*.55),sin(a-wd*.45)*(1.04+l*.55),tx,ty);g.quadraticCurveTo(cos(a+wd*.6)*(1.04+l*.4),sin(a+wd*.6)*(1.04+l*.4),cos(a+wd)*1.02,sin(a+wd)*1.02);g.closePath();g.fillStyle=`rgba(${c},${al*.62})`;g.fill();}}
      arc(g,1.03);glow(g,'255,70,10',.06,'255,225,150');
      const n=q?90:30;
      for(let i=0;i<n;i++){const p=fr(t*(.55+h(i)*.6)+h(i,1)),a=h(i,2)*T+sin(t*1.7+i)*.09,lift=p*p*(.34+.34*max(0,-sin(a))),r=1.05+p*.3,x=cos(a)*r+sin(t*4+i)*.03*p,y=sin(a)*r-lift,s=(.2+.14*h(i,3))*(1-p*.75);
        dot(g,x,y,s,p<.28?'255,190,70':p<.6?'255,95,15':'200,20,10',(1-p)*(p<.08?p/.08:1)*.85);}
      for(let i=0;i<(q?26:6);i++){const p=fr(t*(.35+h(i,7)*.4)+h(i,8)),a=h(i,9)*T,x=cos(a)*1.1+sin(t*3+i*2)*.1*p,y=sin(a)*1.1-p*.9;dot(g,x,y,.035*(1-p*.5),'255,200,110',1-p);}
    },
    thunder(g,t,q){
      add(g);const k=floor(t*16),fl=pow(max(0,sin(t*2.3)*sin(t*5.1+1)),6);
      for(let L=0;L<3;L++){const n=q?64:30;g.beginPath();for(let i=0;i<=n;i++){const j=i%n,a=j/n*T,r=1.08+(h(j+k*17,L)-.5)*(.11+L*.05);g.lineTo(cos(a)*r,sin(a)*r);}g.closePath();glow(g,L?'70,120,255':'60,200,255',L?.013:.024,'225,245,255',L?.65:1);}
      for(let b=0;b<(q?6:3);b++){const kb=floor(t*7+b*.37),on=h(kb,b+20);if(on<.42)continue;let a=h(kb,b)*T,r=1.08;g.beginPath();g.moveTo(cos(a)*r,sin(a)*r);for(let i=0;i<6;i++){a+=(h(kb+i,b+3)-.5)*.34;r+=.075;g.lineTo(cos(a)*r,sin(a)*r);}glow(g,'110,170,255',.022,'255,255,255',on);dot(g,cos(a)*r,sin(a)*r,.13,'150,200,255',on);}
      arc(g,1.08);g.lineWidth=.42;g.strokeStyle=`rgba(80,150,255,${.07+fl*.4})`;g.stroke();
    },
    void(g,t,q){
      over(g);arc(g,1.07);g.lineWidth=.15;g.strokeStyle='#0a0014';g.stroke();add(g);
      for(let i=0;i<(q?90:30);i++){const p=fr(t*(.18+h(i)*.2)+h(i,1)),r=1.55-p*.48,a=h(i,2)*T+t*.7+p*p*5;g.beginPath();g.arc(0,0,r,a,a+.12+.5*p);g.lineCap='round';g.lineWidth=.012+.02*p;g.strokeStyle=i%3?`rgba(150,70,255,${p*.8})`:`rgba(255,70,190,${p*.8})`;g.stroke();}
      const c=g.createConicGradient(t*2.2,0,0);[['rgba(120,40,255,0)',0],['rgba(150,60,255,.9)',.3],['rgba(255,90,210,1)',.48],['rgba(255,255,255,1)',.52],['rgba(120,40,255,0)',.56],['rgba(120,40,255,0)',1]].forEach(([k,p])=>c.addColorStop(p,k));
      for(const[w,a]of[[.26,.25],[.11,.6],[.045,1]]){arc(g,1.05);g.lineWidth=w;g.strokeStyle=c;g.globalAlpha=a;g.stroke();}g.globalAlpha=1;
      g.save();g.rotate(-.42);for(const[w,a]of[[.12,.18],[.045,.55],[.014,1]]){g.beginPath();g.ellipse(0,0,1.5,.36,0,.12,Math.PI-.12);g.lineWidth=w;g.strokeStyle=`rgba(215,140,255,${a})`;g.stroke();g.beginPath();g.ellipse(0,0,1.5,.36,0,Math.PI+.72,Math.PI+.12,true);g.stroke();g.beginPath();g.ellipse(0,0,1.5,.36,0,-.72,-.12);g.stroke();}
      for(let i=0;i<(q?9:4);i++){const a=fr(t*.35+i/9)*Math.PI;dot(g,cos(a)*1.5,sin(a)*.36,.07,'255,215,255',sin(a));}g.restore();
    },
    frost(g,t,q){
      over(g);const n=q?22:14;
      for(let i=0;i<n;i++){const a=i/n*T+h(i)*.12,len=1.17+h(i,1)*.33,w=.1+.05*h(i,2),sh=.5+.5*sin(t*1.6-a*2);g.save();g.rotate(a);
        poly(g,[[1,-w],[len-.09,-w*.45],[len,0],[1,0]]);g.fillStyle=`rgb(${mix(130,225,sh)},${mix(195,245,sh)},255)`;g.fill();
        poly(g,[[1,0],[len,0],[len-.07,w*.5],[1,w]]);g.fillStyle=`rgb(${mix(35,90,sh)},${mix(105,170,sh)},${mix(200,245,sh)})`;g.fill();g.restore();}
      metal(g,1.04,.09,['#e9fbff','#5fb4ee','#ffffff','#2f7fd0','#bfeaff','#e9fbff'],t*.5);
      add(g);arc(g,1.04);g.lineWidth=.35;g.strokeStyle='rgba(90,180,255,.13)';g.stroke();
      for(let i=0;i<(q?34:9);i++){const p=fr(t*(.13+h(i,4)*.14)+h(i,5)),x=(h(i,6)-.5)*3+sin(t+i)*.12,y=-1.55+p*3.1;if(x*x+y*y<1.1)continue;dot(g,x,y,.03+.035*h(i,7),'205,238,255',sin(p*Math.PI));}
      for(let i=0;i<5;i++){const p=fr(t*.45+i*.2),k=floor(t*.45+i*.2),a=h(k,i)*T;spark(g,cos(a)*1.2,sin(a)*1.2,.19*sin(p*Math.PI),'150,215,255',sin(p*Math.PI));}
    },
    dragon(g,t,q){
      const head=t*.85,n=q?96:52,len=5.35,pt=s=>{const a=head-s*len,r=1.13+sin(s*15-t*4)*.055;return[cos(a)*r,sin(a)*r,a];};
      add(g);arc(g,1.05);g.lineWidth=.5;g.strokeStyle='rgba(20,255,140,.07)';g.stroke();arc(g,1.02);glow(g,'20,190,100',.014,'170,255,200',.7);over(g);
      for(let i=n;i>=0;i--){const s=i/n,[x,y,a]=pt(s),w=.125*pow(1-s,.6)*1.2*(s<.05?.8+s*4:1)+.012;g.save();g.translate(x,y);g.rotate(a);
        if(i%4===0&&s>.05){poly(g,[[w*.6,-.05],[w+.12*(1-s*.7),.035],[w*.6,.05]]);g.fillStyle='#ffb22e';g.fill();}
        g.beginPath();g.ellipse(0,0,w,.062,0,0,T);const lit=.5+.5*sin(s*30-t*6);g.fillStyle=`rgb(${mix(4,50,lit)},${mix(82,205,lit)},${mix(52,112,lit)})`;g.fill();
        g.beginPath();g.ellipse(-w*.55,0,w*.33,.05,0,0,T);g.fillStyle='#d9f7a0';g.globalAlpha=.75;g.fill();g.globalAlpha=1;g.restore();}
      const[x,y,a]=pt(0);g.save();g.translate(x,y);g.rotate(a+Math.PI/2);g.scale(1.3,1.3);const jaw=.05+.05*max(0,sin(t*2.2));
      g.lineCap='round';g.strokeStyle='#ffd05a';g.lineWidth=.035;g.beginPath();g.moveTo(-.05,-.1);g.quadraticCurveTo(-.2,-.23,-.35,-.2);g.moveTo(-.03,.09);g.quadraticCurveTo(-.18,.2,-.32,.16);g.stroke();
      g.lineWidth=.014;g.beginPath();g.moveTo(.22,-.05);g.quadraticCurveTo(.1,-.3+sin(t*5)*.04,-.12,-.33);g.moveTo(.22,.05);g.quadraticCurveTo(.12,.27+sin(t*5+1)*.04,-.08,.3);g.stroke();
      poly(g,[[-.12,.0],[.02,.13],[.2,.09+jaw],[.29,.05+jaw],[.1,.02]]);g.fillStyle='#0a6b43';g.fill();
      poly(g,[[-.14,.06],[-.1,-.12],[.06,-.15],[.2,-.09],[.33,-.055],[.34,.0],[.16,.035],[0,.09]]);g.fillStyle='#23b36b';g.fill();
      poly(g,[[.24,.01],[.265,.065],[.285,.005]]);g.fillStyle='#fff';g.fill();
      add(g);dot(g,.08,-.065,.1,'255,190,30',1);g.fillStyle='#fff3b0';g.beginPath();g.ellipse(.08,-.065,.032,.018,.3,0,T);g.fill();
      const br=max(0,sin(t*2.2));for(let i=0;i<(q?26:8);i++){const p=fr(t*2+h(i));dot(g,.34+p*.5,.03+(h(i,1)-.5)*.34*p,.05+.13*p,p<.4?'255,215,90':'255,90,15',(1-p)*br*.8);}g.restore();
    },
    phoenix(g,t,q){
      add(g);arc(g,1.05);glow(g,'255,140,20',.04,'255,240,190');
      const flap=sin(t*2.6);
      for(const m of[-1,1]){g.save();g.scale(m,1);over(g);
        for(let L=0;L<2;L++)for(let i=0;i<7;i++){const z=i/6,lag=sin(t*2.6-z*.9)*.16,a=mix(-1.22,.62,z)+lag*(1-z*.5),l=(L?.38:.6)*(1-z*.42),bx=.98+.03*L,by=mix(-.36,.5,z);g.save();g.translate(bx*cos(by*.62),by);g.rotate(a);
          const f=g.createLinearGradient(0,0,l,0);f.addColorStop(0,L?'#fff0b0':'#ffbf3d');f.addColorStop(.5,L?'#ffb02a':'#ff6a13');f.addColorStop(1,L?'#ff7a18':'#c3140c');g.fillStyle=f;g.beginPath();g.moveTo(0,-.05);g.quadraticCurveTo(l*.6,-.13,l,0);g.quadraticCurveTo(l*.55,.09,0,.06);g.fill();g.strokeStyle='rgba(255,245,200,.55)';g.lineWidth=.009;g.beginPath();g.moveTo(.02,0);g.lineTo(l*.85,-.01);g.stroke();
          if(!L){add(g);dot(g,l,0,.13,'255,110,20',.55+.3*sin(t*5+i));over(g);}g.restore();}
        g.restore();}
      add(g);for(let i=0;i<(q?44:10);i++){const p=fr(t*(.3+h(i)*.3)+h(i,1)),s=h(i,2)<.5?-1:1,x=s*(1.02+h(i,3)*.45)+sin(t*2+i)*.05,y=.55-h(i,4)*.9+p*.75;dot(g,x,y,.05*(1-p),'255,170,60',(1-p)*(.6+.4*flap));}
      for(let i=0;i<(q?26:9);i++){const p=fr(t*(.7+h(i)*.5)+h(i,5)),a=-Math.PI/2+(h(i,6)-.5)*1.3,r=1.05;dot(g,cos(a)*r,sin(a)*r-p*.42,.15*(1-p*.7),p<.35?'255,215,110':'255,100,15',(1-p)*.8);}
    },
    crosshair(g,t,q){
      add(g);const c='0,255,170';arc(g,1.06);glow(g,c,.018);
      g.save();g.rotate(t*.6);for(let i=0;i<60;i++){g.save();g.rotate(i*T/60);g.fillStyle=`rgba(${c},${i%5?.4:.95})`;g.fillRect(1.13,-.008,i%5?.045:.09,.016);g.restore();}g.restore();
      g.save();g.rotate(-t*1.1);for(let i=0;i<3;i++){arc(g,1.33,i*T/3,i*T/3+1.25);g.lineCap='butt';glow(g,c,.03,'220,255,245',.9);}g.restore();
      g.save();g.rotate(t*2.4);const s=g.createConicGradient(0,0,0);s.addColorStop(0,`rgba(${c},0)`);s.addColorStop(.7,`rgba(${c},0)`);s.addColorStop(1,`rgba(${c},.75)`);arc(g,1.19);g.lineWidth=.25;g.strokeStyle=s;g.stroke();g.restore();
      const cyc=fr(t*.45),lock=cyc<.35?1-pow(1-cyc/.35,3):cyc>.9?1-(cyc-.9)/.1:1,d=mix(1.56,1.4,lock),red=cyc>.37&&cyc<.88,cc=red?'255,60,60':c;
      g.save();g.rotate((1-lock)*.8);for(let i=0;i<4;i++){g.save();g.rotate(i*T/4);g.beginPath();g.moveTo(d,0);g.lineTo(d-.24,0);glow(g,cc,.034);g.restore();g.save();g.rotate(i*T/4+T/8);g.beginPath();g.moveTo(d+.06,-.15);g.lineTo(d+.12,0);g.lineTo(d+.06,.15);glow(g,cc,.022);g.restore();}g.restore();
      if(red){const p=(cyc-.37)/.51;arc(g,1.05+p*.5);g.lineWidth=.05*(1-p);g.strokeStyle=`rgba(255,60,60,${(1-p)*.9})`;g.stroke();}
    },
    comet(g,t,q){
      add(g);const c=g.createConicGradient(t*.6,0,0);['#ff3d81','#ffb13d','#4dffb8','#3da5ff','#b04dff','#ff3d81'].forEach((k,i)=>c.addColorStop(i/5,k));
      for(const[w,a]of[[.3,.16],[.13,.35],[.05,1]]){arc(g,1.05);g.lineWidth=w;g.strokeStyle=c;g.globalAlpha=a;g.stroke();}g.globalAlpha=1;
      for(let i=0;i<(q?40:12);i++){const a=h(i)*T,r=1.15+h(i,1)*.42;dot(g,cos(a+t*.05)*r,sin(a+t*.05)*r,.035,'210,225,255',.25+.75*pow(abs(sin(t*(1+h(i,2)*2)+i)),4));}
      const cols=['255,80,140','90,200,255','255,200,80'];
      for(let k=0;k<3;k++){const rot=k*T/3+t*.12,N=q?46:22;g.save();g.rotate(rot);for(let i=N;i>=0;i--){const a=t*(2.1+k*.25)+k*2-i*.034*46/N,x=cos(a)*1.46,y=sin(a)*1.13;const p=1-i/N;dot(g,x,y,.035+.085*p,i<3?'255,255,255':cols[k],p*p*.8);}
        const a=t*(2.1+k*.25)+k*2;spark(g,cos(a)*1.46,sin(a)*1.13,.17,cols[k],1);g.restore();}
    },
    champion(g,t,q){
      over(g);const gold=['#fff6c8','#d18a12','#ffe07a','#8a5206','#ffd24a','#fffbe2','#b87410','#fff6c8'];
      for(const m of[-1,1]){g.save();g.scale(m,1);for(let i=0;i<9;i++){const a=mix(1.38,-.62,i/8),r=1.2,sw=sin(t*1.8-i*.5)*.07;g.save();g.translate(cos(a)*r,sin(a)*r);g.rotate(a-1.0+sw);const l=g.createLinearGradient(0,0,.32,0);l.addColorStop(0,'#8a5206');l.addColorStop(.6,'#f2b52c');l.addColorStop(1,'#fff3bd');g.fillStyle=l;g.beginPath();g.moveTo(-.03,0);g.quadraticCurveTo(.13,-.13,.31,0);g.quadraticCurveTo(.13,.09,-.03,0);g.fill();g.restore();}g.restore();}
      metal(g,1.06,.14,gold,t*1.3);metal(g,.98,.03,gold,-t*2);
      g.save();g.translate(0,-1.06+sin(t*2)*.02);const cr=g.createLinearGradient(-.42,0,.42,0),sh=fr(t*.4)*1.6-.3;cr.addColorStop(0,'#c47d0c');cr.addColorStop(max(0,min(.98,sh-.12)),'#ffc93c');cr.addColorStop(max(.01,min(.99,sh)),'#ffffff');cr.addColorStop(1,'#c47d0c');
      poly(g,[[-.36,.12],[-.44,-.27],[-.2,-.07],[0,-.4],[.2,-.07],[.44,-.27],[.36,.12]]);g.fillStyle=cr;g.fill();g.lineWidth=.018;g.strokeStyle='#6d3f04';g.stroke();g.fillStyle='#8a5206';g.fillRect(-.36,.05,.72,.045);
      add(g);[[-.44,-.28,'80,170,255'],[0,-.41,'255,50,80'],[.44,-.28,'80,170,255']].forEach(([x,y,c],i)=>{dot(g,x,y,.15,c,.7+.3*sin(t*3+i));dot(g,x,y,.05,'255,255,255',1);});g.restore();
      arc(g,1.06);g.lineWidth=.45;g.strokeStyle='rgba(255,180,40,.09)';g.stroke();
      for(let i=0;i<(q?30:7);i++){const p=fr(t*(.16+h(i)*.16)+h(i,1)),x=(h(i,2)-.5)*3,y=-1.5+p*3;if(x*x+y*y<1.05)continue;dot(g,x,y,.045,'255,215,110',sin(p*Math.PI)*abs(sin(t*4+i)));}
      for(let i=0;i<4;i++){const p=fr(t*.5+i/4),k=floor(t*.5+i/4),a=h(k,i+5)*T;spark(g,cos(a)*1.08,sin(a)*1.08,.24*sin(p*Math.PI),'255,215,120',sin(p*Math.PI));}
    },
    // Film strip that runs around the picture, with a play button
    clip(g,t,q){
      add(g);arc(g,1.16);g.lineWidth=.55;g.strokeStyle='rgba(255,90,31,.12)';g.stroke();over(g);
      arc(g,1.17);g.lineWidth=.34;g.strokeStyle='#08080a';g.stroke();metal(g,1.345,.03,['#ffe3a1','#a8690f','#fff3cf','#8a5206','#ffcf5e','#ffe3a1'],t*.6);metal(g,.995,.03,['#ffe3a1','#a8690f','#fff3cf','#8a5206','#ffcf5e','#ffe3a1'],-t*.6);
      g.save();g.rotate(t*.35);const n=q?44:28;for(let i=0;i<n;i++){g.save();g.rotate(i*T/n);g.fillStyle='#f3ead9';g.fillRect(1.255,-.03,.055,.06);g.fillRect(1.03,-.025,.05,.05);g.restore();}
      const k=8;for(let i=0;i<k;i++){const a=i*T/k,l=.5+.5*sin(t*2.4-i*1.9);g.beginPath();g.arc(0,0,1.225,a+.05,a+T/k-.05);g.arc(0,0,1.11,a+T/k-.05,a+.05,true);g.closePath();g.fillStyle=`rgb(${mix(120,255,l)},${mix(34,120,l)},${mix(8,40,l)})`;g.fill();}g.restore();
      add(g);g.save();g.rotate(t*1.6);const c=g.createConicGradient(0,0,0);c.addColorStop(0,'rgba(255,190,110,0)');c.addColorStop(.8,'rgba(255,190,110,0)');c.addColorStop(1,'rgba(255,225,170,.9)');arc(g,1.17);g.lineWidth=.3;g.strokeStyle=c;g.stroke();g.restore();
      for(let i=0;i<4;i++){const p=fr(t*.5+i/4),b=floor(t*.5+i/4),a=h(b,i+3)*T;spark(g,cos(a)*1.34,sin(a)*1.34,.2*sin(p*Math.PI),'255,200,110',sin(p*Math.PI));}
      over(g);g.save();g.translate(0,1.17);g.beginPath();g.arc(0,0,.23,0,T);g.fillStyle='#ff5a1f';g.fill();g.lineWidth=.04;g.strokeStyle='#fff';g.stroke();poly(g,[[-.07,-.11],[.13,0],[-.07,.11]]);g.fillStyle='#fff';g.fill();g.restore();
    },
    founder(g,t,q){
      over(g);metal(g,1.07,.13,['#ffd9c8','#ff642f','#3a1206','#ff8a5c','#ffffff','#ff642f','#5a1c08','#ffd9c8'],t*1.2);
      g.save();g.rotate(-t*.35);for(let i=0;i<6;i++){g.save();g.rotate(i*T/6);poly(g,[[1.15,-.17],[1.33,-.09],[1.33,.09],[1.15,.17]]);g.fillStyle='#26262a';g.fill();g.lineWidth=.016;g.strokeStyle='#ff642f';g.stroke();add(g);dot(g,1.24,0,.13,'255,100,47',.45+.55*sin(t*3-i));over(g);g.restore();}g.restore();
      add(g);for(let i=0;i<3;i++){const p=fr(t*.55+i/3);arc(g,1.06+p*.5);g.lineWidth=.06*(1-p);g.strokeStyle=`rgba(255,110,50,${pow(1-p,1.5)})`;g.stroke();}
      g.save();g.rotate(t*3);const c=g.createConicGradient(0,0,0);c.addColorStop(0,'rgba(255,140,80,0)');c.addColorStop(.8,'rgba(255,140,80,0)');c.addColorStop(1,'rgba(255,235,220,1)');arc(g,1.07);g.lineWidth=.16;g.strokeStyle=c;g.stroke();dot(g,1.07,0,.22,'255,190,150',1);g.restore();
      over(g);g.save();g.translate(0,1.12);poly(g,[[-.5,-.14],[.5,-.14],[.4,.16],[-.4,.16]]);g.fillStyle='#0c0c0e';g.fill();g.lineWidth=.03;g.strokeStyle='#ff642f';g.stroke();g.scale(.01,.01);g.fillStyle='#fff';g.font='800 21px Inter,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('FOUNDER',0,1.5,74);g.restore();
    }
  };
  // Season frames: s1_bronze, s1_silver, s1_gold, s1_elite. Every season has its own colour.
  const HUES=[[60,170,255],[255,80,150],[60,230,150],[190,100,255],[255,150,50],[80,230,230]];
  const METAL={bronze:['#ffd9b8','#a45a24','#e9a06a','#5b2d0f','#c97a40','#ffd9b8'],silver:['#ffffff','#7f8a99','#dfe6ee','#4c5561','#b9c4d1','#ffffff'],gold:['#fff6c8','#d18a12','#ffe07a','#8a5206','#ffd24a','#fff6c8'],elite:['#ffffff','#c23bff','#7fe9ff','#3a1d8f','#ff7ad9','#ffffff']};
  function season(g,t,q,no,tier){
    const c=HUES[(no-1)%HUES.length].join(','),lv=['bronze','silver','gold','elite'].indexOf(tier);
    add(g);arc(g,1.08);g.lineWidth=.5;g.strokeStyle=`rgba(${c},${.07+lv*.03})`;g.stroke();
    if(lv>=1){g.save();g.rotate(t*.5);for(let i=0;i<3;i++){arc(g,1.3,i*T/3,i*T/3+.9+lv*.15);g.lineCap='round';glow(g,c,.022,'255,255,255',.9);}g.restore();}
    if(lv>=2)for(let i=0;i<(q?60:22);i++){const p=fr(t*(.4+h(i)*.5)+h(i,1)),a=h(i,2)*T,r=1.08+p*.42;dot(g,cos(a)*r,sin(a)*r-p*p*.12,.12*(1-p*.7),c,(1-p)*.7);}
    over(g);const n=6+lv*2;for(let i=0;i<n;i++){g.save();g.rotate(i*T/n+(lv===3?t*.25:0));poly(g,[[1.08,-.12],[1.24+lv*.035,0],[1.08,.12]]);g.fillStyle=METAL[tier][i%2?1:4];g.fill();add(g);dot(g,1.19,0,.07+.02*lv,c,.55+.45*sin(t*3+i*1.3));over(g);g.restore();}
    metal(g,1.06,.13,METAL[tier],t*(.7+lv*.3));add(g);
    g.save();g.rotate(t*1.8);const k=g.createConicGradient(0,0,0);k.addColorStop(0,`rgba(${c},0)`);k.addColorStop(.75,`rgba(${c},0)`);k.addColorStop(1,`rgba(${c},.95)`);arc(g,1.06);g.lineWidth=.12;g.strokeStyle=k;g.stroke();g.restore();
    if(lv===3)for(let i=0;i<4;i++){const p=fr(t*.55+i/4),b=floor(t*.55+i/4),a=h(b,i+9)*T;spark(g,cos(a)*1.15,sin(a)*1.15,.26*sin(p*Math.PI),c,sin(p*Math.PI));}
    over(g);g.save();g.translate(0,1.12);poly(g,[[-.3,-.17],[.3,-.17],[.36,0],[.3,.17],[-.3,.17],[-.36,0]]);g.fillStyle='#0c0c0e';g.fill();g.lineWidth=.035;g.strokeStyle=METAL[tier][4];g.stroke();g.scale(.01,.01);g.fillStyle='#fff';g.font='800 25px Inter,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('S'+no,0,1.5,50);g.restore();
  }
  const parse=id=>/^s([1-9]\d{0,2})_(bronze|silver|gold|elite)$/.exec(id||'');
  const has=id=>Boolean(Object.hasOwn(F,id)||parse(id));
  // quality: more particles only when the picture is big enough to show them
  function draw(canvas,id,t){const g=canvas.getContext('2d'),w=canvas.width;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,w,w);const s=parse(id);if(!has(id))return;g.setTransform(w/3.2,0,0,w/3.2,w/2,w/2);g.lineJoin='round';
    g.save();g.beginPath();g.rect(-1.6,-1.6,3.2,3.2);g.arc(0,0,.95,0,T,true);g.clip();if(s)season(g,t+20,w>=200,Number(s[1]),s[2]);else F[id](g,t+20,w>=200);g.restore();}
  return{draw,has,ids:Object.keys(F)};
})();

if(!CanvasRenderingContext2D.prototype.createConicGradient)CanvasRenderingContext2D.prototype.createConicGradient=function(a){return this.createLinearGradient(-1.2*Math.cos(a),-1.2*Math.sin(a),1.2*Math.cos(a),1.2*Math.sin(a));};
