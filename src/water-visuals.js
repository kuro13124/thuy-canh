import * as THREE from 'three';

const v=(x,y,z)=>new THREE.Vector3(x,y,z);
const cylinder=(top,base,height,material)=>{
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(top,base,height,16),material);
  mesh.castShadow=true;
  return mesh;
};

export function waterEquipment(t,bedHeight,clock) {
  const group=new THREE.Group(),heater=new THREE.Group(),skimmer=new THREE.Group(),air=new THREE.Group();
  group.add(heater,skimmer,air);
  const h=t.size.y;
  const graphite=new THREE.MeshStandardMaterial({color:0x344846,roughness:.55});
  const glass=new THREE.MeshStandardMaterial({color:0xacc3c0,metalness:.36,roughness:.21});
  const hose=new THREE.MeshStandardMaterial({color:0xa5b4a9,roughness:.46,transparent:true,opacity:.76});
  const line=(parent,points,radius,mat)=>{
    const curve=new THREE.CatmullRomCurve3(points);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve,24,radius,7,false),mat));
  };

  const heaterX=t.min.x+t.size.x*.33,heaterZ=t.min.z+t.size.z*.065;
  const heaterY=bedHeight(t,heaterX,heaterZ)+.21*h;
  const heaterBody=cylinder(.019*h,.020*h,.33*h,glass);
  heaterBody.position.set(heaterX,heaterY,heaterZ);heater.add(heaterBody);
  for(const offset of [-.16,.15]){
    const cap=cylinder(.023*h,.023*h,.043*h,graphite);
    cap.position.set(heaterX,heaterY+offset*h,heaterZ);heater.add(cap);
  }
  const pilot=new THREE.Mesh(new THREE.SphereGeometry(.008*h,8,6),new THREE.MeshBasicMaterial({color:0xf59447}));
  pilot.position.set(heaterX,heaterY+.123*h,heaterZ+.02*h);heater.add(pilot);
  line(heater,[v(heaterX,heaterY+.16*h,heaterZ),v(heaterX+.011*h,t.fullSurface,heaterZ),v(heaterX,t.max.y+.02*h,t.min.z-.023*h)],.004*h,graphite);

  const sx=t.min.x+t.size.x*.13,sz=t.min.z+t.size.z*.18;
  const chamber=cylinder(.023*h,.018*h,.12*h,graphite);
  chamber.position.y=-.065*h;skimmer.add(chamber);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.024*h,.0032*h,6,16),glass);
  ring.rotation.x=Math.PI/2;skimmer.add(ring);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,bar=cylinder(.002*h,.002*h,.017*h,graphite);
    bar.position.set(.023*h*Math.cos(a),-.003*h,.023*h*Math.sin(a));skimmer.add(bar);
  }
  const outlet=cylinder(.009*h,.01*h,.037*h,graphite);
  outlet.rotation.x=Math.PI/2;outlet.position.set(0,-.085*h,.024*h);skimmer.add(outlet);
  const wake=new THREE.Mesh(new THREE.RingGeometry(.026*h,.085*h,28),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:clock,span:{value:h}},
    vertexShader:'varying vec2 offset;void main(){offset=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 offset;uniform float time,span;void main(){float r=length(offset)/span;
      float edge=1.-smoothstep(.028,.085,r);float rip=pow(.5+.5*cos(r*503.+time*3.4),4.);
      gl_FragColor=vec4(.84,.96,.92,.39*rip*edge);}`}));
  wake.rotation.x=-Math.PI/2;wake.position.y=.002*h;wake.renderOrder=5;skimmer.add(wake);

  const ax=t.max.x-t.size.x*.23,az=t.min.z+t.size.z*.30;
  const ay=bedHeight(t,ax,az)+h*.016;
  const stone=new THREE.Mesh(new THREE.IcosahedronGeometry(1,2),
    new THREE.MeshStandardMaterial({color:0x798786,roughness:.99,flatShading:true}));
  stone.scale.set(h*.058,h*.023,h*.027);stone.position.set(ax,ay,az);air.add(stone);
  const outside=v(t.max.x+h*.04,t.min.y+h*.04,t.min.z-.07*h);
  const motor=new THREE.Mesh(new THREE.SphereGeometry(1,14,8),graphite);
  motor.scale.set(h*.072,h*.040,h*.053);motor.position.copy(outside);air.add(motor);
  line(air,[v(ax+.045*h,ay,az),v(ax+.10*h,ay+.016*h,az),v(t.max.x-.02*h,ay+.10*h,t.min.z+.06*h),
    v(t.max.x-.023*h,t.max.y+.022*h,t.min.z+.06*h),v(t.max.x+.025*h,t.max.y+.018*h,t.min.z-.04*h),outside],.004*h,hose);
  const count=96,seeds=[];
  for(let i=0;i<count;i++){
    const port=i%12;
    seeds.push(port/11-.5,((i*61+19)%97)/97,((port*7+3)%12)/12,((i*19+7)%79)/79);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(count*3),3));
  geometry.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,4));
  const bubblePower={value:0},rise={value:t.surface-ay};
  const bubbles=new THREE.Points(geometry,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{time:clock,bubblePower,rise,h:{value:h}},
    vertexShader:`attribute vec4 seed;uniform float time,bubblePower,rise,h;varying float show;
      void main(){float a=fract(seed.y+time*(.25+.14*seed.w));
        float wiggle=(sin(13.*a+seed.y*27.)+sin(24.*a+seed.z*11.)*.5)*a*.014;
        vec3 p=vec3(h*(seed.x*.09+wiggle),.018*h+a*(rise-.021*h),h*(seed.w-.5)*(.02+a*.05));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        show=(1.-smoothstep(.94,1.,a))*step(seed.z+.015,bubblePower)*(.54+.4*seed.w);
        gl_PointSize=clamp(h*(2.1+2.*a+seed.y*2.)/-mv.z,1.4,6.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float show;
      void main(){float r=length(gl_PointCoord-.5)*2.;
        float ring=smoothstep(.24,.65,r)*(1.-smoothstep(.68,1.,r));
        float spot=1.-smoothstep(.03,.23,length(gl_PointCoord-vec2(.34,.32)));
        gl_FragColor=vec4(.82,.96,.93,show*(ring+.65*spot));
        #include <colorspace_fragment>
      }`}));
  bubbles.position.set(ax,ay,az);bubbles.frustumCulled=false;bubbles.renderOrder=5;air.add(bubbles);
  function set(u){
    heater.visible=!!u?.hasHeater;skimmer.visible=!!u?.hasSkimmer;air.visible=!!u?.hasAirPump;
    pilot.visible=!!u?.heaterTarget&&u.temperature<u.heaterTarget-.1;
    skimmer.position.set(sx,t.surface,sz);
    wake.visible=!!u?.skimmerOn;
    bubblePower.value=(u?.bubblePercent||0)/100;rise.value=t.surface-ay;bubbles.visible=bubblePower.value>0;
  }
  set(null);
  return {group,set};
}
