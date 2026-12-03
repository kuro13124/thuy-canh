import test from 'node:test';
import assert from 'node:assert/strict';
import {DoubleSide,Mesh,MeshBasicMaterial,PlaneGeometry,Ray,Raycaster,Vector3} from 'three';
import {pickSandBed} from '../src/studio-sand-tool.js';
import {tankVisualData} from '../src/studio-world-preview.js';
import {poseMatrix} from '../src/studio-world-camera.js';

test('pour hits the visible raised bed after rotation and rejects glass beyond the bowed front',()=>{
  const t={min:new Vector3(-.4,0,-.2),max:new Vector3(.4,.4,.2),size:new Vector3(.8,.4,.4),floor:0,bow:.1};
  const pose=poseMatrix({position:{x:.36,z:.72},height:.49,rotation:1.1});
  function hit(localOrigin,localDirection){
    const worldRay=new Ray(localOrigin,localDirection.normalize()).applyMatrix4(pose);
    return pickSandBed(worldRay.applyMatrix4(pose.clone().invert()),t,new Raycaster());
  }
  const front=hit(new Vector3(0,1,.29),new Vector3(0,-1,0));
  assert.ok(Math.abs(front.z-.98)<1e-9);
  assert.equal(hit(new Vector3(.395,1,.27),new Vector3(0,-1,0)),null);
  const geometry=new PlaneGeometry(.8,.4).rotateX(-Math.PI/2).translate(0,.04,0);
  const material=new MeshBasicMaterial({side:DoubleSide});
  t.bedMesh=new Mesh(geometry,material);
  const raised=hit(new Vector3(-.2,.24,0),new Vector3(1,-1,0));
  assert.ok(Math.abs(raised.x-.5)<1e-7);
  assert.ok(Math.abs(raised.z-.4)<1e-7);
  geometry.dispose();material.dispose();
});

test('a held bag starts bare, previews just deposited portions and translates its complete shape when moved',()=>{
  const room={id:'tank',layoutSerial:0,ecology:{layout:{sandPatches:[],rocks:[]}},positions:{}};
  const editing={itemId:'sand_dark',tankId:'tank'},position={x:.8,z:.4};
  const preview={coverage:'pour',position,points:[]};
  assert.equal(tankVisualData(room,editing,preview).ecology.layout.sandPatches.length,0);
  const points=[{x:.2,z:.2},{x:.3,z:.2}];
  const poured=tankVisualData(room,editing,{...preview,points}).ecology.layout.sandPatches;
  assert.equal(poured.length,1);
  assert.deepEqual(poured[0],{key:'sand-1',id:'sand_dark',x:.25,z:.2,points});
  assert.equal(room.ecology.layout.sandPatches.length,0);
  const installed={...room,ecology:{layout:{sandPatches:poured,rocks:[]}}};
  const moved=tankVisualData(installed,{...editing,key:'sand-1',moving:true},{position:{x:.45,z:.7}}).ecology.layout.sandPatches[0];
  assert.deepEqual(moved.points,[{x:.4,z:.7},{x:.5,z:.7}]);
  assert.deepEqual(installed.ecology.layout.sandPatches[0].points,points);
});
