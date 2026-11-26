import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {makeRun,stepRun,judgeTouchdown} from '../src/sortie.js';
import {makeShot,scriptedControls} from '../src/shots.js';
import {makePlane,stepPlane,FPM,KNOTS} from '../src/plane.js';
import {RUNWAYS,groundHeight,runwayAt} from '../src/world.js';
import {FLIGHT} from '../src/config.js';

let checks=0;
function test(name,fn){fn();checks++;console.log(`PASS ${name}`);}
function fly(run,until,controls=scriptedControls,limit=440){
 while(run.mode==='play'&&run.world.time<limit&&!until(run))stepRun(run,controls(run));
 return run;
}
for(const file of await readdir(new URL('../src/',import.meta.url))){if(file.endsWith('.js'))await import(new URL(`../src/${file}`,import.meta.url));}
console.log('PASS all source modules import without browser globals');
test('brakes hold the aircraft at idle',()=>{
 const r=makeRun();for(let i=0;i<180;i++)stepRun(r,{});
 assert.equal(r.phase,'DEPART');assert.equal(r.plane.z,65);assert.equal(r.plane.groundSpeed,0);
});
test('rotation requires speed, lift and elevator',()=>{
 const r=makeRun();fly(r,r=>!r.plane.onGround,r=>({throttle:1,pitch:1}),30);
 assert.equal(r.phase,'MISSION');assert.ok(r.plane.speed>=FLIGHT.rotationSpeed);assert.ok(r.plane.lift>9.81);
});
test('ailerons do not steer the ground roll; rudder does',()=>{
 const a=makePlane(),b=makePlane();
 for(let i=0;i<400;i++){stepPlane(a,{throttle:1,bank:1},1/60,i/60,1);stepPlane(b,{throttle:1,rudder:.3},1/60,i/60,1);}
 assert.equal(a.x,0);assert.ok(b.x>2);
});
test('runway overrun crashes and controls are dead',()=>{
 const r=makeRun();fly(r,r=>r.plane.crashed,()=>({throttle:1}),70);
 assert.equal(r.phase,'CRASHED');const z=r.plane.z;fly(r,()=>false,()=>({throttle:1,pitch:1,bank:1}),80);
 assert.equal(r.mode,'end');assert.equal(r.plane.z,z);assert.equal(r.plane.throttle,0);
});
test('runway surface agrees with contact geometry',()=>{
 for(const r of RUNWAYS)for(const z of [r.start,r.start+100,r.end])for(const x of [-r.width/2,0,r.width/2]){
  assert.equal(groundHeight(x,z),r.altitude);assert.equal(runwayAt(x,z)?.id,r.id);
 }
 assert.equal(runwayAt(100,8200),undefined);
});
test('touchdown grades and safety limits',()=>{
 const impact=(fpm,extra={})=>judgeTouchdown({speed:32,verticalSpeed:-fpm/FPM,pitch:.07,bank:0,...extra},RUNWAYS[1]).grade;
 assert.equal(impact(350),'PERFECT');assert.equal(impact(351),'SMOOTH');assert.equal(impact(600),'SMOOTH');
 assert.equal(impact(601),'HARD');assert.equal(impact(950),'HARD');assert.equal(impact(951),'CRASHED');
 assert.equal(impact(100,{speed:93/KNOTS}),'CRASHED');assert.equal(impact(100,{pitch:-.11}),'CRASHED');
 assert.equal(impact(100,{bank:.31}),'CRASHED');assert.equal(impact(100,{pitch:0}),'SMOOTH');
 assert.equal(judgeTouchdown({speed:32,verticalSpeed:-1,pitch:.07,bank:0},null).grade,'CRASHED');
});
function hardLanding(damage){const r=makeRun();r.phase='RETURN';Object.assign(r.plane,{onGround:false,x:0,y:19.501,z:8200,speed:32,verticalSpeed:-800/FPM,pitch:.1,damage});stepRun(r,{});return r;}
test('hard contact adds damage; max damage fails the airframe',()=>{
 const r=hardLanding(0);assert.equal(r.landing.grade,'HARD');assert.equal(r.plane.damage,1);assert.ok(r.plane.bounce>0);
 assert.equal(hardLanding(2).phase,'CRASHED');
});
test('stall is reachable and recovers with lower nose and power',()=>{
 const r=makeShot('play',73017,makeRun,stepRun);
 fly(r,r=>r.plane.stalled,()=>({throttle:-1,pitch:1}),100);
 assert.ok(r.plane.stalled);assert.ok(r.plane.speed<=FLIGHT.stallSpeed);const alt=r.plane.y;
 fly(r,r=>!r.plane.stalled&&r.plane.speed>25,()=>({throttle:1,pitch:-.25}),110);
 assert.ok(!r.plane.stalled);assert.ok(r.plane.y<alt);assert.equal(r.mode,'play');
});
test('wind separates airspeed and ground speed',()=>{
 const r=makeShot('play',73017,makeRun,stepRun);assert.ok(Math.abs(r.plane.speed-r.plane.groundSpeed)>1);
 assert.ok(r.plane.wind.x>0);assert.ok(r.plane.wind.z<0);
});
test('all four shots are deterministic and physically flown',()=>{
 for(const name of ['title','play','chase','end']){
  const a=makeShot(name,73017,makeRun,stepRun),b=makeShot(name,73017,makeRun,stepRun);
  assert.deepEqual(a.plane,b.plane);assert.equal(a.score,b.score);assert.ok(a.world.time>10);
  if(name==='end'){assert.equal(a.mode,'end');assert.equal(a.missionComplete,true);assert.equal(a.totalRings,18);assert.ok(a.plane.groundSpeed<2.5);}
 }
});
test('sortie completes across alternate course seeds',()=>{
 for(const seed of [1,42,98173]){const r=makeShot('end',seed,makeRun,stepRun);assert.ok(['SMOOTH','PERFECT'].includes(r.landing.grade));}
});
test('engine-out threshold arrival remains gradeable',()=>{
 const r=fly(makeRun(),r=>r.plane.z>=8100);r.plane.fuel=0;
 fly(r,()=>false);
 assert.equal(r.mode,'end');assert.equal(r.landing.grade,'PERFECT');assert.equal(r.plane.throttle,0);assert.match(r.endReason,/Dead-stick/);
});
test('missed quotas still permit a graded incomplete arrival',()=>{
 const r=makeRun();fly(r,()=>false,run=>{
  const c=scriptedControls(run),p=run.plane;
  if(run.phase==='MISSION')c.bank=Math.max(-.6,Math.min(.6,-p.x*.006-p.yaw*2.3-p.wind.x*.05));
  return c;
 });
 assert.equal(r.mode,'end');assert.equal(r.phase,'LANDED');assert.equal(r.missionComplete,false);
 assert.match(r.endReason,/unfinished/);assert.equal(r.world.gates.length,0);
});
test('paused and ended runs do not advance',()=>{
 const r=makeRun();r.mode='paused';stepRun(r,{throttle:1});assert.equal(r.world.time,0);
 r.mode='end';stepRun(r,{throttle:1});assert.equal(r.world.time,0);
});
console.log(`${checks} simulation checks passed.`);
