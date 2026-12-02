import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,MeshStandardMaterial,Vector3} from 'three';
import {activeLampView,excludeFixtureLight,fixtureIllumination} from '../src/fixture-visuals.js';

const tank={floor:.02,max:new Vector3(.37,.31,.15),size:new Vector3(.74,.31,.30),centre:new Vector3(0,.16,0)};
const lamp=new Group();
lamp.position.set(-.17,.31,-.15);lamp.updateWorldMatrix(true,false);
const fixture={model:lamp,group:lamp,emitters:[]};
const on={lit:true,level:100,effectivePercent:100,tint:0xfff2d7};

test('clip cone lands inside the tank, falls off before the opposite end, and follows output and schedule',()=>{
  const lighting=fixtureIllumination('lamp_clip');
  try{
    const reflection=lighting.sync(fixture,tank,on),beam=lighting.group.children.find(c=>c.isSpotLight);
    assert.equal(reflection.power,1);
    const direction=beam.target.position.clone().sub(beam.position).normalize();
    function reaches(point){
      const ray=point.sub(beam.position);
      return ray.length()<beam.distance&&direction.angleTo(ray)<beam.angle;
    }
    assert.equal(reaches(beam.target.position.clone()),true);
    assert.equal(reaches(new Vector3(.30,tank.floor,.03)),false);
    const full=beam.intensity;
    lighting.sync(fixture,tank,{...on,level:25,effectivePercent:25});assert.equal(beam.intensity,full*.25);
    assert.equal(lighting.sync(fixture,tank,{...on,lit:false}).power,0);assert.equal(beam.intensity,0);
  }finally{lighting.dispose();}
});

test('outside surfaces keep their material hooks and room lighting when a spotlight is installed',()=>{
  const material=new MeshStandardMaterial();
  material.onBeforeCompile=shader=>{shader.uniforms.grain={value:.5};};
  material.customProgramCacheKey=()=>'wood-grain';
  excludeFixtureLight(material);excludeFixtureLight(material);
  const shader={uniforms:{},fragmentShader:'#include <lights_fragment_begin>'};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.grain.value,.5);assert.equal(material.customProgramCacheKey(),'wood-grain-room-lights');
  assert.match(shader.fragmentShader,/#if 0\s+SpotLight spotLight/);
  assert.match(shader.fragmentShader,/getDirectionalLightInfo/);
  const view=activeLampView({husbandry:{lightOn:false}});
  assert.equal(view.lit,false);assert.equal(view.effectivePercent,0);
  material.dispose();
});
