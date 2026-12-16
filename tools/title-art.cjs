// Original 16-bit title scene + interface sprites. No image/font dependencies.
// Run with Node >= 22 from the repo root to regenerate the PNGs in assets/.
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const out=path.join(process.cwd(),'assets');
const round=Math.round, floor=Math.floor, abs=Math.abs, min=Math.min, max=Math.max;
const {sin,cos,atan2,hypot,pow,PI}=Math;
const tau=2*PI;
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
const hex=c=>typeof c==='string'?parseInt(c,16):c;
function blend(a,b,p){
  a=hex(a); b=hex(b); p=clamp(p);
  return [16,8,0].reduce((out,k)=>out|(round((a>>k&255)*(1-p)+(b>>k&255)*p)<<k),0);
}
function ramp(list,x){
  x=clamp(x)*(list.length-1);
  return blend(list[floor(x)],list[min(list.length-1,floor(x)+1)],x%1);
}
let seed=71559;
function rng(){ seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296; }
const ri=(x,y)=>x+floor(rng()*(1+y-x));
const pick=a=>a[ri(0,a.length-1)];
const lattice=Array.from({length:257*257},rng);
const ease=x=>x*x*(3-2*x);
const mix=(x,y,p)=>x+(y-x)*p;
function noise(x,y){
  const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j);
  const read=(a,b)=>lattice[(a&255)+257*(b&255)];
  return mix(mix(read(i,j),read(i+1,j),u),mix(read(i,j+1),read(i+1,j+1),u),v);
}
function turbulence(x,y){
  return noise(x,y)*.5+noise(x*2.3+13,y*2.3)*.25+noise(x*4.6,y*4.6)*.15+noise(x*10,y*10)*.1;
}
let W,H,pixels,ox=0,oy=0;
function canvas(w,h){
  W=w;H=h;pixels=new Uint32Array(w*h);ox=oy=0;
}
function plot(x,y,c){
  x=round(x)+ox;y=round(y)+oy;
  if(x>=0&&x<W&&y>=0&&y<H)pixels[x+y*W]=c==null?0:hex(c)|0x1000000;
}
function get(x,y){return pixels[round(x)+ox+(round(y)+oy)*W]&0xffffff;}
function box(x,y,w,h,c){
  for(let v=0;v<h;v++)for(let u=0;u<w;u++)plot(x+u,y+v,c);
}
function line(ax,ay,bx,by,c){
  const n=max(1,Math.ceil(max(abs(bx-ax),abs(by-ay))));
  for(let i=0;i<=n;i++)plot(ax+(bx-ax)*i/n,ay+(by-ay)*i/n,c);
}
function chain(coords,c){
  for(let i=2;i<coords.length;i+=2)line(coords[i-2],coords[i-1],coords[i],coords[i+1],c);
}
function poly(v,c){
  const ys=v.filter((_,i)=>i%2);
  for(let y=floor(min(...ys));y<=max(...ys);y++){
    const hits=[];
    for(let i=0;i<v.length;i+=2){
      const j=(i+2)%v.length, a=v[i+1],b=v[j+1];
      if((a>y)===(b>y))continue;
      hits.push(v[i]+(v[j]-v[i])*(y-a)/(b-a));
    }
    hits.sort((x,y)=>x-y);
    for(let i=1;i<hits.length;i+=2)line(hits[i-1],y,hits[i],y,c);
  }
}
function oval(cx,cy,rx,ry,c){
  for(let y=-floor(ry);y<=ry;y++){
    const dx=round(rx*Math.sqrt(max(0,1-y*y/(ry*ry||1))));
    line(cx-dx,cy+y,cx+dx,cy+y,c);
  }
}
const circle=(x,y,r,c)=>oval(x,y,r,r,c);
function ring(cx,cy,rx,ry,c,a=0,b=tau,tilt=0){
  const n=Math.ceil(max(rx,ry)*abs(a-b)*1.6);
  for(let i=0;i<=n;i++){
    const t=mix(a,b,i/n),x=rx*cos(t),y=ry*sin(t);
    plot(cx+x*cos(tilt)-y*sin(tilt),cy+x*sin(tilt)+y*cos(tilt),c);
  }
}
function spark(x,y,k,c,shine='fffbd9'){
  line(x-k,y,x+k,y,c);line(x,y-k-1,x,y+k+1,c);
  if(k>2)circle(x,y,1.2,shine);
  plot(x,y,shine);
}
function outline(col,diagonal=false,drop=0){
  const p=pixels.slice();
  for(let i=0;i<p.length;i++)if(p[i]){
    for(let dy=-1;dy<=1+drop;dy++)for(let dx=-1;dx<=1;dx++){
      if(!diagonal&&abs(dy)+abs(dx)>1+drop || !dx&&!dy)continue;
      const j=i+dx+dy*W;
      if(!pixels[j]&&abs(j%W-i%W)<2)pixels[j]=0x1000000|hex(col);
    }
  }
}
function png(name){
  const word=n=>{const a=Buffer.alloc(4);a.writeUInt32BE(n);return a;};
  function chunk(tag,data){
    const body=Buffer.concat([Buffer.from(tag),data]);
    return Buffer.concat([word(data.length),body,word(zlib.crc32(body))]);
  }
  const bytes=Buffer.alloc(H*(1+W*4));
  for(let i=0;i<pixels.length;i++){
    const p=pixels[i],k=i*4+floor(i/W)+1;
    bytes[k]=p>>16;bytes[k+1]=p>>8;bytes[k+2]=p;bytes[k+3]=p?255:0;
  }
  const header=Buffer.concat([word(W),word(H),Buffer.from([8,6,0,0,0])]);
  const data=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',zlib.deflateSync(bytes,{level:9})),chunk('IEND',Buffer.alloc(0))]);
  fs.writeFileSync(path.join(out,name+'.png'),data);
  console.log(name,W,H,data.length);
}


