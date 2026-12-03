import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Box3,Group,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {firstPersonCamera,roomEyeHeight} from '../src/studio-world-camera.js';
import {roomZoomToFov} from '../src/room-zoom.js';
import {waterBackground,waterHaze} from '../src/tank-optics.js';
import {mountTankFilm} from '../src/tank-film-visual.js';
import {tankFilmBit} from '../src/tank-film.js';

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

test('film follows the outer glass on the real tank models, including the bowed front and resized glass',async()=>{
  for(const id of ['tank','tank_long','tank_bow']){
    const bytes=await readFile(new URL('../public/fresh/models/'+id+'.glb',import.meta.url));
    const model=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
    if(id==='tank_long')model.scale.set(1.57,1.56,1.60);
    const base=new Box3().setFromObject(model,true),centre=base.getCenter(new Vector3());
    const root=new Group();root.rotation.y=1.09;root.position.set(1.2,.65,-.9);root.add(model);
    const film=mountTankFilm(root,model,centre);
    assert.deepEqual(film.group.children.map(p=>p.name),['back','left','right','front','bottom']);
    assert.ok(film.group.children.every(part=>!part.visible&&!part.material.transparent));
    film.set(tankFilmBit('front')|tankFilmBit('left'));
    assert.deepEqual(film.group.children.filter(part=>part.visible).map(part=>part.name),['left','front']);
    const bounds=face=>{
      const geo=film.group.getObjectByName(face).geometry;geo.computeBoundingBox();
      return geo.boundingBox;
    };
    const front=bounds('front'),back=bounds('back');
    assert.ok(front.min.z>centre.z&&back.max.z<centre.z);
    assert.ok(bounds('left').max.x<centre.x&&bounds('right').min.x>centre.x);
    assert.ok(bounds('bottom').max.y<.012);
    assert.ok(front.max.z<=base.max.z+.0003);
    assert.ok(id==='tank_bow'?front.max.z-front.min.z>.08:front.max.z-front.min.z<1e-6);
    film.set(0);
    assert.ok(film.group.children.every(part=>!part.visible));
  }
});

test('only built-up waste and leftover food add haze to the default water optics',()=>{
  assert.equal(waterHaze(),0);
  assert.equal(waterHaze({waste:5,water:{ammonia:100,nitrite:100}}),0);
  assert.ok(waterHaze({waste:40,husbandry:{leftovers:40}})>waterHaze({waste:40}));
  assert.equal(waterHaze({waste:100,husbandry:{leftovers:100}}),1);
});
