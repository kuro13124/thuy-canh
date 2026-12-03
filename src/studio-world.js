import * as THREE from 'three';
import {mountAquarium,createRoomStage,createStudioModel,releaseStudioResources} from './aquarium.js';
import {bindRoomGestures} from './studio-world-gestures.js';
import {mountRoomJoystick} from './room-joystick.js';
import {sandField,sandItemAt} from './hardscape.js';
import {bedCoordinates} from './studio-hardscape.js';
import {pickSandBed,sandPourTool} from './studio-sand-tool.js';
import {townWalkable,townStart,townZone,shopLayout,counter} from './neighborhood-layout.js';
import {streetArchitecture} from './neighborhood-street.js';
import {shopDisplays} from './neighborhood-shop.js';
import {studioRoomScene} from './studio-room-scene.js';
import {studioItem} from './studio-inventory.js';
import {standDeck} from './stand-specs.js';
import {ROOM_WIDTH,ROOM_DEPTH,roomFootprints} from './studio-room-layout.js';
import {firstPersonCamera,roomEyeHeight,localBounds,worldPoint,roomPoint,poseMatrix} from './studio-world-camera.js';
import {furnitureLayout,tankVisualData} from './studio-world-preview.js';

const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;
const localPlane=new THREE.Plane(vec(0,1,0),0);
const markerGreen=0x65edbb,markerRed=0xff775f;
const dimensions=id=>roomFootprints[id];
function markerMesh() {
  // A world-space outline remains easy to see against transparent glass and dark gravel.
  const group=new THREE.Group();
  const material=new THREE.MeshBasicMaterial({color:markerGreen,transparent:true,opacity:.88,depthWrite:false,side:THREE.DoubleSide});
  const circle=new THREE.Mesh(new THREE.RingGeometry(.91,1,64),material);
  circle.rotation.x=-Math.PI/2;group.add(circle);
  const rectangle=new THREE.Group();
  const segments=[[0,-.50,1,.017],[0,.50,1,.017],[-.50,0,.017,1],[.50,0,.017,1],[0,.565,.10,.024]];
  for(const [x,z,w,d] of segments){
    const segment=new THREE.Mesh(new THREE.PlaneGeometry(w,d),material);
    segment.rotation.x=-Math.PI/2;segment.position.set(x,0,z);rectangle.add(segment);
  }
  group.add(rectangle);group.visible=false;
  return {group,set(position,yaw,width,depth,furniture,valid){
    group.visible=true;group.position.copy(position);group.rotation.y=yaw;
    rectangle.visible=furniture;circle.visible=!furniture;material.color.setHex(valid===false?markerRed:markerGreen);
    group.scale.set(width,1,depth);
  }};
}

