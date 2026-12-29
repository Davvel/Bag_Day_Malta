import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNextStepHint} from '../reuse/next-step-hint.mjs';

test('a ready step starts one glove hint, with a three-second delay and ten-second repeat',()=>{
 const timings=[];
 let cancellations=0;
 const update=createNextStepHint({animate(_frames,timing){
  timings.push(timing);
  return {cancel(){cancellations++}};
 }});
 update(null);
 update(0);
 update(0);
 assert.equal(timings.length,1);
 assert.equal(timings[0].delay,3000);
 assert.equal(timings[0].duration,10000);
 assert.equal(timings[0].iterations,Infinity);

 update(1);
 assert.equal(cancellations,1);
 assert.equal(timings.length,2);
 update(null);
 update(null);
 assert.equal(cancellations,2);
 assert.equal(timings.length,2);
});
