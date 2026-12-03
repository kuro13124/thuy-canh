import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,PerspectiveCamera,Vector3} from 'three';
import {firstPersonCamera,roomEyeHeight} from '../src/studio-world-camera.js';
import {roomZoomToFov} from '../src/room-zoom.js';
import {waterBackground} from '../src/tank-optics.js';

test('walking uses standing eye height and changing the lens leaves the eye in place',t=>{
  const previous=globalThis.window;
  globalThis.window=new EventTarget();
  const camera=new PerspectiveCamera(60,844/390);
  let locked=false;
  const changed=[];
  const nav=firstPersonCamera({camera,canvas:new EventTarget(),invalidate(){}},()=>[],{
    isZoomLocked:()=>locked,onZoomChange:value=>changed.push(value)
  });
  t.after(()=>{nav.dispose();if(previous)globalThis.window=previous;else delete globalThis.window;});
  const tank={position:{x:.5,z:.5},rotation:0,height:.42};
  nav.reset();
  assert.equal(nav.getPose().y,roomEyeHeight);
  nav.aim(tank,'tank_long',false);
  nav.setWalking(0,1);nav.step(1/60);nav.setWalking(0,0);
  assert.equal(nav.getPose().y,roomEyeHeight);
  assert.ok(Math.abs(camera.fov-60)<1e-8);
  const eye=camera.position.clone();
  assert.equal(nav.zoomBy(2),2);
  nav.step(1/60);
  assert.ok(camera.fov<60&&camera.fov>roomZoomToFov(2));
  for(let i=0;i<40;i++)nav.step(1/60);
  assert.equal(camera.fov,roomZoomToFov(2));
  assert.ok(camera.position.equals(eye));
  locked=true;assert.equal(nav.zoomBy(.5),2);
  nav.aim(tank,'tank_long',true);
  assert.ok(nav.getPose().y<roomEyeHeight);
  nav.reset();
  assert.equal(nav.getPose().y,roomEyeHeight);
  assert.equal(camera.fov,roomZoomToFov(2));
  assert.deepEqual(changed,[2]);
});

test('refraction enters and leaves continuously in screen space when walking past a tank',()=>{
  const tank={min:new Vector3(-.38,0,-.16),max:new Vector3(.38,.32,.16),floor:0,fullSurface:.32,bow:0};
  const surface={matrixWorld:new Matrix4()};
  const optics=waterBackground(tank),camera=new PerspectiveCamera(60,844/390,.007,16);
  const renderer={info:{render:{frame:0}},getRenderTarget:()=>null,
    getDrawingBufferSize:size=>size.set(844*scale,390*scale),getPixelRatio:()=>scale,
    copyFramebufferToTexture(texture,origin){
      assert.ok(origin.x>=0&&origin.y>=0);
      assert.ok(origin.x+texture.image.width<=844*scale&&origin.y+texture.image.height<=390*scale);
    }
  };
  let scale=1;
  function view(z){
    renderer.info.render.frame++;camera.position.set(0,.16,z);camera.updateMatrixWorld();
    optics.capture.call(surface,renderer,{},camera);
    return optics.uniforms.refractionWeight.value;
  }
  const distances=Array.from({length:241},(_,i)=>3-i*.01);
  const weights=distances.map(view);
  assert.equal(weights[0],0);assert.equal(weights.at(-1),1);
  assert.ok(weights.some(w=>w>.1&&w<.9));
  for(let i=1;i<weights.length;i++)assert.ok(weights[i]>=weights[i-1]&&weights[i]-weights[i-1]<.035);
  // A density change and reversing direction must not move the transition.
  scale=3;
  for(let i=distances.length-1;i>=0;i--)assert.ok(Math.abs(view(distances[i])-weights[i])<1e-9);
  // The front face crosses the near clip plane, while the rear face stays visible.
  for(const z of [.172,.17,.168,.166,.164,.162])assert.equal(view(z),1);
  optics.dispose();
});
