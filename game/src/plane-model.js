import { PALETTE, VIEW, clamp, mix } from './config.js';

const TAU = Math.PI * 2;
const faces = [];
const cream = '#e5cda5', burgundy = '#732c40', metal = '#acaa9d';
const shadow = '#293142';
const sub = (a,b) => a.map((v,i) => v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((sum,v,i) => sum+v*b[i],0);
const unit = v => { const length=Math.hypot(...v); return v.map(n=>n/length); };
function face(points, color, outward, edge=null) {
  let normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
  if (outward && dot(normal,outward)<0) normal=normal.map(v=>-v);
  const rgb=color.startsWith('#') ? [1,3,5].map(i=>parseInt(color.slice(i,i+2),16)) : null;
  faces.push({points,color,rgb,normal,edge});
}

// Local axes: right, up, nose. Round enamel sections share a dusk sun in world space.
const sections = [[-4.1,.12,.14,.1],[-2.8,.28,.3,.06],[-.9,.55,.48,0],
  [1.05,.62,.54,0],[2.45,.43,.42,0],[2.95,.27,.3,0]];
const ringAt = ([z,w,h,y]) => Array.from({length:16},(_,i) => {
  const a=i*TAU/16; return [Math.sin(a)*w,y+Math.cos(a)*h,z];
});
const rings=sections.map(ringAt);
for(let j=0;j<rings.length-1;j++) for(let i=0;i<16;i++) {
  const k=(i+1)%16;
  face([rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k]],cream);
}
face(rings.at(-1),cream,[0,0,1]);
face(rings[0],cream,[0,0,-1]);

// Paint follows the actual faceted skin, including the taper toward the tail.
function skinPoint(ring,angle) {
  const f=((angle/TAU*16)%16+16)%16, i=Math.floor(f), next=(i+1)%16;
  const centerY=ring.reduce((sum,p)=>sum+p[1],0)/16;
  const p=ring[i].map((v,j)=>mix(v,ring[next][j],f-i));
  return [p[0]*1.012,centerY+(p[1]-centerY)*1.012,p[2]];
}
function skinBand(a,b,from,to,color) {
  const count=Math.ceil(Math.abs(to-from)/(TAU/16));
  for(let i=0;i<count;i++) {
    const lo=mix(from,to,i/count),hi=mix(from,to,(i+1)/count);
    face([skinPoint(a,lo),skinPoint(b,lo),skinPoint(b,hi),skinPoint(a,hi)],
      color,[Math.sin((lo+hi)/2),Math.cos((lo+hi)/2),0]);
  }
}
for(const s of [-1,1]) for(let j=0;j<rings.length-1;j++)
  skinBand(rings[j],rings[j+1],s*1.13,s*1.78,burgundy);
const cowlStart=ringAt([1.46,mix(.62,.43,.41/1.4),mix(.54,.42,.41/1.4),0]);
skinBand(cowlStart,rings[4],-.76,.76,'#333a3c');
skinBand(rings[4],rings[5],-.76,.76,'#333a3c');
// Fine circumferential panel joints, kept separate from the broad enamel facets.
for(const j of [1,2,3,4]) {
  const a=rings[j],b=a.map(p=>[p[0],p[1],p[2]+.018]);
  skinBand(a,b,0,TAU,'rgba(39,35,42,.24)');
}

