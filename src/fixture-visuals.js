import {Group, MathUtils, ShaderChunk, SpotLight, Vector3} from 'three';
import {acclimationDim} from './lighting.js';

const clip='lamp_clip';
const clamp=MathUtils.clamp;
const lampMaterials=m=>m.name.startsWith('M_LampEmitter');

// GLBs keep the centre of the glass contact at y=0. The bridge fixtures
// have two opposing seats, while the clip wraps around a single pane.
export function mountFixture(fixture,tank,bounds,filterId,position,filterBox){
  const group=fixture.group, size=tank.size;
  const width=(bounds.max.x-bounds.min.x+size.x)*.5;
  const left=(bounds.min.x+tank.min.x)*.5;
  const rear=(bounds.min.z+tank.min.z)*.5;
  const x=tank.centre.x;
  let z=tank.centre.z+size.z*.04;
  group.rotation.y=0;
  if(fixture.item.id===clip){
    if(filterId==='overhead'){
      // The rear rim is occupied by the transverse drip tray.
      const slide=position ? .18+.64*position.z : .74;
      group.position.set(left,bounds.max.y,tank.min.z+size.z*slide);
      group.rotation.y=Math.PI/2;
    }else{
      const min=left+size.x*.10,max=left+width-size.x*.10;
      let jawX=position ? MathUtils.lerp(min,max,position.x) : x-size.x*.26;
      if(filterId==='hangon'&&filterBox){
        const clearance=.025,lower=filterBox.min.x-clearance,upper=filterBox.max.x+clearance;
        if(jawX>lower&&jawX<upper){
          const free=[lower,upper].filter(v=>v>=min&&v<=max);
          if(free.length)jawX=free.reduce((a,b)=>Math.abs(a-jawX)<=Math.abs(b-jawX)?a:b);
        }
      }
      group.position.set(jawX,bounds.max.y,rear);
    }
    group.scale.setScalar(1);
  }else{
    const planted=fixture.item.id==='lamp_planted';
    if(position)z=tank.min.z+size.z*(.19+.62*position.z);
    if(filterId==='overhead')z=tank.min.z+size.z*(position ? .70+.13*position.z : .76);
    group.position.set(x,bounds.max.y,z);
    group.scale.set(width/(planted?.56:.40),1,1);
  }
  group.visible=true;
  group.updateWorldMatrix(true,true);
}

export function fixtureMaterials(model,privateMaterials){
  const emitters=[];
  function prepare(source){
    if(!lampMaterials(source))return source;
    let m=privateMaterials.get(source);
    if(!m){
      m=source.clone();
      privateMaterials.set(source,m);
      emitters.push(m);
    }
    return m;
  }
  model.traverse(node=>{
    if(node.isMesh)node.material=Array.isArray(node.material)?node.material.map(prepare):prepare(node.material);
  });
  return emitters;
}

export function powerFixture(emitters,tint,level){
  const power=clamp(level/100,0,1);
  for(const m of emitters||[]){
    m.emissive.setHex(tint);
    m.emissiveIntensity=power*1.65;
  }
}

// These surfaces sit outside the glass. The opaque substrate, tank base and
// stand top block the aquarium LEDs, while the room key still lights them.
const exteriorMaterials=new WeakSet();
export function excludeFixtureLight(material){
  if(exteriorMaterials.has(material))return material;
  exteriorMaterials.add(material);
  const compile=material.onBeforeCompile,cacheKey=material.customProgramCacheKey();
  const roomLights=ShaderChunk.lights_fragment_begin.replace('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )','#if 0');
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',roomLights);
  };
  material.customProgramCacheKey=()=>cacheKey+'-room-lights';
  material.needsUpdate=true;
  return material;
}

export function activeLampView(ecology){
  if(ecology?.lighting)return ecology.lighting;
  const lit=ecology?.husbandry?.lightOn!==false,dimmed=!!ecology?.upkeep?.dimmed;
  return {active:null,lit,level:100,dimmed,tint:0xfff2d7,
    effectivePercent:lit?(ecology?.upkeep?.lightTransmission??100)*(dimmed?acclimationDim:1):0};
}

