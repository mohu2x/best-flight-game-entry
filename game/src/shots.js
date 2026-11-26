import { clamp, FLIGHT } from './config.js';
import { approachAltitude, destination } from './world.js';

const angleDifference = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));

// A deterministic pilot using exactly the same bounded controls as the keyboard.
// No teleports, state injections, fuel resets, score overrides, or alternate physics.
export function scriptedControls(run) {
  const p=run.plane;
  if(run.phase==='LANDED'||run.phase==='CRASHED')return {throttle:-1,brake:1};
  if(p.onGround)return {throttle:p.throttle<.99?1:0,pitch:p.speed>=FLIGHT.rotationSpeed?.83:0,rudder:clamp(-p.x*.07-p.yaw*4,-1,1)};
  const final=run.phase==='RETURN';
  const gate=run.world.gates[0];
  const distance=final?Math.max(150,destination.start+170-p.z):Math.max(75,(gate?.z??p.z+300)-p.z);
  const targetX=final?destination.x:gate?.x??0;
  const targetY=final?approachAltitude(p.z):gate?.y??115;
  const bearing=Math.atan2(targetX-p.x,final?Math.min(420,distance):distance)-Math.asin(clamp(p.wind.x/Math.max(25,p.speed),-.2,.2));
  const desiredBank=clamp(angleDifference(bearing,p.yaw)*2.8,-.43,.43);
  let vertical=final?-p.groundSpeed*.055+(targetY-p.y)*.30:clamp((targetY-p.y)/Math.max(3,distance/Math.max(20,p.groundSpeed)), -3.7,6);
  let targetSpeed=final?33:43;
  const agl=p.y-destination.altitude-FLIGHT.gearHeight;
  if(final&&agl<8&&p.z>destination.start-180){vertical=-.6-Math.max(0,agl)*.10;targetSpeed=30.7;}
  vertical=clamp(vertical,-4,6);
  const cl=9.81/(.0105*p.speed*p.speed*Math.cos(p.bank));
  const alpha=(cl-.24)/4.6;
  const desiredPitch=alpha+Math.asin(clamp(vertical/p.speed,-.4,.4))+(vertical-p.verticalSpeed)*.012;
  const pitch=clamp((desiredPitch-.065)/(desiredPitch>=.065?.32:.44),-.8,.85);
  const drag=.00125*p.speed*p.speed+.36+.34*cl*cl;
  const power=clamp((drag+9.81*vertical/p.speed)/5.3+(targetSpeed-p.speed)*.12,0,1);
  return {bank:desiredBank/FLIGHT.maxBank,pitch,throttle:clamp((power-p.throttle)*4,-1,1),rudder:0};
}

export function makeShot(name, seed, makeRun, advance) {
  const run=makeRun(seed);
  let reached=false;
  while(run.world.time<440&&run.mode==='play'){
    advance(run,scriptedControls(run));
    if(name==='title'&&!run.plane.onGround&&run.plane.y>21){reached=true;break;}
    if(name==='play'&&run.phase==='MISSION'&&run.totalRings>=5&&run.world.gates[0]?.z-run.plane.z<220){reached=true;break;}
    if(name==='chase'&&run.phase==='RETURN'&&run.plane.z>7150){reached=true;break;}
  }
  if(name==='end')reached=run.mode==='end'&&['SMOOTH','PERFECT'].includes(run.landing?.grade)&&run.missionComplete;
  if(!reached)throw new Error(`Shot ${name} failed to reach its scene: ${run.phase} / ${run.landing?.grade??'no landing'} at ${run.world.time.toFixed(1)}s`);
  if(name==='title')run.mode='title';
  run.view = run.viewFrom = name === 'chase' ? 'chase' : 'cockpit';
  run.viewBlend = 1;
  return run;
}
