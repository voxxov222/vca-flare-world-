import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AUDIO_MIX,clampGain,seamlessChannel,soundTargets} from './soundscapeMix.ts';
const base={enabled:true,volume:.5,speed:12,riding:false,cab:false,night:false,rain:false,duck:1,...AUDIO_MIX};
test('no rolling sound outside a ride or at a stopped train',()=>{assert.equal(soundTargets(base).rolling,0);assert.equal(soundTargets({...base,riding:true,speed:0}).rolling,0);assert.ok(soundTargets({...base,riding:true}).rolling>0);});
test('cab attenuates outdoor layers and night calms city noise',()=>{const a=soundTargets(base),b=soundTargets({...base,riding:true,cab:true});assert.ok(b.wind<a.wind);assert.ok(b.traffic<a.traffic);assert.ok(soundTargets({...base,night:true}).city<a.city);});
test('mute disables master and gain sanitizes bad values',()=>{assert.equal(soundTargets({...base,enabled:false}).master,0);assert.equal(clampGain(NaN),0);assert.equal(clampGain(-1),0);assert.equal(clampGain(9),1);});
test('recording loop crossfade joins the tail without mutating source',()=>{const a=Float32Array.from({length:40},(_,i)=>i/40);const before=a.slice();const b=seamlessChannel(a,8);assert.equal(b.length,32);assert.equal(b[0],a[32]);assert.equal(b[7],a[7]);assert.equal(b[b.length-1],a[31]);assert.deepEqual(a,before);});
