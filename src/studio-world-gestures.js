// Shared touch language for the room and the live placement view. Pointer capture
// keeps a continuous gesture even when a fingertip briefly leaves the canvas.
export function bindRoomGestures(host,{look,panWalk,zoomBy,tap,dragPlacement,endPlacement,cancelPlacement,mode=()=>'look',beginPlacement,startMulti,twist,interrupt}){
  const points=new Map();
  let single=null,multiple=false,pair=null,gesture=null,firstMoved=null,moveCount=0;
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
      multiple=false;if(single.mode==='place')beginPlacement?.(e.clientX,e.clientY);
      (host.matches('canvas')?host:host.querySelector('canvas'))?.focus({preventScroll:true});
    }else{
      if(!multiple){startMulti?.();multiple=true;}
      single=null;pair=pairState();gesture=null;firstMoved=null;moveCount=0;
    }
  }
  function move(e){
    if(!points.has(e.pointerId))return;
    e.preventDefault();
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(multiple){
      const next=pairState();
      if(!next||!pair||points.size!==2)return;
      const dx=next.x-pair.x,dy=next.y-pair.y;
      const angle=Math.atan2(Math.sin(next.angle-pair.angle),Math.cos(next.angle-pair.angle));
      const separated=pair.distance>18&&next.distance>18;
      if(!gesture){
        // A pinch also moves the centroid until the second pointer event arrives.
        // Choose a single intent before moving the camera or the selected item.
        const pan=panWalk?Math.hypot(dx,dy):0;
        const spread=zoomBy&&separated?Math.abs(next.distance-pair.distance)/2:0;
        const arc=twist&&separated&&mode()==='place'?Math.abs(angle)*pair.distance/2:0;
        const largest=Math.max(pan,spread,arc);
        moveCount++;
        firstMoved??=e.pointerId;
        if(largest<3.5)return;
        if(firstMoved===e.pointerId&&moveCount<3&&pan&&Math.max(spread,arc)>.65*pan&&pan>.65*Math.max(spread,arc))return;
        if(arc>=spread&&arc>=pan*.85)gesture='twist';
        else if(spread>=pan*.85)gesture='zoom';
        else gesture='pan';
      }
      if(gesture==='zoom'&&separated)zoomBy(next.distance/pair.distance);
      if(gesture==='twist')twist(-angle);
      if(gesture==='pan')panWalk(dx,dy);
      pair=next;return;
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
    const contact=!multiple&&single;
    points.delete(e.pointerId);
    single=null;pair=pairState();gesture=null;firstMoved=null;moveCount=0;
    if(!points.size)multiple=false;
    if(!contact)return;
    if(e.type!=='pointerup'){
      if(contact.mode==='place')cancelPlacement?.();
    }else if(!contact.dragged&&Math.hypot(e.clientX-contact.x,e.clientY-contact.y)<=6){
      tap?.(e.clientX,e.clientY,contact.mode);
    }else if(contact.mode==='place'){
      endPlacement?.(e.clientX,e.clientY,e.clientX!==contact.lastX||e.clientY!==contact.lastY);
    }
  }
  function reset(){
    if(single?.mode==='place')cancelPlacement?.();
    points.clear();single=pair=null;multiple=false;
  }
  function wheel(e){
    if(!zoomBy||(!e.ctrlKey&&!host.closest?.('.immersive, .setup-workspace')&&!host.matches(':focus')))return;
    e.preventDefault();
    const unit=e.deltaMode===1?16:e.deltaMode===2?host.clientHeight:1;
    zoomBy(Math.exp(Math.max(-1,Math.min(1,-e.deltaY*unit*.0015))));
  }
  host.style.touchAction='none';
  host.addEventListener('pointerdown',down);host.addEventListener('pointermove',move);
  if(zoomBy)host.addEventListener('wheel',wheel,{passive:false});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,finish);
  window.addEventListener('blur',reset);
  return ()=>{
    reset();host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',move);
    host.removeEventListener('wheel',wheel);
    for(const event of ['pointerup','pointercancel','lostpointercapture'])host.removeEventListener(event,finish);
    window.removeEventListener('blur',reset);
  };
}

