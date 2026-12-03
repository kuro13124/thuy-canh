import * as T from 'three';
import asphalt from './assets/town/asphalt.webp';
import asphaltNormal from './assets/town/asphalt-normal.webp';
import pavers from './assets/town/pavers.webp';
import paversNormal from './assets/town/pavers-normal.webp';
import roof from './assets/town/roof.webp';
import roofNormal from './assets/town/roof-normal.webp';
import stucco from './assets/town/stucco.webp';
import stuccoNormal from './assets/town/stucco-normal.webp';
import soil from './assets/town/soil.webp';
import soilNormal from './assets/town/soil-normal.webp';
import metal from './assets/town/metal.webp';
import metalNormal from './assets/town/metal-normal.webp';
import terrazzo from './assets/town/terrazzo.webp';
import terrazzoNormal from './assets/town/terrazzo-normal.webp';
import oak from './assets/room/oak.webp';

export function architecturalFinishes(){
  const loader=new T.TextureLoader();
  function texture(url,color){
    const tex=loader.load(url);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    if(color)tex.colorSpace=T.SRGBColorSpace;
    return tex;
  }
  function finish(albedo,normal,metres,strength,roughness){
    const mat=new T.MeshStandardMaterial({map:texture(albedo,true),roughness,envMapIntensity:.30});
    if(normal){mat.normalMap=texture(normal,false);mat.normalScale.setScalar(strength);}
    // Instanced walls may be 5 cm or 5 metres wide. Derive UV density from
    // their physical dimensions without duplicating each piece of geometry.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.finishWidth={value:metres};
      shader.vertexShader='uniform float finishWidth;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 axis=abs(normal);
        vec2 span=axis.y>.6?dims.xz:(axis.x>.6?dims.zy:dims.xy);
        vMapUv=uv*span/finishWidth;
        #ifdef USE_NORMALMAP
          vNormalMapUv=vMapUv;
        #endif
      `);
    };
    return mat;
  }
  return {
    asphalt:finish(asphalt,asphaltNormal,3.9,.78,.91),pavers:finish(pavers,paversNormal,1.65,.70,.85),
    roof:finish(roof,roofNormal,1.80,.85,.83),stucco:finish(stucco,stuccoNormal,1.48,.60,.90),
    soil:finish(soil,soilNormal,1.48,.9,.94),metal:finish(metal,metalNormal,1.18,.62,.48),
    terrazzo:finish(terrazzo,terrazzoNormal,1.7,.42,.49),oak:finish(oak,null,.95,0,.63)
  };
}