function airfoil(points,thickness,color=cream) {
  const lower=points.map(([x,y,z])=>[x,y-thickness,z]);
  const center=points.reduce((sum,p)=>sum.map((v,i)=>v+p[i]/points.length),[0,0,0]);
  face(points,color,[0,1,0]); face(lower,color,[0,-1,0]);
  for(let i=0;i<points.length;i++) {
    const k=(i+1)%points.length;
    const outward=sub(points[i].map((v,j)=>(v+points[k][j])/2),center);
    face([points[i],lower[i],lower[k],points[k]],color,outward);
  }
}
function tube(a,b,r,color,sides=6) {
  const axis=unit(sub(b,a));
  const u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);
  const rims=[a,b].map(center=>Array.from({length:sides},(_,i)=>center.map((n,j)=>
    n+r*(u[j]*Math.cos(i*TAU/sides)+v[j]*Math.sin(i*TAU/sides)))));
  for(let i=0;i<sides;i++) {
    const k=(i+1)%sides, outward=sub(rims[0][i],a);
    face([rims[0][i],rims[1][i],rims[1][k],rims[0][k]],color,outward);
  }
  face(rims[0],color,axis.map(v=>-v));face(rims[1],color,axis);
}
for(const s of [-1,1]) {
  // A shallow camber catches light at the leading edge. Paint is part of the
  // surface mesh, so the burgundy band cannot sort behind the cream wing.
  const stations=[[.45,-.13,1.05,-1.05],[3.65,.1,.745,-.846],
    [4.25,.145,.688,-.807],[4.65,.17,.65,-.782],[5.15,.22,.292,-.75]];
  const upper=stations.map(([x,y,front,back])=>[
    [s*x,y-.025,front],[s*x,y+.035,mix(front,back,.28)],[s*x,y-.045,back]]);
  const lower=stations.map(([x,y,front,back])=>[[s*x,y-.14,front],[s*x,y-.14,back]]);
  for(let i=0;i<stations.length-1;i++) {
    const color=i===1?burgundy:cream, a=upper[i],b=upper[i+1],c=lower[i],d=lower[i+1];
    for(let j=0;j<2;j++)face([a[j],b[j],b[j+1],a[j+1]],color,[0,1,0]);
    face([c[0],d[0],d[1],c[1]],color,[0,-1,0]);
    face([a[0],c[0],d[0],b[0]],color,[0,0,1]);
    face([a[2],b[2],d[1],c[1]],color,[0,0,-1]);
  }
  const a=upper.at(-1),b=lower.at(-1),tip=[s*5.25,.22,.22],bottom=[s*5.25,.08,.22];
  face([a[0],tip,a[1]],cream,[0,1,0]);face([a[1],tip,a[2]],cream,[0,1,0]);
  face([b[0],b[1],bottom],cream,[0,-1,0]);
  face([a[0],b[0],bottom,tip],cream,[s,0,1]);
  face([a[2],tip,bottom,b[1]],cream,[s,0,-1]);
  face([[s*2,.005,-.65],[s*4.9,.22,-.48],[s*4.9,.22,-.72],[s*2,-.025,-.94]],
    '#cebc9d',[0,1,0],'rgba(37,35,46,.30)');
  airfoil([[s*.1,.29,-2.65],[s*1.85,.36,-3.25],[s*1.92,.36,-3.86],[s*.1,.29,-3.9]],.09);
  face([[s*1.35,.35,-3.08],[s*1.65,.36,-3.18],[s*1.72,.37,-3.86],[s*1.4,.36,-3.87]],burgundy,[0,1,0]);
  // Raked main struts and braces have visible thickness and shaded sides.
  tube([s*.42,-.3,.25],[s*1,-1.08,.08],.055,metal);
  tube([s*.36,-.35,-.65],[s*.92,-.99,.08],.026,'#737a7d');
  // Short dark exhaust outlets below both cheeks of the engine cowl.
  for(const z of [1.95,2.23]) {
    const tip=[s*.56,-.37,z-.08];
    tube([s*.38,-.22,z],tip,.052,'#71665d');
    tube(tip,[s*.575,-.385,z-.09],.039,'#242733');
  }
}
const fin=[[-.07,.25,-2.55],[-.06,1.8,-3.42],[-.05,1.82,-3.88],[-.07,.25,-4.08]];
const finFront=fin[0].map((v,i)=>mix(v,fin[1][i],(1.43-.25)/(1.8-.25)));
const finRear=fin[3].map((v,i)=>mix(v,fin[2][i],(1.43-.25)/(1.82-.25)));
for(const s of [-1,1]) {
  const side=points=>points.map(([x,y,z])=>[s*Math.abs(x),y,z]);
  face(side([fin[0],finFront,finRear,fin[3]]),cream,[s,0,0]);
  face(side([finFront,fin[1],fin[2],finRear]),burgundy,[s,0,0]);
}
for(let i=0;i<fin.length;i++) {
  const a=fin[i],b=fin[(i+1)%fin.length];
  face([a,b,[-b[0],b[1],b[2]],[-a[0],a[1],a[2]]],cream,[0,a[2]-b[2],b[1]-a[1]]);
}