// The gate of the last observatory. Two number systems seem to appear in the
// ruins: five sectors on each banner, and eight points on the central star.
function observatory(){
  canvas(576,324);
  seed=21010711;
  const cx=287,cy=100,r=72;
  const night=['080b20','141638','262351','422761','673568','ae4665','e15b56','fa8556','ffc46b','ffe995'];
  const corona=['272052','613066','a4364b','dc493e','ff7836','ffbd45','ffec9c','ffffe1'];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const dx=x-cx,dy=y-cy,k=abs(dx)/cx;
    const d=hypot(dx,dy),a=atan2(dy,dx);
    const n=turbulence(x/66,y/25), gas=turbulence((x+30*n)/82,(y-34*n+x*.16)/19);
    const cloud=floor((n+gas)*8)/8-1;
    const light=clamp(y/219-.17*k+.12*cloud);
    let c=ramp(night,round(light*32)/32);
    const nebula=clamp((gas-.45)*2-abs(y-96+dx*.25)/165+.24);
    if(nebula>.03)c=blend(c,ramp(['453a7a','6d438f','de6386','ffbb88'],nebula),floor(nebula*7)/8);
    const streams=turbulence(53*sin(a+d*.015),53*cos(a+d*.015));
    const heat=(1.1+streams-.54)*Math.exp(-abs(d-r)*.048);
    c=blend(c,ramp(corona,round(heat*20)/20),clamp(heat*1.34));
    if(d<r){
      const inside=pow(d/r,6);
      c=blend('0b0a21',ramp(['2b1b46','5b2146','cc4639','ffc75a'],pow(inside,3)*.99),inside+.15);
    }
    if(abs(d-r)<.75)c=blend('ffd958','fff9b5',streams);
    plot(x,y,c);
  }
  // Infinity of stars, interrupted by the shadow of the central singularity.
  for(let i=0;i<2000;i++){
    const x=ri(0,W-1),y=ri(0,176);
    if(hypot(x-cx,y-cy)<r+5)continue;
    const t=rng();
    const color=pick(['fff0b3','bdf5ff','c8bbfc','ffffff','ffb5a6']);
    plot(x,y,blend(get(x,y),color,t*t*.85));
    if(t>.979&&y>25&&y<130)spark(x,y,t>.997?2:1,'c4c0ff');
  }
  for(let j=0;j<19;j++){
    const x=ri(15,W-2),y=ri(5,151),k=ri(9,59);
    if(hypot(x-cx,y-cy)<r+4)continue;
    for(let i=0;i<k;i++){
      const xx=x+i,yy=y-i*.48;
      plot(xx,yy,blend(get(xx,yy),'ffe9c7',pow(1-i/k,2)*.8));
      if(i<5)plot(xx,yy+1,blend('e28488',get(xx,yy+1),i/5));
    }
    plot(x,y,'fffbd9');
  }
  // Long, fractured rings. The rear half vanishes behind the eclipse.
  for(let z=0;z<370;z++){
    const far=z<155, radius=ri(90,292),h=radius*(.085+pow(rng(),1.7)*.136);
    const from=rng()*PI+(far?PI:0),length=.007+rng()*.59;
    const col=pick(['fce3a5','fe9351','ff6833','e8493c','e42a4a','ffe6ac','ffeaba']);
    for(let a=from;a<from+length;a+=.7/radius){
      const dx=radius*cos(a),dy=h*sin(a);
      if(far&&hypot(dx,dy)<r)continue;
      const x=cx+dx,y=cy+dy-dx*.132+16;
      const opacity=clamp((1-abs(dx)/280)*1.2)*(.28+.54*(radius<190));
      plot(x,y,blend(get(x,y),col,opacity));
    }
  }
  for(let i=0;i<92;i++){
    const a=rng()*tau,len=.08+rng()*.5,rr=r+ri(1,7);
    ring(cx,cy,rr,rr,pick(['ffa137','ffdc64','ffe49b','f65025']),a,a+len);
  }
  // A broken outer moon to the left, with a tiny sunlit satellite.
  function moon(x,y,s){
    for(let j=-s;j<=s;j++)for(let i=-s;i<=s;i++){
      const d=hypot(i,j)/s;
      if(d>1)continue;
      const f=pow(d,5),m=turbulence((i+3)/6,j/4);
      const angle=(i*.86+j*.54)/s;
      const shine=clamp((angle-.44)*1.6+f*.21+m*.2);
      let c=ramp(['151534','25234f','483063','874572','d86b7c','ffb072'],floor((shine*.85+m*.16)*9)/9);
      if(d>.96)c=blend('523360','ffdf8b',shine);
      plot(x+i,y+j,c);
    }
  }
  moon(127,87,27);moon(169,57,6);moon(443,39,10);
  // Lit anvil clouds, with broken highlights instead of smooth airbrush.
  for(let y=115;y<236;y++)for(let x=0;x<W;x++){
    const q=abs(x-cx)/cx, slope=y-200+q*59, a=x/54;
    const detail=turbulence(x/22,y/7);
    const f=turbulence(a,(y-9*detail)/13)+detail*.23;
    const edge=(f-.58)*53+max(-10,slope*.36);
    if(edge<0)continue;
    const l=clamp(.48+(y-179)/98-.32*q);
    const base=ramp(['29214b','612858','983956','c94c55','fb8552'],floor(l*9)/9);
    let c=blend(base,'251e49',floor(clamp(edge/16)*4)/9);
    if(edge<1.2)c=blend('f86152','ffdb7c',l);
    if(edge>1.2&&edge<2.8)c=blend(base,'ff8848',.48);
    plot(x,y,c);
  }
  // The ruined star city recedes through three ridges into the gold sea.
  for(let layer=0;layer<3;layer++){
    let c=['ab4354','6a2e54','331e46'][layer],rim=['f5824c','c45155','804062'][layer];
    for(let x=0;x<W;x++){
      const h=212+layer*20-abs(x-cx)*.082;
      const y=floor(h-32*turbulence(x/60,layer+111)-9*noise(x/11,layer+4));
      line(x,y,x,H,c);line(x,y,x,y+ri(1,5),rim);
      if(rng()<.14){
        const roof=y-ri(4,16),w=ri(2,9);
        box(x,roof,w,y-roof+2,c);box(x+1,roof-ri(2,4),w-2,4,c);
        if(rng()>.36)line(x+1,roof,x+1,roof-ri(8,21),c);
        if(rng()>.62)box(x+1,roof+1,1,2,'ffba68');
      }
    }
    if(layer===0){
      for(let y=203;y<251;y++)for(let x=0;x<W;x++){
        const d=abs(x-cx)/(47+(y-200)*3);
        const shine=clamp(.97-(y-203)*.022-d*.39+(noise(x*.055,y*2)-.5)*.37);
        plot(x,y,ramp(['492051','a03956','e95946','f99543','ffda7c','fff2b7'],floor(shine*10)/10));
      }
    }
  }
  for(const side of [-1,1]){
    const X=u=>side>0?W-1-u:u;
    function rock(x,y,z,w,c){
      const dx=x+ri(-6,6);
      poly([X(x-w),y,X(x),y-z,X(x+w),y+6,X(dx+w),y+29,X(dx-w),y+12],c);
    }
    // Stepped buildings and antennae.
    for(let i=0;i<22;i++){
      const x=ri(0,186),y=174+floor(x*.29)+ri(0,27),w=ri(3,13),h=ri(11,44);
      const c=pick(['301b3b','392044','4e2746']);
      for(let u=0;u<w;u++)line(X(x+u),y-h,X(x+u),y+45,c);
      line(X(x+w),y-h,X(x+w),y+24,'994556');
      if(i%2===0)line(X(x+2),y-h-12,X(x+2),y-h,c);
      for(let j=0;j<h-3;j+=4)if(rng()>.44)line(X(x+1),y-h+j+2,X(x+2),y-h+j+2,'ec7451');
    }
    // Sharp gothic towers with copper edge light and thin glowing windows.
    function spire(x,tip,base,w){
      const y=tip+round(w*2.7),c='171431',sun='de6250';
      const L=(a,b,d,e,k)=>line(X(a),b,X(d),e,k);
      const P=(v,col)=>poly(v.map((n,i)=>i%2?n:X(n)),col);
      L(x,tip,x,y,c);plot(X(x),tip,'ffd895');
      P([x-w,base,x-w,y+4,x-w*.52,y-1,x,tip+5,x+w*.55,y,x+w,y+4,x+w,base],c);
      P([x,tip+6,x+w*.53,y,x+w-1,y+4,x,y+4],'412042');
      L(x,tip+5,x+w*.55,y,sun);
      for(let i=0;i<3;i++)L(x-w-1,y+i+3,x+w+1,y+i+3,pick(['291c3a','672c4e']));
      for(let j=y+9;j<base-4;j+=12)for(let d=-w+2;d<w;d+=4){
        L(x+d,j,x+d,j+6,'4e2644');
        if(rng()>.5)L(x+d,j+1,x+d,j+ri(2,4),pick(['ffb357','d94d39']));
      }
      L(x+w,y+4,x+w,base,'943b46');
    }
    spire(73,94+ri(-6,8),243,14);
    spire(92,132,238,7);spire(54,114,235,9);spire(151,154+ri(-4,12),253,7);spire(174,177,243,4);
    // Arched bridge and hot stone fragments suspended in the gravity well.
    for(let u=66;u<=156;u++){
      const k=sin((u-66)/29*PI);
      line(X(u),189,X(u),218-23*abs(k),'271734');
      if(u%4===0)line(X(u),184,X(u),189,'271734');
      plot(X(u),189,'f17d4e');
    }
    for(let i=0;i<103;i++){
      const x=ri(35,219),y=ri(42,207),w=ri(1,3),z=ri(1,5);
      if(i%5||x>142){plot(X(x),y,pick(['fc935d','fbc06c','db5b58']));continue;}
      const c='281733';
      poly([X(x-w),y,X(x),y-z,X(x+w+1),y,X(x+1),y+z],c);
      line(X(x),y-z,X(x+w),y-1,'cc6258');
    }
    for(let i=0;i<34;i++){
      const x=ri(0,257),y=201+floor(x*.25);
      rock(x,y,ri(6,22),ri(4,15),'17132c');
    }
    for(let u=0;u<290;u++){
      const y=floor(195+min(u,196)*.38+16*noise(u/28,side*4)+5*noise(u/4,side*15));
      line(X(u),y,X(u),H,'0a0c1b');
      line(X(u),y,X(u),y+ri(2,13),'16132a');
    }
  }
  gateway();
  png('observatory');
}


