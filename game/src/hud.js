import { FLIGHT, PALETTE, VIEW, clamp } from './config.js';
import { FEET, FPM, KNOTS } from './plane.js';
import { viewMix } from './views.js';
const { white, muted, gold, cyan, red } = PALETTE;
const mono = 'ui-monospace, monospace';
function text(c,s,x,y,size=16,color=white,weight=500,align='left',font='system-ui, sans-serif') {
  c.font=`${weight} ${size}px ${font}`;c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color;c.fillText(s,x,y);
}
function panel(c,x,y,w,h,alpha=.82) {
  c.beginPath();c.roundRect(x,y,w,h,5);c.fillStyle=`rgba(9,18,25,${alpha})`;c.fill();c.strokeStyle='rgba(206,221,204,.25)';c.lineWidth=1;c.stroke();
}
function rule(c,x,y,w,color=gold){c.fillStyle=color;c.fillRect(x,y,w,1);}
function action(c,s,x,y,w){c.fillStyle=gold;c.beginPath();c.roundRect(x,y,w,37,18.5);c.fill();text(c,s,x+w/2,y+24,12,'#182025',750,'center',mono);}
function shade(c){const g=c.createLinearGradient(0,0,980,0);g.addColorStop(0,'rgba(7,14,23,.88)');g.addColorStop(.55,'rgba(7,14,23,.58)');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(0,19,1280,470);}

export function drawHud(c,g) {
  const p=g.plane;
  const { external }=viewMix(g);
  if(external>0)drawExternalHud(c,g,external);
  let message=g.event && g.event.until>g.world.time ? g.event.text : '';
  let color=g.event ? PALETTE[g.event.color]??white : white;
  if(p.stalled){message='STALL · LOWER THE NOSE / ADD POWER';color=red;}
  else if(g.phase==='DEPART'&&p.speed>=FLIGHT.rotationSpeed){message='ROTATE · EASE THE NOSE UP';color=gold;}
  else if(g.phase==='DEPART'&&!message){message=p.brakes?'DEPART · HOLD SHIFT TO RELEASE BRAKES & ADD POWER':'GROUND ROLL · 62 KT TO ROTATE / Q E TO STEER';color=gold;}
  else if(g.phase==='RETURN'&&!message){message='FINAL · RUNWAY 36 / 60–70 KT / FLARE GENTLY';color=cyan;}
  else if(g.phase==='CRASHED'){message='AIRFRAME FAILURE';color=red;}
  if(message){
    c.font=`500 12px ${mono}`;const w=c.measureText(message).width+38;
    panel(c,(VIEW.width-w)/2,38,w,32,.63);
    text(c,message,640,59,12,color,600,'center',mono);
  }
  if(g.phase==='DEPART'&&g.world.time<18&&external===0) text(c,'↑ / W  PITCH UP     ← →  BANK     Q E  RUDDER     SHIFT / CTRL  THROTTLE',640,462,11,'#ecd6b5',500,'center',mono);
}

function drawExternalHud(c,g,opacity) {
  const p=g.plane;
  c.save();c.globalAlpha*=opacity;
  panel(c,30,30,204,190,.66);
  rule(c,46,48,25,gold);
  text(c,`${g.view.toUpperCase()} / ${g.phase}`,81,53,11,muted,600,'left',mono);
  const heading=((Math.round(p.yaw*180/Math.PI)%360)+360)%360;
  const values=[['IAS',Math.round(p.speed*KNOTS),'KT'],['ALT',Math.round(p.y*FEET),'FT'],
    ['HDG',String(heading).padStart(3,'0'),'°'],['VS',`${p.verticalSpeed>=0?'+':''}${Math.round(p.verticalSpeed*FPM)}`,'FPM']];
  values.forEach(([label,value,unit],i)=>{
    const y=88+i*36;
    text(c,label,46,y,12,muted,500,'left',mono);
    text(c,String(value),179,y,23,white,600,'right',mono);
    text(c,unit,190,y,10,muted,500,'left',mono);
  });
  text(c,`${String(g.score).padStart(5,'0')} PTS   /   ${g.totalRings} RINGS   /   ×${Math.min(8,g.combo)}`,640,94,13,gold,600,'center',mono);
  panel(c,30,602,126,166,.66);
  for(const [i,label,value,color] of [[0,'PWR',p.throttle,gold],[1,'FUEL',p.fuel/100,p.fuel<.25*100?red:cyan]]) {
    const x=53+i*62,level=clamp(value,0,1);
    text(c,label,x+7,626,11,muted,500,'center',mono);
    c.fillStyle='rgba(225,226,210,.12)';c.fillRect(x,640,14,80);
    c.fillStyle=color;c.fillRect(x,720-level*80,14,level*80);
    for(let j=1;j<4;j++){c.fillStyle='rgba(9,18,25,.65)';c.fillRect(x,640+j*20,14,1);}
    text(c,`${Math.round(level*100)}%`,x+7,747,13,color,600,'center',mono);
  }
  panel(c,577,738,126,32,.55);text(c,'V — VIEW',640,759,12,white,500,'center',mono);
  c.restore();
}

