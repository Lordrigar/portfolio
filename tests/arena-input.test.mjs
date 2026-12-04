import assert from 'node:assert/strict';
import test from 'node:test';
import { stickInput } from '../src/games/karczmageddon/client/stick-input.mjs';
test('aim stick preserves analog aim and only fires at its physical rim, at both control sizes',()=>{
  for(const width of [105,116]){
    const travel=(width-46)/2-3;
    assert.deepEqual(stickInput(0,0,travel),{x:0,z:0,atEdge:false});
    for(const pull of [.2,.5,.95,.999]){
      const sample=stickInput(travel*pull/Math.SQRT2,-travel*pull/Math.SQRT2,travel);
      assert.equal(sample.atEdge,false);assert.ok(Math.abs(Math.hypot(sample.x,sample.z)-pull)<1e-8);
    }
    assert.equal(stickInput(travel,0,travel).atEdge,true);
    assert.deepEqual(stickInput(travel*2,0,travel),{x:1,z:0,atEdge:true});
    assert.equal(stickInput(travel*.3,0,travel).atEdge,false);
  }
});
