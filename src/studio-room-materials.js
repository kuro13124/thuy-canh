import {ClampToEdgeWrapping,DataTexture,DirectionalLight,EquirectangularReflectionMapping,HemisphereLight,LinearSRGBColorSpace,RepeatWrapping,SRGBColorSpace,TextureLoader} from 'three';
import floor from './assets/room/floor.webp';
import floorFinish from './assets/room/floor-finish.webp';
import plaster from './assets/room/plaster.webp';
import garden from './assets/room/garden.webp';
import oak from './assets/room/oak.webp';
import walnut from './assets/room/walnut.webp';
import teak from './assets/room/teak.webp';

const loader=new TextureLoader();
export const roomPhotos={floor,plaster};
const finishes={
  M_WhiteOak:{image:oak,metres:.5},
  M_Walnut:{image:walnut,metres:1},
  M_Teak:{image:teak,metres:1}
};
const treated=new WeakSet();

function tiled(url,color=true){
  const texture=loader.load(url);
  if(color)texture.colorSpace=SRGBColorSpace;
  texture.wrapS=texture.wrapT=RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

export function roomTextures(panorama=true){
  const outdoors=panorama?tiled(garden):null;
  if(outdoors)outdoors.wrapS=outdoors.wrapT=ClampToEdgeWrapping;
  const boards=tiled(floor);
  // Long footprints at a grazing angle blur across the grain on distant planks.
  boards.anisotropy=8;
  return {floor:boards,finish:tiled(floorFinish,false),plaster:tiled(plaster),wood:tiled(oak),outdoors};
}

export function finishStand(material){
  if(treated.has(material))return;
  treated.add(material);
  const veneer=finishes[material.name];
  if(!veneer){
    if(material.name==='M_PowdercoatedGraphite'){
      material.metalness=.09;material.roughness=.54;
      material.color.setHex(0x454b49);
    }
    return;
  }
  // Preserve the authored longitudinal UVs of each shelf, leg and drawer.
  const old=material.map;
  material.map=tiled(veneer.image);material.map.flipY=false;
  material.map.repeat.set(.64/veneer.metres,.34/veneer.metres);
  material.roughness=.53;material.metalness=0;
  old?.dispose();old?.source?.data?.close?.();
}

export function roomWindow(width){
  return {x:-width*.10,y:1.56,width:Math.min(2.56,width*.60),height:1.42};
}

// A static irradiance/reflection probe seen from the middle of the room. The
// bright rectangle is the actual rear window, at its measured size and height.
export function roomDaylight(scene,width,depth){
  const fill=new HemisphereLight(0xe6effc,0xb9997d,.75);
  const sun=new DirectionalLight(0xffefd4,2.35);
  scene.add(fill,sun);
  const w=128,h=64,rgba=new Uint8Array(w*h*4),window=roomWindow(width);
  const eyeY=1.0,ceiling=2.8,range=5;
  for(let row=0;row<h;row++){
    const latitude=((row+.5)/h-.5)*Math.PI;
    for(let col=0;col<w;col++){
      const angle=((col+.5)/w-.5)*Math.PI*2;
      const x=Math.cos(latitude)*Math.cos(angle),y=Math.sin(latitude),z=Math.cos(latitude)*Math.sin(angle);
      const side=width*.5/Math.abs(x),end=depth*.5/Math.abs(z),vertical=(y>0?ceiling-eyeY:-eyeY)/y;
      const dist=Math.min(side,end,vertical),hx=x*dist,hy=eyeY+y*dist;
      let r,g,b;
      if(dist===vertical&&y<0){r=.22;g=.16;b=.105;}
      else if(dist===vertical){r=.53;g=.51;b=.47;}
      else if(dist===end&&z<0){
        const inGlass=Math.abs(hx-window.x)<window.width/2&&Math.abs(hy-window.y)<window.height/2;
        if(inGlass){
          const mullion=Math.abs(hx-window.x)<.012||Math.abs(hy-(window.y+.17))<.010;
          const sky=Math.max(0,Math.min(1,(hy-window.y)*1.8+.63));
          r=mullion?.53:2.1+sky*1.9;g=mullion?.50:2.5+sky*1.7;b=mullion?.45:1.5+sky*3.3;
        }else {r=.30;g=.29;b=.26;}
      }else{
        const bounce=.33+.09*Math.max(0,-z);
        r=bounce*1.11;g=bounce*1.04;b=bounce*.94;
      }
      const i=(row*w+col)*4;
      rgba[i]=255*r/range;rgba[i+1]=255*g/range;rgba[i+2]=255*b/range;rgba[i+3]=255;
    }
  }
  const env=new DataTexture(rgba,w,h);
  env.mapping=EquirectangularReflectionMapping;env.colorSpace=LinearSRGBColorSpace;env.needsUpdate=true;
  scene.environment=env;scene.environmentIntensity=range;
  function setClimate(climate){
    const light=climate.light*(1-.52*climate.cloud);
    fill.intensity=.34+.47*light;
    fill.color.setHex(light<.17?0x9fb8dc:0xe6effc);
    sun.intensity=.03+2.35*light;
    sun.color.setHex(light<.25?0xffd4a7:0xffefd4);
    scene.environmentIntensity=1.25+range*.77*light;
  }
  return {sun,env,setClimate};
}
