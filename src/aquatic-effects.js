import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const fraction = value => clamp((Number(value) || 0) / 100, 0, 1);

function randomSequence(seed) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

// Seamless multiscale colonies. Red records where film establishes first.
// The other channels separate granular pigment, tiny green spots and soft edges.
let colonyPixels;
function colonyTexture() {
  const n = 192;
  if (!colonyPixels) {
    const random = randomSequence(9279);
    const lattices = [4, 11, 23, 64].map(side => {
      const values = Float32Array.from({length: side * side}, random);
      return (u, v) => {
        const x = u * side, y = v * side, i = Math.floor(x), j = Math.floor(y);
        const k = x - i, l = y - j, sx = k*k*(3 - 2*k), sy = l*l*(3 - 2*l);
        const a = (i % side + side) % side, b = (j % side + side) % side;
        const ax = (a + 1) % side, by = (b + 1) % side;
        return (values[b*side+a]*(1-sx) + values[b*side+ax]*sx)*(1-sy) +
          (values[by*side+a]*(1-sx) + values[by*side+ax]*sx)*sy;
      };
    });
    const bytes = new Uint8Array(n*n*4);
    for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
      const u=x/n, v=y/n, i=(y*n+x)*4, grain=random();
      const warp=lattices[1](u,v)*.035;
      const large=lattices[0](u+warp,v-warp), moss=lattices[1](u-warp,v+warp);
      const tuft=lattices[2](u+warp,v), fleck=lattices[3](u,v+warp);
      bytes[i]=255*clamp(.40*large+.27*moss+.18*tuft+.13*fleck+.07*grain,0,1);
      bytes[i+1]=255*(.45*moss+.35*fleck+.2*grain);
      bytes[i+2]=255*(.5*tuft+.5*grain);
      bytes[i+3]=255;
    }
    colonyPixels=bytes;
  }
  const map=new THREE.DataTexture(colonyPixels,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping; map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter; map.generateMipmaps=true; map.needsUpdate=true;
  return map;
}

function paneFilm(t, geometry, growth) {
  const texture=colonyTexture();
  const material=new THREE.ShaderMaterial({
    transparent:true, side:THREE.DoubleSide, depthWrite:false,
    uniforms:{colonies:{value:texture},growth,bottom:{value:t.floor},waterDepth:{value:t.surface-t.floor},
      minX:{value:t.min.x},width:{value:t.size.x},back:{value:t.min.z},depth:{value:t.size.z}},
    vertexShader:`
      varying vec2 filmUV;
      varying vec3 localPos;
      void main(){
        filmUV=uv; localPos=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D colonies;
      uniform float growth,bottom,waterDepth,minX,width,back,depth;
      varying vec2 filmUV; varying vec3 localPos;
      void main(){
        float height=clamp((localPos.y-bottom)/waterDepth,0.,1.);
        float u=(localPos.x-minX)/width, d=(localPos.z-back)/depth;
        vec3 colony=texture2D(colonies,filmUV*1.25+vec2(.19,.71)).rgb;
        vec3 grain=texture2D(colonies,filmUV*3.1+vec2(.76,.38)).rgb;
        float nearBase=1.-smoothstep(.03,.36,height);
        float seam=(1.-smoothstep(.03,.21,min(u,1.-u)))*(1.-smoothstep(.04,.24,min(d,1.-d)));
        float front=smoothstep(.91,.99,d);
        float threshold=1.01-.62*growth;
        float spread=mix(colony.r,grain.r,.24)+.10*nearBase+.055*seam-.055*front;
        float spots=smoothstep(threshold-.035,threshold+.06,spread);
        float wash=smoothstep(threshold-.15,threshold+.03,spread);
        float stipple=smoothstep(.61,.78,grain.r)*wash;
        float alpha=(.065*wash+.48*spots+.19*stipple)*(.56+.44*grain.b)*smoothstep(0.,.13,growth);
        if(alpha<.009)discard;
        vec3 hue=mix(vec3(.14,.20,.049),vec3(.40,.49,.143),smoothstep(.25,.80,colony.g));
        gl_FragColor=vec4(hue,alpha);
      }`
  });
  material.forceSinglePass=true;
  material.addEventListener('dispose',()=>texture.dispose());
  const film=new THREE.Mesh(geometry,material);
  film.name='Algae on inner glass';film.renderOrder=3;
  return film;
}