function gateway(){
  for(const side of [-1,1]){
    const X=x=>side<0?x:W-1-x;
    const L=(x,y,a,b,c)=>line(X(x),y,X(a),b,c);
    const R=(x,y,w,h,c)=>box(side<0?x:W-x-w,y,w,h,c);
    const P=(v,c)=>poly(v.map((x,i)=>i%2?x:X(x)),c);
    const black='080917',dark='15122b',stone='252046',edge='64405b';
    // Chains lean toward the eclipse.
    function cable(sx,sy,ex,ey,bow){
      const len=hypot(ex-sx,ey-sy),n=round(len/6);
      for(let i=0;i<n;i++){
        const t=i/n,u=(i+1)/n, x=mix(sx,ex,t),y=mix(sy,ey,t)+bow*sin(PI*t);
        const xx=mix(sx,ex,u),yy=mix(sy,ey,u)+bow*sin(PI*u);
        for(const d of [-1,0,1])L(x,y+d,xx,yy+d,black);
        if(i%2===0)L(x,y-1,xx,yy-1,'44335b');
        R(round(x)-1,round(y)-2,2,5,'101024');
      }
    }
    cable(25,39,160,-6,22);cable(16,74,99,-6,30);
    cable(3,112,73,145,24);
    // Striped stone jamb. The rim nearest the horizon is copper.
    for(let j=0;j<16;j++){
      const y=j*23,x=ri(31,35);
      R(0,y,x,23,black);
      R(0,y+1,x-1,21,dark);
      R(6,y+1,3,21,stone);
      R(15,y+2,7,20,'0e0e20');
      R(26,y+1,x-27,20,'33223e');
      R(29,y+1,1,21,'4f2f44');
      R(1,y+1,x-3,1,edge);
      R(x-2,y+2,1,20,j>6?'ae5043':edge);
      for(let t=0;t<12;t++)R(ri(0,28),y+ri(1,21),ri(1,3),1,pick([dark,'0b0c1e',stone]));
    }
    for(const [y,w] of [[0,71],[18,57],[29,47],[60,41],[173,38],[211,49],[231,53],[266,62]]){
      R(0,y,w,9,black);R(0,y+1,w-1,2,edge);R(0,y+3,w-2,3,stone);
      R(0,y+6,w-3,1,dark);
      for(let i=2;i<w-4;i+=8)R(i,y+3,4,3,dark);
    }
    // Torn pennants, with the gate's gold astrolabe stitched on each.
    const p=side<0?48:49;
    R(p-16,46,35,3,black);R(p-13,46,30,1,'c17a48');
    circle(X(p+18),47,2,'784240');plot(X(p+18),46,'ffe892');
    const fabric=['430f2d','6e1634','9f1d38','c52b32','ed4b38'];
    for(let i=-12;i<=12;i++){
      const end=126-abs(i)*1.36+ri(-3,2)-(i%5===0?ri(1,10):0);
      for(let y=49;y<end;y++){
        const wave=round(4*sin(y*.075)*clamp((y-58)/58))-(y>98?round((y-98)/6):0);
        const l=sin(i*.65+y*.014);
        const col=abs(i)===11||y===53||y===96||y===99?blend('98512d','ffba53',.5+.48*l):fabric[clamp(round(2+l*1.5+(y-88)/47),0,4)];
        plot(X(p+i+wave),y,col);
      }
    }
    const gold='ffcb65';
    ring(X(p),75,8,8,'c87538');ring(X(p),75,6,6,gold);
    const star=[];
    for(let i=0;i<16;i++){
      const angle=i*PI/8,z=i%2?2:i%4?5:8.5;
      star.push(p+z*cos(angle),75+z*sin(angle)*1.63);
    }
    P(star,gold);circle(X(p),75,2,'601434');plot(X(p),75,'fff5b2');
    for(let i=-2;i<=2;i++)plot(X(p+i*4),94,'ffbc61');
    // Foreground rubble.
    for(let i=0;i<18;i++){
      const x=ri(0,184),y=round(222+x*.35)+ri(-10,19),s=ri(4,18);
      P([x-s*2,y+s,x-s,y,x+3,y-s,x+s*2,y+1,x+s*2,y+87,x-2*s,y+84],black);
      P([x-s,y,x+3,y-s,x+s*2,y+1,x+2,y-1],stone);
      L(x+3,y-s,x+s*2,y+1,edge);
    }
    for(let i=0;i<64;i++){
      const x=ri(0,197),y=ri(159,318);
      const c=pick(['d04a38','ff9c3f','ce3734','fbcc6a']);
      if(i%5===0)L(x,y,x+1,y-3,'94303d');
      plot(X(x),y,c);
    }
  }
}

function crest(){
  canvas(292,94);
  seed=8421;
  const center=145.5;
  for(const dir of [1,-1]){
    const X=x=>dir>0?x:291-x;
    const P=(v,c)=>poly(v.map((n,i)=>i%2?n:X(n)),c);
    const L=(x,y,a,b,c)=>line(X(x),y,X(a),b,c);
    // Layered gilt fins.
    for(let j=4;j>=0;j--){
      const sx=5+j*8,y=13+j*13,dy=8-j*2;
      const p=[sx,y,69-j,y+dy-1,66,y+dy+15,sx+14,y+dy+8,sx+17,y+dy+5,sx+9,y+dy+4];
      P(p,'250d26');
      P([sx+3,y+2,66,y+dy+1,67,y+dy+11,sx+17,y+dy+7,sx+20,y+dy+4,sx+11,y+dy+3],'8e3820');
      P([sx+4,y+2,68,y+dy+1,70,y+dy+5,sx+18,y+dy+6,sx+22,y+dy+4,sx+10,y+dy+2],'ffbb4c');
      L(sx+4,y+2,65,y+dy+1,'fffbc9');
      L(sx+18,y+dy+4,62,y+dy+3,'e56626');
    }
    L(18,31,71,27,'ffd24d');
    L(12,31,15,31,'ffef81');
    L(19,34,22,34,'cb6424');
  }
  for(let i=0;i<2;i++)ring(center,46,48+i*4,36+i*3,'a55021',PI+.1,tau-.1);
  for(let i=0;i<24;i++){
    const a=tau*(i/48+.5),dx=cos(a),dy=sin(a);
    line(center+dx*51,46+dy*39,center+dx*54,46+dy*41,'ffda76');
  }
  const under=pixels;
  pixels=new Uint32Array(W*H);
  const letter='ffffff';
  // M
  poly([31,16,66,16,81,46,96,16,123,16,115,24,115,65,124,75,92,75,99,67,99,38,
    81,76,79,76,61,39,61,68,68,77,38,81,46,69,46,28],letter);
  // A
  poly([103,76,113,67,139,16,133,10,158,10,152,16,178,67,188,76,155,73,160,66,
    156,56,135,56,131,66,136,73],letter);
  poly([139,46,146,30,152,46],null);
  // W
  poly([169,16,201,16,196,23,206,53,220,17,223,17,236,53,245,25,239,16,262,16,254,26,
    237,81,230,79,217,46,204,76,195,75,178,26],letter);
  const letters=pixels.slice();
  const top=['fff5b0','fffacf','ffed89','ffc143','ea8426','bb431d','902613'];
  const bottom=['fff9ae','ffdd54','ffab24','e15916','91221a'];
  const has=(x,y)=>letters[x+y*W];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(!has(x,y))continue;
    const t=y+.025*abs(x-center),sky=t<45;
    const shade=sky?ramp(top,round((t-12)/4)/8):ramp(bottom,round((t-45)/3)/11);
    let c=shade;
    for(let k=3;k>=1;k--){
      if(!has(x+k,y)||!has(x,y+k))c=['','622020','ba4318','f68128'][k];
      if(!has(x-k,y))c=['','fff9b6','ffda57','f49b1f'][k];
      if(!has(x,y-k))c=['','fffef1','ffffae','ffdc61'][k];
    }
    if(c===shade && rng()<.09)c=blend(c,pick(['ffc462','ffda6e','c54e15']),.28);
    plot(x,y,c);
  }
  outline('6e1d10',true);outline('260d18',true);
  outline('e04c19',false,1);outline('8a1924',true,1);
  outline('3e1121',true,1);outline('0c0918',true);
  for(let i=0;i<under.length;i++)if(!pixels[i])pixels[i]=under[i];
  // Ruby keystone and six engraved stars.
  poly([145,3,153,13,145,25,138,13],'4c1821');
  poly([145,4,152,13,145,23,139,13],'fff7a6');
  poly([145,7,151,13,145,21,140,13],'92182e');
  poly([145,8,149,13,145,19,141,13],'f74335');
  line(145,10,142,13,'fffdb1');
  for(const [x,y,k] of [[45,17,3],[98,20,2],[171,63,1],[221,20,2],[249,22,2],[61,57,1]])spark(x,y,k,'fffccb','ffffff');
  outline('180b1c',true);
  png('maw-crest');
}

