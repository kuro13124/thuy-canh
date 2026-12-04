import { BufferAttribute, Vector4 } from 'three';
import { fishSurface } from './submerged-surfaces.js';

// Head facing +X, one body length from nose to tail. Each profile specifies
// the first mobile vertebra, tail excursion, beat frequency and wave number.
const cruise = new Vector4(.16, .094, 5.8, 7.4);
const shoaling = new Vector4(.13, .086, 8.1, 7.8);
const hovering = new Vector4(.07, .070, 4.4, 6.3);
const undulating = new Vector4(.30, .104, 5.1, 10.8);
const bottom = new Vector4(.15, .073, 4.6, 8.3);
const strokes = new Map([
  ...['neon', 'cardinal', 'rummy', 'ember', 'zebra', 'roseline', 'harlequin', 'rainbowfish'].map(id => [id, shoaling]),
  ...['discus', 'angelfish', 'datnoid', 'betta', 'pearl_gourami', 'honey_gourami', 'ram'].map(id => [id, hovering]),
  ...['kuhli', 'snakehead'].map(id => [id, undulating]),
  ...['cory_panda', 'bristlenose', 'clown_loach'].map(id => [id, bottom]),
]);

// The fin atlas stores a closed sheet. v starts and ends at its insertion;
// v=0.5 is the farthest edge. Bake attachment weights once per shared model.
export function bindFinRays(geometry) {
  const { position, uv } = geometry.attributes;
  const weights = new Float32Array(2 * position.count);
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i) * 1024 - .5, v = uv.getY(i) * 1024 - .5;
    if (v < 519 || v > 841) continue;
    const span = .5 - .5 * Math.cos((v - 520) / 320 * 2 * Math.PI);
    if (u > 775 && u < 1019) {
      // Anterior barbels share the pectoral atlas island. Their tips stay still.
      const attachment = Math.max(0, Math.min(1, (.24 - position.getX(i)) / .07));
      weights[2 * i] = span * attachment * Math.sin(Math.PI * (u - 776) / 242) * Math.sign(position.getZ(i));
    } else if (u > 5 && u < 507) {
      const across = u < 255 ? (u - 6) / 244 : (u - 264) / 242;
      weights[2 * i + 1] = span * Math.max(0, Math.sin(Math.PI * across));
    }
  }
  geometry.setAttribute('finStroke', new BufferAttribute(weights, 2));
}

export function fishMaterial(source, id, clock, female) {
  const material = source.clone();
  material.userData.unity={motion:(strokes.get(id)||cruise).toArray()};
  const photo = source.userData.nachat===true;
  const membrane = source.name.includes('RayMembrane');
  const part = photo ? 'photo' : !source.map ? 'bone' : membrane ? 'fin' : source.name.includes('TranslucentTissue') ? 'clear' : 'skin';
  if(part === 'skin' && material.normalMap) material.normalScale.multiplyScalar(1.35);
  const femaleGuppy = female && id === 'guppy' && !!source.map;
  material.onBeforeCompile = shader => {
    shader.uniforms.liveTime = clock;
    shader.uniforms.stroke = {value: strokes.get(id) || cruise};
    shader.vertexShader = `
      uniform float liveTime;
      uniform vec4 stroke;
      ${membrane||photo ? 'attribute vec2 finStroke;' : ''}
      ${photo ? 'attribute vec3 _fin; varying float photoEye;' : ''}
    ` + shader.vertexShader.replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      float mobileLength = stroke.x + .5;
      float tail = clamp((stroke.x - position.x) / mobileLength, 0., 1.);
      float beat = liveTime * stroke.z + position.x * stroke.w;
      float glide = .77 + .23 * sin(liveTime * 1.17);
      float excursion = stroke.y * glide;
      float bend = excursion * tail * tail * sin(beat);
      float slope = excursion * tail * (tail * stroke.w * cos(beat) - 2. / mobileLength * sin(beat));
      // Inverse transpose of the lateral bend keeps scale highlights on the skin.
      objectNormal.x -= slope * objectNormal.z;
      #ifdef USE_TANGENT
        objectTangent.z += slope * objectTangent.x;
      #endif
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.z += bend;
      ${photo ? 'photoEye = 1. - step(.1, abs(_fin.x - 6.));' : ''}
      ${part === 'skin' && id !== 'glass_catfish' ? `
        // A small opening of the gill cover alternates with the buccal pump.
        // Follow the operculum in the body atlas and leave the eyes anchored.
        float bodyIsland = 1. - step(.5, uv.y);
        float cover = smoothstep(.62, .72, uv.x) * (1. - smoothstep(.73, .82, uv.x));
        float breath = .5 + .5 * sin(liveTime * 4.1);
        transformed.z += sign(position.z) * abs(normal.z) * cover * bodyIsland * .0034 * breath;
      ` : ''}
      ${membrane||photo ? `
        float sweep = sin(liveTime * stroke.z * .74 + .36 * sign(finStroke.x));
        transformed.z += finStroke.x * .028 * sweep;
        transformed.x += abs(finStroke.x) * .015 * sweep;
        transformed.z += finStroke.y * .009 * sin(beat - .9 + position.y * 11.);
      ` : ''}
    `);
    if (femaleGuppy) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      if (vMapUv.y < .831) {
        float luma = dot(diffuseColor.rgb, vec3(.28, .52, .20));
        diffuseColor.rgb = mix(vec3(luma * .93, luma, luma * .71), diffuseColor.rgb, .19);
      }
    `);
    fishSurface(shader, part);
  };
  material.customProgramCacheKey = () => 'fish-swim-' + part + '-' + Number(femaleGuppy) + '-' + Number(id === 'glass_catfish');
  return material;
}
