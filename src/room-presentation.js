// A browser may grant fullscreen and orientation separately. Keep the 3D room
// playable while those requests settle or if the browser only offers rotation
// through the device's own settings.
export function roomPresentation(doc,screen,media,hasTouch=()=>media('(any-pointer: coarse)').matches){
  let active=false,session=0,ownsFullscreen=false,orientation=null;
  function releaseOrientation(){
    const held=orientation;orientation=null;
    try{held?.unlock();}catch{}
  }
  async function enter(){
    active=true;
    const ticket=++session,root=doc.documentElement;
    if(doc.fullscreenEnabled&&!doc.fullscreenElement){
      try{
        await root.requestFullscreen({navigationUI:'hide'});
        if(doc.fullscreenElement===root)ownsFullscreen=true;
      }catch{}
    }
    if(!active){if(ownsFullscreen)exit();return;}
    if(ticket!==session||!hasTouch())return;
    if(!doc.fullscreenElement&&!media('(display-mode: standalone)').matches)return;
    const available=screen?.orientation;
    if(typeof available?.lock!=='function')return;
    orientation=available;
    try{
      await available.lock('landscape');
      if(!active){try{available.unlock();}catch{}}
    }catch{if(ticket===session)orientation=null;}
  }
  function exit(){
    active=false;session++;releaseOrientation();
    if(ownsFullscreen&&doc.fullscreenElement===doc.documentElement)doc.exitFullscreen().catch(()=>{});
    ownsFullscreen=false;
  }
  return {enter,exit};
}