const cores=[
 ['190e27','67203e','b1431c','ef7a22','ffc649','fff290','fffdea'],
 ['0b1640','20227a','1562bd','0da9ed','47e2ff','c0faff','ffffff'],
 ['220e48','501da2','902aca','d850ec','ff86ed','ffd7fc','ffffff'],
 ['07283e','104961','0f808b','08c2ab','40ffd6','a6ffef','fbffee'],
 ['082c3b','155744','12954b','3cd765','98fb78','e4ffaf','ffffff'],
 ['17173f','412468','be404c','fe763c','ffbe63','fff3b9','ffffff'],
 ['442041','a06358','d79069','ffcb95','ffe0ab','fff2da','ffffff'],
 ['230f34','721137','b61832','e52b33','fb6253','ffba79','fff9a6']
];
function coreAtlas(){
  canvas(192,96);seed=4119;
  for(let id=0;id<8;id++){
    ox=(id%4)*48;oy=floor(id/4)*48;
    const col=cores[id],x=23,y=23;
    for(let i=0;i<62;i++){
      const a=rng()*tau,r=ri(10,21);
      plot(x+r*cos(a),y+r*sin(a),col[ri(1,4)]);
    }
    function sphere(xx,yy,r,p){
      for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){
        const d=hypot(a,b)/r;if(d>1.05)continue;
        const t=clamp((1-hypot(a+r*.34,b+r*.5)/r)*.92+pow(d,7)*.58+noise(a/4,b/4)*.23);
        plot(xx+a,yy+b,p[clamp(round(t*6),0,6)]);
      }
      ring(xx,yy,r,r,p[4]);ring(xx,yy,r,r,p[6],3.25,4.8);
    }
    if(id===0){
      for(let i=0;i<7;i++){
        ring(x,y,12+i,12+i,col[clamp(6-i,1,6)],-.3,4.1);
        ring(x,y,12+i,12+i,col[clamp(6-i,1,6)],4.3,5.7);
      }
      circle(x,y,12,'090719');
      ring(x,y,12,12,col[5]);
      for(let i=0;i<6;i++)ring(x,y,22-i/2,6-i*.6,col[i+1],-.3,PI+.26,-.23);
      for(let i=0;i<2;i++)line(3,28+i,43,18+i,col[6-i]);
      ring(x,y,10,10,col[3],3.4,4.9);
    }else if(id===1){
      for(const r of [19,15,12])ring(x,y,r,r/2,col[3],0,tau,.28);
      for(let i=-3;i<=3;i++)line(19+i,1,27+i,46,col[5-abs(i)]);
      sphere(x,y,9,col);ring(x,y,17,6,col[4],0,PI,.28);
      spark(21,20,4,col[5]);
    }else if(id===2){
      for(let i=0;i<3;i++)ring(x,y,17+i,9+i,col[1+i],0,tau,-.68);
      const t=-.68;
      for(let i=0;i<8;i++){
        const a=t+i*PI/4,r=i%2?13:i%4?18:27;
        const u=x+cos(a)*r,v=y+sin(a)*r;
        poly([x,y,x+cos(a-.81)*8,y+sin(a-.81)*8,u,v],col[2+i%2]);
        poly([x,y,x+cos(a+.81)*8,y+sin(a+.81)*8,u,v],col[4+i%2]);
        line(x,y,u,v,col[5]);
      }
      sphere(x,y,6,col);spark(x,y,4,col[6]);
    }else if(id===3){
      for(let j=0;j<10;j++){
        for(let i=0;i<80;i++){
          const r=7+i*.17,a=j*tau/10+i*.021;
          plot(x+r*cos(a),y+r*sin(a),col[1+floor((79-i)/18)]);
          if(i<51)plot(x+(r+1)*cos(a),y+(r+1)*sin(a),col[3]);
        }
      }
      circle(x,y,10,'080e21');
      ring(x,y,11,11,col[5]);ring(x,y,9,9,col[2]);ring(x,y,15,15,col[4],1,3);
    }else if(id===4){
      for(let i=0;i<6;i++){
        const a=tau*i/6+.19;
        ring(x+9*cos(a),y+9*sin(a),12,7,col[3],0,tau,a);
        ring(x+9*cos(a),y+9*sin(a),11,6,col[1],0,tau,a);
        const p=x+19*cos(a),q=y+19*sin(a);
        spark(p,q,1,col[5]);
      }
      sphere(x,y,11,col);spark(x-2,y-3,3,col[5]);
    }else if(id===5){
      ring(x,y,22,11,col[2],0,tau,-.69);ring(x,y,22,12,cores[1][3],0,tau,-.69);
      sphere(x-8,y+7,9,col);sphere(x+8,y-7,9,cores[1]);
      ring(x,y,22,12,col[4],0,PI,-.69);
      ring(x,y,16,16,'f55740',1.2,2.8);ring(x,y,16,16,'49daff',-2.15,.55);
    }else if(id===6){
      for(let i=0;i<20;i++){
        const a=i*tau/20,r=i%5?ri(11,20):22;
        poly([x+7*cos(a-.3),y+7*sin(a-.3),x+r*cos(a),y+r*sin(a),
          x+7*cos(a+.3),y+7*sin(a+.3)],col[ri(2,5)]);
        line(x,y,x+r*cos(a),y+r*sin(a),col[5]);
      }
      for(let i=0;i<7;i++)circle(x,y,12-i,col[min(6,i+2)]);
      spark(x,y,20,col[6]);
    }else{
      for(let i=0;i<8;i++){
        const r=17+i%4;
        ring(x,y,r,r,col[ri(2,4)],i*.785,i*.785+.61);
      }
      sphere(x,y,14,col);
      for(let j=0;j<9;j++){
        const a=tau*j/9,u=cos(a),v=sin(a);
        chain([x+17*u,y+17*v,x+10*u+2*v,y+10*v-2*u,x+6*u-2*v,y+6*v+2*u,x+2*u,y+2*v],col[1]);
        plot(x+18*u,y+18*v,col[5]);
      }
      circle(x,y,5,col[3]);spark(x-1,y-1,6,col[6],'fffed1');
    }
    spark(x+ri(-13,13),y-ri(10,16),1,col[4]);
  }
  ox=oy=0;png('core-medallions');
}


