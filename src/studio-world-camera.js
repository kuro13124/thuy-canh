import {Box3,MathUtils,Matrix4,Vector3} from 'three';
import {ROOM_WIDTH,ROOM_DEPTH,roomFootprints} from './studio-room-layout.js';
import {clampRoomZoom,roomZoomToFov} from './room-zoom.js';

const clamp=MathUtils.clamp;
export const roomEyeHeight=1.62;
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export function worldPoint(p,height=0){
  return v(((p?.x??.5)-.5)*ROOM_WIDTH,height,((p?.z??.5)-.5)*ROOM_DEPTH);
}
export function roomPoint(p){return {x:p.x/ROOM_WIDTH+.5,z:p.z/ROOM_DEPTH+.5};}
export function localBounds(id) {
  const {width,depth,offsetZ=0,height}=roomFootprints[id];
  return new Box3(v(-width/2,0,offsetZ-depth/2),v(width/2,height,offsetZ+depth/2));
}
export function poseMatrix(piece){
  return new Matrix4().makeRotationY(piece.rotation).setPosition(worldPoint(piece.position,piece.height));
}

export function firstPersonCamera(stage,fixtures,{zoom=1,isZoomLocked=()=>false,onZoomChange}={}) {
  const {camera,canvas}=stage;
  camera.rotation.order='YXZ';
  camera.near=.007;camera.far=16;
  let targetZoom=clampRoomZoom(zoom),drawnZoom=targetZoom;
  camera.fov=roomZoomToFov(drawnZoom);
  let yaw=0,pitch=0,side=0,forward=0,destination=null;
  const keys=new Set();
  function apply(){
    camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();stage.invalidate();
  }
  camera.updateProjectionMatrix();
  function setZoom(value){
    if(!Number.isFinite(value))return targetZoom;
    const next=clampRoomZoom(value);
    if(next!==targetZoom){
      targetZoom=next;stage.invalidate();onZoomChange?.(next);
    }
    return targetZoom;
  }
  function zoomBy(factor){
    if(!isZoomLocked()&&Number.isFinite(factor)&&factor>0)setZoom(targetZoom*factor);
    return targetZoom;
  }
  function setPose(pose){
    if(!pose||!['x','y','z','yaw','pitch'].every(k=>Number.isFinite(pose[k])))return false;
    camera.position.set(clamp(pose.x,-ROOM_WIDTH/2+.10,ROOM_WIDTH/2-.10),clamp(pose.y,.10,1.68),clamp(pose.z,-ROOM_DEPTH/2+.10,ROOM_DEPTH/2-.10));
    destination=null;pitch=clamp(pose.pitch,-1.49,1.35);yaw=pose.yaw;apply();return true;
  }
  function getPose(){const p=camera.position;return {x:p.x,y:p.y,z:p.z,yaw,pitch,fov:camera.fov};}
  function reset(){
    setPose({x:1.02,y:roomEyeHeight,z:ROOM_DEPTH/2-.17,yaw:.53,pitch:-.43});
  }
  function aim(target,id,close,headroom=0){
    if(!target)return reset();
    const p=worldPoint(target.position,target.height);
    const footprint=roomFootprints[id],h=footprint?.height??.42;
    const span=clamp((footprint?.width??.50)/Math.max(.61,camera.aspect),.45,1.48);
    const distance=close?span*.97+headroom:Math.max(span*1.35,1.25);
    const preferred=v(Math.sin(target.rotation+.18),0,Math.cos(target.rotation+.18));
    let best=null;
    for(let i=0;i<12;i++){
      const offset=i===0?0:Math.ceil(i/2)*(i%2?1:-1)*Math.PI/6;
      const dir=preferred.clone().applyAxisAngle(v(0,1,0),offset);
      const eye=p.clone().addScaledVector(dir,distance);
      if(Math.abs(eye.x)<ROOM_WIDTH/2-.11&&Math.abs(eye.z)<ROOM_DEPTH/2-.11&&(close||!collision(eye))){best=eye;break;}
    }
    if(!best&&!close)return reset();
    best??=p.clone().addScaledVector(preferred,distance);
    best.y=close?p.y+h+distance*.64:roomEyeHeight;
    const look=p.clone().add(v(0,close?h*.50+headroom*.68:h*.58,0)).sub(best).normalize();
    setPose({x:best.x,y:best.y,z:best.z,yaw:Math.atan2(-look.x,-look.z),pitch:Math.asin(look.y)});
  }
  function look(dx,dy){
    yaw-=dx*.0045;pitch=clamp(pitch-dy*.0041,-1.49,1.35);apply();
  }
  function collision(p){
    // The player's body occupies the floor under their eye, including when
    // looking down into a tank. Stop short of furniture and room walls.
    const radius=.095;
    if(Math.abs(p.x)>ROOM_WIDTH/2-radius||Math.abs(p.z)>ROOM_DEPTH/2-radius)return true;
    for(const piece of fixtures()){
      if(piece.height>.08||!roomFootprints[piece.id])continue;
      const local=p.clone().applyMatrix4(poseMatrix(piece).invert()),bounds=localBounds(piece.id);
      if(local.x>bounds.min.x-radius&&local.x<bounds.max.x+radius&&local.z>bounds.min.z-radius&&local.z<bounds.max.z+radius)return true;
    }
    return false;
  }
  function moveGround(dx,dz){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.055));
    const p=camera.position,candidate=p.clone();
    for(let i=0;i<steps;i++){
      candidate.copy(p);candidate.x+=dx/steps;if(!collision(candidate))p.x=candidate.x;
      candidate.copy(p);candidate.z+=dz/steps;if(!collision(candidate))p.z=candidate.z;
    }
    apply();
  }
  function walk(x,z){
    destination=null;
    moveGround(x*Math.cos(yaw)-z*Math.sin(yaw),-x*Math.sin(yaw)-z*Math.cos(yaw));
  }
  function walkTo(p){
    destination=p.clone();stage.invalidate();
  }
  function stopDestination(){destination=null;}
  const keymap={KeyW:'north',ArrowUp:'north',KeyS:'south',ArrowDown:'south',KeyA:'west',ArrowLeft:'west',KeyD:'east',ArrowRight:'east'};
  function keydown(e){if(keymap[e.code]){e.preventDefault();keys.add(e.code);}}
  function keyup(e){keys.delete(e.code);}
  function stop(){keys.clear();destination=null;side=forward=0;}
  canvas.tabIndex=0;canvas.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',stop);
  return {setPose,getPose,reset,aim,look,walk,walkTo,stop,stopDestination,setZoom,getZoom:()=>targetZoom,zoomBy,
    zoom(n){return zoomBy(n>0?1.2:1/1.2);},
    setWalking(x,z){destination=null;side=clamp(x,-1,1);forward=clamp(z,-1,1);stage.invalidate();},
    step(dt){
      if(drawnZoom!==targetZoom){
        // Magnification changes keep the eye stationary. Exponential damping
        // has the same response at 30 and 60 fps, including a wheel notch.
        drawnZoom=targetZoom+(drawnZoom-targetZoom)*Math.exp(-24*dt);
        if(Math.abs(drawnZoom-targetZoom)<.0005)drawnZoom=targetZoom;
        camera.fov=roomZoomToFov(drawnZoom);camera.updateProjectionMatrix();stage.invalidate();
      }
      const held=key=>Array.from(keys).some(code=>keymap[code]===key);
      const x=side+Number(held('east'))-Number(held('west')),z=forward+Number(held('north'))-Number(held('south'));
      if(x||z){const s=dt*.88/Math.max(1,Math.hypot(x,z));walk(x*s,z*s);}
      else if(destination){
        const p=camera.position,dx=destination.x-p.x,dz=destination.z-p.z,len=Math.hypot(dx,dz);
        if(len<.02){destination=null;return;}
        const f=Math.min(1,dt*1.05/len),before=len;
        moveGround(dx*f,dz*f);
        if(Math.hypot(destination.x-p.x,destination.z-p.z)>=before-.0002)destination=null;
      }
    },
    dispose(){stop();canvas.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',stop);}
  };
}