// One tapered, slightly curved strand, shared by settled and sinking waste.
function strandGeometry() {
  const positions=[],indices=[],rings=8,sides=5;
  for(let i=0;i<=rings;i++){
    const u=i/rings, r=.087*Math.min(1,(u+.02)*6,(1.02-u)*6)*(.91+.09*Math.cos(u*18));
    for(let j=0;j<sides;j++){
      const a=2*Math.PI*j/sides;
      positions.push(u-.5,.024*Math.sin(u*6)+r*Math.cos(a),.12*Math.sin(u*5.5)+r*Math.sin(a));
      if(i<rings){const k=i*sides+j,h=i*sides+(j+1)%sides;indices.push(k,k+sides,h,h,k+sides,h+sides);}
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

export function tankEffects(t,glassGeometry,bedHeight,initial={},time=0) {
  const group=new THREE.Group(),growth={value:fraction(initial?.algae)};
  group.name='Tank ecology';
  const film=paneFilm(t,glassGeometry,growth);group.add(film);
  const random=randomSequence(t.size.x>.7?637:358),shape=strandGeometry();
  const strand=new THREE.MeshStandardMaterial({roughness:.97,side:THREE.DoubleSide});
  const capacity=64,settled=new THREE.InstancedMesh(shape,strand,capacity);
  settled.name='Waste on substrate';settled.frustumCulled=false;group.add(settled);
  const sinking=new THREE.InstancedMesh(shape,strand,6);
  sinking.name='Waste sinking from fish';sinking.frustumCulled=false;group.add(sinking);
  const shades=['#51442d','#66503c','#625340','#594732','#746148'];
  const color=new THREE.Color(),pose=new THREE.Object3D();
  const occupied=Array.from({length:capacity},(_,i)=>{
    const x=t.min.x+t.size.x*(.045+random()*.91),z=t.min.z+t.size.z*(.06+random()*.89);
    const length=t.size.y*(.022+Math.pow(random(),1.4)*.057);
    settled.setColorAt(i,color.set(shades[i%shades.length]));
    return {x,y:bedHeight(t,x,z)+length*.095,z,length,yaw:random()*Math.PI*2};
  });
  for(let i=0;i<6;i++)sinking.setColorAt(i,color.set(shades[i%shades.length]));
  let waste=fraction(initial?.waste),wantedWaste=waste,wantedAlgae=growth.value,drawnWaste=-1;
  let nextDrop=time+8+random()*4,fishNumber=0;
  const drops=[],vent=new THREE.Vector3();
  function setContents(ecology={}) {
    wantedWaste=fraction(ecology?.waste);wantedAlgae=fraction(ecology?.algae);
    if(wantedWaste<waste-.012)drops.length=0;
  }
  function settle() {
    if(Math.abs(waste-drawnWaste)<.0005 && waste!==0 && waste!==1)return;
    if(waste===drawnWaste)return;
    drawnWaste=waste;
    const amount=waste*capacity;
    settled.count=Math.ceil(amount);settled.visible=settled.count>0;
    for(let i=0;i<settled.count;i++){
      const p=occupied[i],k=p.length*Math.min(1,amount-i);
      pose.position.set(p.x,p.y,p.z);pose.rotation.set(0,p.yaw,0);pose.scale.set(k,k,k);pose.updateMatrix();
      settled.setMatrixAt(i,pose.matrix);
    }
    settled.instanceMatrix.needsUpdate=true;
  }
  function emit(fish,time) {
    if(!fish?.base)return;
    vent.set(-.12,fish.base.box.min.y*.78,0).multiplyScalar(fish.group.scale.x)
      .applyQuaternion(fish.group.quaternion).add(fish.group.position);
    drops.push({x:vent.x,y:vent.y,z:vent.z,start:time,
      length:fish.group.scale.x*(.115+.058*random()),drift:(random()-.5)*.011,yaw:random()*Math.PI*2});
  }
  function step(time,dt,school) {
    const blend=1-Math.exp(-Math.min(.2,dt)*3.8);
    waste=Math.abs(waste-wantedWaste)<.0005?wantedWaste:waste+(wantedWaste-waste)*blend;
    growth.value=Math.abs(growth.value-wantedAlgae)<.0005?wantedAlgae:growth.value+(wantedAlgae-growth.value)*blend;
    film.visible=growth.value>.002;settle();
    if(time>=nextDrop&&school.length){
      const fish=school[fishNumber++%school.length];if(fish.group.visible && drops.length<6)emit(fish,time);
      nextDrop=time+(13+random()*7)/Math.min(2.8,1+.18*(school.length-1));
    }
    for(let n=drops.length-1;n>=0;n--){
      const p=drops[n],age=time-p.start;
      const x=p.x+t.size.y*p.drift*Math.min(age,5),z=p.z+t.size.y*.006*Math.sin(age*.85+p.yaw);
      const floor=bedHeight(t,x,z)+p.length*.10, distance=Math.max(0,p.y-floor);
      const fallTime=distance/(t.size.y*.082),fallen=age-fallTime;
      if(fallen>=1.15){drops.splice(n,1);continue;}
      p.px=x;p.py=Math.max(floor,p.y-age*t.size.y*.082);p.pz=z;
      p.tilt=-1.22+.17*Math.sin(age*2+p.yaw)+1.22*clamp(fallen*3,0,1);
      p.scale=p.length*Math.min(1,age*6+.12)*Math.min(1,Math.max(0,1.15-fallen)*2);
    }
    sinking.count=drops.length;sinking.visible=Boolean(drops.length);
    drops.forEach((p,i)=>{
      pose.position.set(p.px,p.py,p.pz);pose.rotation.set(0,p.yaw,p.tilt,'YXZ');pose.scale.setScalar(p.scale);
      pose.updateMatrix();sinking.setMatrixAt(i,pose.matrix);
    });
    if(drops.length)sinking.instanceMatrix.needsUpdate=true;
  }
  film.visible=growth.value>.002;settle();sinking.count=0;sinking.visible=false;
  return {group,growth,setContents,step,feed(time){nextDrop=Math.min(nextDrop,time+5+random()*3);}};
}