function relics(){
  canvas(8*24,5*24);
  const k='161124',sh='331d36',v='543154',d='3c4962',iron='899ab5',white='fff6d7',ice='b7ebff';
  const b='8d3d26',copper='b75d26',g='f3a136',y='ffe675',r='a4143c',red='ff5351',sea='12748f',sky='5dedff';
  function tile(i){ox=i%8*24;oy=floor(i/8)*24;}
  function diamond(x,h,w,tone,light,shade){
    poly([x,h-w,x+w,h,x,h+w,x-w,h],tone);
    poly([x,h,x+w,h,x,h+w],shade);
    poly([x,h,x-w,h,x,h-w],light);
    line(x-w,h,x,h-w,white);
  }
  // Pilot with a split gold helmet, a cyan visor and a red mantle.
  tile(0);
  poly([1,21,3,17,7,15,7,10,16,10,18,16,21,17,23,22,1,22],b);
  for(const dx of [1,15]){
    box(dx,18,7,3,copper);box(dx+1,17,6,2,g);box(dx+2,16,4,2,y);
    line(dx+1,20,dx+4,20,g);
  }
  circle(11,10,8,b);circle(11,9,7,g);circle(10,8,6,y);circle(12,10,6,copper);
  box(4,8,16,7,sh);box(4,9,14,5,d);box(5,9,12,4,'07648d');box(6,10,10,2,sky);
  box(7,10,6,1,white);box(14,9,2,1,ice);
  poly([4,8,7,14,14,15,18,8,18,16,11,19,5,15],g);
  box(8,15,6,2,b);box(9,15,6,1,white);
  box(17,9,3,5,b);box(18,9,2,4,y);
  chain([5,7,10,6,17,7],white);line(6,4,9,2,white);
  poly([6,16,12,18,18,15,19,18,10,22,5,19],r);
  line(6,17,12,19,red);line(13,19,18,16,red);plot(11,3,white);
  // Star grimoire.
  tile(1);
  poly([2,6,14,2,21,5,21,19,8,22,2,19],b);
  poly([3,7,9,9,20,6,20,18,8,21,3,18],y);
  line(4,17,8,19,white);line(8,19,20,16,g);
  poly([2,5,14,1,21,5,21,16,8,19,2,16],'462880');
  poly([7,7,21,4,21,16,7,19],'8953ce');
  poly([9,8,19,6,19,14,9,17],'402778');
  chain([2,5,7,7,21,4],g);line(8,8,8,18,y);
  for(let i=0;i<3;i++)line(2,6+i*5,6,8+i*5,g);
  spark(14,11,3,y);diamond(14,11,2,'81ecff','c7fff9','54aefa');
  box(11,18,3,5,red);plot(12,22,null);
  // Winged emerald.
  tile(2);
  for(const dir of [-1,1]){
    for(let i=0;i<3;i++){
      const x=11+dir*(10-i*2),z=6+i*4;
      poly([x,z,11,z+5,11,z+10,x+4*dir*-1,z+6],copper);
      line(x,z,11,z+5,y);line(x,z+1,11,z+6,g);
    }
  }
  diamond(11,11,8,g,y,b);diamond(11,11,6,'20db87','a1ffd7','117768');
  diamond(11,11,3,'10b8ab','79ffde','128e68');spark(10,9,2,white);
  line(11,2,11,5,white);line(11,18,11,21,g);
  // Unfurled navigation chart and compass.
  tile(3);
  box(5,4,15,16,b);box(4,4,14,16,g);box(5,5,12,13,'ffda79');
  for(const a of [3,17]){
    box(2,a,18,4,b);box(3,a,17,3,g);box(3,a,14,1,white);
    box(4,a+1,2,2,copper);box(18,a+1,1,2,white);
  }
  chain([6,13,8,10,11,13,14,10],copper);
  circle(15,13,7,b);circle(15,13,6,y);circle(15,13,5,d);circle(15,13,4,'213158');
  line(11,13,19,13,iron);line(15,9,15,17,iron);
  poly([11,17,14,12,19,9,16,14],red);line(11,17,15,13,white);plot(15,13,y);
  // Machined gear.
  tile(4);
  for(let i=0;i<8;i++){
    const a=i*PI/4;box(10+9*cos(a),10+9*sin(a),4,4,d);
    box(10+9*cos(a),10+9*sin(a),4,2,ice);
  }
  circle(12,12,9,d);circle(12,11,8,iron);circle(12,11,6,ice);circle(12,12,6,d);
  ring(12,11,8,8,white,3.5,5.8);
  circle(12,12,5,g);circle(12,12,3,sh);ring(12,12,4,4,y,3,6);
  // Flight manual.
  tile(5);
  for(const dir of [-1,1]){
    const x=dir>0?12:2;
    box(x,6,10,14,b);box(x,5,10,13,g);box(x+1,4,8,13,white);
    for(const j of [7,10,13])line(x+2,j,x+6,j,copper);
    line(11,6,11,18,b);
  }
  box(14,4,3,8,r);line(15,4,15,9,red);plot(15,11,white);
  // Archive chest.
  tile(6);
  box(2,7,20,14,b);box(3,4,18,6,copper);box(4,5,16,4,red);box(3,14,18,5,r);
  for(const x of [3,6,16,19]){
    box(x,5,2,15,g);line(x,5,x,16,y);box(x,11,2,2,copper);
  }
  for(const z of [5,11,19]){box(2,z,20,2,g);line(3,z,20,z,y);}
  diamond(12,12,4,g,y,b);box(11,10,2,5,k);spark(5,5,2,white);
  // A dark matter coin, and the campaign star.
  tile(7);
  circle(12,13,9,b);circle(12,11,9,g);ring(12,11,8,8,y);
  circle(12,11,6,b);circle(12,10,5,'572574');
  diamond(12,10,4,'c95fff','fcc1ff','9b42bc');spark(6,4,2,white);line(15,18,18,16,y);
  tile(8);
  const s=[];
  for(let i=0;i<10;i++){
    const a=i*PI/5-PI/2,n=i%2?5:11;
    s.push(12+cos(a)*n,12+sin(a)*n);
  }
  for(let i=0;i<10;i++)poly([12,12,s[i*2],s[i*2+1],s[(2*i+2)%20],s[(2*i+3)%20]],i%2?[b,g,g,copper,g][floor(i/2)]:[y,white,g,y,white][floor(i/2)]);
  circle(12,12,2,y);plot(11,10,white);
  // Lock, then selection hand.
  tile(9);
  for(let i=4;i<=6;i++)ring(12,8,i,i,i===4?d:i===5?iron:ice,PI,tau);
  box(6,7,3,6,iron);box(16,7,3,6,d);box(4,10,16,11,b);box(5,10,14,9,g);
  box(5,11,14,1,white);box(6,12,3,6,y);circle(12,14,2,k);box(11,15,3,3,k);
  tile(10);
  box(2,10,5,10,copper);box(2,11,5,6,red);box(4,9,3,11,y);box(5,9,2,10,g);
  poly([7,10,10,7,21,7,22,9,21,11,16,11,16,16,13,20,9,20,7,18],iron);
  box(7,10,7,8,white);box(9,8,13,2,white);box(9,7,11,1,ice);box(11,11,6,1,d);
  for(let f=0;f<3;f++){box(13-f,12+f*2,3,2,white);line(13-f,13+f*2,15-f,13+f*2,iron);}
  // Sound, music, back.
  tile(11);box(3,9,5,6,ice);poly([6,9,12,4,12,20,6,14],iron);line(10,7,10,17,white);
  for(const rad of [6,9])ring(12,12,rad,rad,sky,-.94,.94);
  tile(12);box(6,6,2,12,y);box(17,3,2,12,y);
  for(let j=0;j<4;j++)line(6,5+j,18,2+j,j===0?white:g);
  for(const [x,h] of [[5,18],[16,15]]){oval(x,h,3,2,g);line(x-2,h,x,h-1,y);}
  tile(13);
  poly([2,11,11,3,11,7,18,7,22,11,22,19,19,21,19,15,16,13,11,13,11,18],g);
  chain([2,11,11,3,11,7,18,7,22,11],white);chain([4,11,10,6,10,10,18,10,20,12],y);
  tile(14);box(10,4,5,16,'29d784');box(4,10,16,5,'29d784');line(10,4,14,4,white);line(4,10,10,10,white);
  tile(15);
  for(let i=0;i<5;i++)chain([3,10+i,9,15+i,21,3+i],['baffe8','53ef97','25d886','1dbf77','20645b'][i]);


  tile(16);
  for(const h of [-1,1]){
    poly([12,1,12,20,12+5*h,16,12+10*h,20,12+9*h,12,12+4*h,10],h<0?ice:iron);
    line(12+4*h,15,12+5*h,20,red);
    line(12+3*h,11,12+9*h,15,d);
  }
  diamond(12,11,3,'379fe6',sky,sea);line(12,17,12,22,g);plot(12,19,white);
  tile(17);
  circle(12,10,8,iron);circle(11,9,7,white);box(7,12,10,6,ice);box(7,15,10,5,iron);
  for(const x of [7,14]){box(x,9,4,5,sh);box(x,11,3,2,red);}
  box(11,14,2,2,k);for(const x of [9,12,15])box(x,17,1,4,k);
  tile(18);
  circle(12,12,9,b);circle(12,11,9,g);ring(12,11,8,8,y);circle(12,11,6,d);
  box(10,1,5,2,iron);line(12,6,12,11,white);line(12,11,16,13,white);plot(12,11,red);
  tile(19);box(3,4,18,16,d);box(3,4,16,15,ice);box(4,4,14,13,white);box(18,6,3,12,iron);
  for(const [x,h] of [[6,7],[14,7],[10,11],[6,15],[14,15]])circle(x,h,1.5,sh);
  tile(20);diamond(11,12,10,'73baf6','8ae4ff','2342a2');diamond(11,12,6,'35adfe',ice,'326ee1');spark(9,9,3,white);
  tile(21);
  for(const x of [7,16])circle(x,9,5,red);
  poly([2,10,21,10,12,21],red);poly([20,11,12,21,5,14,12,17],r);box(5,6,4,2,white);
  tile(22);poly([15,1,3,14,11,14,8,22,21,8,13,8],g);
  chain([15,1,3,14,11,14,8,22],white);chain([15,2,9,12,15,11,9,21],y);
  tile(23);for(const rad of [5,8])ring(12,12,rad,rad,rad===5?red:y);
  line(12,1,12,22,g);line(1,12,22,12,g);circle(12,12,2,white);
  // Signature rows: storm, tide, drift.
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    tile(24+i*3+j);
    const p=[cores[1],cores[3],cores[0]][i];
    if(i===0){
      if(j===0)chain([5,7,12,3,9,8,17,8,8,21,11,13,5,13,8,8],p[3]);
      if(j===1)for(const a of [-1,1])line(12,12,12+10*a,12+4*a,p[5]);
      if(j===2)for(let n=0;n<8;n++)line(12,12,12+10*cos(n*PI/4),12+10*sin(n*PI/4),p[3]);
      poly([15,3,6,13,11,13,9,21,18,9,13,9],p[4]);chain([15,3,6,13,11,13,9,21],p[6]);
    }else if(i===1){
      for(let n=0;n<j+1;n++)ring(11,12,5+n*2,5+n*2,p[3+n]);
      ring(11,12,10,3,p[5],0,tau,-.45);spark(11,12,2,p[6]);
    }else{
      for(let n=0;n<=j;n++){
        const x=6+n*4;
        poly([x-4,2,x+6,12,x-4,22,x,12],p[3+n]);
        chain([x-4,2,x+6,12,x-4,22],p[6]);
      }
    }
  }
  ox=oy=0;outline(k,true);
  png('relics');
}


