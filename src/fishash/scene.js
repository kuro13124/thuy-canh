
import {
  ACESFilmicToneMapping, Box3, BoxGeometry, BufferGeometry, Color, DirectionalLight,
  EdgesGeometry, Float32BufferAttribute, Group, HemisphereLight, LineBasicMaterial, LineSegments,
  MathUtils, Mesh, PerspectiveCamera, Plane, PlaneGeometry, Points, PointsMaterial, Quaternion,
  Raycaster, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {stock,point} from './state.js';

export function asset(file) {
  return window.FISHASH_ASSETS?.[file] ?? (file==='logo.jpg'?'/fishash/':'/')+file;
}

const cameraAxes=[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)];
const defaultRotation=new Quaternion().setFromAxisAngle(cameraAxes[1],.65)
  .multiply(new Quaternion().setFromAxisAngle(cameraAxes[0],-.39));
const gridRadius=37;

function referenceGrid() {
  const geometry=new PlaneGeometry(gridRadius*2,gridRadius*2);
  geometry.rotateX(-Math.PI/2);
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,side:2,
    uniforms:{offset:{value:new Vector2()},tint:{value:new Color('#b69cfe')}},
    vertexShader:'varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:[
      'uniform vec2 offset; uniform vec3 tint; varying vec2 p;',
      'float grid(vec2 p,float spacing){vec2 v=p/spacing;',
      'vec2 line=abs(fract(v-.5)-.5)/max(fwidth(v),vec2(.001));',
      'return 1.-min(min(line.x,line.y),1.);}',
      'void main(){vec2 q=p+offset;',
      'float fade=1.-smoothstep(1.6,25.,length(p));',
      'float axis=grid(q,1.); float fine=grid(q,.25);',
      'float a=max(axis*.28,fine*.10)*fade;',
      'gl_FragColor=vec4(tint,a);',
      '#include <colorspace_fragment>',
      '}'
    ].join('\n')
  });
  const mesh=new Mesh(geometry,material);
  mesh.renderOrder=-3;
  return mesh;
}

function distantStars() {
  const geometry=new BufferGeometry(),positions=[];
  let seed=17681;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<560;i++){
    const azimuth=random()*Math.PI*2,vertical=random()*2-1,radius=51+random()*14;
    const horizontal=Math.sqrt(1-vertical*vertical)*radius;
    positions.push(Math.cos(azimuth)*horizontal,vertical*radius,Math.sin(azimuth)*horizontal);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  return new Points(geometry,new PointsMaterial({color:0xcfbfff,size:1.8,sizeAttenuation:false,opacity:.49,transparent:true,depthWrite:false}));
}

