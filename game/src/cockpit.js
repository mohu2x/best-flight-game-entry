import { clamp, FLIGHT } from './config.js';
import { FEET, FPM, KNOTS } from './plane.js';
import { approachAltitude, destination } from './world.js';

const TAU = Math.PI * 2;
const amber = '#f4d5a0', ivory = '#eee8d2', dim = '#858e8e', cyan = '#b1dfcf';
function line(c, points, color, width = 1) {
  c.beginPath(); points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function poly(c, points, color, edge) {
  c.beginPath(); points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); c.closePath();
  c.fillStyle=color; c.fill(); if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke();}
}
function circle(c,x,y,r,fill,stroke,width=1) {
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function text(c,s,x,y,size=11,color=ivory,align='center',weight=500) {
  c.font=`${weight} ${size}px ui-monospace, monospace`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y);
}
function gradient(c,x,y,x2,y2,stops) {
  const g=c.createLinearGradient(x,y,x2,y2);stops.forEach(([p,col])=>g.addColorStop(p,col));return g;
}
function screw(c,x,y) {
  circle(c,x,y,4.3,'#0a0d10','#596063');circle(c,x-.3,y-.5,2.8,'#333a3d');
  line(c,[[x-2.3,y+1.2],[x+2.3,y-1.2]],'#080e12',1.3);
  line(c,[[x-2,y+.3],[x+1.8,y-1.6]],'#a39f8f',.65);
  circle(c,x-1.2,y-1.8,.65,'#d9cbb0');
}
const artwork = new Map();
function cached(c,key,width,height,paint) {
  if(!artwork.has(key)) {
    const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):c.canvas.ownerDocument.createElement('canvas');
    canvas.width=width;canvas.height=height;paint(canvas.getContext('2d'));artwork.set(key,canvas);
  }
  return artwork.get(key);
}
function dial(c,x,y,r,label,paint) {
  const margin=r+14;
  const bezel=cached(c,`dial-${label}`,margin*2,margin*2+24,g=>{
    g.translate(margin,margin);
    g.shadowColor='#000';g.shadowBlur=12;g.shadowOffsetY=5;
    circle(g,0,0,r+8,'#101519');g.shadowBlur=0;g.shadowOffsetY=0;
    circle(g,0,0,r+6,gradient(g,0,-r,0,r,[[0,'#737775'],[.3,'#30383b'],[.7,'#13191d'],[1,'#555a59']]));
    circle(g,0,0,r+2,'#070d11','#11191d',2);
    circle(g,0,0,r,gradient(g,0,-r,0,r,[[0,'#17232a'],[.5,'#0b131a'],[1,'#070c11']]),'#8d805d',.7);
    for(const sx of [-1,1])for(const sy of [-1,1])screw(g,sx*(r+4),sy*(r+4));
    text(g,label,0,r+23,11,'#bac1b9');
  });
  c.drawImage(bezel,x-margin,y-margin);
  c.save();c.translate(x,y);c.beginPath();c.arc(0,0,r-1,0,TAU);c.clip();paint(r);
  c.drawImage(cached(c,`glass-${r}`,r*2,r*2,g=>{
    g.fillStyle=gradient(g,0,0,r*2,r*1.7,[[0,'transparent'],[.28,'rgba(255,229,193,.015)'],[.43,'rgba(255,237,210,.065)'],[.51,'rgba(242,236,219,.018)'],[.68,'transparent']]);
    g.fillRect(0,0,r*2,r*2);
  }),-r,-r);
  c.strokeStyle='rgba(255,243,213,.16)';c.lineWidth=2;c.beginPath();c.arc(0,0,r-3,3.5,5.6);c.stroke();c.restore();
}
function ticks(c,r,max,step,start=-2.35,sweep=4.7,numberEvery=2) {
  c.save();
  for(let v=0,i=0;v<=max;v+=step,i++){
    const a=start+v/max*sweep, major=i%numberEvery===0;
    line(c,[[Math.sin(a)*(r-6),-Math.cos(a)*(r-6)],[Math.sin(a)*(r-(major?15:10)),-Math.cos(a)*(r-(major?15:10))]],ivory,major?1.8:.8);
    if(major)text(c,String(v),Math.sin(a)*(r-28),-Math.cos(a)*(r-28),12,'#fff3da','center',600);
  }
  c.restore();
}
function needle(c,a,r,color=amber) {
  c.save();c.rotate(a);c.shadowColor=color;c.shadowBlur=5;
  poly(c,[[-2,10],[-1.3,-r],[0,-r-5],[1.3,-r],[2,10]],color);c.shadowBlur=0;
  circle(c,0,0,5,'#191e21','#a99676');circle(c,-1,-1,1.3,'#d4c1a0');c.restore();
}
function arc(c,r,start,end,color,width=3){c.beginPath();c.arc(0,0,r,start-Math.PI/2,end-Math.PI/2);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function digital(c,s,y,width=86){c.fillStyle='#060c0d';c.fillRect(-width/2,y-11,width,23);c.strokeStyle='#35413d';c.lineWidth=.7;c.strokeRect(-width/2,y-11,width,23);text(c,s,0,y+1,17,cyan,'center',600);}
function light(c,x,y,label,on,color,time,flash=false) {
  const lit=on&&(!flash||Math.sin(time*13)>-.2);
  c.fillStyle=lit?color:'#242825';c.shadowColor=color;c.shadowBlur=lit?10:0;c.fillRect(x,y,9,5);c.shadowBlur=0;
  text(c,label,x+16,y+3,9,lit?color:dim,'left');
}

function attitude(c,p,r) {
  c.save();c.rotate(-p.bank);c.translate(0,p.pitch*170);
  c.fillStyle='#365f71';c.fillRect(-180,-250,360,250);
  c.fillStyle='#654a37';c.fillRect(-180,0,360,250);
  line(c,[[-180,1.2],[180,1.2]],'#253332',2.4);
  line(c,[[-180,0],[180,0]],'#fff0cf',1.8);
  for(const deg of [-30,-25,-20,-15,-10,-5,5,10,15,20,25,30]) {
    const y=-deg*Math.PI/180*170, major=deg%10===0, w=major?25:10;
    line(c,[[-w,y],[w,y]],'#ece8d3',major?1.2:.7);
    if(major){line(c,[[-w,y],[-w,y+3]],'#ece8d3',1);line(c,[[w,y],[w,y+3]],'#ece8d3',1);text(c,Math.abs(deg),w+12,y,10,'#ece8d3');}
  }
  c.restore();
  for(const deg of [-60,-30,-20,-10,0,10,20,30,60]){
    c.save();c.rotate(deg*Math.PI/180);line(c,[[0,-r+6],[0,-r+(deg%30===0?15:11)]],ivory,1.3);c.restore();
  }
  poly(c,[[-4,-r+20],[4,-r+20],[0,-r+13]],amber);
  line(c,[[-39,0],[-16,0],[-10,7]],'#151816',7);line(c,[[39,0],[16,0],[10,7]],'#151816',7);
  line(c,[[-39,0],[-16,0],[-10,7]],'#ffcc78',3);line(c,[[39,0],[16,0],[10,7]],'#ffcc78',3);
  circle(c,0,0,3,'#ffcc78','#34291c');
  text(c,'ATT',0,49,9,ivory);
}

function heading(c,p,r) {
  c.save();c.rotate(-p.yaw);
  for(let deg=0;deg<360;deg+=10){
    const a=deg*Math.PI/180;
    line(c,[[Math.sin(a)*(r-6),-Math.cos(a)*(r-6)],[Math.sin(a)*(r-13),-Math.cos(a)*(r-13)]],ivory,1);
    if(deg%30===0){c.save();c.translate(Math.sin(a)*(r-25),-Math.cos(a)*(r-25));c.rotate(a);text(c,({0:'N',90:'E',180:'S',270:'W'})[deg]??String(deg/10),0,0,14,deg%90===0?amber:ivory);c.restore();}
  }
  c.restore();
  poly(c,[[-5,-r+1],[5,-r+1],[0,-r+10]],amber);
  line(c,[[0,-20],[0,18]],amber,2);line(c,[[-16,0],[16,0]],amber,2);line(c,[[-7,14],[7,14]],amber,2);
  digital(c,`${String((Math.round(p.yaw*180/Math.PI)+360)%360).padStart(3,'0')}°`,37,64);
}

function paintYoke(c) {
  c.shadowColor='#000';c.shadowBlur=12;c.shadowOffsetY=6;
  const shape=[[-105,-45],[-87,-51],[-78,-44],[-75,-14],[-38,3],[38,3],[75,-14],[78,-44],[87,-51],[105,-45],[109,-8],[92,15],[34,31],[-34,31],[-92,15],[-109,-8]];
  poly(c,shape,gradient(c,0,-50,0,35,[[0,'#3e4649'],[.22,'#1e272e'],[.7,'#0a1016'],[1,'#353e43']]),'#778080');
  c.shadowBlur=0;c.shadowOffsetY=0;
  line(c,[[-98,-37],[-97,-8],[-82,5],[-30,20],[30,20],[82,5],[97,-8],[98,-37]],'#4c565b',2);
  for(const side of [-1,1])for(let i=0;i<4;i++)line(c,[[side*82,-32+i*7],[side*102,-29+i*7]],'#10181d',2);
  poly(c,[[-29,-7],[29,-7],[33,23],[-33,23]],'#222c31','#535f60');
  text(c,'D',0,7,20,amber);circle(c,-92,-39,4,'#813e35','#ae7461');screw(c,-23,0);screw(c,23,0);
}
function yoke(c,p) {
  c.save();c.translate(630,764+p.controls.pitch*12);c.scale(1+p.controls.pitch*.08,1+p.controls.pitch*.08);
  c.fillStyle=gradient(c,-16,0,16,0,[[0,'#090e12'],[.5,'#626b6a'],[1,'#11191d']]);c.fillRect(-16,0,32,100);
  c.rotate(p.controls.bank*.46);
  c.drawImage(cached(c,'yoke',260,125,g=>{g.translate(130,65);paintYoke(g);}),-130,-65);
  c.restore();
}

function paintStructure(c) {
  // Reflections stay attached to the windshield while the outside horizon banks.
  poly(c,[[90,0],[229,0],[680,492],[541,492]],gradient(c,120,230,260,100,[[0,'transparent'],[.44,'rgba(255,213,167,.045)'],[.62,'rgba(255,230,191,.065)'],[1,'transparent']]));
  poly(c,[[955,0],[1040,0],[1234,490],[1149,490]],gradient(c,1000,230,1080,190,[[0,'transparent'],[.5,'rgba(192,211,220,.027)'],[1,'transparent']]));
  const glassEdge=c.createRadialGradient(600,250,260,640,220,720);
  glassEdge.addColorStop(0,'transparent');glassEdge.addColorStop(.72,'rgba(10,19,28,.015)');glassEdge.addColorStop(1,'rgba(5,13,22,.24)');
  c.fillStyle=glassEdge;c.fillRect(0,0,1280,500);
  const frame=gradient(c,0,0,0,535,[[0,'#151e26'],[.55,'#1f2b31'],[1,'#0a1016']]);
  poly(c,[[0,0],[52,0],[159,506],[96,560],[0,560]],frame,'#555851');
  poly(c,[[1280,0],[1228,0],[1121,506],[1184,560],[1280,560]],frame,'#555851');
  line(c,[[46,0],[145,495]],'#a59c80',2);line(c,[[1234,0],[1135,495]],'#a59c80',2);
  poly(c,[[0,0],[1280,0],[1267,19],[13,19]],'#0b131b','#424b4e');
  for(const side of [0,1]) for(const y of [80,245,418]) screw(c,side?1257-y*.20:23+y*.20,y);
  // Raised glare shield, softly lit by the last light over the sea.
  c.beginPath();c.moveTo(0,550);c.quadraticCurveTo(110,487,360,488);c.quadraticCurveTo(680,469,960,488);c.quadraticCurveTo(1170,491,1280,550);c.lineTo(1280,800);c.lineTo(0,800);c.closePath();
  c.fillStyle=gradient(c,0,480,0,550,[[0,'#8a7962'],[.09,'#4a4b43'],[.32,'#252d2e'],[1,'#0a1015']]);c.fill();
  c.beginPath();c.moveTo(0,562);c.quadraticCurveTo(160,515,340,519);c.lineTo(960,519);c.quadraticCurveTo(1130,520,1280,562);c.lineTo(1280,800);c.lineTo(0,800);c.closePath();
  c.fillStyle=gradient(c,0,520,0,800,[[0,'#303c40'],[.4,'#202b31'],[1,'#101a21']]);c.fill();
  c.save();c.clip();
  // Separate metal sections and fine vertical brushing are cached once.
  c.fillStyle='rgba(117,106,84,.10)';c.fillRect(0,520,267,280);
  c.fillStyle='rgba(151,161,155,.025)';c.fillRect(269,520,779,280);
  c.fillStyle='rgba(4,17,24,.18)';c.fillRect(1050,520,230,280);
  for(const x of [268,1049]){line(c,[[x,535],[x,800]],'#0f1b21',2);line(c,[[x+2,535],[x+2,800]],'rgba(179,184,164,.12)',.7);}
  for(let x=2;x<1280;x+=3){
    const a=.012+(Math.sin(x*1.73)+1)*.009;
    line(c,[[x,520],[x,800]],`rgba(225,223,200,${a})`,.6);
  }
  // Fixed stipple, not per-frame random noise.
  c.fillStyle='rgba(220,226,214,.035)';for(let y=520;y<800;y+=4)for(let x=5+(y%12);x<1280;x+=13)c.fillRect(x,y,1,1);
  const shade=c.createRadialGradient(600,520,70,640,680,680);shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(0,4,9,.54)');c.fillStyle=shade;c.fillRect(0,510,1280,290);c.restore();
  c.fillStyle='#172126';c.fillRect(92,497,204,21);c.strokeStyle='#676c60';c.lineWidth=.7;c.strokeRect(92,497,204,21);
  text(c,'D U S K L I N E  / C-01',194,508,11,amber);
  screw(c,98,507);screw(c,290,507);
  text(c,'COASTAL AIR SERVICE',1028,509,9,dim);
}

export function drawCockpit(c,game) {
  const p=game.plane,t=game.world.time;
  c.drawImage(cached(c,'structure',1280,800,paintStructure),0,0);
  light(c,480,503,'STALL',p.stalled,'#ff6a49',t,true);
  light(c,572,503,'LOW FUEL',p.fuel<25,'#ffbb5a',t);
  light(c,690,503,'GEAR DOWN',true,'#b2e4b5',t);
  for(const [x,y] of [[50,570],[50,773],[1230,570],[1230,773],[1039,540],[1039,777]])screw(c,x,y);
  const speed=p.speed*KNOTS;
  dial(c,158,609,67,'AIRSPEED / KNOTS',r=>{
    ticks(c,r,160,10);
    const a=v=>-2.35+v/160*4.7;
    arc(c,r-3,a(0),a(42),'#e37861',3.5);arc(c,r-3,a(42),a(110),'#94bb91',3);
    arc(c,r-3,a(110),a(150),'#efbf71',3);arc(c,r-3,a(150),a(160),'#e37861',3);
    text(c,'IAS',0,-18,10,dim);needle(c,-2.35+clamp(speed/160,0,1)*4.7,r-19);digital(c,`${Math.round(speed)} KT`,34,80);
  });
  dial(c,360,609,77,'ATTITUDE / BANK & PITCH',r=>attitude(c,p,r));
  dial(c,562,609,67,'ALTIMETER / FEET',r=>{
    for(let i=0;i<50;i++){
      const a=i/50*TAU,major=i%5===0,mid=i%5===2;
      line(c,[[Math.sin(a)*(r-5),-Math.cos(a)*(r-5)],[Math.sin(a)*(r-(major?16:mid?11:9)),-Math.cos(a)*(r-(major?16:mid?11:9))]],ivory,major?1.8:.7);
      if(major)text(c,String(i/5),Math.sin(a)*(r-28),-Math.cos(a)*(r-28),13,'#fff3da','center',600);
    }text(c,'ALT',0,-20,10,dim);
    needle(c,(p.y*FEET/10000%1)*TAU,r-37,'#9b9c8d');needle(c,(p.y*FEET/1000%1)*TAU,r-17);
    digital(c,String(Math.round(p.y*FEET)).padStart(4,'0'),34,73);text(c,'1013',0,53,7,dim);
  });
  dial(c,764,609,67,'DIRECTION / HEADING',r=>heading(c,p,r));
  dial(c,966,609,67,'VERTICAL SPEED / FT·MIN',r=>{
    for(let v=-2000;v<=2000;v+=250){const a=-Math.PI/2+v/2000*2.2;const major=v%500===0;
      line(c,[[Math.sin(a)*(r-7),-Math.cos(a)*(r-7)],[Math.sin(a)*(r-(major?15:11)),-Math.cos(a)*(r-(major?15:11))]],ivory,1);
      if(major)text(c,Math.abs(v)/1000,Math.sin(a)*(r-28),-Math.cos(a)*(r-28),10);}
    text(c,'UP',24,-22,9,dim);text(c,'DN',24,22,9,dim);needle(c,-Math.PI/2+clamp(p.verticalSpeed*FPM/2000,-1,1)*2.2,r-16);
    digital(c,`${p.verticalSpeed>=0?'+':''}${Math.round(p.verticalSpeed*FPM)}`,40,70);
  });
  dial(c,1147,574,34,'FUEL',r=>{arc(c,r-6,-2.1,2.1,'#708b77',2);text(c,'E',-19,15,8);text(c,'F',19,15,8);needle(c,-2.1+p.fuel/100*4.2,r-12);text(c,`${Math.ceil(p.fuel)}%`,0,22,9,cyan);});
  line(c,[[1070,644],[1212,644]],'#59615a',.7);
  text(c,'THROTTLE',1115,664,10,dim);
  c.fillStyle='#070e13';c.fillRect(1158,666,13,100);c.strokeStyle='#4c5759';c.strokeRect(1158,666,13,100);
  for(let i=0;i<=4;i++)line(c,[[1177,675+i*20],[1183,675+i*20]],dim);
  const leverY=755-p.throttle*80;
  c.fillStyle='#8d9995';c.fillRect(1162,leverY,5,20);
  c.fillStyle=gradient(c,1144,leverY,1185,leverY+10,[[0,'#1c272d'],[.4,'#8a9189'],[.5,'#39454a'],[1,'#111b21']]);
  c.beginPath();c.roundRect(1144,leverY-9,41,22,5);c.fill();c.strokeStyle='#8a8c7c';c.stroke();
  c.fillStyle='#0b1318';c.fillRect(1094,691,13,62);c.fillStyle=amber;c.fillRect(1096,751-p.throttle*58,9,p.throttle*58);
  text(c,`${Math.round(p.throttle*100)}%`,1113,777,12,amber);
  // Avionics strip: readable mission/navigation information lives in the panel.
  c.fillStyle='#0b151a';c.fillRect(90,716,362,60);c.strokeStyle='#475854';c.strokeRect(90,716,362,60);
  text(c,`${game.phase==='RETURN'?'FINAL / RWY 36':game.phase}  ${game.phase==='MISSION'?`LEG ${game.leg}/3`:''}`,104,731,12,cyan,'left');
  text(c,`${String(game.score).padStart(5,'0')} PTS   ${game.totalRings} RINGS   ×${Math.min(8,game.combo)}`,104,751,12,amber,'left');
  if(game.phase!=='RETURN')text(c,game.phase==='MISSION'?`${game.quota-game.legRings} TO NEXT CHECKPOINT`:`GS ${Math.round(p.groundSpeed*KNOTS)} KT   ${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`,104,767,9,dim,'left');
  c.fillStyle='#0b151a';c.fillRect(800,716,236,60);c.strokeStyle='#475854';c.strokeRect(800,716,236,60);
  const windFrom=(Math.round(Math.atan2(-p.wind.x,-p.wind.z)*180/Math.PI)+360)%360;
  text(c,`WIND ${String(windFrom).padStart(3,'0')}° / ${Math.round(Math.hypot(p.wind.x,p.wind.z)*KNOTS)} KT`,813,731,11,cyan,'left');
  text(c,'AIRFRAME',813,752,10,dim,'left');
  for(let i=0;i<FLIGHT.maxDamage;i++){c.fillStyle=i<FLIGHT.maxDamage-p.damage?'#a7c9ac':'#683f33';c.fillRect(901+i*32,746,25,8);}
  text(c,'FIXED GEAR / V VIEW',813,767,11,dim,'left');
  if(game.phase==='RETURN') {
    const x=205,y=767, dev=clamp((destination.x-p.x)/60,-1,1), glide=clamp((approachAltitude(p.z)-p.y)/40,-1,1);
    text(c,'LOC',x-61,y,9,dim);line(c,[[x-39,y],[x+39,y]],'#6d817b');
    for(let i=-2;i<=2;i++)circle(c,x+i*17,y,1,'#b1c5b2');
    line(c,[[x+dev*35,y-7],[x+dev*35,y+7]],cyan,2);
    text(c,'GS',x+61,y,9,dim);line(c,[[x+83,y-8],[x+83,y+8]],dim);line(c,[[x+78,y-glide*8],[x+88,y-glide*8]],amber,2);
  }
  yoke(c,p);
  if(p.damage>0){
    c.fillStyle=`rgba(5,6,10,${p.crashed?.34:.07*p.damage})`;c.fillRect(0,490,1280,310);
    if(p.crashed){
      line(c,[[875,165],[806,260],[860,304],[821,420],[913,478]],'rgba(222,224,212,.38)',1);
      line(c,[[806,260],[725,227],[680,241]],'rgba(222,224,212,.25)',1);
      line(c,[[860,304],[941,275],[979,298]],'rgba(222,224,212,.25)',1);
      for(let i=0;i<9;i++){const y=490-i*24;circle(c,640+Math.sin(t*.7+i)*28,y,18+i*4,`rgba(40,39,42,${.12-i*.009})`);}
    }
  }
}