function trim(){
  for(const [name,stone,lit,shine,low,deep] of [
    ['brass','d18937','feca62','fff5bc','90502c','492536'],
    ['steel','8b99ad','c8d5df','fdfad8','566482','2b3148']
  ]){
    canvas(25,25);
    const edge='100b19';
    const strips=[edge,low,lit,stone,low,deep,edge];
    for(let i=0;i<7;i++){
      const j=24-i;
      line(i,i,j,i,strips[i]);line(i,i,i,j,strips[i]);
      line(i,j,j,j,strips[i===2?3:i===3?4:i]);line(j,i,j,j,strips[i===2?3:i===3?4:i]);
    }
    for(const a of [0,1])for(const b of [0,1]){
      const x=a?20:4,y=b?20:4;
      circle(x,y,4,edge);box(x-3,y-3,7,7,deep);
      box(x-3,y-3,6,6,lit);box(x-2,y-2,5,5,stone);circle(x,y,2,low);
      box(x-1,y-1,3,3,deep);plot(x,y,lit);plot(x-1,y-1,shine);
      plot(x-2,y-3,shine);plot(x-3,y-2,shine);plot(x+2,y+2,low);
      for(const [ex,ey] of [[0,0],[0,1],[1,0]])plot(a?24-ex:ex,b?24-ey:ey,null);
    }
    png('trim-'+name);
  }
  canvas(192,26);
  for(const j of [0,1]){
    const X=x=>j?191-x:x;
    const P=(v,c)=>poly(v.map((x,i)=>i%2?x:X(x)),c);
    P([2,3,38,8,31,23,3,20,10,11],'59172e');
    P([4,4,31,8,26,19,6,19,12,11],'ac2430');
    P([19,13,30,6,25,23],'311127');
    line(X(6),5,X(21),7,'f98637');line(X(6),18,X(19),19,'f98637');
  }
  for(let y=1;y<=21;y++){
    const p=['421222','ffc866','f49a39','b8312b'];
    const c=y<5?p[y-1]:y>18?p[21-y]:y>16?'74172b':y>7?'931929':'a21d2b';
    line(20,y,171,y,c);
    for(const x of [20,171])plot(x,y,'70202b');
  }
  for(const x of [28,163]){
    line(x-2,11,x+2,11,'ffb041');line(x,8,x,14,'ffb041');plot(x,11,'fff7b2');
  }
  outline('140c1c',true);png('scroll');
}

