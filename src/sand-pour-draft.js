// Points describe equal portions of a bag. Spacing controls a dragged trail,
// while a stationary hand can keep piling sand at the same spot.
const spacing=.065;
export function sandPourDraft(capacity) {
  let points=[],strokes=[],held=false,target=null,lastDrop=null;
  const left=()=>Math.max(0,capacity()-points.length);
  function deposit(point){
    if(!point||!left())return;
    points=[...points,{x:point.x,z:point.z}];
    lastDrop=point;
  }
  function move(point){
    if(!held)return;
    target=point;
    if(!point){lastDrop=null;return;}
    if(!lastDrop){deposit(point);return;}
    const start=lastDrop,dx=point.x-start.x,dz=point.z-start.z,length=Math.hypot(dx,dz);
    const count=Math.min(left(),Math.floor(length/spacing));
    for(let i=1;i<=count;i++){
      const t=i*spacing/length;
      deposit({x:start.x+t*dx,z:start.z+t*dz});
    }
  }
  function end(cancel=false){
    if(!held)return;
    held=false;target=lastDrop=null;
    const start=strokes.at(-1);
    if(cancel||points.length===start){
      strokes.pop();
      if(cancel)points=points.slice(0,start);
    }
  }
  return {
    get points(){return points;},
    get flowing(){return held&&!!target&&left()>0;},
    get canUndo(){return strokes.length>0;},
    begin(point){end();held=true;strokes.push(points.length);move(point);},
    move,
    tick(){if(held)deposit(target);},
    end,
    undo(){end();if(strokes.length)points=points.slice(0,strokes.pop());}
  };
}
