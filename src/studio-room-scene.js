import {Box3,BoxGeometry,Color,CylinderGeometry,DoubleSide,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,PlaneGeometry,ShaderMaterial,Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {excludeFixtureLight} from './fixture-visuals.js';
import {roomFootprints} from './studio-room-layout.js';
import {roomPhotos,roomTextures,roomWindow} from './studio-room-materials.js';
import {mountExterior} from './room-exterior.js';
import townSky from './assets/town/sky.webp';

function roomFinish(parameters){
  return excludeFixtureLight(new MeshStandardMaterial(parameters));
}

// Architecture is static. Batch all trim, wall planes and frame members sharing
// a finish and shadow role so the window detailing costs no extra draw per rail.
function batchSurfaces(group){
  group.updateMatrixWorld(true);
  const batches=new Map();
  group.traverse(part=>{
    if(!part.isMesh)return;
    const key=part.material.uuid+part.castShadow+part.receiveShadow;
    if(!batches.has(key))batches.set(key,{parts:[],material:part.material,casts:part.castShadow,receives:part.receiveShadow});
    part.geometry.applyMatrix4(part.matrixWorld);
    batches.get(key).parts.push(part.geometry);
  });
  group.clear();
  for(const {parts,material,casts,receives} of batches.values()){
    const geometry=parts.length===1?parts[0]:mergeGeometries(parts);
    const mesh=new Mesh(geometry,material);mesh.castShadow=casts;mesh.receiveShadow=receives;group.add(mesh);
    if(parts.length>1)for(const part of parts)part.dispose();
  }
}

function furnitureShadows(group,width,depth){
  const material=new ShaderMaterial({transparent:true,depthWrite:false,
    userData:{unity:{mode:'shadow',color:[.06,.045,.03],alpha:.27}},
    vertexShader:`varying vec2 st;varying float solid;
      void main(){st=uv;solid=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;varying float solid;
      void main(){
        vec2 p=abs(st*2.-1.);
        float footprint=(1.-smoothstep(.40,.98,p.x))*(1.-smoothstep(.34,.96,p.y));
        vec2 foot=(p-vec2(.57,.50))*vec2(1.,.86);
        float contact=exp(-dot(foot,foot)*140.);
        gl_FragColor=vec4(.09,.065,.045,footprint*mix(.21,.44,solid)+contact*.25*(1.-solid));
      }`});
  const plane=new PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
  const shadows=new InstancedMesh(plane,material,Object.keys(roomFootprints).length);
  shadows.setColorAt(0,new Color(0));
  shadows.count=0;shadows.frustumCulled=false;shadows.renderOrder=-3;group.add(shadows);
  const pose=new Object3D(),value=new Color();
  return fixtures=>{
    let index=0;
    for(const piece of fixtures.values()){
      if(piece.standId)continue;
      const size=roomFootprints[piece.id];
      if(!size)continue;
      const {x,z}=piece.position,yaw=piece.rotation||0,offset=size.offsetZ||0;
      pose.position.set((x-.5)*width+Math.sin(yaw)*offset,.001,(z-.5)*depth+Math.cos(yaw)*offset);
      pose.rotation.y=yaw;pose.scale.set(size.width*1.55,1,size.depth*1.75);pose.updateMatrix();
      shadows.setMatrixAt(index,pose.matrix);
      shadows.setColorAt(index,value.setScalar(piece.id.startsWith('tank')?1:0));index++;
    }
    shadows.count=index;
    if(index){shadows.instanceMatrix.needsUpdate=true;shadows.instanceColor.needsUpdate=true;}
  };
}

export function studioRoomScene({width=3.35,depth=2.65,outside3D=false,openDoor=false}={}){
  const group=new Group();group.name='Phòng đặt hồ';
  const height=2.8,images=roomTextures(!outside3D);
  const oak=roomFinish({map:images.floor,roughness:.90,roughnessMap:images.finish,bumpMap:images.finish,bumpScale:.0012});
  const [floorW,floorD]=outside3D?[width,depth]:[width*3,depth*3];
  const groundMesh=new PlaneGeometry(floorW,floorD),floorUV=groundMesh.attributes.uv;
  for(let i=0;i<floorUV.count;i++)floorUV.setXY(i,floorUV.getX(i)*floorW/1.70,floorUV.getY(i)*floorD/1.70);
  const ground=new Mesh(groundMesh,oak);
  ground.rotation.x=-Math.PI*.5;ground.receiveShadow=true;group.add(ground);
  const plaster=new MeshStandardMaterial({map:images.plaster,color:0xf4eee3,roughness:.96,shadowSide:DoubleSide,side:openDoor?DoubleSide:0});
  plaster.onBeforeCompile=shader=>{
    shader.uniforms.roomWidth={value:width};shader.uniforms.roomDepth={value:depth};
    shader.vertexShader='varying vec3 wallPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwallPosition=position;');
    shader.fragmentShader='varying vec3 wallPosition;uniform float roomWidth;uniform float roomDepth;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'float a=roomWidth*.5-abs(wallPosition.x), b=roomDepth*.5-abs(wallPosition.z);',
      'float corner=max(a,b);',
      'float floorBounce=exp(-max(wallPosition.y,0.)*3.5);',
      'float insideCorner=exp(-max(corner,0.)*5.5);',
      'diffuseColor.rgb*=vec3(1.)-vec3(.13,.16,.20)*floorBounce-vec3(.13)*insideCorner;',
    ].join('\n'));
  };
  plaster.customProgramCacheKey=()=>'daylit-room-plaster';excludeFixtureLight(plaster);
  const trim=roomFinish({color:0xd0c7b8,roughness:.69});
  const enamel=roomFinish({color:0xe9e3d9,roughness:.52});
  // This is one continuous wall with a true opening. Direct daylight and the
  // shadow of the window bars can now travel through it and onto nearby tanks.
  const win=roomWindow(width),below=win.y-win.height/2,above=win.y+win.height/2;
  const doorX=-width*.21;
  function wall(span,x,z,angle,windowed=false,doorway=false){
    const wallGroup=new Group();wallGroup.position.set(x,0,z);wallGroup.rotation.y=angle;
    function panel(x0,x1,y0,y1,inset,material,casts){
      const geo=new PlaneGeometry(x1-x0,y1-y0),uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,(x0+uv.getX(i)*(x1-x0))/2,(y0+uv.getY(i)*(y1-y0))/2);
      const wall=new Mesh(geo,material);
      wall.position.set((x0+x1)/2,(y0+y1)/2,inset);
      wall.castShadow=casts;wall.receiveShadow=true;wallGroup.add(wall);
    }
    if(windowed){
      const left=win.x-win.width/2,right=win.x+win.width/2;
      panel(-span/2,left,0,height,0,plaster,true);panel(right,span/2,0,height,0,plaster,true);
      panel(left,right,0,below,0,plaster,true);panel(left,right,above,height,0,plaster,true);
    }else if(doorway){
      panel(-span/2,doorX-.45,0,height,0,plaster,true);panel(doorX+.45,span/2,0,height,0,plaster,true);
      panel(doorX-.45,doorX+.45,2.10,height,0,plaster,true);
      group.add(wallGroup);return wallGroup;
    }else panel(-span/2,span/2,0,height,0,plaster,true);
    panel(-span/2,span/2,0,.071,.006,trim,false);
    panel(-span/2,span/2,.071,.078,.009,enamel,false);
    group.add(wallGroup);return wallGroup;
  }
  const back=wall(width,0,-depth/2,0,true),front=wall(width,0,depth/2,Math.PI,false,openDoor);
  wall(depth,-width/2,0,Math.PI/2);wall(depth,width/2,0,-Math.PI/2);
  function joinery(parent,size,point,material,casts=false){
    const part=new Mesh(new BoxGeometry(...size),material);
    part.position.set(...point);part.castShadow=casts;part.receiveShadow=true;parent.add(part);return part;
  }
  const timber=roomFinish({color:0xd9c9b4,map:images.wood,roughness:.58}),bronze=roomFinish({color:0x89745c,roughness:.36,metalness:.60});
  images.wood.rotation=Math.PI/2;images.wood.repeat.set(1.6,3.5);
  const doorLeaf=new Group();front.add(doorLeaf);
  if(openDoor){
    const hinge=doorX+.429;doorLeaf.rotation.y=Math.PI*.49;
    doorLeaf.position.set(hinge*(1-Math.cos(doorLeaf.rotation.y)),0,hinge*Math.sin(doorLeaf.rotation.y));
  }
  joinery(doorLeaf,[.90,2.085,.025],[doorX,1.043,.022],bronze);
  joinery(doorLeaf,[.862,2.047,.032],[doorX,1.035,.047],timber);
  for(const sign of [-1,1])joinery(front,[.052,2.125,.066],[doorX+sign*.47,1.0625,.045],enamel);
  joinery(front,[.991,.052,.066],[doorX,2.13,.045],enamel);
  const handleX=doorX-.334;
  joinery(doorLeaf,[.045,.127,.012],[handleX,1.014,.07],bronze);
  const knob=new Mesh(new CylinderGeometry(.012,.012,.041,12),bronze);
  knob.rotation.x=Math.PI/2;knob.position.set(handleX,1.033,.094);doorLeaf.add(knob);
  joinery(doorLeaf,[.114,.017,.022],[handleX+.047,1.033,.110],bronze);
  for(const h of [.24,1.71])joinery(doorLeaf,[.015,.065,.011],[doorX+.427,h,.071],bronze);
  joinery(front,[.081,.116,.014],[doorX-.68,1.14,.019],enamel);
  joinery(front,[.041,.055,.008],[doorX-.68,1.145,.032],trim);

  // Sample distant scenery by sightline, so it shifts behind the jamb as the
  // observer walks past a window. The panorama carries its own daylight.
  const brightness={value:1},weatherCloud={value:0},rain={value:0},rainTime={value:0},autumn={value:0};
  const glazing=outside3D?new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{rain,rainTime,brightness},
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform float rain,rainTime,brightness;
      void main(){
        float stripe=st.x*125.+st.y*11.;
        float v=fract(st.y*12.+rainTime*3.+floor(stripe)*.61703);
        float drops=(1.-smoothstep(.021,.14,fract(stripe)))*smoothstep(.72,.93,v)*(1.-smoothstep(.93,1.,v));
        float rim=pow(max(abs(st.x*2.-1.),abs(st.y*2.-1.)),14.)*.035;
        gl_FragColor=vec4(vec3(.53,.69,.74)*sqrt(brightness),rim+drops*.36*rain);
        #include <colorspace_fragment>
      }`
  }):new MeshBasicMaterial({map:images.outdoors,toneMapped:false});
  if(!outside3D)glazing.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{brightness,weatherCloud,rain,rainTime,autumn});
    shader.vertexShader='varying vec3 windowSight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwindowSight=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 windowSight;uniform float brightness,weatherCloud,rain,rainTime,autumn;\n'+shader.fragmentShader.replace('#include <map_fragment>',[
      'vec3 ray=normalize(windowSight-cameraPosition);',
      // The photo covers a little more than the visible rear hemisphere.
      'vec2 skyUV=equirectUv(ray);skyUV.x=(skyUV.x+.01)/.52;',
      'diffuseColor*=texture2D(map,skyUV);',
      'vec3 viewCol=diffuseColor.rgb; float luma=dot(viewCol,vec3(.22,.69,.09));',
      'float leaves=clamp((viewCol.g-viewCol.r)*2.,0.,1.);',
      'viewCol=mix(viewCol,viewCol*vec3(1.35,.84,.56),leaves*autumn);',
      'viewCol=mix(viewCol,vec3(luma)*vec3(.88,.98,1.08),weatherCloud*.65);',
      'float stripe=windowSight.x*50.+windowSight.y*8.;float v=fract(windowSight.y*12.+rainTime*3.+floor(stripe)*.61703);',
      'float drops=(1.-smoothstep(.019,.10,fract(stripe)))*(smoothstep(.76,.94,v)*(1.-smoothstep(.94,1.,v)));',
      'diffuseColor.rgb=viewCol*vec3(.84+brightness*.16,.91+brightness*.09,1.)*brightness+drops*.32*rain*sqrt(brightness);'
    ].join('\n'));
  };
  if(!outside3D)glazing.customProgramCacheKey=()=>'garden-through-room-window';
  const wx=win.x,wy=win.y,ww=win.width,wh=win.height;
  const pane=new Mesh(new PlaneGeometry(ww+.02,wh+.02),glazing);
  pane.position.set(wx,wy,-.082);
  if(!outside3D)back.add(pane);
  for(const side of [-1,1]){
    joinery(back,[.052,wh+.081,.126],[wx+side*(ww+.014)/2,wy,-.020],enamel,true);
    joinery(back,[ww+.085,.046,.126],[wx,wy+side*(wh+.014)/2,-.020],enamel,true);
  }
  joinery(back,[.029,wh,.054],[wx,wy,-.035],enamel,true);
  joinery(back,[ww,.024,.051],[wx,wy+.17,-.035],enamel,true);
  joinery(back,[ww+.145,.035,.178],[wx,wy-wh/2-.033,.048],timber,true);
  const ceiling=new Mesh(new PlaneGeometry(width,depth),roomFinish({color:0xf0ebe4,roughness:.94,shadowSide:DoubleSide}));
  ceiling.rotation.x=Math.PI/2;ceiling.position.y=height;ceiling.castShadow=true;group.add(ceiling);
  batchSurfaces(group);
  const outside=outside3D?mountExterior(openDoor?townSky:null):null;
  if(outside){
    outside.group.position.z=-depth/2;
    group.add(outside.group);
    pane.visible=false;
    pane.position.z-=depth/2;
    group.add(pane);
  }
  const updateFurnitureShadows=furnitureShadows(group,width,depth);
  const overview=new Box3(new Vector3(-.53,-.10,-.19),new Vector3(.53,1.07,.19));
  return {group,updateFurnitureShadows,setClimate(climate){
    brightness.value=.15+.85*climate.light*(1-.35*climate.cloud);
    weatherCloud.value=climate.cloud;
    rain.value=climate.rainy?1:0;
    autumn.value=climate.season==='autumn'?1:climate.season==='winter'?.65:0;
    if(outside){
      outside.setEnvironment(climate.exterior);
      outside.setClimate(climate);
      pane.visible=climate.rainy;
    }
  },stepWeather(dt){if(rain.value)rainTime.value=(rainTime.value+dt)%8;outside?.step(dt);},setPosition(point,floor){
    const x=Number.isFinite(point?.x)?point.x:.5,z=Number.isFinite(point?.z)?point.z:.5;
    group.position.set((.5-x)*.61,floor-.0001,(.5-z)*.55);
    group.updateMatrixWorld(true);
    return overview.clone().translate(group.position);
  }};
}

export function photoRoom(host){
  const wall=document.createElement('div');
  wall.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;';
  wall.style.backgroundImage=`linear-gradient(110deg,#65594e55,#ffefd533 58%,#91867338),url("${roomPhotos.plaster}")`;
  wall.style.backgroundSize='auto, 360px 360px';
  const boards=document.createElement('div');
  boards.style.cssText='position:absolute;left:-40%;width:180%;top:56%;height:100%;transform-origin:50% 0;transform:perspective(380px) rotateX(52deg);background-size:auto,310px 310px;';
  boards.style.backgroundImage=`linear-gradient(#68544030,transparent 65%),url("${roomPhotos.floor}")`;
  const skirting=document.createElement('div');
  skirting.style.cssText='position:absolute;top:54%;height:2%;left:0;right:0;background:linear-gradient(#e4dfd2 0%,#c6c3b6 27%,#aaa89d);';
  wall.append(boards,skirting);host.prepend(wall);
}