function vistas(){
  // Five small painted panoramas. Keep each horizon inside its own tile.
  canvas(160,5*56);
  const palettes=[
    ['100d23','401b38','963837','f8853d','ffe58c'],
    ['090e21','112452','306083','82ccde','ffdeb0'],
    ['160e2a','301450','733986','cf76ea','ffefbe'],
    ['16071a','440e2c','ae1629','f45011','ffcb52'],
    ['080f28','13395c','157284','43d5ba','befff3']
  ];
  palettes.forEach((p,n)=>{
    oy=n*56;
    for(let y=0;y<56;y++)for(let x=0;x<160;x++){
      const u=(x-80)*.033, v=(y-26+9*sin(x*.036+n))*.066;
      const a=turbulence(2+u,3*v+n*7);
      plot(x,y,ramp(p,floor(18*clamp((1-abs(v)*.62)*.54+(a-.5)*1.24-.047*abs(u)))/18));
    }
    for(let i=0;i<131;i++){
      const x=ri(0,159),y=ri(3,52);
      if(i%17===0)spark(x,y,1,p[3]);
      else plot(x,y,pick([p[2],p[3],p[4],'fbffff']));
    }
    function globe(cx,cy,r,c,d){
      for(let y=-r-3;y<=r+3;y++)for(let x=-r-3;x<=r+3;x++){
        const h=hypot(x,y);
        if(h>r+3)continue;
        const b=get(cx+x,cy+y);
        let sh=blend(b,c,.47*(1-(h-r)/3));
        if(h<r)sh=blend(d,c,clamp((((x+y*.45)/r+1)*.13+noise(x*.2,y)*.09+(h/r)**9*.93)));
        plot(cx+x,cy+y,sh);
      }
    }
    if(n===0){
      globe(107,22,17,p[4],p[0]);
      for(let i=0;i<54;i++){
        const x=ri(0,159),r=ri(1,100)>90?ri(5,9):ri(1,4),y=clamp(46-.25*x+ri(-13,13),r+1,54-r);
        poly([x-r,y,x-r*.4,y-r,x+r*.6,y-r*.65,x+r,y,x+r*.5,y+r,x-r*.85,y+r*.45],p[0]);
        poly([x-r,y,x-r*.4,y-r,x+r*.6,y-r*.65,x+r,y,x+r*.2,y-r*.15,x,y-r*.4],p[2]);
        line(x-r*.4,y-r,x+r*.6,y-r*.65,p[4]);
      }
    }
    if(n===1){
      globe(48,22,16,p[3],p[1]);
      for(const [x,y,w] of [[26,31,24],[106,18,16],[60,23,48],[117,34,33]]){
        poly([x-w*.5,y,x-w*.15,y-w*.1,x+w*.32,y-w*.13,x+w*.4,y,x+w*.15,y+w*.1,x-w*.43,y+2],p[0]);
        line(x-w*.5,y,x+w*.3,y-w*.13,p[3]);
        for(let i=1;i<9;i++)box(x+i*w*.044-w*.23,y-2,1,1,i%2?'ffaa43':p[3]);
        line(x+1,y-4,x-1,y-w*.32,p[1]);line(x+2,y-4,x,y-w*.32,p[4]);
        line(x+w*.4,y-1,x+w*.62,y-2,'55bdea');
      }
      for(let i=0;i<23;i++){
        const x=ri(0,156),y=ri(41,54);box(x,y,ri(3,10),55-y,p[0]);line(x,y,x+ri(1,4),y,p[3]);plot(x+1,y+2,'fd6a35');
      }
    }
    if(n===2){
      for(const [x,y,r,c] of [[62,30,14,'ffb33e'],[101,20,10,'7dfaff']]){
        globe(x,y,r,c,p[0]);
        for(let i=0;i<5;i++)ring(x,y,r*2.2+i,3+i*.72,i%2?p[3]:c,i*.1,PI*1.83,-.27);
        ring(x,y,r,r,'ffefda');
      }
    }
    if(n===3){
      globe(85,25,18,p[3],'870623');
      for(let i=0;i<30;i++){
        const a=rng()*tau,r=ri(8,17);
        oval(85+cos(a)*r,25+sin(a)*r,3,ri(2,5),pick([p[2],p[3],p[4]]));
      }
      oval(85,25,11,13,p[1]);oval(85,25,7,10,'ffbf37');oval(85,25,3,10,p[0]);spark(82,20,2,'ff932f');
      for(let j=0;j<2;j++)for(let i=0;i<12;i++){
        const x=ri(0,159), y=j?55:0,d=ri(4,23)*(j?-1:1);
        poly([x-13,y,x+9,y,x+6,y+d*.6,x+13,y+d,x-2,y+d*.6],p[0]);
        chain([x-2,y+d*.6,x+13,y+d,x+6,y+d*.6],p[3]);
      }
    }
    if(n===4){
      for(let i=0;i<16;i++){
        const x=i===15?79:ri(0,159),r=i===15?21:ri(3,12),y=i===15?27:ri(r+1,54-r);
        poly([x,y-r,x+r*.5,y,x,y+r,x-r*.52,y-r*.1],p[3]);
        poly([x,y-r,x+r*.5,y,x,y+r,x-r*.06,y],p[1]);
        poly([x-r*.5,y-r*.1,x+r*.5,y,x,y+r],p[2]);
        chain([x-r*.5,y-r*.1,x,y-r,x+r*.5,y,x,y+r,x-r*.5,y-r*.1],p[4]);
      }
      line(22,35,134,20,'86ffe9');spark(79,27,5,'efffff');
    }
    for(let i=0;i<2;i++)for(let x=0;x<32;x++){
      const v=round((32-x)*(.33+noise(x/5,2*i)*.58));
      line(i?159-x:x,55,i?159-x:x,55-v,p[0]);
    }
  });
  oy=0;png('sector-vistas');
}

