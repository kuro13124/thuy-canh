// Each thumb owns its pointer. Keeping the stick outside the scene's gesture
// stream lets the other thumb look, or drag a preview, while walking.
export function mountRoomJoystick(host,camera){
  const pad=document.createElement('div');
  pad.className='room-joystick';
  pad.setAttribute('role','group');
  pad.setAttribute('aria-label','Cần di chuyển');
  const thumb=document.createElement('span');
  thumb.className='room-joystick-thumb';
  pad.append(thumb);host.append(pad);
  let pointer=null,cx=0,cy=0,radius=1;
  function move(e){
    if(e.pointerId!==pointer)return;
    e.preventDefault();e.stopPropagation();
    const dx=e.clientX-cx,dy=e.clientY-cy,distance=Math.hypot(dx,dy);
    const ratio=Math.min(1,distance/radius);
    const speed=Math.max(0,(ratio-.12)/.88);
    const unitX=distance?dx/distance:0,unitY=distance?dy/distance:0;
    thumb.style.transform=`translate(-50%,-50%) translate3d(${unitX*ratio*radius}px,${unitY*ratio*radius}px,0)`;
    camera.setWalking(unitX*speed,-unitY*speed);
  }
  function down(e){
    e.preventDefault();e.stopPropagation();
    if(pointer!==null||e.pointerType==='mouse'&&e.button!==0)return;
    const bounds=pad.getBoundingClientRect();
    cx=bounds.left+bounds.width/2;cy=bounds.top+bounds.height/2;
    radius=Math.max(1,(bounds.width-thumb.offsetWidth)/2-3);
    pointer=e.pointerId;pad.setPointerCapture(pointer);
    pad.classList.add('is-held');move(e);
  }
  function reset(){
    if(pointer===null)return;
    const captured=pointer;pointer=null;
    if(pad.hasPointerCapture(captured))pad.releasePointerCapture(captured);
    camera.setWalking(0,0);thumb.style.removeProperty('transform');
    pad.classList.remove('is-held');
  }
  function finish(e){
    e.stopPropagation();
    if(e.pointerId===pointer)reset();
  }
  function visibility(){if(document.hidden)reset();}
  const listeners=new AbortController();
  const events={signal:listeners.signal};
  pad.addEventListener('pointerdown',down,events);pad.addEventListener('pointermove',move,events);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,finish,events);
  for(const type of ['blur','pagehide','orientationchange','resize'])window.addEventListener(type,reset,events);
  document.addEventListener('visibilitychange',visibility,events);
  return {reset,dispose(){reset();listeners.abort();pad.remove();}};
}