// Warm reflections, dark window seals, and enamel frames wrap the cabin.
const rear=[[-.48,.44,-.75],[-.36,1.13,-.15],[.36,1.13,-.15],[.48,.44,-.75]];
const roof=[[-.36,1.13,-.15],[-.34,1.04,.77],[.34,1.04,.77],[.36,1.13,-.15]];
const windshield=[[-.34,1.04,.77],[-.48,.46,1.44],[.48,.46,1.44],[.34,1.04,.77]];
face(rear,'rgba(48,68,80,.94)',[0,0,-1]);
face(roof,'rgba(164,156,137,.94)',[0,1,0]);
face(windshield,'rgba(112,132,133,.90)',[0,0,1]);
for(const s of [-1,1]) {
  const window=[[s*.48,.44,-.75],[s*.36,1.13,-.15],[s*.34,1.04,.77],[s*.48,.46,1.44]];
  face(window,s<0?'rgba(187,153,115,.84)':'rgba(53,81,97,.94)',[s,0,0]);
  for(let i=0;i<window.length;i++)tube(window[i],window[(i+1)%window.length],.023,cream);
  tube([s*.355,1.09,.28],[s*.49,.46,.34],.022,burgundy);
}
for(const window of [rear,roof,windshield])for(let i=0;i<window.length;i++)
  tube(window[i],window[(i+1)%window.length],.018,metal);
tube([0,1.045,.77],[0,.465,1.44],.018,'#393f44');
face([[-.30,1.137,-.1],[-.29,1.067,.60],[-.16,1.067,.60],[-.20,1.137,-.1]],
  'rgba(255,218,164,.60)',[0,1,0]);
// Antenna wire and the port-wing pitot are small silhouettes against the sea.
tube([0,1.1,-.10],[0,1.57,-.22],.024,metal);
tube([0,1.55,-.22],[0,1.76,-3.45],.009,'#5e626a',4);
tube([-3.05,.02,.17],[-3.05,-.25,.17],.027,metal);
tube([-3.05,-.25,.17],[-3.05,-.25,.98],.025,metal);

function wheel(x,y,z,r) {
  tube([x-.12,y,z],[x+.12,y,z],r,'#242a35',12);
  for(const s of [-1,1]) {
    tube([x+s*.121,y,z],[x+s*.132,y,z],r*.43,metal,12);
    tube([x+s*.133,y,z],[x+s*.139,y,z],r*.18,'#525966',8);
  }
}
wheel(-1,-1.15,.08,.35);wheel(1,-1.15,.08,.35);
tube([0,-.3,2],[0,-1.12,2.12],.047,metal);
wheel(0,-1.15,2.12,.29);
// A real cone replaces the square hub; the prop blur remains in its own plane.
const hub=Array.from({length:12},(_,i)=>[Math.cos(i*TAU/12)*.24,Math.sin(i*TAU/12)*.24,3.055]);
for(let i=0;i<hub.length;i++)face([hub[i],hub[(i+1)%hub.length],[0,0,3.53]],cream);

// The sky's sun is ahead and to port. Normals rotate with yaw, pitch, and bank.
const sunlight=unit([-.30,.42,.85]);
function litColor(rgb,normal) {
  const exposure=clamp(.36+Math.max(0,normal[1])*.42+Math.min(0,normal[1])*.19
    +Math.max(0,dot(normal,sunlight))*.55,.15,1.08);
  const tint=Math.max(...rgb)/229;
  return `rgb(${rgb.map((v,i)=>Math.round(clamp(mix([30,38,55][i]*tint,v,exposure),0,255))).join(',')})`;
}