export function fixtureIllumination(id){
  const isClip=id===clip,planted=id==='lamp_planted',basic=!id;
  const group=new Group(),beams=[];
  const offsets=isClip||basic?[0]:[-.28,0,.28];
  for(const offset of offsets){
    const beam=new SpotLight(0xffffff,0,0,.6,.74,2);
    group.add(beam,beam.target);
    beams.push({beam,offset});
  }
  const origin=new Vector3(),target=new Vector3();
  const reflection={origin,halfLength:0,radius:0,tint:0,power:0};
  return {group,
    sync(fixture,tank,view){
      if(!tank||!view||!basic&&!fixture?.model)return null;
      const setting=view.lit?view.level*(view.dimmed?acclimationDim:1):0;
      if(fixture?.model)powerFixture(fixture.emitters,view.tint,setting);
      if(isClip){
        origin.set(0,.163,.117);fixture.group.localToWorld(origin);
      }else if(basic){
        origin.set(tank.centre.x,tank.max.y+tank.size.y*.08,tank.centre.z);
      }else{
        origin.set(0,planted?.114:.044,0);fixture.group.localToWorld(origin);
      }
      const radius=isClip?Math.min(tank.size.x*.34,tank.size.z*.58):
        basic?Math.min(tank.size.x*.56,tank.size.z*.75):
        Math.max(tank.size.x*.24,tank.size.z*(planted?.80:.62));
      const power=view.lit?clamp(view.effectivePercent/100,0,2):0;
      for(const {beam,offset} of beams){
        beam.position.copy(origin);
        beam.position.x+=tank.size.x*offset;
        target.set(beam.position.x,tank.floor,MathUtils.lerp(origin.z,tank.centre.z,.26));
        if(isClip)target.x=MathUtils.lerp(origin.x,tank.centre.x,.12);
        beam.target.position.copy(target);
        const reach=beam.position.distanceTo(target);
        beam.angle=Math.atan2(radius,reach);
        beam.color.setHex(view.tint);
        // Scale candela with squared throw to compensate for different model
        // sizes under the renderer's inverse-square light falloff.
        beam.intensity=reach*reach*power*(basic?1.65:isClip?6.5:planted?3.7:3.3);
        beam.distance=reach*1.85;
      }
      reflection.halfLength=basic||isClip?0:tank.size.x*(planted?.37:.42);
      reflection.radius=isClip?Math.min(.04,tank.size.z*.15):tank.size.z*(planted?.19:.12);
      reflection.tint=view.tint;reflection.power=power;
      return reflection;
    },
    dispose(){
      group.removeFromParent();
      for(const {beam} of beams)beam.dispose();
    }};
}

export function photoLampPool(layer,view,box,position){
  if(!view.lit||!view.effectivePercent)return;
  const pool=document.createElement('div'),clipOn=view.active===clip,bar=view.active==='lamp_bar';
  const tint=view.tint,rgb=[tint>>16,tint>>8&255,tint&255].join(',');
  const centreX=position&&clipOn?Math.round(17+66*position.x):clipOn?30:50;
  const centreY=position&&!clipOn?Math.round(55+15*position.z):61;
  const spread=(clipOn?'24% 35%':bar?'43% 32%':'45% 46%')+' at '+centreX+'% '+centreY+'%';
  pool.style.cssText='position:absolute;z-index:1;pointer-events:none;left:'+box.left+'%;top:'+box.top+'%;width:'+box.width+'%;height:'+box.height+'%;'
    +'background:radial-gradient(ellipse '+spread+',rgba('+rgb+',.53),rgba('+rgb+',.20) 55%,transparent 100%);'
    +'mix-blend-mode:screen;opacity:'+clamp(view.effectivePercent/130,0,1)+';';
  layer.append(pool);
}