export function spaceScene(host,{onTap,onPan,onError}) {
  const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.outputColorSpace=SRGBColorSpace;
  renderer.toneMapping=ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.25;
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Kéo để xoay. Hai ngón tay để zoom hoặc di chuyển.');
  host.append(canvas);
  const scene=new Scene(),grid=referenceGrid(),stars=distantStars();
  const camera=new PerspectiveCamera(45,1,.008,120);
  const lighting=new HemisphereLight(0xd7cdfd,0x7a719c,2.1);
  const key=new DirectionalLight(0xf0f4ff,3.0);key.position.set(1,4,3);
  const rim=new DirectionalLight(0xbca3ff,2.65);rim.position.set(-2,1,-3);
  scene.add(grid,stars,lighting,key,rim);
  const loader=new GLTFLoader(),templates=new Map(),views=new Map();
  const orientation=defaultRotation.clone(),rotation=new Quaternion();
  const projection=new Raycaster(),screen=new Vector2(),plane=new Plane(cameraAxes[1],0);
  let focus={x:0,y:0,z:0,w:0},distance=2.15,frame=0,ghost=null;
  let contextLost=false;
  const ghostMaterial=new LineBasicMaterial({color:0xd9bdff,transparent:true,opacity:.92,depthTest:false});
  const silhouetteMaterial=new LineBasicMaterial({color:0xd3b5ff,transparent:true,opacity:.26});
  const pointers=new Map();
  let tap=null,multitouch=false;

  function draw(){
    frame=0;
    if(contextLost||document.hidden)return;
    camera.position.set(0,0,distance).applyQuaternion(orientation);
    camera.quaternion.copy(orientation);
    camera.updateMatrixWorld(true);
    renderer.render(scene,camera);
  }
  function invalidate(){if(!frame&&!document.hidden)frame=requestAnimationFrame(draw);}
  function resize(){
    const width=host.clientWidth,height=host.clientHeight;
    if(!width||!height)return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65,Math.sqrt(2100000/(width*height))));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();invalidate();
  }
  new ResizeObserver(resize).observe(host);
  document.addEventListener('visibilitychange',invalidate);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;onError?.('Đang khôi phục đồ họa.');});
  canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;invalidate();});

  function prototype(model){
    if(templates.has(model))return templates.get(model);
    const work=loader.loadAsync(asset('fresh/models/'+model+'.glb')).then(gltf=>{
      const root=gltf.scene;
      const bounds=new Box3().setFromObject(root);
      root.traverse(node=>{
        if(!node.isMesh)return;
        const list=Array.isArray(node.material)?node.material:[node.material];
        for(const material of list){
          if(material.name==='Polished low iron glass'){
            material.color.setHex(0xaae1e8);
            material.roughness=.23;
            material.opacity=.115;
            material.depthWrite=false;
          }else if(material.name==='Glass cross section'){
            material.color.setHex(0x84d9cd);
            material.opacity=.88;
          }else if(!material.transparent)material.color.lerp(new Color(0x66778c),.47);
        }
      });
      return {root,bounds};
    }).catch(error=>{templates.delete(model);throw error;});
    templates.set(model,work);
    return work;
  }

  function enclosure(type,material){
    const box=new BoxGeometry(type.width/100,type.height/100,type.depth/100);
    const edges=new EdgesGeometry(box);
    box.dispose();
    return new LineSegments(edges,material);
  }

  function viewFor(id,type,mode){
    const group=new Group(),outline=enclosure(type,mode==='draft'?ghostMaterial:silhouetteMaterial);
    group.add(outline);scene.add(group);
    const view={group,outline,mode,body:null,id};
    if(mode==='slice')return view;
    prototype(type.model).then(({root,bounds})=>{
      if(!group.parent)return;
      const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
      const scale=new Vector3(type.width/100,type.height/100,type.depth/100).divide(size);
      const body=view.body=root.clone(true);
      body.scale.copy(scale);
      body.position.copy(center).multiply(scale).negate();
      group.add(body);
      outline.visible=mode==='draft';
      invalidate();
    }).catch(()=>onError?.('Không tải được mẫu 3D. Khung hồ vẫn có thể đặt.'));
    return view;
  }

  function placeView(view,at,difference){
    view.group.position.set(at.x-focus.x,at.y-focus.y,at.z-focus.z);
    if(view.mode==='slice'){
      // Nearby W slices read as ghost outlines, never as selectable tanks.
      view.outline.material.opacity=.16;
      view.group.position.y+=difference*.7;
    }
  }

  function refresh(tanks,active,draft){
    const candidates=tanks.filter(tank=>{
      const at=tank.location;
      return at&&tank.id!==draft?.id&&Math.abs(at.w-focus.w)<.51&&
        Math.hypot(at.x-focus.x,at.y-focus.y,at.z-focus.z)<gridRadius;
    }).sort((a,b)=>{
      const score=({location:p,id})=>Math.hypot(p.x-focus.x,p.y-focus.y,p.z-focus.z)+Math.abs(p.w-focus.w)*8-(id===active?100:0);
      return score(a)-score(b);
    }).slice(0,36);
    const present=new Set(candidates.map(tank=>tank.id));
    for(const [id,view] of views)if(!present.has(id)){
      scene.remove(view.group);view.outline.geometry.dispose();views.delete(id);
    }
    for(const tank of candidates){
      const difference=tank.location.w-focus.w;
      const mode=difference===0?'solid':'slice';
      let view=views.get(tank.id);
      if(view?.mode!==mode){
        if(view){scene.remove(view.group);view.outline.geometry.dispose();}
        view=viewFor(tank.id,stock[tank.kind],mode);
        views.set(tank.id,view);
      }
      placeView(view,tank.location,difference);
    }
    if(ghost&&ghost.id!==draft?.id){scene.remove(ghost.group);ghost.outline.geometry.dispose();ghost=null;}
    if(draft){
      ghost??=viewFor(draft.id,stock[draft.kind],'draft');
      placeView(ghost,draft.location,0);
      grid.position.y=draft.location.y-focus.y-stock[draft.kind].height/200;
    }else grid.position.y=-.20;
    invalidate();
  }

  function setFocus(location){
    focus=location;
    grid.material.uniforms.offset.value.set(focus.x%1,focus.z%1);
    invalidate();
  }
  function zoomBy(scale){
    distance=MathUtils.clamp(distance*scale,.05,90);
    invalidate();
  }
  function reset(){orientation.copy(defaultRotation);distance=2.15;invalidate();}
  function frameTank(kind){
    const type=stock[kind];
    distance=Math.max(.74,Math.max(type.width,type.height,type.depth)/100*2.36/Math.min(1,camera.aspect));
    invalidate();
  }
  function rotate(x,y,roll=0){
    orientation.multiply(rotation.setFromAxisAngle(cameraAxes[1],-.006*x));
    orientation.multiply(rotation.setFromAxisAngle(cameraAxes[0],-.006*y));
    if(roll)orientation.multiply(rotation.setFromAxisAngle(cameraAxes[2],roll));
    orientation.normalize();invalidate();
  }
  function pan(dx,dy){
    const units=2*distance*Math.tan(MathUtils.degToRad(camera.fov/2))/Math.max(1,host.clientHeight);
    const shift=new Vector3(-dx*units,dy*units,0).applyQuaternion(orientation);
    const next=point({x:focus.x+shift.x,y:focus.y+shift.y,z:focus.z+shift.z,w:focus.w});
    if(next)onPan(next);
  }
  function ray(x,y){
    const rect=canvas.getBoundingClientRect();
    screen.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
    projection.setFromCamera(screen,camera);
    return projection.ray;
  }
  function pick(x,y){
    ray(x,y);
    const ordered=[...views.values()].filter(view=>view.mode==='solid'&&view.body);
    const hits=projection.intersectObjects(ordered.map(view=>view.body),true);
    if(!hits.length)return null;
    let hit=hits[0].object;
    while(hit&&!ordered.some(view=>view.body===hit))hit=hit.parent;
    return ordered.find(view=>view.body===hit)?.id??null;
  }
  function pointOnGrid(x,y){
    plane.constant=-grid.position.y;
    const hit=ray(x,y).intersectPlane(plane,new Vector3());
    return hit&&projection.ray.origin.distanceTo(hit)<gridRadius?{x:hit.x+focus.x,z:hit.z+focus.z}:null;
  }
  function touchPair(){
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(a.x-b.x,a.y-b.y),angle:Math.atan2(a.y-b.y,a.x-b.x)};
  }
  canvas.addEventListener('pointerdown',event=>{
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===1){tap={x:event.clientX,y:event.clientY};multitouch=false;}
    else{tap=null;multitouch=true;}
  });
  canvas.addEventListener('pointermove',event=>{
    const old=pointers.get(event.pointerId);
    if(!old)return;
    const a=pointers.size>1?touchPair():null;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const dx=event.clientX-old.x,dy=event.clientY-old.y;
    if(tap&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>6)tap=null;
    if(a){
      const b=touchPair();
      if(b.span>12&&a.span>12)zoomBy(a.span/b.span);
      const turn=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));
      rotate(0,0,turn);
      pan(b.x-a.x,b.y-a.y);
    }else if(event.buttons===2||event.shiftKey)pan(dx,dy);
    else rotate(dx,dy);
  });
  function releasePointer(event){
    pointers.delete(event.pointerId);
    if(event.type==='pointerup'&&tap&&!multitouch&&event.button===0)onTap(event.clientX,event.clientY);
    if(!pointers.size)tap=null;
  }
  canvas.addEventListener('pointerup',releasePointer);
  canvas.addEventListener('pointercancel',releasePointer);
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  canvas.addEventListener('wheel',event=>{event.preventDefault();zoomBy(Math.exp(MathUtils.clamp(event.deltaY,-160,160)*.0038));},{passive:false});
  canvas.addEventListener('keydown',event=>{
    const controls={ArrowLeft:()=>rotate(-20,0),ArrowRight:()=>rotate(20,0),ArrowUp:()=>rotate(0,-20),ArrowDown:()=>rotate(0,20),'+':()=>zoomBy(.77),'-':()=>zoomBy(1.3)};
    if(controls[event.key]){event.preventDefault();controls[event.key]();}
  });
  resize();
  return {focus:setFocus,refresh,pick,pointOnGrid,zoomBy,reset,frameTank};
}