function trackedText(c,s,x,y,size,spacing,color=white) {
  c.font=`750 ${size}px system-ui, sans-serif`;c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=color;
  for(const letter of s){c.fillText(letter,x,y);x+=c.measureText(letter).width+spacing;}
}

export function drawTitle(c) {
  shade(c);
  text(c,'COASTAL AIR SERVICE     /     LAST DEPARTURE',92,79,12,gold,600,'left',mono);
  trackedText(c,'DUSKLINE',84,189,98,6);
  text(c,'COCKPIT SORTIE',93,228,22,gold,500,'left',mono);
  rule(c,93,249,511,'rgba(255,191,121,.65)');
  text(c,'YOUR SORTIE',93,279,11,gold,600,'left',mono);
  text(c,'Depart Cape Aerodrome. Follow the gold rings.',93,308,18,white);
  text(c,'Return to Dusk Point before the light is gone.',93,336,18,muted);
  action(c,'ENTER TO FLY',93,365,179);
  text(c,'or click to begin',291,389,13,muted);
  text(c,'W S / ↑ ↓  PITCH    A D / ← →  BANK    Q E  RUDDER',93,430,12,white,500,'left',mono);
  text(c,'SHIFT / CTRL  POWER    SPACE  BRAKE',93,451,12,muted,500,'left',mono);
  text(c,'V  CHANGE VIEW    P  PAUSE    R  RESTART',93,472,12,gold,500,'left',mono);
}

export function drawEnd(c,g) {
  const l=g.landing??{grade:'CRASHED',speed:0,descent:0};
  const color=({PERFECT:gold,SMOOTH:'#a8d5b3',HARD:'#efac65',CRASHED:red})[l.grade]??gold;
  const time=g.flightTime||g.world.time;
  panel(c,76,34,672,444,.93);
  rule(c,77,35,670,color);
  text(c,'DUSKLINE  /  SORTIE REPORT',104,69,12,muted,600,'left',mono);
  text(c,'01 — COASTAL',720,69,11,gold,500,'right',mono);
  text(c,l.grade,101,138,61,color,750);
  text(c,l.grade==='CRASHED'?'AIRCRAFT LOST':g.missionComplete?'SORTIE COMPLETE · RUNWAY 36':'LANDED · MISSION INCOMPLETE',106,166,12,color,600,'left',mono);
  rule(c,104,185,616,'#4d5c5b');
  const stats=[['TOUCHDOWN SPEED',`${l.speed.toFixed(0)} KT`],['DESCENT AT CONTACT',`${Math.round(l.descent)} FPM`],
    ['TOTAL SCORE',g.score.toLocaleString('en-US')],['RINGS CLEARED',String(g.totalRings)],
    ['BEST COMBO',`×${g.bestCombo}`],['FLIGHT TIME',`${Math.floor(time/60)}:${String(Math.floor(time%60)).padStart(2,'0')}`]];
  stats.forEach(([label,value],i)=>{
    const x=104+(i%2)*321,y=211+Math.floor(i/2)*58;
    text(c,label,x,y,11,muted,500,'left',mono);
    text(c,value,x,y+27,23,i===2?gold:white,600,'left',mono);
  });
  rule(c,104,365,616,'#354545');
  let verdictSize=13;c.font=`${verdictSize}px system-ui, sans-serif`;
  while(c.measureText(g.endReason).width>616&&verdictSize>10){verdictSize-=.5;c.font=`${verdictSize}px system-ui, sans-serif`;}
  text(c,g.endReason,104,391,verdictSize,muted);
  action(c,'ENTER / R TO FLY AGAIN',104,416,234);text(c,'or click to restart',358,440,13,muted);
}

export function drawPause(c) {
  c.fillStyle='rgba(6,12,20,.6)';c.fillRect(0,0,1280,800);
  panel(c,440,220,400,160,.94);text(c,'FLIGHT PAUSED',640,282,32,white,750,'center');
  text(c,'P TO RESUME  /  ENTER OR R TO RESTART',640,329,12,gold,500,'center',mono);
}