// Equipment and rewards: same icon in the hold, level-up list and run recap.
function equipment(){
  canvas(32*7,32*4);
  const k='170e22',white='fffde2',steel=['162040','4f547f','8192b9','cee3ec','fffff4'];
  const tones={
    gold:['81301d','c45127','ff8832','ffd056','fff3ac'],
    ice:['243489','3254be','239bff','58eaff','c2ffff'],
    violet:['44175e','8234b1','b861ed','fa9cff','ffe2ff'],
    red:['6d152e','ad1d3a','eb3140','ff8c60','ffdea0'],
    green:['175041','108759','38d073','acf78e','edffcc'],
    teal:['134364','12708f','21c9be','68ffe3','dffff9']
  };
  const gem=(x,y,w,h,p)=>{
    poly([x-w,y,x,y-h,x+w,y,x,y+h],p[2]);
    poly([x,y-h,x+w,y,x,y+h,x+1,y-1],p[1]);
    poly([x-w,y,x,y-h,x+1,y-2],p[4]);
    line(x-w+1,y,x,y+h-1,p[3]);
    line(x,y-h,x+w,y,p[3]);plot(x-1,y-2,white);
  };
  const cut=(v,p)=>{
    poly(v,p[2]);chain(v,p[1]);line(v[0],v[1],v[2],v[3],p[4]);
  };
  const bolt=(x,y,p)=>{
    const pts=[x+1,y-11,x+8,y-11,x+2,y-3,x+7,y-3,x-7,y+12,x-3,y+2,x-8,y+2];
    poly(pts,p[2]);poly([x+2,y-10,x+5,y-10,x-1,y-1,x+4,y-2,x-5,y+8,x,y,x-5,y],p[4]);line(x-8,y+2,x+1,y-11,p[3]);
  };
  const plus=(x,y,w,p)=>{
    box(x-w,y-2,w*2+1,5,p[2]);box(x-2,y-w,5,w*2+1,p[2]);
    line(x-w,y-2,x-3,y-2,p[4]);line(x-2,y-w,x+2,y-w,p[4]);
    line(x-w,y+2,x-3,y+2,p[0]);line(x+2,y+2,x+2,y+w,p[0]);
  };
  const shield=(p)=>{
    poly([4,7,15,3,27,7,25,17,23,23,15,28,7,23,5,17],p[1]);
    poly([5,8,15,4,26,8,24,18,15,26,7,20],p[3]);
    poly([8,10,15,6,23,10,21,19,15,24,10,19],p[0]);
    poly([8,10,15,6,15,23,9,18],p[2]);
    chain([5,8,15,4,26,8],white);
    line(5,9,6,17,p[4]);line(24,17,15,26,p[2]);
  };
  const blast=(x,y,r,p,n=8,rot=.1)=>{
    const pts=[];
    for(let i=0;i<2*n;i++){
      const a=i*PI/n+rot,d=i%2?r*.39:r;
      pts.push(x+cos(a)*d,y+sin(a)*d);
    }
    poly(pts,p[2]);circle(x,y,r*.39,p[3]);circle(x-1,y-1,r*.22,p[4]);plot(x-2,y-2,white);
  };
  const order=['gold','ice','red','ice','teal','violet','gold','violet','red','teal','violet','gold','ice','gold',
    'red','green','teal','violet','gold','red','red','ice','teal','green','gold','violet','gold','green'];
  order.forEach((ink,i)=>{
    ox=i%7*32;oy=floor(i/7)*32;
    const p=tones[ink];
    switch(i){
      case 0: // Spark jet
        cut([3,27,19,6,28,3,24,12,9,25,15,16],p);
        poly([7,24,21,8,26,5,20,13],p[4]);line(5,19,12,9,p[3]);line(14,26,23,18,p[2]);
        spark(23,8,3,'fffa75');break;
      case 1:
        gem(7,18,4,8,p);gem(16,14,5,13,p);gem(24,20,4,6,p);spark(23,6,2,p[3]);break;
      case 2:
        for(let n=0;n<4;n++)line(4+n,26,24+n,6,p[n+1]);
        poly([14,10,28,3,23,17,22,9],p[3]);line(23,8,28,3,white);
        spark(9,22,5,p[3]);break;
      case 3:
        bolt(15,15,p);chain([4,18,7,13,3,13,8,5],p[3]);chain([22,26,28,18,24,18,28,11],p[2]);break;
      case 4:
        for(let r=6;r<=13;r+=4){
          ring(15,15,r,r,p[1]);ring(15,14,r,r,p[4],PI+.06,2*PI-.06);ring(15,15,r,r,p[3],.2,PI-.2);
        }
        spark(15,15,4,p[4]);break;
      case 5: blast(15,15,13,p,8,0);line(5,5,10,10,p[4]);spark(24,6,2,p[4]);break;
      case 6:
        for(let j=0;j<4;j++)line(ri(17,26),ri(3,8),11+j,21,p[j+1]);
        poly([3,22,12,9,11,15,23,4,14,21,23,16,14,26],p[2]);circle(11,21,7,p[0]);circle(11,20,6,p[3]);circle(10,21,4,p[4]);spark(10,21,3,white);break;
      case 7:
        for(const a of [0,2.08,4.18]){
          const x=15+cos(a)*10,y=15+sin(a)*10;
          line(15,15,x,y,p[3]);circle(x,y,4,p[1]);circle(x,y,3,p[3]);circle(x-1,y-1,1,p[4]);
          ring(x,y,5,5,p[4],PI,PI*1.6);
        }
        spark(15,15,3,white);break;
      case 8:
        for(let j=0;j<8;j++){
          const a=j*PI*.25, x=15+12*cos(a),y=15+12*sin(a);
          line(15,15,x,y,steel[3]);circle(x,y,1,p[3]);
        }
        circle(15,15,9,steel[1]);circle(15,15,8,steel[3]);circle(15,16,7,steel[0]);circle(15,15,5,p[1]);circle(15,15,4,p[2]);spark(14,14,3,p[3]);break;
      case 9:
        circle(15,15,9,p[1]);circle(15,15,8,k);ring(15,15,9,9,p[4],2,5.9);ring(15,15,13,4,p[3],0,6.28,-.4);spark(22,11,2,white);break;
      case 10:
        for(let j=0;j<3;j++){
          const a=j*tau/3,x=15+12*sin(a),y=15-12*cos(a);
          const u=cos(a),v=sin(a);
          poly([x-4*u,y-4*v,x,y,x+4*u,y+4*v,x-8*v,y+8*u],p[2]);
          line(x,y,x-8*v,y+8*u,p[4]);
        }
        gem(15,15,4,4,p);break;
      case 11:
        for(let j=0;j<3;j++){
          const x=3+7*j;
          poly([x,6,x+6,9,x+11,15,x+6,21,x,24,x+5,15],p[j+1]);chain([x,6,x+11,15,x+7,15],p[4]);
        }break;
      case 12: shield(p);gem(15,15,4,7,tones.teal);break;
      case 13:
        ring(15,15,10,10,p[2]);ring(15,15,9,9,p[4],-.5,3);ring(15,15,11,11,p[1],3,5);
        poly([12,10,4,9,5,2,8,6],p[3]);poly([20,22,27,21,27,28,23,24],p[3]);gem(15,15,4,6,p);break;
      case 14:
        for(let j=11;j>=5;j--)ring(15,17,j,j,p[j===11?0:j===10?4:j===5?0:2],0,PI);
        for(const x of [4,20]){box(x,5,7,13,p[2]);line(x+1,9,x+1,18,p[3]);box(x,4,7,6,steel[3]);box(x+1,4,5,3,white);line(x,10,x+6,10,k);}
        spark(15,8,2,p[4]);break;
      case 15:
        circle(15,15,12,p[0]);circle(15,15,11,p[2]);circle(15,15,9,k);
        plus(15,15,7,p);spark(7,7,3,p[3]);break;
      case 16:
        for(const x of [9,16,23]){oval(x,15,5,9,p[0]);oval(x,14,5,9,p[3]);oval(x,14,4,8,p[1]);oval(x-1,14,2,6,p[2]);line(x-1,9,x-1,18,p[4]);}
        spark(23,7,3,white);break;
      case 17:
        blast(15,15,13,p,5,-PI*.5);circle(15,15,6,p[0]);gem(15,15,4,6,p);spark(25,5,2,p[4]);break;
      case 18:
        for(const [x,y] of [[10,20],[21,10]]){
          for(let r=7;r>=4;r--)ring(x,y,r,r*.74,p[r===7?0:r===5?4:2],0,tau,-.7);
        }
        line(11,20,19,11,p[1]);line(12,20,20,11,p[4]);spark(7,7,2,p[4]);break;
      case 19:
        for(let j=0;j<3;j++){
          const a=j*tau/3;
          const pos=(u,v)=>[15+cos(a)*u-sin(a)*v,15+sin(a)*u+cos(a)*v];
          cut([...pos(0,-12),...pos(11,-7),...pos(14,1),...pos(8,-2),...pos(3,2)],p);
        }
        gem(15,15,4,4,p);break;
      case 20:
        for(const j of [0,1]){
          const pt=(x,y)=>j?[30-x,y]:[x,y];
          poly([...pt(4,3),...pt(14,8),...pt(22,21),...pt(18,22)],steel[2]);
          line(...pt(4,3),...pt(20,20),white);
          line(...pt(18,17),...pt(26,25),p[3]);line(...pt(16,22),...pt(23,15),p[2]);circle(...pt(26,25),2,p[1]);
        }
        gem(15,15,3,4,p);break;
      case 21:
        for(const [x,y,r] of [[10,11,4],[22,8,5],[20,22,3]]){
          line(x-7,y+6,x,y,p[2]);line(x-3,y+6,x+2,y,p[4]);gem(x,y,r,r,p);
        }break;
      case 22:
        for(const x of [11,20]){ring(x,15,8,10,p[3]);ring(x,15,7,9,p[1]);}
        spark(15,15,5,p[4]);break;
      case 23:
        ring(15,15,12,12,p[2],.4,5.72);ring(15,15,10,10,p[3],.8,5.55);
        poly([19,6,27,4,25,13],p[4]);plus(15,15,6,p);break;
      case 24:
        blast(15,15,13,p,4,0);blast(15,15,9,tones.ice,4,.785);spark(15,15,6,p[4]);break;
      case 25: shield(p);ring(15,14,5,6,p[4]);spark(15,14,3,p[3]);break;
      case 26:
        for(const [x,y,r] of [[10,18,6],[21,19,6],[16,9,5]]){
          circle(x,y,r+1,p[0]);circle(x,y,r,p[2]);circle(x-1,y-1,r-2,p[3]);spark(x-2,y-1,2,p[4]);
        }break;
      case 27:
        box(4,8,24,18,steel[1]);box(4,7,24,17,steel[3]);box(7,5,18,21,steel[3]);
        box(9,3,14,4,steel[2]);box(11,4,10,3,k);box(6,9,20,14,steel[0]);plus(16,16,6,p);break;
    }
  });
  ox=oy=0;outline(k,true);png('equipment');
}

observatory();crest();coreAtlas();relics();trim();vistas();equipment();
