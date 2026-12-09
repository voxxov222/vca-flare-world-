import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activityAt, cityMinute, findCitizenPath, freePoint } from './citizenLogic';
import { blocked } from '../world/movement';

test('office hours include lunch and evening off duty',()=>{
  assert.equal(activityAt(9*60,'Office hours'),'At work');
  assert.equal(activityAt(12*60+30,'Office hours'),'On break');
  assert.equal(activityAt(20*60,'Office hours'),'Off duty');
});
test('night shift spans midnight',()=>{
  assert.equal(activityAt(23*60,'Night shift'),'At work');
  assert.equal(activityAt(2*60,'Night shift'),'At work');
  assert.equal(activityAt(12*60,'Night shift'),'Off duty');
});
test('city clock wraps at midnight',()=>{assert.equal(cityMinute(90,'night'),0);});
test('navigation routes around a circular building',()=>{
  const obstacles=[{x:0,z:0,radius:4}];
  const path=findCitizenPath({x:-10,z:0},{x:10,z:0},obstacles);
  assert.ok(path.length>2);assert.deepEqual(path.at(-1),{x:10,z:0});
  for(const p of path)assert.equal(blocked(p.x,p.z,obstacles),false);
});
test('workplace target is relocated outside collision footprint',()=>{
  const obstacles=[{x:0,z:0,radius:5}];const p=freePoint({x:0,z:0},obstacles);
  assert.equal(blocked(p.x,p.z,obstacles),false);
});
