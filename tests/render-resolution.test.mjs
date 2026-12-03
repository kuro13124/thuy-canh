import test from 'node:test';
import assert from 'node:assert/strict';
import {renderResolution} from '../src/render-resolution.js';

test('phone rooms and specimen viewers use physical pixels within display and GPU limits',()=>{
  const quality=renderResolution(4096);
  assert.equal(quality.resize(844,390,3),3);
  assert.equal(quality.resize(715,339,2.125),2.125);
  assert.equal(quality.resize(300,260,4),4);
  assert.equal(quality.resize(800,600,1),1);
  const tablet=quality.resize(1366,1024,2);
  assert.ok(tablet<2 && Math.floor(1366*tablet)*Math.floor(1024*tablet)<=3_200_000);
  assert.equal(quality.resize(2500,100,3),4096/2500);
});

test('only sustained slow drawing lowers resolution and recovery waits for stable frames',()=>{
  const quality=renderResolution(4096);
  quality.resize(844,390,3);
  const draw=(count,interval)=>{let ratio;while(count-->0)ratio=quality.sample(interval);return ratio;};
  draw(40,33);
  assert.equal(quality.sample(6000),3);
  assert.equal(draw(40,33),3);
  quality.resetTiming();
  assert.equal(draw(29,60),3);
  const lower=quality.sample(60);
  assert.ok(lower<3 && lower>1.65);
  assert.equal(draw(200,33),lower);
  assert.equal(draw(160,33),3);
  assert.equal(draw(600,70),1.65);
  assert.equal(quality.resize(390,260,2),2);
});
