// Shared touch language for the room and the live placement view. Pointer capture
// keeps a continuous gesture even when a fingertip briefly leaves the canvas.
export function bindRoomGestures(host,{look,panWalk,tap,dragPlacement,endPlacement,cancelPlacement,mode=()=>'look',beginPlacement,startMulti,twist,interrupt}){
  const points=new Map();
  let single=null,multiple=false,pair=null,twistPending=0,twisting=false;
  function pairState(){
    const [a,b]=points.values();
    if(!a||!b)return null;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x),distance:Math.hypot(b.x-a.x,b.y-a.y)};
  }
  function down(e){
    if(e.pointerType==='mouse'&&e.button!==0||points.has(e.pointerId))return;
    e.preventDefault();host.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});interrupt?.();
    if(points.size===1){
      single={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,dragged:false,mode:mode()};
      multiple=false;if(single.mode==='place')beginPlacement?.();
      (host.matches('canvas')?host:host.querySelector('canvas'))?.focus({preventScroll:true});
    }else{
      if(!multiple){startMulti?.();multiple=true;}
      single=null;pair=pairState();twistPending=0;twisting=false;
    }
  }
  function move(e){
    if(!points.has(e.pointerId))return;
    e.preventDefault();
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(multiple){
      const n=pairState();
      if(n&&pair){
        panWalk?.(n.x-pair.x,n.y-pair.y);
        if(twist&&mode()==='place'&&pair.distance>18&&n.distance>18){
          let delta=n.angle-pair.angle;delta=Math.atan2(Math.sin(delta),Math.cos(delta));twistPending-=delta;
          if(twisting||Math.abs(twistPending)>.055){
            twisting=true;twist(twistPending);twistPending=0;
          }
        }
      }
      pair=n;return;
    }
    if(!single)return;
    const drag=single.dragged||Math.hypot(e.clientX-single.x,e.clientY-single.y)>6;
    if(drag){
      if(single.mode==='place')dragPlacement?.(e.clientX,e.clientY);
      else look?.(e.clientX-single.lastX,e.clientY-single.lastY);
    }
    single.dragged=drag;single.lastX=e.clientX;single.lastY=e.clientY;
  }
  function finish(e){
    if(!points.has(e.pointerId))return;
    const gesture=single,lastSingle=!multiple&&gesture;
    points.delete(e.pointerId);
    single=null;pair=pairState();
    if(!points.size)multiple=false;
    if(!lastSingle)return;
    if(e.type!=='pointerup'){
      if(gesture.mode==='place')cancelPlacement?.();
    }else if(!gesture.dragged&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<=6){
      tap?.(e.clientX,e.clientY,gesture.mode);
    }else if(gesture.mode==='place'){
      endPlacement?.(e.clientX,e.clientY,e.clientX!==gesture.lastX||e.clientY!==gesture.lastY);
    }
  }
  function reset(){
    if(single?.mode==='place')cancelPlacement?.();
    points.clear();single=pair=null;multiple=false;
  }
  host.style.touchAction='none';
  host.addEventListener('pointerdown',down);host.addEventListener('pointermove',move);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,finish);
  window.addEventListener('blur',reset);
  return ()=>{
    reset();host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',move);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])host.removeEventListener(event,finish);
    window.removeEventListener('blur',reset);
  };
}

