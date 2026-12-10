import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultLayout,normalizeLayout,interiorBlocked,interiorMove,OFFICE_SLOTS,OFFICE_ITEMS} from './officeLayout.ts';

test('all floors preserve the entry and central aisle',()=>{for(let f=0;f<3;f++){const l=defaultLayout(f);assert.equal(interiorBlocked(0,5.7,l),false);assert.equal(interiorBlocked(0,0,l),false);assert.equal(interiorBlocked(0,-5,l),false);}});
test('layout normalizes malformed saved data',()=>{const l=normalizeLayout({theme:'invalid',wall:'javascript:',slots:['invalid','desk']},1);assert.equal(l.theme,'walnut');assert.equal(l.wall,defaultLayout(1).wall);assert.equal(l.slots.length,6);assert.equal(l.slots[1],'desk');assert.ok(l.slots.every(v=>OFFICE_ITEMS.includes(v)));});
test('furniture placement and room walls prevent movement through solids',()=>{const l=defaultLayout(1);assert.equal(interiorBlocked(OFFICE_SLOTS[0].x,OFFICE_SLOTS[0].z,l),true);const p=interiorMove(0,0,50,0,l);assert.ok(p.x<10.5);assert.equal(interiorBlocked(p.x,p.z,l),false);});
test('all slots accept every furniture item without obstructing center',()=>{for(const item of OFFICE_ITEMS){const l={...defaultLayout(2),slots:OFFICE_SLOTS.map(()=>item)};for(let z=-5;z<=5;z++)assert.equal(interiorBlocked(0,z,l),false);}});
