// Leaf blades and the webbing between fin rays transmit light through the
// sheet. The incident light here already includes distance and shadowing.
function tissueLighting(shader, amount) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', `
    #include <lights_physical_pars_fragment>
    void lightTissue(const in IncidentLight light, const in vec3 pos, const in vec3 n,
                     const in vec3 viewDir, const in vec3 coatNormal,
                     const in PhysicalMaterial mat, inout ReflectedLight result) {
      RE_Direct_Physical(light, pos, n, viewDir, coatNormal, mat, result);
      float nl = dot(n, light.direction);
      // Share a portion of the surface lobe with a wider scattering lobe.
      // A ray arriving from behind can pass through thin tissue.
      float scatter = (.36 + .16 * nl - .37 * max(nl, 0.)) * (${amount});
      result.directDiffuse += light.color * BRDF_Lambert(mat.diffuseContribution) * scatter;
    }
    #undef RE_Direct
    #define RE_Direct lightTissue
  `);
}

// The lower half of the authored UV atlas holds skin, the last strip holds
// the cornea. Use the embedded pigment, scale relief and roughness maps.
export function fishSurface(shader, part) {
  if (part === 'bone') return;
  const skin = part === 'skin';
  const membrane = part === 'fin';
  const photo = part === 'photo';
  if(photo)shader.fragmentShader='varying float photoEye;\n'+shader.fragmentShader;
  tissueLighting(shader, skin ? '(1. - step(.82, vMapUv.y)) * .88' : membrane ? '.90' : '.46');
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
    #include <lights_physical_fragment>
    // Water and wet tissue have much closer refractive indices than air
    // and a lacquered object. Keep the coloured deeper scale reflections.
    float eye = ${photo ? 'photoEye' : skin ? 'step(.82, vMapUv.y)' : '0.'};
    float pearlescent = smoothstep(.012, .17, metalnessFactor);
    float facing = abs(dot(normal, normalize(vViewPosition)));
    vec3 plate = mix(vec3(.98, 1.03, .99), vec3(.74, 1.04, 1.14), 1. - facing);
    material.specularColor = vec3(mix(.006, .022, eye));
    material.specularColorBlended = mix(material.specularColor, diffuseColor.rgb * plate,
                                    metalnessFactor * .72);
    material.roughness = mix(material.roughness + .045 * (1. - pearlescent),
                             max(.12, material.roughness * .77), eye);
    material.specularF90 = mix(.70, 1., eye);
    ${skin ? `
      // Iridophores occur only on the scale plates marked in the MR map.
      material.diffuseContribution *= mix(vec3(1.), plate, pearlescent * .72);
    ` : ''}
    ${membrane ? `
      // The atlas wraps over the free edge of each fin. Its packed
      // roughness channel traces the actual forked rays for this species.
      float span = .5 - .5 * cos(6.2831853 * clamp((vMapUv.y * 1024. - 520.) / 320., 0., 1.));
      float ray = 1. - smoothstep(.33, .52, roughnessFactor);
      float interRay = span * (1. - ray);
      diffuseColor.a *= mix(.68, 1., smoothstep(.20, .82, diffuseColor.a))
                      * (1. - .14 * interRay)
                      * (1. - smoothstep(.91, 1., span) * mix(.78, .42, ray));
      material.diffuseContribution *= 1. + .08 * ray;
    ` : ''}
    ${part === 'clear' ? `
      // In the glass catfish the anterior visceral region is denser than
      // the transparent rear trunk. Oblique light crosses more tissue.
      float viscera = smoothstep(.50, .81, vMapUv.x);
      diffuseColor.a *= .48 + .60 * viscera + .25 * (1. - facing);
    ` : ''}
  `);
}

export function submergedLeaf(shader) {
  // Leaf blades carry a midrib and opposite surfaces in one thin sheet.
  // More of the window or lamp comes through at the edges of the blade.
  tissueLighting(shader, '.34 + .63 * smoothstep(.02, .43, abs(vMapUv.x - .5))');
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
    #include <lights_physical_fragment>
    material.specularColor = vec3(.007);
    material.specularColorBlended = material.specularColor;
    material.specularF90 = .68;
  `);
}