export function mountStudioRoom(container,options){
  let {editing,onReady,onError}=options;
  let activeOptions=options;
  let editItem=editing&&studioItem(editing.itemId),furnitureEdit=!!dimensions(editItem?.id);
  let lease=null,homeState=options.state,homePaused=false,returnPose=null,session=0,loadingPreview=false;
  const host=document.createElement('div');host.className='studio-world-surface';
  host.style.cssText='position:absolute;inset:0;overflow:hidden;isolation:isolate;background:#d1ccc0;';
  container.append(host);
  let stage=null,navigation=null,state=options.state,active=true,paused=false,ready=false,failed=false;
  let fixtures=new Map(),preview=null,failedAsset=null,errorNote=null,sandTool=null;
  const objects=new Map();
  function fault(reason,entry=null){
    if(!active||entry&&objects.get(entry.id)!==entry)return;
    if(failed){if(!entry)failedAsset=null;return;}
    failed=true;failedAsset=entry;
    const note=errorNote=document.createElement('div');note.setAttribute('role','status');
    note.style.cssText='position:absolute;inset:0;display:grid;place-content:center;padding:22px;background:#233635;color:#e4f0eb;text-align:center;';
    note.textContent='Không thể mở phòng 3D. Hãy bật WebGL hoặc mở lại phòng.';
    const report=onError;
    host.append(note);queueMicrotask(()=>{if(active)report?.(reason);});
  }
  try{stage=createRoomStage(host,false,options.merchandise?'Khu phố 3D, góc nhìn người chơi.':'Phòng nuôi cá 3D, góc nhìn người chơi.',()=>fault(new Error('Mất kết nối WebGL.')),false,true,true);}
  catch(e){
    fault(e);
    const noop=()=>{};
    return {setState:noop,setPreview:noop,pickPlacement:()=>null,grabPreview:()=>null,grabSandBag:()=>null,focusPreview:noop,setPose:noop,getPose:()=>null,setWalking:noop,look:noop,resetView:noop,zoom:noop,setZoom:noop,zoomBy:noop,getZoom:()=>options.zoom??1,feed:noop,setPaused:noop,dispose(){active=false;host.remove();}};
  }
  const room=studioRoomScene({width:ROOM_WIDTH,depth:ROOM_DEPTH,outside3D:true,openDoor:!!options.merchandise});
  stage.scene.add(room.group);stage.scene.background=new THREE.Color(0xd4d0c3);
  stage.setSurface(new THREE.Box3(vec(-ROOM_WIDTH/2,0,-ROOM_DEPTH/2),vec(ROOM_WIDTH/2,1.8,ROOM_DEPTH/2)),true);
  const layout=options.merchandise?shopLayout(options.merchandise):null;
  let streetView=null,store=null,zone=null,nearCounter=false;
  const shopLights=[];
  if(layout){
    const street=new THREE.Group();street.name='Khu phố nhà vườn';stage.scene.add(street);
    streetView=streetArchitecture(street,layout);
    stage.scene.fog=new THREE.FogExp2(0xa9b7ab,.013);store=shopDisplays(street,layout,createStudioModel,releaseStudioResources,stage.captureCubeFace);
    for(let i=0;i<2;i++){
      const lamp=new THREE.PointLight(0xfff2db,0,7);street.add(lamp);shopLights.push(lamp);
    }
  }
  const marker=markerMesh();stage.scene.add(marker.group);
  navigation=firstPersonCamera(stage,()=>fixtures.values(),{
    zoom:options.zoom,
    walkable:layout?(x,z)=>editing?Math.abs(x)<ROOM_WIDTH/2-.095&&Math.abs(z)<ROOM_DEPTH/2-.095:townWalkable(x,z,layout):undefined,
    isZoomLocked:()=>(activeOptions.isZoomLocked??options.isZoomLocked)?.()??false,
    onZoomChange:value=>(activeOptions.onZoomChange??options.onZoomChange)?.(value)
  });
  const joystick=mountRoomJoystick(host,navigation);
  const pointer=new THREE.Vector2(),raycaster=new THREE.Raycaster(),bedCaster=new THREE.Raycaster();
  function notifyReady(){
    if(ready||loadingPreview||failed||!active||[...objects.values()].some(entry=>!entry.loaded))return;
    const token=session;
    ready=true;queueMicrotask(()=>{if(active&&!failed&&session===token)onReady?.();});
  }
  function layerPose(layer,posed){
    const group=layer.group;
    if(posed){
      const p=fixtures.get(layer.id);if(!p)return;
      group.position.copy(worldPoint(p.position,p.height));group.rotation.y=p.rotation;
    }else{
      group.position.set(0,0,0);group.rotation.y=0;
    }
    group.updateMatrixWorld(true);
  }
  // Existing aquarium engines operate in local metre coordinates, including
  // pump plumbing and lamp mount markers. Pose their roots only for draw/pick;
  // async asset setup and ecology updates always see local coordinates.
  stage.scene.userData.poseForDraw=posed=>{
    for(const entry of objects.values())if(entry.tank)layerPose(entry,posed);
  };
  function buildEntry(piece,actualTank){
    const item=studioItem(piece.id),layerRoot=new THREE.Group();stage.scene.add(layerRoot);
    layerRoot.userData.roomId=piece.id;layerRoot.name=item.name;
    const entry={id:piece.id,group:layerRoot,tank:!!actualTank,loaded:false,step:null,interior:null};
    objects.set(piece.id,entry);
    function loaded(){
      if(!active||objects.get(piece.id)!==entry)return;
      entry.loaded=true;stage.invalidate();notifyReady();
    }
    if(actualTank){
      const embedded={scene:layerRoot,canvas:stage.canvas,invalidate:stage.invalidate,
        hideSurface(){},shadow:{hide(){}},animate(fn){entry.step=fn;},
        dispose(){layerRoot.removeFromParent();releaseStudioResources(layerRoot);}};
      const layer={stage:embedded,setInterior(bounds){entry.interior=bounds;},support(box){
        const shape=fixtures.get(piece.id),base=standDeck(shape.standId);
        const shelfY=base?base.shelfHeight/100-dimensions(shape.standId).height:0;
        return {box:box.clone(),beside:!base,shelf:vec(0,shelfY,0)};
      }};
      const data=tankVisualData(actualTank,editing,preview);
      entry.source=actualTank;entry.supportId=piece.standId;
      entry.appliedPreview=piece.id===editing?.tankId&&!furnitureEdit?preview:null;
      entry.edit=entry.appliedPreview?editing:null;
      entry.view=mountAquarium(null,{...data,layer,onError:reason=>fault(reason,entry),onReady:loaded});
    }else{
      entry.model=createStudioModel(item,loaded,(_item,reason)=>fault(reason,entry));
      layerRoot.add(entry.model.group);
    }
    return entry;
  }
  function retire(entry){
    objects.delete(entry.id);entry.view?.dispose();entry.model?.dispose();entry.group.removeFromParent();
  }
  function interiorAnchor(entry,position){
    const inner=entry?.interior;
    if(!inner)return null;
    let x=inner.min.x+position.x*inner.size.x;
    const stone=editItem.kind==='rock',span=stone?Math.min(inner.size.x*.29,inner.size.z*.43,inner.size.y*.39):0;
    x=inner.min.x+span*.52+position.x*(inner.size.x-span*1.04);
    const u=(x-inner.min.x)/inner.size.x,front=inner.max.z+inner.bow*(1-(2*u-1)**2);
    const z=inner.min.z+.47*span+position.z*(front-inner.min.z-.94*span);
    const bed=inner.terrain?sandField(inner,inner.terrain,x,z).y:inner.floor;
    return vec(x,bed+.0025,z);
  }
  function paintMarker(){
    marker.group.visible=false;
    if(!editItem||!preview)return;
    if(!editing.moving&&editItem.kind==='substrate'&&preview.coverage==='pour'){
      const piece=fixtures.get(editing.tankId),inner=objects.get(editing.tankId)?.interior;
      if(!piece||!inner||!preview.position)return;
      if(!sandTool){
        sandTool=sandPourTool(editItem);stage.scene.add(sandTool.group);
      }
      sandTool.group.position.copy(worldPoint(piece.position,piece.height));
      sandTool.group.rotation.y=piece.rotation;
      sandTool.aim(inner,preview.position,preview,(x,z)=>inner.terrain?sandField(inner,inner.terrain,x,z).y:inner.floor);
      return;
    }
    if(furnitureEdit){
      const piece=fixtures.get(editItem.id);if(!piece)return;
      const {width,depth,offsetZ}=dimensions(piece.id);
      const p=vec(0,.004,offsetZ).applyMatrix4(poseMatrix(piece));
      marker.set(p,piece.rotation,width+.018,depth+.018,true,preview.valid);
    }else if(preview.position){
      const piece=fixtures.get(editing.tankId),entry=objects.get(editing.tankId);
      const p=interiorAnchor(entry,preview.position);
      if(!piece||!p||!entry.interior)return;
      const inner=entry.interior;
      if(editItem.kind==='lamp'||editItem.kind==='filter'){
        if(editItem.kind==='lamp'||editItem.id==='overhead')p.y=inner.max.y+.001;
        if(['hangon','internal','overhead'].includes(editItem.id))p.z=inner.min.z;
        if(editItem.id==='lamp_clip'){
          if(state.tanks[piece.id]?.filterId==='overhead')p.x=inner.min.x;
          else p.z=inner.min.z;
        }
      }
      const full=editItem.kind==='substrate'&&preview.coverage==='full';
      const radius=editItem.kind==='substrate'?.32:(editItem.kind==='rock'?.13:.09);
      if(full){p.x=inner.centre.x;p.z=inner.centre.z;}
      marker.set(p.applyMatrix4(poseMatrix(piece)),piece.rotation,inner.size.x*(full?.98:radius),inner.size.z*(full?.98:radius),full,preview.valid);
    }
  }
  function sync(){
    if(!active||failed)return;
    fixtures=furnitureLayout(state,editing,preview);
    for(const piece of fixtures.values()){
      const under=fixtures.get(piece.standId);
      if(under){piece.position=under.position;piece.rotation=under.rotation;piece.height=dimensions(under.id).height;}
    }
    room.updateFurnitureShadows(fixtures);
    for(const entry of [...objects.values()]){
      if(!fixtures.has(entry.id)||entry.tank!==Boolean(state.tanks?.[entry.id]))retire(entry);
    }
    for(const piece of fixtures.values()){
      const actualTank=state.tanks?.[piece.id];
      const entry=objects.get(piece.id)||buildEntry(piece,actualTank);
      if(entry.tank){
        const p=piece.id===editing?.tankId&&!furnitureEdit?preview:null;
        const edit=p?editing:null,supportChanged=piece.standId!==entry.supportId;
        if(entry.source!==actualTank||entry.edit!==edit||supportChanged){
          entry.source=actualTank;entry.edit=edit;entry.supportId=piece.standId;
          entry.view.setContents({...tankVisualData(actualTank,edit,p),supportChanged});
        }else if(p&&p!==entry.appliedPreview){
          entry.view.movePreview(tankVisualData(actualTank,edit,p),editItem.kind,edit.key||editItem.id);
        }
        entry.appliedPreview=p;
      }else layerPose(entry,true);
    }
    paintMarker();stage.invalidate();notifyReady();
  }
  function focusPreview(){
    const targetId=editing?(furnitureEdit?editing.itemId:editing.tankId):state.activeTankId;
    const pouring=editItem?.kind==='substrate'&&preview?.coverage==='pour';
    navigation.aim(fixtures.get(targetId),targetId,!!editing&&!furnitureEdit,pouring?dimensions(targetId).height*.39:0);
  }
  function setRay(cx,cy){
    const r=stage.canvas.getBoundingClientRect();if(!r.width||!r.height)return false;
    pointer.set((cx-r.left)/r.width*2-1,1-(cy-r.top)/r.height*2);
    stage.camera.updateMatrixWorld();raycaster.setFromCamera(pointer,stage.camera);return true;
  }
  function grabSandBag(cx,cy){
    if(!sandTool||!preview?.position||!setRay(cx,cy))return null;
    sandTool.group.updateWorldMatrix(true,true);
    if(!raycaster.intersectObject(sandTool.pouch,false).length)return null;
    const piece=fixtures.get(editing.tankId),entry=objects.get(editing.tankId);
    const floor=interiorAnchor(entry,preview.position);if(!piece||!floor)return null;
    floor.y-=.0025; // Project the bed itself, below the placement outline.
    return screenGrip(floor.applyMatrix4(poseMatrix(piece)),cx,cy);
  }
  function screenGrip(anchor,cx,cy){
    const screen=anchor.project(stage.camera);
    const r=stage.canvas.getBoundingClientRect();
    return {dx:r.left+(screen.x+1)*.5*r.width-cx,dy:r.top+(1-screen.y)*.5*r.height-cy};
  }
  function grabPreview(cx,cy){
    if(!editing||failed||!marker.group.visible||!setRay(cx,cy))return null;
    const ray=raycaster.ray.clone();
    if(furnitureEdit){
      const piece=fixtures.get(editItem.id);
      if(!piece)return null;
      ray.applyMatrix4(poseMatrix(piece).invert());
      if(!ray.intersectsBox(localBounds(piece.id)))return null;
      return screenGrip(worldPoint(piece.position,piece.height),cx,cy);
    }
    marker.group.updateWorldMatrix(true,false);
    ray.applyMatrix4(marker.group.matrixWorld.clone().invert());
    const hit=ray.intersectPlane(localPlane,vec());
    if(!hit||Math.hypot(hit.x,hit.z)>1.35)return null;
    return screenGrip(marker.group.position.clone(),cx,cy);
  }
  function pickPlacement(cx,cy){
    if(!editing||failed||!setRay(cx,cy))return null;
    const ray=raycaster.ray;
    if(furnitureEdit){
      if(editItem.kind==='tank'){
        let nearest=null,distance=Infinity;
        for(const piece of fixtures.values()){
          if(studioItem(piece.id)?.kind!=='stand')continue;
          const transform=poseMatrix(piece),localRay=ray.clone().applyMatrix4(transform.clone().invert());
          const hit=localRay.intersectBox(localBounds(piece.id),vec());
          if(!hit)continue;
          const dist=hit.applyMatrix4(transform).distanceTo(ray.origin);
          if(dist<distance){nearest=piece;distance=dist;}
        }
        if(nearest)return {...nearest.position,supportId:nearest.id};
      }
      const hit=ray.intersectPlane(localPlane,vec());
      if(!hit)return null;
      const p=roomPoint(hit);
      return p.x>=0&&p.x<=1&&p.z>=0&&p.z<=1?{...p,supportId:null}:null;
    }
    const piece=fixtures.get(editing.tankId),entry=objects.get(editing.tankId),t=entry?.interior;
    if(!piece||!t)return null;
    const localRay=ray.clone().applyMatrix4(poseMatrix(piece).invert());
    if(editItem.kind==='substrate'&&preview?.coverage==='pour')return pickSandBed(localRay,t,bedCaster);
    const rim=editItem.kind==='lamp'||editItem.kind==='filter';
    const plane=new THREE.Plane(vec(0,1,0),-(rim?t.max.y:t.floor));
    const hit=localRay.intersectPlane(plane,vec());if(!hit)return null;
    let stone=editItem.kind==='rock',span=stone?Math.min(t.size.x*.29,t.size.z*.43,t.size.y*.39):0;
    const u=clamp((hit.x-t.min.x)/t.size.x,0,1);
    const x=(hit.x-t.min.x-.52*span)/(t.size.x-1.04*span);
    const front=t.max.z+t.bow*(1-(2*u-1)**2);
    const z=(hit.z-t.min.z-.47*span)/(front-t.min.z-.94*span);
    if(x<-.10||x>1.10||z<-.12||z>1.12)return null;
    return {x:clamp(x,0,1),z:clamp(z,0,1)};
  }
  function selectAt(cx,cy){
    if(!setRay(cx,cy))return;
    if(layout&&zone!=='home'){
      const hit=zone==='shop'&&store.pick(raycaster);
      if(hit?.checkout){options.onCheckout?.();return true;}
      if(hit?.id){options.onShopProduct?.(hit.id);return true;}
      return false;
    }
    stage.scene.userData.poseForDraw(true);
    try{
      const roots=[...objects.values()].map(e=>e.group);
      const hits=raycaster.intersectObjects(roots,true);let glass=null;
      for(const {object,face,point} of hits){
        if(!object.visible)continue;
        const material=Array.isArray(object.material)?object.material[face?.materialIndex??0]:object.material;
        let picked=null,roomId=null,visible=true;
        for(let n=object;n;n=n.parent){
          if(!n.visible){visible=false;break;}
          if(n.userData.pick&&!picked)picked=n.userData;
          if(n.userData.roomId)roomId=n.userData.roomId;
        }
        if(!visible)continue;
        if(roomId&&object.userData.sandBed){
          const entry=objects.get(roomId),piece=fixtures.get(roomId);
          const local=point.clone().applyMatrix4(poseMatrix(piece).invert());
          const uv=bedCoordinates(entry.interior,local.x,local.z);
          picked=sandItemAt(entry.interior.terrain,uv.x,uv.z);
        }
        if(!roomId||!picked)continue;
        if(material?.transparent&&material.opacity<.35){glass??={picked,roomId};continue;}
        if(glass&&glass.picked.pick===glass.roomId&&(roomId!==glass.roomId||object.userData.sandBed)){
          activate(glass.picked,glass.roomId);return true;
        }
        activate(picked,roomId);return true;
      }
      if(glass){activate(glass.picked,glass.roomId);return true;}
      return false;
    }finally{stage.scene.userData.poseForDraw(false);}
  }
  function activate(picked,id){
    if(state.tanks?.[id]&&(picked.pick===id||state.tanks[id].filterId===picked.pick)){
      options.onItemClick?.(picked.pick,picked.instanceKey,id);return;
    }
    if(state.tanks?.[id]&&id!==state.activeTankId){options.onSelectTank?.(id);return;}
    if(picked.pick==='nursery')options.onFryClick?.();
    else if(studioItem(picked.pick)?.kind==='fish')options.onFishClick?.(picked.pick,picked.index,state.tanks[id]?.ecology?.breeding?.sexes?.[picked.index]);
    else options.onItemClick?.(picked.pick,picked.instanceKey);
  }
  function homeGestures(){return bindRoomGestures(stage.canvas,{look:navigation.look,zoomBy:navigation.zoomBy,
    tap(cx,cy){if(!selectAt(cx,cy))options.onClearItem?.();}});}
  let unbind=editing?null:homeGestures();
  stage.animate(dt=>{
    if(paused||failed)return;
    navigation.step(dt);
    if(layout){
      const p=stage.camera.position,next=townZone(p.x,p.z);
      if(zone!==next){
        zone=next;host.dataset.zone=zone;options.onZoneChange?.(zone);
        const bounds=zone==='home'?new THREE.Box3(vec(-ROOM_WIDTH/2,0,-ROOM_DEPTH/2),vec(ROOM_WIDTH/2,1.8,ROOM_DEPTH/2)):
          new THREE.Box3(vec(-12,0,zone==='shop'?12:-2),vec(12,4,zone==='shop'?layout.back:19));
        stage.setSurface(bounds,true);if(zone!=='shop')for(const lamp of shopLights)lamp.intensity=0;
      }
      if(zone==='shop'){
        streetView.animateOwner(dt,p);
        const first=14.0,spacing=2.58,along=Math.max(0,(p.z-first)/spacing);
        const bay=Math.floor(along),mix=along-bay;
        shopLights.forEach((lamp,i)=>{
          lamp.position.set(p.x<-.5?-2.72:2.18,2.93,first+(bay+i)*spacing);
          lamp.intensity=17*(i?mix:1-mix);
        });
      }
      const atCounter=zone==='shop'&&Math.hypot(p.x-counter.x,p.z-(layout.counterZ-.45))<2.6;
      if(atCounter!==nearCounter){nearCounter=atCounter;options.onCounterRange?.(atCounter);}
      store.step(p,dt);
    }
    for(const e of objects.values())e.step?.(dt);
    room.stepWeather(dt);
    if(editing&&preview&&!marker.group.visible&&!sandTool)paintMarker();
    sandTool?.step(dt);
  });
  function returnSandTool(){
    if(!sandTool)return;
    sandTool.group.removeFromParent();releaseStudioResources(sandTool.group);sandTool=null;
  }
  function configure(next){
    returnSandTool();
    activeOptions=next;
    session++;ready=false;editing=next.editing;onReady=next.onReady;onError=next.onError;
    editItem=editing&&studioItem(editing.itemId);furnitureEdit=!!dimensions(editItem?.id);
    state=next.state;preview=next.preview||null;
    if(furnitureEdit&&!preview){
      const current=state.tanks?.[editItem.id]||state.stands?.[editItem.id];
      preview={position:current?.roomPosition||{x:.5,z:.5},rotation:current?.roomRotation||0,supportId:current?.standId||null,valid:true};
    }
    loadingPreview=!!(preview&&editItem&&!furnitureEdit);
    sync();
    if(loadingPreview){
      const token=session,view=objects.get(editing.tankId)?.view;
      Promise.resolve(view?.assetsReady()).then(()=>{
        if(!active||token!==session)return;
        loadingPreview=false;notifyReady();
      });
    }
  }
  function restorePose(pose){
    return navigation.setPose(pose&&!editing?{...pose,y:roomEyeHeight}:pose);
  }
  configure(options);navigation.reset();
  if(options.pose)restorePose(options.pose);
  else if(editing&&!furnitureEdit)focusPreview();
  else if(!editing&&layout)navigation.setPose(townStart);
  else if(!editing&&state.activeTankId)navigation.aim(fixtures.get(state.activeTankId),state.activeTankId,false);
  const controls={setState(next){state=next;sync();},
    setClimate(climate){stage.setClimate?.(climate);room.setClimate(climate);streetView?.setClimate(climate);
      if(stage.scene.fog){stage.scene.fog.color.setHex(climate.light<.2?0x28303e:climate.rainy?0x87969c:0xb8bfb0);stage.scene.fog.density=climate.rainy?.023:.013;}stage.invalidate();},
    setPreview(next){
      if(!active||failed)return;
      const old=preview;preview=next;
      if(sandTool&&next?.coverage!=='pour')returnSandTool();
      if(!furnitureEdit&&old&&next){
        const entry=objects.get(editing?.tankId);
        if(entry?.edit===editing){
          const pouring=old.coverage==='pour'&&next.coverage==='pour';
          if(old.coverage!==next.coverage||(pouring?old.points!==next.points:
            old.position?.x!==next.position?.x||old.position?.z!==next.position?.z)){
            entry.view.movePreview(tankVisualData(entry.source,editing,next),editItem.kind,editing.key||editItem.id);
          }
          entry.appliedPreview=next;paintMarker();stage.invalidate();return;
        }
      }
      sync();
    },pickPlacement,grabPreview,grabSandBag,focusPreview,
    getPose:navigation.getPose,setPose:restorePose,look:navigation.look,setWalking:navigation.setWalking,
    getZoom:navigation.getZoom,setZoom:navigation.setZoom,zoomBy:navigation.zoomBy,zoom:navigation.zoom,
    resetView(){if(editing)focusPreview();else navigation.reset();}};
  function suspend(value){paused=!!value;joystick.reset();navigation.stop();stage.setPaused(paused);}
  return {...controls,
    stopMovement(){joystick.reset();navigation.stop();},
    setState(next){homeState=next;if(!lease)controls.setState(next);},
    setPose(pose){if(lease)returnPose=pose;else restorePose(pose);},
    borrowEditor(target,next){
      if(options.editing||lease||failed||!active)return null;
      returnPose=navigation.getPose();unbind?.();unbind=null;
      target.append(host);stage.resize();suspend(false);
      configure(next);
      if(layout&&townZone(returnPose.x,returnPose.z)!=="home")focusPreview();
      else if(next.pose)restorePose(next.pose);else if(!furnitureEdit)focusPreview();
      const handle={...controls,setPaused:suspend,dispose(){
        if(!active||lease!==handle)return;
        lease=null;container.append(host);stage.resize();
        if(failedAsset){
          if(!failedAsset.loaded)retire(failedAsset);
          failed=false;failedAsset=null;errorNote.remove();errorNote=null;
        }
        configure({...options,state:homeState});
        restorePose(returnPose);returnPose=null;
        unbind=homeGestures();suspend(homePaused);
      }};
      lease=handle;return handle;
    },
    feed(n){objects.get(state.activeTankId)?.view?.feed(n);},
    setPaused(value){homePaused=!!value;if(!lease)suspend(value);},
    dispose(){
      if(!active)return;
      active=false;joystick.dispose();navigation.dispose();for(const entry of [...objects.values()])retire(entry);
      unbind?.();
      store?.dispose();stage.dispose();host.remove();
    }
  };
}