export function drawAircraft(ctx, game, camera, project, opacity) {
  if (opacity <= 0) return;
  const p=game.plane, size=mix(.72,1,opacity);
  const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),sp=Math.sin(p.pitch),cp=Math.cos(p.pitch);
  const sb=Math.sin(p.bank),cb=Math.cos(p.bank);
  // Build heading, pitch the forward/up axes, then bank the right/up axes.
  const right=[cy,0,-sy], up=[-sy*sp,cp,-cy*sp], forward=[sy*cp,sp,cy*cp];
  const rotate=([x,y,z])=>{
    const rx=x*cb+y*sb, uy=y*cb-x*sb;
    return right.map((v,i)=>v*rx+up[i]*uy+forward[i]*z);
  };
  const transform=point=>rotate(point).map((v,i)=>[p.x,p.y,p.z][i]+size*v);
  const depth=([x,y,z])=>((x-camera.x)*camera.sin+(z-camera.z)*camera.cos)*camera.cp+(y-camera.y)*camera.sp;
  const queue=[];
  const enqueue=(local,color,edge)=>{
    const vertices=local.map(transform), clipped=[];
    for(let i=0;i<vertices.length;i++) {
      const a=vertices[i],b=vertices[(i+1)%vertices.length],da=depth(a),db=depth(b);
      if(da>=VIEW.near)clipped.push(a);
      if((da>=VIEW.near)!==(db>=VIEW.near)) {
        const t=(VIEW.near-da)/(db-da);clipped.push(a.map((v,j)=>mix(v,b[j],t)));
      }
    }
    if(clipped.length<3)return;
    const points=clipped.map(v=>project(camera,...v));
    if(points.some(v=>!v))return;
    queue.push({points,color,edge,depth:points.reduce((sum,v)=>sum+v.depth,0)/points.length});
  };
  for(const f of faces) {
    const normal=rotate(f.normal), position=transform(f.points[0]);
    if(dot(normal,sub([camera.x,camera.y,camera.z],position))<=0)continue;
    enqueue(f.points,f.rgb?litColor(f.rgb,normal):f.color,f.edge);
  }
  // Project the propeller disc and swept blur arcs in its actual plane.
  const spinning=p.fuel>0&&!p.crashed;
  if(spinning) {
    const disc=Array.from({length:40},(_,i)=>{const a=i*TAU/40;return [Math.cos(a)*1.14,Math.sin(a)*1.14,3.03];});
    enqueue(disc,'rgba(235,213,180,.09)','rgba(255,220,173,.16)');
    for(let j=0;j<2;j++) {
      const a=game.world.time*(24+p.throttle*55)+j*Math.PI;
      const arc=[];
      for(let i=0;i<=10;i++){const t=a+i*.065;arc.push([Math.cos(t)*1.12,Math.sin(t)*1.12,3.04]);}
      for(let i=10;i>=0;i--){const t=a+i*.065;arc.push([Math.cos(t)*.94,Math.sin(t)*.94,3.04]);}
      enqueue(arc,'rgba(255,228,184,.23)',null);
    }
  } else {
    enqueue([[-.09,-1.12,3.03],[.09,-1.12,3.03],[.09,1.12,3.03],[-.09,1.12,3.03]],shadow,null);
  }
  ctx.save();ctx.globalAlpha*=opacity;ctx.lineJoin='round';
  queue.sort((a,b)=>b.depth-a.depth);
  for(const f of queue) {
    ctx.beginPath();f.points.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();
    ctx.fillStyle=f.color;ctx.fill();
    if(f.edge){ctx.strokeStyle=f.edge;ctx.lineWidth=.65;ctx.stroke();}
  }
  const nav=(position,color,lit=true)=>{
    if(!lit)return;
    const v=project(camera,...transform(position));if(!v)return;
    const r=Math.max(.8,Math.min(2.8,v.scale*.035));
    ctx.shadowColor=color;ctx.shadowBlur=8;ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(v.x,v.y,r,0,TAU);ctx.fill();ctx.shadowBlur=0;
  };
  nav([-5.25,.24,.1],PALETTE.red);nav([5.25,.24,.1],'#93e4b1');
  nav([0,.37,-4.12],PALETTE.white,game.world.time%1.35<.10||game.world.time%1.35>.18&&game.world.time%1.35<.25);
  ctx.restore();
}
